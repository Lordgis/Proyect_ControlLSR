import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, Pencil, Plus, Save, Trash2, Weight } from "lucide-react";
import { dataService } from "../services/dataService";

const STORAGE_KEYS = {
  provider: "lsr.entrada.proveedor",
  weights: "lsr.entrada.pesadas",
};

function getStoredWeights() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.weights);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export default function Entradas({ user }) {
  const [proveedores, setProveedores] = useState([]);
  const [listaPesadas, setListaPesadas] = useState(getStoredWeights);
  const [form, setForm] = useState(() => ({
    proveedor_id: localStorage.getItem(STORAGE_KEYS.provider) || "",
    libras: "",
    bultos: "1",
  }));
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.provider, form.proveedor_id);
    localStorage.setItem(STORAGE_KEYS.weights, JSON.stringify(listaPesadas));
  }, [form.proveedor_id, listaPesadas]);

  useEffect(() => {
    async function loadProviders() {
      try {
        const data = await dataService.getProveedores();
        setProveedores(data);
      } catch (loadError) {
        setError(dataService.getReadableError(loadError, "No se pudieron cargar los proveedores."));
      } finally {
        setLoadingProviders(false);
      }
    }

    loadProviders();
  }, []);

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

  function resetTransientMessages() {
    setError("");
    setSuccess("");
  }

  function resetEntryInputs() {
    setForm((current) => ({ ...current, libras: "", bultos: "1" }));
    setEditingId(null);
  }

  function handleAddWeight() {
    resetTransientMessages();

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
        current.map((item) =>
          item.id === editingId ? { ...item, libras, bultos } : item
        )
      );
    } else {
      setListaPesadas((current) => [
        { id: crypto.randomUUID(), libras, bultos },
        ...current,
      ]);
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
    resetTransientMessages();
  }

  function handleDelete(weightId) {
    setListaPesadas((current) => current.filter((item) => item.id !== weightId));

    if (editingId === weightId) {
      resetEntryInputs();
    }
  }

  async function finalizeEntry() {
    resetTransientMessages();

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

    setLoading(true);

    try {
      await dataService.guardarEntradaCompleta(
        { proveedor_id: form.proveedor_id },
        listaPesadas,
        user.id
      );

      localStorage.removeItem(STORAGE_KEYS.provider);
      localStorage.removeItem(STORAGE_KEYS.weights);
      setListaPesadas([]);
      setForm({ proveedor_id: "", libras: "", bultos: "1" });
      setSuccess("Lote registrado correctamente. Ya esta disponible para ahumado.");
    } catch (saveError) {
      setError(dataService.getReadableError(saveError, "No se pudo guardar el lote."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Paso 1</p>
          <h1 style={styles.title}>Registro de entradas</h1>
          <p style={styles.subtitle}>
            Captura las pesadas del lote y deja el producto listo para proceso.
          </p>
        </div>
        <div style={styles.summaryCard}>
          <Weight size={18} />
          <span>{totals.libras.toFixed(2)} lbs acumuladas</span>
        </div>
      </header>

      {error ? <div style={styles.error}>{error}</div> : null}
      {success ? <div style={styles.success}>{success}</div> : null}

      <div style={styles.grid}>
        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Datos del lote</h2>

          <label style={styles.label}>Proveedor</label>
          <select
            style={styles.field}
            value={form.proveedor_id}
            onChange={(event) =>
              setForm((current) => ({ ...current, proveedor_id: event.target.value }))
            }
            disabled={loadingProviders}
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
        </article>

        <article style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.cardTitle}>Pesadas del lote</h2>
            <span style={styles.counter}>{listaPesadas.length} registros</span>
          </div>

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
        </article>
      </div>

      <button type="button" style={styles.finalButton} disabled={loading} onClick={finalizeEntry}>
        {loading ? <Loader2 size={18} className="spin" /> : <Save size={18} />}
        Cerrar recepcion y crear lote
      </button>
    </section>
  );
}

const styles = {
  page: {
    display: "grid",
    gap: "20px",
    paddingBottom: "96px",
  },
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
  title: {
    margin: "8px 0",
    color: "#f8fafc",
    fontSize: "clamp(1.8rem, 3vw, 2.5rem)",
  },
  subtitle: {
    color: "#94a3b8",
    maxWidth: "620px",
  },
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
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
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
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },
  cardTitle: {
    margin: 0,
    color: "#f8fafc",
    fontSize: "1.1rem",
  },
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
  counter: {
    padding: "8px 10px",
    borderRadius: "999px",
    background: "rgba(56, 189, 248, 0.12)",
    color: "#7dd3fc",
    fontSize: "0.75rem",
    fontWeight: 800,
  },
  weightList: {
    display: "grid",
    gap: "12px",
    maxHeight: "420px",
    overflow: "auto",
  },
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
  weightValue: {
    margin: 0,
    color: "#f8fafc",
    fontWeight: 800,
  },
  weightMeta: {
    marginTop: "6px",
    color: "#94a3b8",
  },
  actions: {
    display: "flex",
    gap: "8px",
  },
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
  totalLabel: {
    display: "block",
    marginBottom: "6px",
    color: "#94a3b8",
    fontSize: "0.8rem",
  },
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
};
