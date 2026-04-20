import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../config/appConfig";
import { supabase } from "../lib/supabase";

const DEFAULT_PROFILE = { rol: "trabajador", nombre: "Operador", email: "" };

const ENTRY_STATUS = {
  open: "abierta",
  closed: "cerrada",
};

const PROCESS_STATUS = {
  inProgress: "en_proceso",
  finished: "finalizado",
  alert: "alerta_merma",
};

const signupClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: "lsr-signup-helper-auth",
  },
});

const getToday = () => new Date().toISOString().split("T")[0];

const toNumber = (value) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toInteger = (value, fallback = 0) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const getErrorMessage = (error, fallback) => error?.message || fallback;

const isRowLevelSecurityError = (error) => {
  const message = error?.message?.toLowerCase?.() || "";
  return error?.code === "42501" || message.includes("row-level security policy");
};

const USUARIOS_RLS_MESSAGE =
  "La tabla `usuarios` esta bloqueando la operacion por RLS. Ejecuta el script `supabase/sql/usuarios_rls.sql` en el SQL Editor de Supabase y vuelve a intentar.";

function normalizeProcessList(processes) {
  if (!processes) {
    return [];
  }

  return Array.isArray(processes) ? processes : [processes];
}

function applyDateRange(query, startDate, endDate) {
  let nextQuery = query;

  if (startDate) {
    nextQuery = nextQuery.gte("fecha", startDate);
  }

  if (endDate) {
    nextQuery = nextQuery.lte("fecha", endDate);
  }

  return nextQuery;
}

function getEntryAvailability(entry) {
  const processes = normalizeProcessList(entry?.procesos_humo);
  const trackedProcesses = processes.filter((process) =>
    [
      PROCESS_STATUS.inProgress,
      PROCESS_STATUS.finished,
      PROCESS_STATUS.alert,
    ].includes(process.estado)
  );

  const sentPieces = trackedProcesses.reduce(
    (total, process) => total + toInteger(process?.piezas_enviadas),
    0
  );
  const sentLbs = trackedProcesses.reduce(
    (total, process) => total + toNumber(process?.libras_enviadas),
    0
  );

  const totalPieces = toInteger(entry?.total_bultos);
  const totalLbs = toNumber(entry?.total_libras);

  return {
    remainingPieces: Math.max(totalPieces - sentPieces, 0),
    remainingLbs: Math.max(totalLbs - sentLbs, 0),
    sentPieces,
    sentLbs,
  };
}

async function getUsersMap(userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (ids.length === 0) {
    return {};
  }

  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nombre, rol")
    .in("id", ids);

  if (error) {
    throw error;
  }

  return (data || []).reduce((accumulator, user) => {
    accumulator[user.id] = user;
    return accumulator;
  }, {});
}

function enrichProcessesWithUsers(processes, usersMap) {
  return normalizeProcessList(processes).map((process) => ({
    ...process,
    despachador: usersMap[process.usuario_despacha_id]?.nombre || "Sin usuario",
    receptor: usersMap[process.usuario_recibe_id]?.nombre || "Sin usuario",
  }));
}

async function upsertUsuarioProfile(profile, { allowSignupClientFallback = false } = {}) {
  const writeProfile = async (client) =>
    client.from("usuarios").upsert([profile], { onConflict: "id" }).select().single();

  const primaryResponse = await writeProfile(supabase);

  if (!primaryResponse.error) {
    return primaryResponse.data;
  }

  if (!allowSignupClientFallback) {
    throw primaryResponse.error;
  }

  const {
    data: { session },
  } = await signupClient.auth.getSession();

  if (!session) {
    throw primaryResponse.error;
  }

  const fallbackResponse = await writeProfile(signupClient);

  if (fallbackResponse.error) {
    throw fallbackResponse.error;
  }

  return fallbackResponse.data;
}

async function recalculateEntryState(entryId) {
  const { data: entry, error: entryError } = await supabase
    .from("entradas")
    .select(`
      id,
      total_bultos,
      total_libras,
      procesos_humo(
        estado,
        piezas_enviadas,
        libras_enviadas
      )
    `)
    .eq("id", entryId)
    .single();

  if (entryError) {
    throw entryError;
  }

  const availability = getEntryAvailability(entry);
  const nextState = availability.remainingPieces > 0 ? ENTRY_STATUS.open : ENTRY_STATUS.closed;

  const { error: updateError } = await supabase
    .from("entradas")
    .update({
      estado: nextState,
      libras_disponibles: availability.remainingLbs,
    })
    .eq("id", entryId);

  if (updateError) {
    throw updateError;
  }

  return {
    ...availability,
    estado: nextState,
  };
}

