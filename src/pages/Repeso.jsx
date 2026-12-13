import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Loader2,
  Plus,
  Scale,
  Trash2,
} from "lucide-react";
import { dataService } from "../services/dataService";
// ...existing code...

async function getUsersMap(userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (ids.length === 0) {
    return {};
  }

  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nombre, rol")  // Removido 'email' para evitar error de columna inexistente
    .in("id", ids);

  if (error) {
    throw error;
  }

  return (data || []).reduce((accumulator, user) => {
    accumulator[user.id] = user;
    return accumulator;
  }, {});
}

// ...existing code...
function formatDateTime(value) {
  return new Date(value).toLocaleString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createReceptionRow() {
  return {
    id: crypto.randomUUID(),
    libras: "",
    bultos: "1",
  };
}

export default function Repeso({ session }) {
  const [carretadas, setCarretadas] = useState([]);
  const [selectedProcess, setSelectedProcess] = useState(null);
  const [filasRecepcion, setFilasRecepcion] = useState([createReceptionRow()]);
  const [regresaronTodos, setRegresaronTodos] = useState(true);
  const [motivoFaltante, setMotivoFaltante] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    loadCarretadas();
  }, []);

  async function loadCarretadas() {
    try {
      const data = await dataService.getLotesEnHumo();
      setCarretadas(data);
      setFeedback({ type: "", text: "" });
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudieron cargar las carretadas en humo."),
      });
    } finally {
      setLoading(false);
    }
  }

  const totalLibras = useMemo(
    () => filasRecepcion.reduce((total, row) => total + Number.parseFloat(row.libras || 0), 0),
    [filasRecepcion]
  );

  const totalBultos = useMemo(
    () => filasRecepcion.reduce((total, row) => total + Number.parseInt(row.bultos || 0, 10), 0),
    [filasRecepcion]
  );

  const mermaCalculada = useMemo(() => {
    if (!selectedProcess) {
      return 0;
    }

    return dataService.getMermaPercentage(selectedProcess.libras_enviadas, totalLibras);
  }, [selectedProcess, totalLibras]);

  function selectProcess(process) {
    setSelectedProcess(process);
    setFilasRecepcion([createReceptionRow()]);
    setRegresaronTodos(true);
    setMotivoFaltante("");
    setFeedback({ type: "", text: "" });
  }

  function updateRow(id, field, value) {
    setFilasRecepcion((current) =>
      current.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  function addRow() {
    setFilasRecepcion((current) => [...current, createReceptionRow()]);
  }

  function removeRow(id) {
    setFilasRecepcion((current) =>
      current.length === 1 ? current : current.filter((row) => row.id !== id)
    );
  }

  async function handleSave() {
    if (!selectedProcess) {
      setFeedback({ type: "error", text: "Selecciona una carretada para registrar su regreso." });
      return;
    }

    const validRows = filasRecepcion.filter(
      (row) => Number(row.libras) > 0 && Number(row.bultos) > 0
    );

    if (validRows.length === 0) {
      setFeedback({ type: "error", text: "Debes registrar al menos una linea de recepcion valida." });
      return;
    }

    if (!regresaronTodos && !motivoFaltante.trim()) {
      setFeedback({
        type: "error",
        text: "Debes indicar por que no regresaron todos los quesos del humo.",
      });
      return;
    }

    setSaving(true);

    try {
      const result = await dataService.guardarRecepcionHumo(selectedProcess.id, selectedProcess.entrada_id, {
        libras_regreso: totalLibras,
        piezas_regreso: totalBultos,
        usuario_recibe_id: session?.user?.id || null,
        regresaron_todos: regresaronTodos,
        motivo_faltante: motivoFaltante,
      });

      setFeedback({
        type: "success",
        text:
          result.piezasExtra > 0
            ? `Recepcion guardada. Regresaron ${result.piezasExtra} bultos adicionales por corte.`
            : `Recepcion guardada. Merma calculada: ${result.mermaCalculada}%.`,
      });
      setSelectedProcess(null);
      setFilasRecepcion([createReceptionRow()]);
      setRegresaronTodos(true);
      setMotivoFaltante("");
      await loadCarretadas();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo guardar la recepcion del humo."),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Recepcion de humo</p>
          <h1 style={styles.title}>Recepcion y repeso</h1>
          <p style={styles.subtitle}>
            Registra cuanto regreso de cada carretada. Si se cortaron quesos pueden volver mas bultos; si faltaron, debes declarar el motivo.
          </p>
        </div>
        <div style={styles.summary}>
          <Scale size={18} />
          {carretadas.length} carretadas pendientes
        </div>
      </header>

      {feedback.text ? (
        <div style={feedback.type === "error" ? styles.error : styles.success}>{feedback.text}</div>
      ) : null}

      <div style={styles.grid}>
        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Carretadas enviadas</h2>

          {loading ? (
            <div style={styles.centered}>
              <Loader2 size={32} color="#38bdf8" className="spin" />
            </div>
          ) : carretadas.length === 0 ? (
            <div style={styles.empty}>No hay carretadas pendientes de recepcion.</div>
          ) : (
            <div style={styles.list}>
              {carretadas.map((process) => (
                <button
                  key={process.id}
                  type="button"
                  onClick={() => selectProcess(process)}
                  style={{
                    ...styles.selectButton,
                    ...(selectedProcess?.id === process.id ? styles.selectButtonActive : null),
                  }}
                >
                  <div>
                    <p style={styles.rowTitle}>
                      {process.entradas?.proveedores?.nombre || "Proveedor no disponible"}
                    </p>
                    <p style={styles.rowMeta}>
                      {process.piezas_enviadas} bultos - {Number(process.libras_enviadas).toFixed(2)} lbs
                    </p>
                    <p style={styles.processMeta}>
                      {process.ahumador_asignado} - {formatDateTime(process.fecha_envio)}
                    </p>
                    <p style={styles.processMeta}>Despacho: {process.despachador}</p>
                  </div>
                  <CheckCircle2 size={18} opacity={selectedProcess?.id === process.id ? 1 : 0.25} />
                </button>
              ))}
            </div>
          )}
        </article>

        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Declaracion de regreso</h2>

          {!selectedProcess ? (
            <div style={styles.empty}>Selecciona una carretada para registrar cuanto regreso.</div>
          ) : (
            <div style={styles.form}>
              <div style={styles.summaryGrid}>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Proveedor</span>
                  <strong>{selectedProcess.entradas?.proveedores?.nombre || "No disponible"}</strong>
                </div>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Ahumador</span>
                  <strong>{selectedProcess.ahumador_asignado}</strong>
                </div>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Recibio en humo</span>
                  <strong>{selectedProcess.operario_servicio || "No indicado"}</strong>
                </div>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Bultos enviados</span>
                  <strong>{selectedProcess.piezas_enviadas}</strong>
                </div>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Libras enviadas</span>
                  <strong>{Number(selectedProcess.libras_enviadas).toFixed(2)} lbs</strong>
                </div>
              </div>

              <div style={styles.toggleRow}>
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={regresaronTodos}
                    onChange={(event) => setRegresaronTodos(event.target.checked)}
                  />
                  Regresaron todos los quesos del humo
                </label>
              </div>

              <div style={styles.lineList}>
                {filasRecepcion.map((row, index) => (
                  <div key={row.id} style={styles.lineRow}>
                    <span style={styles.lineLabel}>Linea #{index + 1}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.libras}
                      onChange={(event) => updateRow(row.id, "libras", event.target.value)}
                      style={styles.input}
                      placeholder="Libras"
                    />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={row.bultos}
                      onChange={(event) => updateRow(row.id, "bultos", event.target.value)}
                      style={styles.input}
                      placeholder="Bultos"
                    />
                    <button type="button" style={styles.iconButton} onClick={() => removeRow(row.id)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <button type="button" style={styles.secondaryButton} onClick={addRow}>
                <Plus size={16} />
                Agregar linea
              </button>

              {!regresaronTodos ? (
                <div style={styles.warningBox}>
                  <AlertTriangle size={18} />
                  <div style={styles.warningContent}>
                    <strong>Motivo de faltante</strong>
                    <textarea
                      value={motivoFaltante}
                      onChange={(event) => setMotivoFaltante(event.target.value)}
                      style={styles.textarea}
                      placeholder="Explica por que no regreso toda la carretada."
                    />
                  </div>
                </div>
              ) : null}

              <div style={styles.preview}>
                <div style={styles.previewIcon}>
                  {!regresaronTodos || mermaCalculada >= 10 ? (
                    <AlertTriangle size={18} />
                  ) : (
                    <Calculator size={18} />
                  )}
                </div>
                <div>
                  <span style={styles.summaryLabel}>Resumen recibido</span>
                  <strong style={styles.previewValue}>
                    {totalLibras.toFixed(2)} lbs - {totalBultos} bultos - {mermaCalculada}% merma
                  </strong>
                </div>
              </div>

              <button type="button" style={styles.primaryButton} disabled={saving} onClick={handleSave}>
                {saving ? <Loader2 size={18} className="spin" /> : <Scale size={18} />}
                Guardar recepcion
              </button>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

const styles = {
  page: { display: "grid", gap: "20px", paddingBottom: "96px" },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#86efac",
    textTransform: "uppercase",
    fontWeight: 800,
    letterSpacing: "0.08em",
    fontSize: "0.8rem",
  },
  title: { margin: "8px 0", color: "#f8fafc", fontSize: "clamp(1.8rem, 3vw, 2.5rem)" },
  subtitle: { color: "#94a3b8", maxWidth: "760px" },
  summary: {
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
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.3)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.22)",
  },
  success: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(20, 83, 45, 0.3)",
    color: "#bbf7d0",
    border: "1px solid rgba(74, 222, 128, 0.24)",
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
  centered: { minHeight: "220px", display: "grid", placeItems: "center" },
  empty: {
    padding: "28px",
    borderRadius: "18px",
    textAlign: "center",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
  },
  list: { display: "grid", gap: "12px" },
  selectButton: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "18px",
    border: "1px solid rgba(148, 163, 184, 0.1)",
    background: "rgba(30, 41, 59, 0.55)",
    color: "#e2e8f0",
    textAlign: "left",
    cursor: "pointer",
  },
  selectButtonActive: {
    border: "1px solid rgba(74, 222, 128, 0.34)",
    background: "rgba(20, 83, 45, 0.28)",
  },
  rowTitle: { margin: 0, color: "#f8fafc", fontWeight: 800 },
  rowMeta: { marginTop: "6px", color: "#94a3b8" },
  processMeta: { marginTop: "4px", color: "#cbd5e1", fontSize: "0.82rem" },
  form: { display: "grid", gap: "16px" },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },
  summaryItem: {
    padding: "14px 16px",
    borderRadius: "18px",
    background: "rgba(2, 6, 23, 0.48)",
    color: "#e2e8f0",
  },
  summaryLabel: {
    display: "block",
    marginBottom: "6px",
    color: "#94a3b8",
    fontSize: "0.8rem",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  toggleRow: { display: "flex", alignItems: "center" },
  checkboxLabel: {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    color: "#cbd5e1",
    fontWeight: 700,
  },
  lineList: { display: "grid", gap: "10px" },
  lineRow: {
    display: "grid",
    gridTemplateColumns: "90px 1fr 1fr auto",
    gap: "10px",
    alignItems: "center",
  },
  lineLabel: { color: "#cbd5e1", fontWeight: 700 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.56)",
    color: "#f8fafc",
    outline: "none",
  },
  iconButton: {
    width: "42px",
    height: "42px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(239, 68, 68, 0.16)",
    color: "#fca5a5",
    cursor: "pointer",
  },
  secondaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 16px",
    borderRadius: "16px",
    border: "1px solid rgba(56, 189, 248, 0.22)",
    background: "rgba(56, 189, 248, 0.08)",
    color: "#7dd3fc",
    fontWeight: 800,
    cursor: "pointer",
  },
  warningBox: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "12px",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(239, 68, 68, 0.12)",
    border: "1px solid rgba(248, 113, 113, 0.22)",
    color: "#fecaca",
    alignItems: "start",
  },
  warningContent: { display: "grid", gap: "10px" },
  textarea: {
    width: "100%",
    minHeight: "88px",
    boxSizing: "border-box",
    padding: "12px 14px",
    borderRadius: "14px",
    border: "1px solid rgba(248, 113, 113, 0.22)",
    background: "rgba(2, 6, 23, 0.4)",
    color: "#f8fafc",
    outline: "none",
    resize: "vertical",
  },
  preview: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "12px",
    alignItems: "center",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(34, 197, 94, 0.12)",
    border: "1px solid rgba(74, 222, 128, 0.18)",
  },
  previewIcon: {
    width: "42px",
    height: "42px",
    display: "grid",
    placeItems: "center",
    borderRadius: "14px",
    background: "rgba(34, 197, 94, 0.16)",
    color: "#86efac",
  },
  previewValue: { color: "#86efac", fontSize: "1.1rem" },
  primaryButton: {
    display: "inline-flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "8px",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #22c55e, #0ea5e9)",
    color: "#03121f",
    fontWeight: 800,
    cursor: "pointer",
  },
};
