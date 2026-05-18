import { useCallback, useEffect, useMemo, useState } from "react";
import { Flame, Loader2, Send, UserCog, Warehouse } from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

function formatDate(value) {
  return new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const INITIAL_FORM = {
  piezas_enviadas: "",
  ahumador_asignado: "Ahumador 1",
  operario_servicio: "",
};

export default function AhumadoPage({ session }) {
  const [lotesPendientes, setLotesPendientes] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadEntries = useCallback(async () => {
    try {
      const entries = await dataService.getEntradasDisponibles();
      setLotesPendientes(entries);
      setFeedback({ type: "", text: "" });
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudieron cargar los lotes disponibles."),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();

    const channel = supabase
      .channel("ahumado-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "entradas" }, loadEntries)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "procesos_humo" },
        loadEntries
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadEntries]);

  const selectedAvailability = useMemo(() => {
    if (!selectedEntry) {
      return null;
    }

    return dataService.getEntryAvailability(selectedEntry);
  }, [selectedEntry]);

  async function handleSend() {
    if (!session?.user?.id) {
      setFeedback({ type: "error", text: "La sesion no es valida para enviar carretadas." });
      return;
    }

    if (!selectedEntry) {
      setFeedback({ type: "error", text: "Selecciona una entrada para crear la carretada." });
      return;
    }

    setSending(true);

    try {
      await dataService.enviarAAhumado(selectedEntry.id, session.user.id, form);
      setFeedback({
        type: "success",
        text: "Carretada registrada correctamente en el proceso de humo.",
      });
      setSelectedEntry(null);
      setForm(INITIAL_FORM);
      await loadEntries();
    } catch (error) {
      setFeedback({
        type: "error",
        text: dataService.getReadableError(error, "No se pudo registrar la carretada."),
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <section style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Paso 2</p>
          <h1 style={styles.title}>Carretadas a humo</h1>
          <p style={styles.subtitle}>
            Cada envio ahora se registra como una carretada independiente, con bultos, proveedor y ahumador.
          </p>
        </div>
        <div style={styles.summary}>
          <Warehouse size={18} />
          {lotesPendientes.length} entradas con bultos disponibles
        </div>
      </header>

      {feedback.text ? (
        <div style={feedback.type === "error" ? styles.error : styles.success}>{feedback.text}</div>
      ) : null}

      <div style={styles.grid}>
        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Entradas abiertas</h2>

          {loading ? (
            <div style={styles.centered}>
              <Loader2 size={32} color="#38bdf8" className="spin" />
            </div>
          ) : lotesPendientes.length === 0 ? (
            <div style={styles.empty}>No hay entradas con bultos disponibles para enviar.</div>
          ) : (
            <div style={styles.list}>
              {lotesPendientes.map((entry) => {
                const availability = dataService.getEntryAvailability(entry);

                return (
                  <button
                    key={entry.id}
                    type="button"
                    style={{
                      ...styles.selectButton,
                      ...(selectedEntry?.id === entry.id ? styles.selectButtonActive : null),
                    }}
                    onClick={() => {
                      setSelectedEntry(entry);
                      setForm(INITIAL_FORM);
                      setFeedback({ type: "", text: "" });
                    }}
                  >
                    <div>
                      <p style={styles.rowTitle}>{entry.proveedores?.nombre || "Proveedor no disponible"}</p>
                      <p style={styles.rowMeta}>
                        {availability.remainingPieces} bultos disponibles | {availability.remainingLbs.toFixed(2)} lbs |{" "}
                        {formatDate(entry.fecha)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </article>

        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Nueva carretada</h2>

          {!selectedEntry || !selectedAvailability ? (
            <div style={styles.empty}>Selecciona una entrada para preparar la carretada.</div>
          ) : (
            <div style={styles.form}>
              <div style={styles.highlight}>
                <Flame size={18} />
                <div>
                  <strong>{selectedEntry.proveedores?.nombre || "Proveedor"}</strong>
                  <p style={styles.highlightText}>
                    Restan {selectedAvailability.remainingPieces} bultos y {selectedAvailability.remainingLbs.toFixed(2)} lbs
                  </p>
                </div>
              </div>

              <label style={styles.label}>Bultos a enviar en esta carretada</label>
              <input
                type="number"
                min="1"
                max={selectedAvailability.remainingPieces}
                step="1"
                style={styles.field}
                value={form.piezas_enviadas}
                onChange={(event) =>
                  setForm((current) => ({ ...current, piezas_enviadas: event.target.value }))
                }
                placeholder="Ej. 20"
              />

              <label style={styles.label}>Ahumador asignado</label>
              <select
                style={styles.field}
                value={form.ahumador_asignado}
                onChange={(event) =>
                  setForm((current) => ({ ...current, ahumador_asignado: event.target.value }))
                }
              >
                <option value="Ahumador 1">Ahumador 1</option>
                <option value="Ahumador 2">Ahumador 2</option>
              </select>

              <label style={styles.label}>Operario de servicio</label>
              <div style={styles.inputWrap}>
                <UserCog size={18} color="#94a3b8" />
                <input
                  style={styles.input}
                  value={form.operario_servicio}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, operario_servicio: event.target.value }))
                  }
                  placeholder="Nombre de quien recibe la carretada"
                />
              </div>

              <button type="button" style={styles.button} disabled={sending} onClick={handleSend}>
                {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                Registrar carretada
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
    color: "#fdba74",
    textTransform: "uppercase",
    fontWeight: 800,
    letterSpacing: "0.08em",
    fontSize: "0.8rem",
  },
  title: { margin: "8px 0", color: "#f8fafc", fontSize: "clamp(1.8rem, 3vw, 2.5rem)" },
  subtitle: { color: "#94a3b8", maxWidth: "680px" },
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
    border: "1px solid rgba(251, 146, 60, 0.34)",
    background: "rgba(124, 45, 18, 0.24)",
  },
  rowTitle: { margin: 0, color: "#f8fafc", fontWeight: 800 },
  rowMeta: { marginTop: "6px", color: "#94a3b8" },
  form: { display: "grid", gap: "14px" },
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
  label: { color: "#cbd5e1", fontWeight: 700 },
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
  inputWrap: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "10px",
    alignItems: "center",
    padding: "0 14px",
    borderRadius: "16px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.56)",
  },
  input: {
    width: "100%",
    padding: "14px 0",
    border: "none",
    background: "transparent",
    color: "#f8fafc",
    outline: "none",
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    padding: "14px 16px",
    borderRadius: "16px",
    border: "none",
    background: "linear-gradient(135deg, #f59e0b, #f97316)",
    color: "#1c0d02",
    fontWeight: 800,
    cursor: "pointer",
  },
};
