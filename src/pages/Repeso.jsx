import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calculator, CheckCircle2, Loader2, Scale } from "lucide-react";
import { dataService } from "../services/dataService";

function formatDate(value) {
  return new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Repeso({ session }) {
  const [lotesEnHumo, setLotesEnHumo] = useState([]);
  const [selectedProcess, setSelectedProcess] = useState(null);
  const [pesoSalida, setPesoSalida] = useState("");
  const [piezasRegreso, setPiezasRegreso] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    loadSmokeLots();
  }, []);

  async function loadSmokeLots() {
    try {
      const entries = await dataService.getLotesEnHumo();
      setLotesEnHumo(entries);
      setFeedback({ type: "", text: "" });
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudieron cargar los lotes en ahumado."),
      });
    } finally {
      setLoading(false);
    }
  }

  const mermaCalculada = useMemo(() => {
    if (!selectedProcess || !pesoSalida) {
      return 0;
    }

    return dataService.getMermaPercentage(selectedProcess.libras_enviadas, pesoSalida);
  }, [pesoSalida, selectedProcess]);

  async function handleSave() {
    if (!selectedProcess) {
      setFeedback({ type: "error", text: "Selecciona un proceso para registrar el repeso." });
      return;
    }

    if (!pesoSalida) {
      setFeedback({ type: "error", text: "Ingresa las libras de regreso." });
      return;
    }

    setSaving(true);

    try {
      const result = await dataService.guardarRepeso(selectedProcess.id, selectedProcess.entrada_id, {
        libras_regreso: pesoSalida,
        piezas_regreso: piezasRegreso || selectedProcess.piezas_enviadas,
        usuario_recibe_id: session?.user?.id || null,
        alertaMerma: false,
      });

      setFeedback({
        type: "success",
        text: `Repeso guardado. Merma calculada: ${result.mermaCalculada}%`,
      });
      setSelectedProcess(null);
      setPesoSalida("");
      setPiezasRegreso("");
      await loadSmokeLots();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo guardar el repeso."),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Paso 3</p>
          <h1 style={styles.title}>Repeso y cierre</h1>
          <p style={styles.subtitle}>
            Esta pantalla ahora guarda sobre `procesos_humo` usando `libras_regreso`, `piezas_regreso` y `merma_porcentaje`.
          </p>
        </div>
        <div style={styles.summary}>
          <Scale size={18} />
          {lotesEnHumo.length} procesos activos
        </div>
      </header>

      {feedback.text ? (
        <div style={feedback.type === "error" ? styles.error : styles.success}>{feedback.text}</div>
      ) : null}

      <div style={styles.grid}>
        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Procesos en humo</h2>

          {loading ? (
            <div style={styles.centered}>
              <Loader2 size={32} color="#38bdf8" className="spin" />
            </div>
          ) : lotesEnHumo.length === 0 ? (
            <div style={styles.empty}>No hay procesos de humo pendientes de repeso.</div>
          ) : (
            <div style={styles.list}>
              {lotesEnHumo.map((process) => (
                <button
                  key={process.id}
                  type="button"
                  onClick={() => {
                    setSelectedProcess(process);
                    setPesoSalida("");
                    setPiezasRegreso(String(process.piezas_enviadas || ""));
                    setFeedback({ type: "", text: "" });
                  }}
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
                      {Number(process.libras_enviadas).toFixed(2)} lbs enviadas · {process.piezas_enviadas} piezas ·{" "}
                      {formatDate(process.fecha_envio)}
                    </p>
                  </div>
                  <CheckCircle2 size={18} opacity={selectedProcess?.id === process.id ? 1 : 0.25} />
                </button>
              ))}
            </div>
          )}
        </article>

        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Captura de regreso</h2>

          {!selectedProcess ? (
            <div style={styles.empty}>Selecciona un proceso para continuar.</div>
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
                  <span style={styles.summaryLabel}>Peso enviado</span>
                  <strong>{Number(selectedProcess.libras_enviadas).toFixed(2)} lbs</strong>
                </div>
                <div style={styles.summaryItem}>
                  <span style={styles.summaryLabel}>Piezas enviadas</span>
                  <strong>{selectedProcess.piezas_enviadas}</strong>
                </div>
              </div>

              <label style={styles.label}>Libras de regreso</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={pesoSalida}
                onChange={(event) => setPesoSalida(event.target.value)}
                style={styles.input}
                placeholder="0.00"
              />

              <label style={styles.label}>Piezas de regreso</label>
              <input
                type="number"
                min="0"
                step="1"
                value={piezasRegreso}
                onChange={(event) => setPiezasRegreso(event.target.value)}
                style={styles.input}
                placeholder="0"
              />

              <div style={styles.preview}>
                <div style={styles.previewIcon}>
                  {mermaCalculada >= 10 ? <AlertTriangle size={18} /> : <Calculator size={18} />}
                </div>
                <div>
                  <span style={styles.summaryLabel}>Merma estimada</span>
                  <strong style={styles.previewValue}>{mermaCalculada}%</strong>
                </div>
              </div>

              <button type="button" style={styles.primaryButton} disabled={saving} onClick={handleSave}>
                {saving ? <Loader2 size={18} className="spin" /> : <Scale size={18} />}
                Finalizar proceso
              </button>
            </div>
          )}
        </article>
      </div>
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
  title: {
    margin: "8px 0",
    color: "#f8fafc",
    fontSize: "clamp(1.8rem, 3vw, 2.5rem)",
  },
  subtitle: {
    color: "#94a3b8",
    maxWidth: "680px",
  },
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
  cardTitle: {
    margin: 0,
    color: "#f8fafc",
    fontSize: "1.1rem",
  },
  centered: {
    minHeight: "220px",
    display: "grid",
    placeItems: "center",
  },
  empty: {
    padding: "28px",
    borderRadius: "18px",
    textAlign: "center",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
  },
  list: {
    display: "grid",
    gap: "12px",
  },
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
  rowTitle: {
    margin: 0,
    color: "#f8fafc",
    fontWeight: 800,
  },
  rowMeta: {
    marginTop: "6px",
    color: "#94a3b8",
  },
  form: {
    display: "grid",
    gap: "16px",
  },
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
  label: {
    color: "#cbd5e1",
    fontWeight: 700,
  },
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
  previewValue: {
    color: "#86efac",
    fontSize: "1.2rem",
  },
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
