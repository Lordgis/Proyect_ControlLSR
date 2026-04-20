import { useCallback, useEffect, useState } from "react";
import { Activity, Eye, Flame, Loader2, Package, Percent, UserRound, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { dataService } from "../services/dataService";

function formatDate(value) {
  return new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString("es-GT", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Dashboard({ session, userProfile }) {
  const [stats, setStats] = useState({
    totalLbsHoy: 0,
    totalBltHoy: 0,
    countHoy: 0,
    lotesEnHumo: 0,
    proveedoresActivos: 0,
    mermaPromedio: "0.0",
  });
  const [recentEntradas, setRecentEntradas] = useState([]);
  const [selectedLote, setSelectedLote] = useState(null);
  const [pesadasDetalle, setPesadasDetalle] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const [summary, history] = await Promise.all([
        dataService.getDashboardStats(),
        dataService.getHistorialReciente(8),
      ]);

      setStats(summary);
      setRecentEntradas(history);
      setError("");
    } catch (loadError) {
      setError(dataService.getReadableError(loadError, "No se pudo cargar el panel."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    const channel = supabase
      .channel("dashboard-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "entradas" }, loadDashboard)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "procesos_humo" },
        loadDashboard
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  async function openTraceability(entry) {
    setSelectedLote(entry);
    setLoadingDetalle(true);

    try {
      const details = await dataService.getDetallePesadas(entry.id);
      setPesadasDetalle(details);
    } catch (detailError) {
      setPesadasDetalle([]);
      setError(
        dataService.getReadableError(detailError, "No se pudo cargar el detalle del lote.")
      );
    } finally {
      setLoadingDetalle(false);
    }
  }

  if (loading) {
    return (
      <div style={styles.centered}>
        <Loader2 size={36} color="#38bdf8" className="spin" />
      </div>
    );
  }

  return (
    <section style={styles.page}>
      <header style={styles.hero}>
        <div>
          <p style={styles.eyebrow}>Resumen operativo</p>
          <h1 style={styles.title}>Control de acopio y produccion</h1>
          <p style={styles.subtitle}>
            Usuario actual: <strong>{userProfile?.nombre || session?.user?.email}</strong>
          </p>
        </div>
        <div style={styles.heroBadge}>
          <UserRound size={18} />
          {(userProfile?.rol || "trabajador").toUpperCase()}
        </div>
      </header>

      {error ? <div style={styles.error}>{error}</div> : null}

      <div style={styles.kpiGrid}>
        <MetricCard icon={<Package size={18} />} label="Libras recibidas hoy" value={stats.totalLbsHoy.toFixed(2)} />
        <MetricCard icon={<Activity size={18} />} label="Bultos procesados hoy" value={String(stats.totalBltHoy)} />
        <MetricCard icon={<Flame size={18} />} label="Procesos en humo" value={String(stats.lotesEnHumo)} />
        <MetricCard icon={<Percent size={18} />} label="Merma promedio" value={`${stats.mermaPromedio}%`} />
      </div>

      <div style={styles.contentGrid}>
        <article style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>Trazabilidad reciente</h2>
              <p style={styles.cardText}>Ultimos lotes registrados con su proceso real en Supabase.</p>
            </div>
          </div>

          <div style={styles.list}>
            {recentEntradas.length === 0 ? (
              <div style={styles.emptyState}>No hay movimientos recientes para mostrar.</div>
            ) : (
              recentEntradas.map((entry) => {
                const process = Array.isArray(entry.procesos_humo)
                  ? entry.procesos_humo[0]
                  : entry.procesos_humo;
                const stageLabel = dataService.getEntryStageLabel(entry);

                return (
                  <div key={entry.id} style={styles.row}>
                    <div>
                      <p style={styles.rowTitle}>{entry.proveedores?.nombre || "Sin proveedor"}</p>
                      <p style={styles.rowMeta}>
                        {formatDate(entry.fecha)} · {entry.total_libras} lbs · {entry.total_bultos} bultos
                      </p>
                    </div>

                    <div style={styles.rowActions}>
                      <span style={getStatusStyle(stageLabel)}>{stageLabel}</span>
                      {process?.merma_porcentaje ? (
                        <span style={styles.mermaChip}>{process.merma_porcentaje}%</span>
                      ) : null}
                      <button type="button" style={styles.actionButton} onClick={() => openTraceability(entry)}>
                        <Eye size={16} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>

        <article style={styles.card}>
          <h2 style={styles.cardTitle}>Salud del flujo</h2>
          <p style={styles.cardText}>
            El tablero ya diferencia el estado de la entrada (`abierta/cerrada`) del estado del proceso (`en_proceso/finalizado/alerta_merma`).
          </p>
          <div style={styles.flowList}>
            <div style={styles.flowItem}>1. Entrada registra el lote y deja inventario disponible.</div>
            <div style={styles.flowItem}>2. Ahumado crea un registro en `procesos_humo` con ahumador asignado.</div>
            <div style={styles.flowItem}>3. Repeso guarda regreso, piezas y merma porcentual.</div>
            <div style={styles.flowItem}>4. Dashboard resume trazabilidad y rendimiento real.</div>
          </div>
        </article>
      </div>

      {selectedLote ? (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h3 style={styles.modalTitle}>Detalle del lote</h3>
                <p style={styles.modalText}>
                  {selectedLote.proveedores?.nombre || "Proveedor no disponible"}
                </p>
              </div>
              <button type="button" style={styles.closeButton} onClick={() => setSelectedLote(null)}>
                <X size={18} />
              </button>
            </div>

            {loadingDetalle ? (
              <div style={styles.centered}>
                <Loader2 size={28} color="#38bdf8" className="spin" />
              </div>
            ) : (
              <>
                <div style={styles.modalSummary}>
                  <div>
                    <span style={styles.summaryLabel}>Entrada</span>
                    <strong>{selectedLote.total_libras} lbs</strong>
                  </div>
                  <div>
                    <span style={styles.summaryLabel}>Estado</span>
                    <strong>{dataService.getEntryStageLabel(selectedLote)}</strong>
                  </div>
                  <div>
                    <span style={styles.summaryLabel}>Fecha</span>
                    <strong>{formatDate(selectedLote.fecha)}</strong>
                  </div>
                </div>

                <div style={styles.modalList}>
                  {pesadasDetalle.length === 0 ? (
                    <div style={styles.emptyState}>No hay pesadas detalladas para este lote.</div>
                  ) : (
                    pesadasDetalle.map((detail, index) => (
                      <div key={detail.id} style={styles.modalRow}>
                        <div>
                          <p style={styles.rowTitle}>Pesada #{index + 1}</p>
                          <p style={styles.rowMeta}>{formatTime(detail.created_at)}</p>
                        </div>
                        <div style={styles.modalNumbers}>
                          <strong>{Number(detail.libras).toFixed(2)} lbs</strong>
                          <span>{detail.bultos} bultos</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function MetricCard({ icon, label, value }) {
  return (
    <div style={styles.metricCard}>
      <div style={styles.metricIcon}>{icon}</div>
      <span style={styles.metricLabel}>{label}</span>
      <strong style={styles.metricValue}>{value}</strong>
    </div>
  );
}

function getStatusStyle(status) {
  const base = { ...styles.statusChip };

  if (status === "Abierta") {
    return { ...base, color: "#7dd3fc", background: "rgba(56, 189, 248, 0.16)" };
  }

  if (status === "En ahumado") {
    return { ...base, color: "#fdba74", background: "rgba(249, 115, 22, 0.18)" };
  }

  if (status === "Repesado" || status === "Cerrada") {
    return { ...base, color: "#86efac", background: "rgba(34, 197, 94, 0.18)" };
  }

  if (status === "Alerta merma") {
    return { ...base, color: "#fca5a5", background: "rgba(239, 68, 68, 0.18)" };
  }

  return base;
}

const styles = {
  page: {
    display: "grid",
    gap: "24px",
    paddingBottom: "96px",
  },
  hero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    padding: "28px",
    borderRadius: "28px",
    background: "linear-gradient(145deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.92))",
    border: "1px solid rgba(56, 189, 248, 0.18)",
  },
  eyebrow: {
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#7dd3fc",
    fontSize: "0.8rem",
    fontWeight: 800,
  },
  title: {
    margin: "8px 0",
    fontSize: "clamp(1.8rem, 3vw, 2.8rem)",
    color: "#f8fafc",
  },
  subtitle: {
    color: "#cbd5e1",
    maxWidth: "640px",
  },
  heroBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 14px",
    borderRadius: "999px",
    background: "rgba(15, 23, 42, 0.64)",
    border: "1px solid rgba(148, 163, 184, 0.14)",
    fontWeight: 800,
  },
  error: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.32)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.24)",
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "16px",
  },
  metricCard: {
    display: "grid",
    gap: "10px",
    padding: "22px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.9)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  metricIcon: {
    width: "40px",
    height: "40px",
    display: "grid",
    placeItems: "center",
    borderRadius: "14px",
    background: "rgba(56, 189, 248, 0.12)",
    color: "#7dd3fc",
  },
  metricLabel: {
    color: "#94a3b8",
    fontSize: "0.88rem",
  },
  metricValue: {
    fontSize: "1.55rem",
    color: "#f8fafc",
  },
  contentGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.6fr) minmax(280px, 1fr)",
    gap: "16px",
  },
  card: {
    display: "grid",
    gap: "18px",
    padding: "24px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    margin: 0,
    color: "#f8fafc",
    fontSize: "1.1rem",
  },
  cardText: {
    color: "#94a3b8",
  },
  list: {
    display: "grid",
    gap: "12px",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.55)",
    border: "1px solid rgba(148, 163, 184, 0.08)",
  },
  rowTitle: {
    margin: 0,
    fontWeight: 700,
    color: "#f8fafc",
  },
  rowMeta: {
    marginTop: "6px",
    color: "#94a3b8",
    fontSize: "0.88rem",
  },
  rowActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  statusChip: {
    padding: "8px 10px",
    borderRadius: "999px",
    fontSize: "0.75rem",
    textTransform: "uppercase",
    fontWeight: 800,
    background: "rgba(148, 163, 184, 0.12)",
    color: "#cbd5e1",
  },
  mermaChip: {
    padding: "8px 10px",
    borderRadius: "999px",
    fontSize: "0.75rem",
    fontWeight: 800,
    background: "rgba(239, 68, 68, 0.14)",
    color: "#fca5a5",
  },
  actionButton: {
    width: "38px",
    height: "38px",
    border: "none",
    borderRadius: "12px",
    display: "grid",
    placeItems: "center",
    background: "rgba(56, 189, 248, 0.16)",
    color: "#7dd3fc",
    cursor: "pointer",
  },
  flowList: {
    display: "grid",
    gap: "10px",
  },
  flowItem: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(30, 41, 59, 0.55)",
    color: "#cbd5e1",
  },
  emptyState: {
    padding: "22px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
    textAlign: "center",
  },
  centered: {
    minHeight: "240px",
    display: "grid",
    placeItems: "center",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(2, 6, 23, 0.78)",
    display: "grid",
    placeItems: "center",
    padding: "16px",
    zIndex: 40,
  },
  modal: {
    width: "min(520px, 100%)",
    display: "grid",
    gap: "18px",
    padding: "24px",
    borderRadius: "28px",
    background: "#081221",
    border: "1px solid rgba(148, 163, 184, 0.14)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "flex-start",
  },
  modalTitle: {
    margin: 0,
    color: "#f8fafc",
  },
  modalText: {
    marginTop: "6px",
    color: "#94a3b8",
  },
  closeButton: {
    width: "38px",
    height: "38px",
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    border: "none",
    background: "rgba(30, 41, 59, 0.8)",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  modalSummary: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "12px",
  },
  summaryLabel: {
    display: "block",
    marginBottom: "6px",
    color: "#94a3b8",
    fontSize: "0.78rem",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  modalList: {
    display: "grid",
    gap: "10px",
  },
  modalRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "16px",
    borderRadius: "16px",
    background: "rgba(30, 41, 59, 0.48)",
  },
  modalNumbers: {
    display: "grid",
    justifyItems: "end",
    gap: "6px",
    color: "#cbd5e1",
  },
};
