import { supabase } from "../lib/supabase";

const DEFAULT_PROFILE = { rol: "trabajador", nombre: "Operador" };

const ENTRY_STATUS = {
  open: "abierta",
  closed: "cerrada",
};

const PROCESS_STATUS = {
  inProgress: "en_proceso",
  finished: "finalizado",
  alert: "alerta_merma",
};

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

function normalizeProcess(process) {
  if (!process) {
    return null;
  }

  return Array.isArray(process) ? process[0] || null : process;
}

export const dataService = {
  ENTRY_STATUS,
  PROCESS_STATUS,

  async getProfile(userId) {
    if (!userId) {
      return null;
    }

    try {
      const { data, error } = await supabase
        .from("usuarios")
        .select("rol, nombre")
        .eq("id", userId)
        .single();

      if (error) {
        throw error;
      }

      return data || DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  },

  async getDashboardStats() {
    try {
      const today = getToday();
      const [entriesResponse, smokeResponse, providersResponse] = await Promise.all([
        supabase.from("entradas").select("total_libras, total_bultos, fecha").eq("fecha", today),
        supabase
          .from("procesos_humo")
          .select("estado, merma_porcentaje")
          .not("merma_porcentaje", "is", null),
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
      const smokeProcesses = smokeResponse.data || [];
      const mermaAverage = smokeProcesses.length
        ? (
            smokeProcesses.reduce(
              (total, process) => total + toNumber(process.merma_porcentaje),
              0
            ) / smokeProcesses.length
          ).toFixed(1)
        : "0.0";

      return {
        totalLbsHoy: entries.reduce((total, entry) => total + toNumber(entry.total_libras), 0),
        totalBltHoy: entries.reduce((total, entry) => total + toInteger(entry.total_bultos), 0),
        countHoy: entries.length,
        lotesEnHumo: smokeProcesses.filter(
          (process) => process.estado === PROCESS_STATUS.inProgress
        ).length,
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

  async verificarPassword(email, password) {
    if (!email || !password) {
      return false;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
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
      .select(
        "id, proveedor_id, fecha, total_libras, total_bultos, libras_disponibles, estado, created_at, proveedores(nombre)"
      )
      .eq("estado", ENTRY_STATUS.open)
      .gt("libras_disponibles", 0)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return data || [];
  },

  async enviarAAhumado(entradaId, usuarioId, processData) {
    const { data: entry, error: entryError } = await supabase
      .from("entradas")
      .select(
        "id, proveedor_id, total_libras, total_bultos, libras_disponibles, estado, proveedores(nombre)"
      )
      .eq("id", entradaId)
      .single();

    if (entryError) {
      throw entryError;
    }

    if (entry.estado !== ENTRY_STATUS.open) {
      throw new Error("Solo se pueden enviar entradas abiertas a ahumado.");
    }

    const { data: activeProcess, error: processError } = await supabase
      .from("procesos_humo")
      .select("id")
      .eq("entrada_id", entradaId)
      .eq("estado", PROCESS_STATUS.inProgress)
      .maybeSingle();

    if (processError) {
      throw processError;
    }

    if (activeProcess?.id) {
      throw new Error("Este lote ya tiene un proceso de humo en curso.");
    }

    const librasEnviadas = toNumber(entry.libras_disponibles || entry.total_libras);
    const piezasEnviadas = toInteger(entry.total_bultos, 1);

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

    const { error: updateError } = await supabase
      .from("entradas")
      .update({ libras_disponibles: 0 })
      .eq("id", entry.id);

    if (updateError) {
      throw updateError;
    }

    return data;
  },

  async getLotesEnHumo() {
    const { data, error } = await supabase
      .from("procesos_humo")
      .select(`
        id,
        entrada_id,
        libras_enviadas,
        piezas_enviadas,
        ahumador_asignado,
        operario_servicio,
        fecha_envio,
        estado,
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

    return data || [];
  },

  async guardarRepeso(processId, entradaId, payload) {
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

    if (finalWeight <= 0 || finalWeight > initialWeight) {
      throw new Error("El repeso debe ser mayor que cero y menor o igual al peso enviado.");
    }

    const merma = Number((((initialWeight - finalWeight) / initialWeight) * 100).toFixed(2));

    const nextProcessState =
      payload.alertaMerma === true ? PROCESS_STATUS.alert : PROCESS_STATUS.finished;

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

    const { error: updateEntryError } = await supabase
      .from("entradas")
      .update({
        estado: ENTRY_STATUS.closed,
        libras_disponibles: 0,
      })
      .eq("id", entradaId);

    if (updateEntryError) {
      throw updateEntryError;
    }

    return {
      librasSalida: finalWeight,
      mermaCalculada: merma,
      piezasRegreso: piecesBack,
      estadoProceso: nextProcessState,
    };
  },

  async getHistorialReciente(limit = 10) {
    const { data, error } = await supabase
      .from("entradas")
      .select(`
        id,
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
          ahumador_asignado,
          fecha_envio,
          fecha_regreso,
          libras_enviadas,
          libras_regreso,
          merma_porcentaje
        )
      `)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw error;
    }

    return data || [];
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
    const process = normalizeProcess(entry?.procesos_humo);

    if (process?.estado === PROCESS_STATUS.inProgress) {
      return "En ahumado";
    }

    if (process?.estado === PROCESS_STATUS.finished) {
      return "Repesado";
    }

    if (process?.estado === PROCESS_STATUS.alert) {
      return "Alerta merma";
    }

    if (entry?.estado === ENTRY_STATUS.open) {
      return "Abierta";
    }

    if (entry?.estado === ENTRY_STATUS.closed) {
      return "Cerrada";
    }

    return "Sin estado";
  },

  getReadableError(error, fallback = "Ocurrio un error inesperado.") {
    return getErrorMessage(error, fallback);
  },
};