async function fetchEntriesWithProcesses({ startDate, endDate, limit } = {}) {
  let query = supabase
    .from("entradas")
    .select(`
      id,
      fecha,
      total_libras,
      total_bultos,
      libras_disponibles,
      estado,
      created_at,
      proveedor_id,
      proveedores(nombre),
      procesos_humo(
        id,
        estado,
        ahumador_asignado,
        fecha_envio,
        fecha_regreso,
        piezas_enviadas,
        piezas_regreso,
        libras_enviadas,
        libras_regreso,
        merma_porcentaje,
        usuario_despacha_id,
        usuario_recibe_id,
        operario_servicio
      )
    `)
    .order("created_at", { ascending: false });

  query = applyDateRange(query, startDate, endDate);

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  const allProcesses = (data || []).flatMap((entry) => normalizeProcessList(entry.procesos_humo));
  const usersMap = await getUsersMap(
    allProcesses.flatMap((process) => [process.usuario_despacha_id, process.usuario_recibe_id])
  );

  return (data || []).map((entry) => ({
    ...entry,
    procesos_humo: enrichProcessesWithUsers(entry.procesos_humo, usersMap),
  }));
}

export const dataService = {
  ENTRY_STATUS,
  PROCESS_STATUS,

  async getProfile(authUser) {
    const userId = typeof authUser === "string" ? authUser : authUser?.id;
    const email = typeof authUser === "object" ? authUser?.email || "" : "";

    if (!userId) {
      return null;
    }

    try {
      const { data, error } = await supabase
        .from("usuarios")
        .select("rol, nombre")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (data) {
        return { ...DEFAULT_PROFILE, ...data, email, profileFound: true };
      }

      return {
        ...DEFAULT_PROFILE,
        email,
        nombre: authUser?.user_metadata?.nombre || email?.split("@")[0] || "Operador",
        profileFound: false,
      };
    } catch {
      return { ...DEFAULT_PROFILE, email, profileFound: false };
    }
  },

  async getDashboardStats() {
    try {
      const today = getToday();
      const [entriesResponse, smokeResponse, providersResponse] = await Promise.all([
        supabase.from("entradas").select("total_libras, total_bultos, fecha").eq("fecha", today),
        supabase.from("procesos_humo").select("estado, merma_porcentaje"),
        supabase
          .from("proveedores")
          .select("*", { count: "exact", head: true })
          .eq("activo", true),
      ]);

      if (entriesResponse.error) {
        throw entriesResponse.error;
      }

      if (smokeResponse.error) {
        throw smokeResponse.error;
      }

      const entries = entriesResponse.data || [];
      const processes = smokeResponse.data || [];
      const closedProcesses = processes.filter((process) =>
        [PROCESS_STATUS.finished, PROCESS_STATUS.alert].includes(process.estado)
      );

      const mermaAverage = closedProcesses.length
        ? (
            closedProcesses.reduce(
              (total, process) => total + toNumber(process.merma_porcentaje),
              0
            ) / closedProcesses.length
          ).toFixed(1)
        : "0.0";

      return {
        totalLbsHoy: entries.reduce((total, entry) => total + toNumber(entry.total_libras), 0),
        totalBltHoy: entries.reduce((total, entry) => total + toInteger(entry.total_bultos), 0),
        countHoy: entries.length,
        lotesEnHumo: processes.filter((process) => process.estado === PROCESS_STATUS.inProgress)
          .length,
        proveedoresActivos: providersResponse.count || 0,
        mermaPromedio: mermaAverage,
      };
    } catch {
      return {
        totalLbsHoy: 0,
        totalBltHoy: 0,
        countHoy: 0,
        lotesEnHumo: 0,
        proveedoresActivos: 0,
        mermaPromedio: "0.0",
      };
    }
  },

  async getDashboardEntries({ startDate, endDate } = {}) {
    return fetchEntriesWithProcesses({ startDate, endDate });
  },

  async getProveedores(includeInactive = false) {
    let query = supabase.from("proveedores").select("*").order("nombre");

    if (!includeInactive) {
      query = query.eq("activo", true);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return data || [];
  },

  async getProveedoresCount() {
    const { count, error } = await supabase
      .from("proveedores")
      .select("*", { count: "exact", head: true })
      .eq("activo", true);

    if (error) {
      throw error;
    }

    return count || 0;
  },

  async saveProveedor(proveedor) {
    const payload = {
      nombre: proveedor.nombre?.trim(),
      telefono: proveedor.telefono?.trim() || null,
      activo: proveedor.activo ?? true,
    };

    if (!payload.nombre) {
      throw new Error("El nombre del proveedor es obligatorio.");
    }

    if (proveedor.id) {
      const { data, error } = await supabase
        .from("proveedores")
        .update(payload)
        .eq("id", proveedor.id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return data;
    }

    const { data, error } = await supabase
      .from("proveedores")
      .insert([payload])
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  },

  async deleteProveedor(id) {
    const { error } = await supabase
      .from("proveedores")
      .update({ activo: false })
      .eq("id", id);

    if (error) {
      throw error;
    }
  },

  getUsuarios: async () => {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre, rol")
      .order("nombre", { ascending: true });

    if (isRowLevelSecurityError(error)) {
      throw new Error(USUARIOS_RLS_MESSAGE);
    }

    if (error) throw error;
    return data;
  },

  async saveUsuario(usuario) {
    const payload = {
      nombre: usuario.nombre?.trim(),
      rol: usuario.rol || "trabajador",
    };
    const authEmail = usuario.email?.trim().toLowerCase();

    if (!payload.nombre) {
      throw new Error("El nombre es obligatorio.");
    }

    if (usuario.id) {
      const { data, error } = await supabase
        .from("usuarios")
        .update(payload)
        .eq("id", usuario.id)
        .select()
        .single();

      if (isRowLevelSecurityError(error)) {
        throw new Error(USUARIOS_RLS_MESSAGE);
      }
      if (error) {
        throw error;
      }

      return {
        data,
        warning: "",
      };
    }

    if (!authEmail) {
      throw new Error("El correo es obligatorio para crear un usuario.");
    }

    if (!usuario.password || usuario.password.length < 6) {
      throw new Error("La contrasena debe tener al menos 6 caracteres.");
    }

    const { data: signUpData, error: signUpError } = await signupClient.auth.signUp({
      email: authEmail,
      password: usuario.password,
    });

    if (signUpError) {
      throw signUpError;
    }

    const userId = signUpData.user?.id;
    if (!userId) {
      throw new Error("Supabase no devolvio el identificador del nuevo usuario.");
    }

    try {
      const data = await upsertUsuarioProfile(
        { id: userId, nombre: payload.nombre, rol: payload.rol },
        { allowSignupClientFallback: true }
      );

      return {
        data,
        warning:
          "El usuario fue creado. Si hay confirmacion de correo activa, la persona debe completar ese paso antes de entrar.",
      };
    } catch (error) {
      if (isRowLevelSecurityError(error)) {
        throw new Error(USUARIOS_RLS_MESSAGE);
      }

      throw error;
    } finally {
      await signupClient.auth.signOut();
    }
  },

  async deleteUsuario(id) {
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    if (currentUser?.id === id) {
      throw new Error("No puedes eliminar tu propio perfil mientras tu sesion esta activa.");
    }

    const { error } = await supabase.from("usuarios").delete().eq("id", id);

    if (isRowLevelSecurityError(error)) {
      throw new Error(USUARIOS_RLS_MESSAGE);
    }
    if (error) {
      throw error;
    }

    return {
      warning:
        "Se elimino el perfil local en `usuarios`, pero la cuenta de Auth puede seguir existiendo. Para borrarla por completo necesitas un backend o Edge Function con service role.",
    };
  },

  async verificarPassword(email, password) {
    if (!email || !password) {
      return false;
    }

    const { error } = await signupClient.auth.signInWithPassword({ email, password });

    if (!error) {
      await signupClient.auth.signOut();
    }

    return !error;
  },

  async guardarEntradaCompleta(entrada, pesadas, userId) {
    const fecha = entrada.fecha || getToday();
    const totalLibras = pesadas.reduce((total, pesada) => total + toNumber(pesada.libras), 0);
    const totalBultos = pesadas.reduce((total, pesada) => total + toInteger(pesada.bultos, 1), 0);

    const { data: nuevaEntrada, error: entradaError } = await supabase
      .from("entradas")
      .insert([
        {
          proveedor_id: entrada.proveedor_id,
          usuario_id: userId,
          fecha,
          total_libras: totalLibras,
          total_bultos: totalBultos,
          libras_disponibles: totalLibras,
          estado: ENTRY_STATUS.open,
        },
      ])
      .select()
      .single();

    if (entradaError) {
      throw entradaError;
    }

    const pesadasPayload = pesadas.map((pesada) => ({
      entrada_id: nuevaEntrada.id,
      libras: toNumber(pesada.libras),
      bultos: toInteger(pesada.bultos, 1),
    }));

    const { error: pesadasError } = await supabase.from("pesadas").insert(pesadasPayload);

    if (pesadasError) {
      await supabase.from("entradas").delete().eq("id", nuevaEntrada.id);
      throw pesadasError;
    }

    return nuevaEntrada;
  },

  async getEntradasDisponibles() {
    const { data, error } = await supabase
      .from("entradas")
      .select(`
        id,
        proveedor_id,
        fecha,
        total_libras,
        total_bultos,
        libras_disponibles,
        estado,
        created_at,
        proveedores(nombre),
        procesos_humo(
          id,
          estado,
          piezas_enviadas,
          piezas_regreso,
          libras_enviadas,
          libras_regreso,
          ahumador_asignado,
          fecha_envio,
          fecha_regreso,
          usuario_despacha_id,
          usuario_recibe_id
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const allProcesses = (data || []).flatMap((entry) => normalizeProcessList(entry.procesos_humo));
    const usersMap = await getUsersMap(
      allProcesses.flatMap((process) => [process.usuario_despacha_id, process.usuario_recibe_id])
    );

    return (data || [])
      .map((entry) => {
      const availability = getEntryAvailability(entry);
      return {
        ...entry,
        procesos_humo: enrichProcessesWithUsers(entry.procesos_humo, usersMap),
        bultos_disponibles: availability.remainingPieces,
        libras_disponibles_calculadas: availability.remainingLbs,
      };
      })
      .filter((entry) => entry.bultos_disponibles > 0 || entry.estado === ENTRY_STATUS.open);
  },

  async enviarAAhumado(entradaId, usuarioId, processData) {
    const { data: entry, error: entryError } = await supabase
      .from("entradas")
      .select(`
        id,
        proveedor_id,
        total_libras,
        total_bultos,
        libras_disponibles,
        estado,
        procesos_humo(
          id,
          estado,
          piezas_enviadas,
          libras_enviadas
        )
      `)
      .eq("id", entradaId)
      .single();

    if (entryError) {
      throw entryError;
    }

    const availability = getEntryAvailability(entry);
    const piezasEnviadas = toInteger(processData.piezas_enviadas);

    if (!piezasEnviadas || piezasEnviadas <= 0) {
      throw new Error("Debes indicar cuantos bultos saldran en la carretada.");
    }

    if (piezasEnviadas > availability.remainingPieces) {
      throw new Error("La carretada no puede exceder los bultos disponibles del lote.");
    }

    const avgWeightPerBundle =
      availability.remainingPieces > 0
        ? availability.remainingLbs / availability.remainingPieces
        : 0;
    const librasEnviadas = Number((avgWeightPerBundle * piezasEnviadas).toFixed(2));

    const { data, error } = await supabase
      .from("procesos_humo")
      .insert([
        {
          entrada_id: entry.id,
          proveedor_id: entry.proveedor_id,
          libras_enviadas: librasEnviadas,
          piezas_enviadas: piezasEnviadas,
          ahumador_asignado: processData.ahumador_asignado,
          operario_servicio: processData.operario_servicio?.trim() || null,
          usuario_despacha_id: usuarioId,
          estado: PROCESS_STATUS.inProgress,
        },
      ])
      .select()
      .single();

    if (error) {
      throw error;
    }

    await recalculateEntryState(entry.id);
    return data;
  },

  async getLotesEnHumo() {
    const { data, error } = await supabase
      .from("procesos_humo")
      .select(`
        id,
        entrada_id,
        proveedor_id,
        libras_enviadas,
        piezas_enviadas,
        ahumador_asignado,
        operario_servicio,
        fecha_envio,
        estado,
        usuario_despacha_id,
        usuario_recibe_id,
        entradas (
          id,
          fecha,
          total_libras,
          total_bultos,
          estado,
          proveedores(nombre)
        )
      `)
      .eq("estado", PROCESS_STATUS.inProgress)
      .order("fecha_envio", { ascending: false });

    if (error) {
      throw error;
    }

    const usersMap = await getUsersMap(
      (data || []).flatMap((process) => [process.usuario_despacha_id, process.usuario_recibe_id])
    );

    return (data || []).map((process) => ({
      ...process,
      despachador: usersMap[process.usuario_despacha_id]?.nombre || "Sin usuario",
      receptor: usersMap[process.usuario_recibe_id]?.nombre || "Sin usuario",
    }));
  },

  async guardarRecepcionHumo(processId, entradaId, payload) {
    const { data: process, error: processError } = await supabase
      .from("procesos_humo")
      .select("id, libras_enviadas, piezas_enviadas")
      .eq("id", processId)
      .single();

    if (processError) {
      throw processError;
    }

    const initialWeight = toNumber(process.libras_enviadas);
    const finalWeight = toNumber(payload.libras_regreso);
    const piecesBack = toInteger(payload.piezas_regreso, process.piezas_enviadas || 0);
    const sentPieces = toInteger(process.piezas_enviadas);
    const missingPieces = payload.regresaron_todos ? 0 : Math.max(sentPieces - piecesBack, 0);
    const extraPieces = Math.max(piecesBack - sentPieces, 0);

    if (piecesBack <= 0) {
      throw new Error("Debes registrar al menos un bulto de regreso.");
    }

    if (!payload.regresaron_todos && missingPieces <= 0) {
      throw new Error("Si no regresaron todos, debes indicar una cantidad menor a la enviada.");
    }

    if (!payload.regresaron_todos && !payload.motivo_faltante?.trim()) {
      throw new Error("Debes especificar por que no regresaron todos los quesos.");
    }

    if (finalWeight <= 0 || finalWeight > initialWeight) {
      throw new Error("La recepcion debe ser mayor que cero y menor o igual al peso enviado.");
    }

    const merma = Number((((initialWeight - finalWeight) / initialWeight) * 100).toFixed(2));
    const nextProcessState =
      payload.regresaron_todos && merma < 10 ? PROCESS_STATUS.finished : PROCESS_STATUS.alert;

    const { error: updateProcessError } = await supabase
      .from("procesos_humo")
      .update({
        libras_regreso: finalWeight,
        piezas_regreso: piecesBack,
        merma_porcentaje: merma,
        fecha_regreso: new Date().toISOString(),
        usuario_recibe_id: payload.usuario_recibe_id,
        estado: nextProcessState,
      })
      .eq("id", processId);

    if (updateProcessError) {
      throw updateProcessError;
    }

    if (missingPieces > 0 || extraPieces > 0) {
      const notes = [
        missingPieces > 0
          ? `faltaron ${missingPieces} bulto(s). Motivo: ${payload.motivo_faltante.trim()}`
          : null,
        extraPieces > 0 ? `regresaron ${extraPieces} bulto(s) adicionales por corte.` : null,
      ]
        .filter(Boolean)
        .join(" ");

      const { error: mermaError } = await supabase.from("mermas").insert([
        {
          libras_perdidas: Number((initialWeight - finalWeight).toFixed(2)),
          motivo: `Proceso ${processId}: ${notes}`,
          fecha: new Date().toISOString(),
        },
      ]);

      if (mermaError) {
        throw mermaError;
      }
    }

    const availability = await recalculateEntryState(entradaId);

    return {
      librasSalida: finalWeight,
      mermaCalculada: merma,
      piezasRegreso: piecesBack,
      piezasFaltantes: missingPieces,
      piezasExtra: extraPieces,
      estadoProceso: nextProcessState,
      entradaEstado: availability.estado,
    };
  },

  async getHistorialReciente(limit = 10) {
    return fetchEntriesWithProcesses({ limit });
  },

  async getDetallePesadas(entradaId) {
    const { data, error } = await supabase
      .from("pesadas")
      .select("id, libras, bultos, created_at")
      .eq("entrada_id", entradaId)
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }

    return data || [];
  },

  getMermaPercentage(initialWeight, finalWeight) {
    const initial = toNumber(initialWeight);
    const final = toNumber(finalWeight);

    if (!initial || !final || final > initial) {
      return 0;
    }

    return Number((((initial - final) / initial) * 100).toFixed(2));
  },

  getEntryStageLabel(entry) {
    const processes = normalizeProcessList(entry?.procesos_humo);

    if (processes.some((process) => process.estado === PROCESS_STATUS.alert)) {
      return "Alerta merma";
    }

    if (processes.some((process) => process.estado === PROCESS_STATUS.inProgress)) {
      return "En ahumado";
    }

    if (processes.length > 0 && processes.every((process) => process.estado === PROCESS_STATUS.finished)) {
      return "Repesado";
    }

    if (entry?.estado === ENTRY_STATUS.open) {
      return "Abierta";
    }

    if (entry?.estado === ENTRY_STATUS.closed) {
      return "Cerrada";
    }

    return "Sin estado";
  },

  getEntryAvailability,

  getReadableError(error, fallback = "Ocurrio un error inesperado.") {
    return getErrorMessage(error, fallback);
  },
};
