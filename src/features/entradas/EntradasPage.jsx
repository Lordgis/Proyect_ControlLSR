import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Flame,
  Loader2,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  Weight,
} from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

const STORAGE_KEYS = {
  provider: "lsr.entrada.proveedor",
  weights: "lsr.entrada.pesadas",
};

const INITIAL_DISPATCH_FORM = {
  piezas_enviadas: "",
  ahumador_asignado: "Ahumador 1",
  operario_servicio: "",
};

function getStoredWeights() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.weights);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export default function EntradasPage({ user }) {
  const [proveedores, setProveedores] = useState([]);
  const [entradasDisponibles, setEntradasDisponibles] = useState([]);
  const [listaPesadas, setListaPesadas] = useState(getStoredWeights);
  const [form, setForm] = useState(() => ({
    proveedor_id: localStorage.getItem(STORAGE_KEYS.provider) || "",
    libras: "",
    bultos: "1",
  }));
  const [dispatchForm, setDispatchForm] = useState(INITIAL_DISPATCH_FORM);
  const [selectedEntryId, setSelectedEntryId] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loadingSave, setLoadingSave] = useState(false);
  const [loadingDispatch, setLoadingDispatch] = useState(false);
  const [loadingPage, setLoadingPage] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [warning, setWarning] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.provider, form.proveedor_id);
    localStorage.setItem(STORAGE_KEYS.weights, JSON.stringify(listaPesadas));
  }, [form.proveedor_id, listaPesadas]);

  const loadPageData = useCallback(async () => {
    try {
      const [providersData, entriesData] = await Promise.all([
        dataService.getProveedores(),
        dataService.getEntradasDisponibles(),
      ]);

      setProveedores(providersData);
      setEntradasDisponibles(entriesData);
    } catch (loadError) {
      setError(dataService.getReadableError(loadError, "No se pudo cargar la operacion de entradas."));
    } finally {
      setLoadingPage(false);
    }
  }, []);

  useEffect(() => {
    loadPageData();

    const channel = supabase
      .channel("entradas-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "entradas" }, loadPageData)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "procesos_humo" },
        loadPageData
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "proveedores" },
        loadPageData
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadPageData]);

  const totals = useMemo(
    () =>
      listaPesadas.reduce(
        (accumulator, item) => ({
          libras: accumulator.libras + Number(item.libras || 0),
          bultos: accumulator.bultos + Number(item.bultos || 0),
        }),
        { libras: 0, bultos: 0 }
      ),
    [listaPesadas]
  );

  const selectedEntry = useMemo(
    () => entradasDisponibles.find((entry) => entry.id === selectedEntryId) || null,
    [entradasDisponibles, selectedEntryId]
  );

  function resetMessages() {
    setError("");
    setSuccess("");
    setWarning("");
  }

  function resetEntryInputs() {
    setForm((current) => ({ ...current, libras: "", bultos: "1" }));
    setEditingId(null);
  }

  function handleAddWeight() {
    resetMessages();

    const libras = Number(form.libras);
    const bultos = Number(form.bultos || 1);

    if (!libras || libras <= 0) {
      setError("Ingresa un peso valido para registrar la pesada.");
      return;
    }

    if (bultos <= 0) {
      setError("El numero de bultos debe ser mayor que cero.");
      return;
    }

    if (editingId) {
      setListaPesadas((current) =>
        current.map((item) => (item.id === editingId ? { ...item, libras, bultos } : item))
      );
    } else {
      setListaPesadas((current) => [{ id: crypto.randomUUID(), libras, bultos }, ...current]);
    }

    resetEntryInputs();
  }

  function handleEdit(weight) {
    setEditingId(weight.id);
    setForm((current) => ({
      ...current,
      libras: String(weight.libras),
      bultos: String(weight.bultos),
    }));
    resetMessages();
  }

  function handleDelete(weightId) {
    setListaPesadas((current) => current.filter((item) => item.id !== weightId));
    if (editingId === weightId) {
      resetEntryInputs();
    }
  }

  async function finalizeEntry() {
    resetMessages();

    if (!user?.id) {
      setError("No hay una sesion valida para registrar el lote.");
      return;
    }

    if (!form.proveedor_id) {
      setError("Selecciona el proveedor del lote.");
      return;
    }

    if (listaPesadas.length === 0) {
      setError("Agrega al menos una pesada antes de cerrar la recepcion.");
      return;
    }

    setLoadingSave(true);

    try {
      await dataService.guardarEntradaCompleta({ proveedor_id: form.proveedor_id }, listaPesadas, user.id);

      localStorage.removeItem(STORAGE_KEYS.provider);
      localStorage.removeItem(STORAGE_KEYS.weights);
      setListaPesadas([]);
      setForm({ proveedor_id: "", libras: "", bultos: "1" });
      setSuccess("Lote registrado correctamente.");
      await loadPageData();
    } catch (saveError) {
      setError(dataService.getReadableError(saveError, "No se pudo guardar el lote."));
    } finally {
      setLoadingSave(false);
    }
  }

  async function handleDispatch() {
    resetMessages();

    if (!user?.id) {
      setError("No hay una sesion valida para despachar carretadas.");
      return;
    }

    if (!selectedEntry) {
      setError("Selecciona una entrada para enviar al ahumador.");
      return;
    }

    setLoadingDispatch(true);

    try {
      await dataService.enviarAAhumado(selectedEntry.id, user.id, dispatchForm);
      setSuccess("Carretada enviada correctamente al ahumador.");
      setDispatchForm(INITIAL_DISPATCH_FORM);
      setSelectedEntryId("");
      await loadPageData();
    } catch (dispatchError) {
      setError(dataService.getReadableError(dispatchError, "No se pudo registrar la carretada."));
    } finally {
      setLoadingDispatch(false);
    }
  }

  if (loadingPage) {
    return (
      <div style={styles.centered}>
        <Loader2 size={34} color="#38bdf8" className="spin" />
      </div>
    );
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Operacion integrada</p>
          <h1 style={styles.title}>Entradas y envio a ahumador</h1>
          <p style={styles.subtitle}>
            Desde esta pantalla puedes registrar el lote y tambien despachar las carretadas al ahumador.
          </p>
        </div>
        <div style={styles.summaryCard}>
          <Weight size={18} />
          <span>{totals.libras.toFixed(2)} lbs en captura</span>
        </div>
      </header>

      {error ? <div style={styles.error}>{error}</div> : null}
      {success ? <div style={styles.success}>{success}</div> : null}
      {warning ? <div style={styles.warning}>{warning}</div> : null}

      <div style={styles.grid}>
        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Registrar lote recibido</h2>

          <label style={styles.label}>Proveedor</label>
          <select
            style={styles.field}
            value={form.proveedor_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, proveedor_id: event.target.value }))
            }
          >
            <option value="">Selecciona un proveedor</option>
            {proveedores.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.nombre}
              </option>
            ))}
          </select>

          <div style={styles.row}>
            <div>
              <label style={styles.label}>Libras</label>
              <input
                type="number"
                min="0"
                step="0.01"
                style={styles.field}
                value={form.libras}
                onChange={(event) =>
                  setForm((current) => ({ ...current, libras: event.target.value }))
                }
                placeholder="0.00"
              />
            </div>
            <div>
              <label style={styles.label}>Bultos</label>
              <input
                type="number"
                min="1"
                step="1"
                style={styles.field}
                value={form.bultos}
                onChange={(event) =>
                  setForm((current) => ({ ...current, bultos: event.target.value }))
                }
                placeholder="1"
              />
            </div>
          </div>

          <button type="button" style={styles.primaryButton} onClick={handleAddWeight}>
            {editingId ? <Pencil size={18} /> : <Plus size={18} />}
            {editingId ? "Guardar cambios" : "Agregar pesada"}
          </button>

          <div style={styles.weightList}>
            {listaPesadas.length === 0 ? (
              <div style={styles.empty}>Todavia no has agregado pesadas a este lote.</div>
            ) : (
              listaPesadas.map((item) => (
                <div key={item.id} style={styles.weightItem}>
                  <div>
                    <p style={styles.weightValue}>{Number(item.libras).toFixed(2)} lbs</p>
                    <p style={styles.weightMeta}>{item.bultos} bultos</p>
                  </div>
                  <div style={styles.actions}>
                    <button type="button" style={styles.iconButton} onClick={() => handleEdit(item)}>
                      <Pencil size={16} />
                    </button>
                    <button type="button" style={styles.deleteButton} onClick={() => handleDelete(item.id)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={styles.totals}>
            <div>
              <span style={styles.totalLabel}>Libras totales</span>
              <strong>{totals.libras.toFixed(2)}</strong>
            </div>
            <div>
              <span style={styles.totalLabel}>Bultos totales</span>
              <strong>{totals.bultos}</strong>
            </div>
          </div>

          <button type="button" style={styles.finalButton} disabled={loadingSave} onClick={finalizeEntry}>
            {loadingSave ? <Loader2 size={18} className="spin" /> : <Save size={18} />}
            Guardar lote
          </button>
        </article>

        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Despachar carretada al ahumador</h2>

          <label style={styles.label}>Entrada disponible</label>
          <select
            style={styles.field}
            value={selectedEntryId}
            onChange={(event) => setSelectedEntryId(event.target.value)}
          >
            <option value="">Selecciona una entrada</option>
            {entradasDisponibles.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.proveedores?.nombre || "Proveedor"} - {entry.bultos_disponibles} bultos disponibles
              </option>
            ))}
          </select>

          {selectedEntry ? (
            <div style={styles.highlight}>
              <Flame size={18} />
              <div>
                <strong>{selectedEntry.proveedores?.nombre || "Proveedor"}</strong>
                <p style={styles.highlightText}>
                  Restan {selectedEntry.bultos_disponibles} bultos y {selectedEntry.libras_disponibles_calculadas.toFixed(2)} lbs
                </p>
              </div>
            </div>
          ) : (
            <div style={styles.empty}>Selecciona una entrada para preparar la carretada.</div>
          )}

          <div style={styles.row}>
            <div>
              <label style={styles.label}>Bultos a enviar</label>
              <input
                type="number"
                min="1"
                step="1"
                style={styles.field}
                value={dispatchForm.piezas_enviadas}
                onChange={(event) =>
                  setDispatchForm((current) => ({ ...current, piezas_enviadas: event.target.value }))
                }
                placeholder="Ej. 20"
              />
            </div>
            <div>
              <label style={styles.label}>Ahumador</label>
              <select
                style={styles.field}
                value={dispatchForm.ahumador_asignado}
                onChange={(event) =>
                  setDispatchForm((current) => ({ ...current, ahumador_asignado: event.target.value }))
                }
              >
                <option value="Ahumador 1">Ahumador 1</option>
                <option value="Ahumador 2">Ahumador 2</option>
              </select>
            </div>
          </div>

          <label style={styles.label}>Operario de servicio</label>
          <input
            style={styles.field}
            value={dispatchForm.operario_servicio}
            onChange={(event) =>
              setDispatchForm((current) => ({ ...current, operario_servicio: event.target.value }))
            }
            placeholder="Nombre de quien recibe la carretada"
          />

          <button type="button" style={styles.dispatchButton} disabled={loadingDispatch} onClick={handleDispatch}>
            {loadingDispatch ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
            Enviar carretada
          </button>

          <div style={styles.availableList}>
            {entradasDisponibles.length === 0 ? (
              <div style={styles.empty}>No hay entradas pendientes de envio al ahumador.</div>
            ) : (
              entradasDisponibles.map((entry) => (
                <div key={entry.id} style={styles.availableItem}>
                  <strong>{entry.proveedores?.nombre || "Proveedor"}</strong>
                  <span>
                    {entry.bultos_disponibles} bultos disponibles - {entry.libras_disponibles_calculadas.toFixed(2)} lbs
                  </span>
                </div>
              ))
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

const styles = {
  page: { display: "grid", gap: "20px", paddingBottom: "96px" },
  centered: { minHeight: "240px", display: "grid", placeItems: "center" },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "flex-start",
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#7dd3fc",
    textTransform: "uppercase",
    fontWeight: 800,
    letterSpacing: "0.08em",
    fontSize: "0.8rem",
  },
  title: { margin: "8px 0", color: "#f8fafc", fontSize: "clamp(1.8rem, 3vw, 2.5rem)" },
  subtitle: { color: "#94a3b8", maxWidth: "660px" },
  summaryCard: {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 16px",
    borderRadius: "16px",
    background: "rgba(15, 23, 42, 0.84)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
    color: "#cbd5e1",
    fontWeight: 700,
  },
  error: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.3)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.22)",
  },
  success: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(20, 83, 45, 0.3)",
    color: "#bbf7d0",
    border: "1px solid rgba(74, 222, 128, 0.24)",
  },
  warning: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(245, 158, 11, 0.18)",
    color: "#fde68a",
    border: "1px solid rgba(245, 158, 11, 0.22)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: "16px",
  },
  card: {
    display: "grid",
    gap: "16px",
    padding: "24px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  cardTitle: { margin: 0, color: "#f8fafc", fontSize: "1.1rem" },
  label: {
    display: "block",
    marginBottom: "8px",
    color: "#cbd5e1",
    fontWeight: 700,
    fontSize: "0.88rem",
  },
  field: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.56)",
    color: "#f8fafc",
    outline: "none",
  },
  row: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },
  primaryButton: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #0ea5e9, #22c55e)",
    color: "#03121f",
    fontWeight: 800,
    cursor: "pointer",
  },
  dispatchButton: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #f59e0b, #f97316)",
    color: "#1c0d02",
    fontWeight: 800,
    cursor: "pointer",
  },
  weightList: { display: "grid", gap: "12px", maxHeight: "280px", overflow: "auto" },
  weightItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.55)",
    border: "1px solid rgba(148, 163, 184, 0.08)",
  },
  weightValue: { margin: 0, color: "#f8fafc", fontWeight: 800 },
  weightMeta: { marginTop: "6px", color: "#94a3b8" },
  actions: { display: "flex", gap: "8px" },
  iconButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(56, 189, 248, 0.16)",
    color: "#7dd3fc",
    cursor: "pointer",
  },
  deleteButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(239, 68, 68, 0.16)",
    color: "#fca5a5",
    cursor: "pointer",
  },
  totals: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    padding: "14px 16px",
    borderRadius: "18px",
    background: "rgba(2, 6, 23, 0.45)",
  },
  totalLabel: { display: "block", marginBottom: "6px", color: "#94a3b8", fontSize: "0.8rem" },
  empty: {
    padding: "24px",
    borderRadius: "16px",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
    textAlign: "center",
  },
  finalButton: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "10px",
    padding: "16px 20px",
    borderRadius: "18px",
    border: "none",
    background: "#f8fafc",
    color: "#0f172a",
    fontWeight: 900,
    cursor: "pointer",
  },
  highlight: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "12px",
    alignItems: "center",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(249, 115, 22, 0.12)",
    border: "1px solid rgba(251, 146, 60, 0.18)",
    color: "#f8fafc",
  },
  highlightText: { marginTop: "4px", color: "#fdba74" },
  availableList: { display: "grid", gap: "10px" },
  availableItem: {
    display: "grid",
    gap: "4px",
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(30, 41, 59, 0.45)",
    color: "#cbd5e1",
  },
};
