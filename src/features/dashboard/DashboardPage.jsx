import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarRange,
  Eye,
  Filter,
  Flame,
  Loader2,
  Package,
  Percent,
  Rows3,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

const PERIOD_OPTIONS = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mes" },
  { value: "year", label: "Ano" },
];

function pad(value) {
  return String(value).padStart(2, "0");
}

function toLocalDateString(value) {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  return new Date(value).toLocaleString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCompact(value) {
  return Number(value || 0).toLocaleString("es-GT", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function getPeriodBounds(period) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (period === "day") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  if (period === "week") {
    const weekday = (now.getDay() + 6) % 7;
    start.setDate(now.getDate() - weekday);
    start.setHours(0, 0, 0, 0);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
  }

  if (period === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  }

  if (period === "year") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(11, 31);
    end.setHours(23, 59, 59, 999);
  }

  return {
    startDate: toLocalDateString(start),
    endDate: toLocalDateString(end),
    label: `${formatDate(start)} - ${formatDate(end)}`,
    start,
    end,
  };
}

function getEntryDate(entry) {
  if (entry?.created_at) {
    return new Date(entry.created_at);
  }

  return new Date(`${entry?.fecha}T00:00:00`);
}

function getClosedProcesses(entries) {
  return entries.flatMap((entry) =>
    (entry.procesos_humo || []).filter((process) =>
      ["finalizado", "alerta_merma"].includes(process.estado) &&
      process.merma_porcentaje !== null &&
      process.merma_porcentaje !== undefined
    )
  );
}

function getTimelineBuckets(period, bounds) {
  if (period === "day") {
    return [
      { key: "0", label: "00-03" },
      { key: "1", label: "04-07" },
      { key: "2", label: "08-11" },
      { key: "3", label: "12-15" },
      { key: "4", label: "16-19" },
      { key: "5", label: "20-23" },
    ];
  }

  if (period === "week") {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(bounds.start);
      date.setDate(bounds.start.getDate() + index);
      return {
        key: toLocalDateString(date),
        label: date.toLocaleDateString("es-GT", {
          weekday: "short",
          day: "2-digit",
        }),
      };
    });
  }

  if (period === "month") {
    const rows = [];
    const cursor = new Date(bounds.start);
    let weekIndex = 0;

    while (cursor <= bounds.end) {
      rows.push({
        key: String(weekIndex),
        label: `Sem ${weekIndex + 1}`,
      });
      cursor.setDate(cursor.getDate() + 7);
      weekIndex += 1;
    }

    return rows;
  }

  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(bounds.start.getFullYear(), index, 1);
    return {
      key: String(index),
      label: date.toLocaleDateString("es-GT", { month: "short" }),
    };
  });
}

function getTimelineKey(entry, period, bounds) {
  const entryDate = getEntryDate(entry);

  if (period === "day") {
    return String(Math.floor(entryDate.getHours() / 4));
  }

  if (period === "week") {
    return toLocalDateString(entryDate);
  }

  if (period === "month") {
    const diffDays = Math.floor((entryDate - bounds.start) / 86400000);
    return String(Math.max(Math.floor(diffDays / 7), 0));
  }

  return String(entryDate.getMonth());
}

function buildTimelineRows(entries, period, bounds) {
  const buckets = getTimelineBuckets(period, bounds).map((bucket) => ({
    ...bucket,
    libras: 0,
    bultos: 0,
    lotes: 0,
  }));

  const bucketsMap = buckets.reduce((accumulator, bucket) => {
    accumulator[bucket.key] = bucket;
    return accumulator;
  }, {});

  entries.forEach((entry) => {
    const key = getTimelineKey(entry, period, bounds);
    const target = bucketsMap[key];

    if (!target) {
      return;
    }

    target.libras += Number(entry.total_libras || 0);
    target.bultos += Number(entry.total_bultos || 0);
    target.lotes += 1;
  });

  return buckets;
}

function buildProviderRows(entries) {
  const grouped = entries.reduce((accumulator, entry) => {
    const name = entry.proveedores?.nombre || "Sin proveedor";

    if (!accumulator[name]) {
      accumulator[name] = {
        label: name,
        libras: 0,
        bultos: 0,
        lotes: 0,
      };
    }

    accumulator[name].libras += Number(entry.total_libras || 0);
    accumulator[name].bultos += Number(entry.total_bultos || 0);
    accumulator[name].lotes += 1;
    return accumulator;
  }, {});

  return Object.values(grouped).sort((left, right) => right.libras - left.libras);
}

function buildClassificationRows(entries) {
  const grouped = entries.reduce((accumulator, entry) => {
    const label = dataService.getEntryStageLabel(entry);

    if (!accumulator[label]) {
      accumulator[label] = {
        label,
        libras: 0,
        bultos: 0,
        lotes: 0,
      };
    }

    accumulator[label].libras += Number(entry.total_libras || 0);
    accumulator[label].bultos += Number(entry.total_bultos || 0);
    accumulator[label].lotes += 1;
    return accumulator;
  }, {});

  return Object.values(grouped).sort((left, right) => right.libras - left.libras);
}

function getBarWidth(value, maxValue) {
  if (!maxValue) {
    return "0%";
  }

  return `${Math.max((value / maxValue) * 100, 6)}%`;
}

export default function DashboardPage({ session, userProfile }) {
  const [period, setPeriod] = useState("week");
  const [providerFilter, setProviderFilter] = useState("all");
  const [classificationFilter, setClassificationFilter] = useState("all");
  const [entries, setEntries] = useState([]);
  const [recentEntries, setRecentEntries] = useState([]);
  const [providers, setProviders] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [pesadasDetalle, setPesadasDetalle] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [error, setError] = useState("");

  const periodBounds = useMemo(() => getPeriodBounds(period), [period]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);

    try {
      const [periodEntries, history, providersData] = await Promise.all([
        dataService.getDashboardEntries({
          startDate: periodBounds.startDate,
          endDate: periodBounds.endDate,
        }),
        dataService.getHistorialReciente(8),
        dataService.getProveedores(true),
      ]);

      setEntries(periodEntries);
      setRecentEntries(history);
      setProviders(providersData);
      setError("");
    } catch (loadError) {
      setError(dataService.getReadableError(loadError, "No se pudo cargar el panel."));
    } finally {
      setLoading(false);
    }
  }, [periodBounds.endDate, periodBounds.startDate]);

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

  const classificationOptions = useMemo(() => {
    const labels = [...new Set(entries.map((entry) => dataService.getEntryStageLabel(entry)))];
    return labels.sort();
  }, [entries]);

  useEffect(() => {
    if (
      providerFilter !== "all" &&
      !providers.some((provider) => String(provider.id) === providerFilter)
    ) {
      setProviderFilter("all");
    }
  }, [providerFilter, providers]);

  useEffect(() => {
    if (
      classificationFilter !== "all" &&
      !classificationOptions.includes(classificationFilter)
    ) {
      setClassificationFilter("all");
    }
  }, [classificationFilter, classificationOptions]);

  const filteredEntries = useMemo(
    () =>
      entries.filter((entry) => {
        const providerMatches =
          providerFilter === "all" || String(entry.proveedor_id) === providerFilter;
        const classificationMatches =
          classificationFilter === "all" ||
          dataService.getEntryStageLabel(entry) === classificationFilter;

        return providerMatches && classificationMatches;
      }),
    [classificationFilter, entries, providerFilter]
  );

  const stats = useMemo(() => {
    const closedProcesses = getClosedProcesses(filteredEntries);
    const mermaPromedio = closedProcesses.length
      ? (
          closedProcesses.reduce(
            (total, process) => total + Number(process.merma_porcentaje || 0),
            0
          ) / closedProcesses.length
        ).toFixed(1)
      : "0.0";

    return {
      totalLibras: filteredEntries.reduce(
        (total, entry) => total + Number(entry.total_libras || 0),
        0
      ),
      totalBultos: filteredEntries.reduce(
        (total, entry) => total + Number(entry.total_bultos || 0),
        0
      ),
      totalLotes: filteredEntries.length,
      proveedoresConMovimiento: new Set(filteredEntries.map((entry) => entry.proveedor_id)).size,
      lotesEnHumo: filteredEntries.filter(
        (entry) => dataService.getEntryStageLabel(entry) === "En ahumado"
      ).length,
      mermaPromedio,
    };
  }, [filteredEntries]);

  const providerRows = useMemo(() => buildProviderRows(filteredEntries), [filteredEntries]);
  const classificationRows = useMemo(
    () => buildClassificationRows(filteredEntries),
    [filteredEntries]
  );
  const timelineRows = useMemo(
    () => buildTimelineRows(filteredEntries, period, periodBounds),
    [filteredEntries, period, periodBounds]
  );

  const timelineMax = Math.max(...timelineRows.map((row) => row.libras), 0);
  const providerMax = Math.max(...providerRows.map((row) => row.libras), 0);
  const classificationMax = Math.max(...classificationRows.map((row) => row.libras), 0);

  async function openTraceability(entry) {
    setSelectedEntry(entry);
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
          <p style={styles.eyebrow}>Dashboard analitico</p>
          <h1 style={styles.title}>Vision por periodo, proveedor y clasificacion</h1>
          <p style={styles.subtitle}>
            Usuario actual: <strong>{userProfile?.nombre || session?.user?.email}</strong>
          </p>
          <p style={styles.rangeText}>Periodo analizado: {periodBounds.label}</p>
        </div>

        <div style={styles.heroRight}>
          <div style={styles.heroBadge}>
            <UserRound size={18} />
            {(userProfile?.rol || "trabajador").toUpperCase()}
          </div>
          <div style={styles.filterInfo}>
            La clasificacion usada en este panel es la clasificacion operativa del lote.
          </div>
        </div>
      </header>

      {error ? <div style={styles.error}>{error}</div> : null}

      <section style={styles.filtersCard}>
        <div style={styles.filtersHeader}>
          <div style={styles.filtersTitle}>
            <Filter size={18} />
            <strong>Filtros del panel</strong>
          </div>
          <div style={styles.periodButtons}>
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPeriod(option.value)}
                style={{
                  ...styles.periodButton,
                  ...(period === option.value ? styles.periodButtonActive : null),
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div style={styles.filtersGrid}>
          <div>
            <label style={styles.label}>Proveedor</label>
            <select
              value={providerFilter}
              onChange={(event) => setProviderFilter(event.target.value)}
              style={styles.field}
            >
              <option value="all">Todos los proveedores</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.label}>Clasificacion operativa</label>
            <select
              value={classificationFilter}
              onChange={(event) => setClassificationFilter(event.target.value)}
              style={styles.field}
            >
              <option value="all">Todas las clasificaciones</option>
              {classificationOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.filterSummary}>
            <CalendarRange size={18} />
            <div>
              <span style={styles.summaryLabel}>Ventana activa</span>
              <strong>{periodBounds.label}</strong>
            </div>
          </div>
        </div>
      </section>

      <div style={styles.kpiGrid}>
        <MetricCard
          icon={<Package size={18} />}
          label="Libras del periodo"
          value={formatCompact(stats.totalLibras)}
        />
        <MetricCard
          icon={<Activity size={18} />}
          label="Bultos del periodo"
          value={formatCompact(stats.totalBultos)}
        />
        <MetricCard
          icon={<Rows3 size={18} />}
          label="Lotes analizados"
          value={String(stats.totalLotes)}
        />
        <MetricCard
          icon={<Truck size={18} />}
          label="Proveedores con movimiento"
          value={String(stats.proveedoresConMovimiento)}
        />
        <MetricCard
          icon={<Flame size={18} />}
          label="Lotes en humo"
          value={String(stats.lotesEnHumo)}
        />
        <MetricCard
          icon={<Percent size={18} />}
          label="Merma promedio"
          value={`${stats.mermaPromedio}%`}
        />
      </div>

      <div style={styles.analyticsGrid}>
        <article style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>Comportamiento del periodo</h2>
              <p style={styles.cardText}>
                El panel cambia la agrupacion temporal segun el rango seleccionado.
              </p>
            </div>
          </div>

          {timelineRows.every((row) => row.lotes === 0) ? (
            <div style={styles.emptyState}>No hay datos en el periodo para construir la tendencia.</div>
          ) : (
            <div style={styles.barList}>
              {timelineRows.map((row) => (
                <div key={row.key} style={styles.barRow}>
                  <div style={styles.barMeta}>
                    <strong>{row.label}</strong>
                    <span>
                      {formatCompact(row.libras)} lbs | {row.lotes} lotes
                    </span>
                  </div>
                  <div style={styles.barTrack}>
                    <div
                      style={{
                        ...styles.barFill,
                        width: getBarWidth(row.libras, timelineMax),
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.cardTitle}>Por clasificacion</h2>
              <p style={styles.cardText}>
                Desglose por etapa operativa del lote dentro del periodo filtrado.
              </p>
            </div>
          </div>

          {classificationRows.length === 0 ? (
            <div style={styles.emptyState}>No hay clasificaciones para mostrar en este filtro.</div>
          ) : (
            <div style={styles.barList}>
              {classificationRows.map((row) => (
                <BreakdownRow
                  key={row.label}
                  row={row}
                  maxValue={classificationMax}
                  accent="#f59e0b"
                />
              ))}
            </div>
          )}
        </article>
      </div>

      <article style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.cardTitle}>Por proveedor</h2>
            <p style={styles.cardText}>
              Compara rapidamente volumen, bultos y cantidad de lotes por proveedor.
            </p>
          </div>
        </div>

        {providerRows.length === 0 ? (
          <div style={styles.emptyState}>No hay movimientos para los filtros actuales.</div>
        ) : (
          <div style={styles.barList}>
            {providerRows.map((row) => (
              <BreakdownRow
                key={row.label}
                row={row}
                maxValue={providerMax}
                accent="#38bdf8"
              />
            ))}
          </div>
        )}
      </article>

      <article style={styles.card}>
        <div style={styles.cardHeader}>
          <div>
            <h2 style={styles.cardTitle}>Trazabilidad reciente</h2>
            <p style={styles.cardText}>Consulta lotes recientes y abre el detalle de sus carretadas.</p>
          </div>
        </div>

        <div style={styles.list}>
          {recentEntries.length === 0 ? (
            <div style={styles.emptyState}>No hay movimientos recientes para mostrar.</div>
          ) : (
            recentEntries.map((entry) => {
              const stageLabel = dataService.getEntryStageLabel(entry);

              return (
                <div key={entry.id} style={styles.row}>
                  <div>
                    <p style={styles.rowTitle}>{entry.proveedores?.nombre || "Sin proveedor"}</p>
                    <p style={styles.rowMeta}>
                      {formatDate(entry.fecha)} | {entry.total_libras} lbs | {entry.total_bultos} bultos
                    </p>
                  </div>

                  <div style={styles.rowActions}>
                    <span style={getStatusStyle(stageLabel)}>{stageLabel}</span>
                    <button
                      type="button"
                      style={styles.actionButton}
                      onClick={() => openTraceability(entry)}
                    >
                      <Eye size={16} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </article>

      {selectedEntry ? (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h3 style={styles.modalTitle}>Detalle del lote</h3>
                <p style={styles.modalText}>
                  {selectedEntry.proveedores?.nombre || "Proveedor no disponible"}
                </p>
              </div>
              <button type="button" style={styles.closeButton} onClick={() => setSelectedEntry(null)}>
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
                    <strong>{selectedEntry.total_libras} lbs</strong>
                  </div>
                  <div>
                    <span style={styles.summaryLabel}>Estado</span>
                    <strong>{dataService.getEntryStageLabel(selectedEntry)}</strong>
                  </div>
                  <div>
                    <span style={styles.summaryLabel}>Fecha</span>
                    <strong>{formatDate(selectedEntry.fecha)}</strong>
                  </div>
                </div>

                <div style={styles.section}>
                  <h4 style={styles.sectionTitle}>Pesadas de entrada</h4>
                  <div style={styles.modalList}>
                    {pesadasDetalle.length === 0 ? (
                      <div style={styles.emptyState}>No hay pesadas detalladas para este lote.</div>
                    ) : (
                      pesadasDetalle.map((detail, index) => (
                        <div key={detail.id} style={styles.modalRow}>
                          <div>
                            <p style={styles.rowTitle}>Pesada #{index + 1}</p>
                            <p style={styles.rowMeta}>{formatDateTime(detail.created_at)}</p>
                          </div>
                          <div style={styles.modalNumbers}>
                            <strong>{Number(detail.libras).toFixed(2)} lbs</strong>
                            <span>{detail.bultos} bultos</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div style={styles.section}>
                  <h4 style={styles.sectionTitle}>Carretadas del lote</h4>
                  <div style={styles.modalList}>
                    {selectedEntry.procesos_humo?.length ? (
                      selectedEntry.procesos_humo.map((process, index) => (
                        <div key={process.id} style={styles.modalRow}>
                          <div>
                            <p style={styles.rowTitle}>Carretada #{index + 1}</p>
                            <p style={styles.rowMeta}>
                              {process.piezas_enviadas} bultos enviados
                            </p>
                            <p style={styles.processMeta}>
                              {process.ahumador_asignado} | envio {formatDateTime(process.fecha_envio)}
                            </p>
                            <p style={styles.processMeta}>Despacho: {process.despachador}</p>
                            {process.operario_servicio ? (
                              <p style={styles.processMeta}>Trajo la carretada: {process.operario_servicio}</p>
                            ) : null}
                            {process.fecha_regreso ? (
                              <p style={styles.processMeta}>
                                Regreso: {formatDateTime(process.fecha_regreso)} por {process.receptor}
                              </p>
                            ) : null}
                          </div>
                          <div style={styles.modalNumbers}>
                            <strong>{process.estado}</strong>
                            <span>
                              {process.fecha_regreso
                                ? `${process.piezas_regreso || 0} bultos recibidos`
                                : "Pendiente de regreso"}
                            </span>
                            <span>
                              {process.merma_porcentaje
                                ? `${process.merma_porcentaje}% merma`
                                : "Sin cierre"}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={styles.emptyState}>Este lote todavia no tiene carretadas registradas.</div>
                    )}
                  </div>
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

function BreakdownRow({ row, maxValue, accent }) {
  return (
    <div style={styles.barRow}>
      <div style={styles.barMeta}>
        <strong>{row.label}</strong>
        <span>
          {formatCompact(row.libras)} lbs | {row.bultos} bultos | {row.lotes} lotes
        </span>
      </div>
      <div style={styles.barTrack}>
        <div
          style={{
            ...styles.barFill,
            width: getBarWidth(row.libras, maxValue),
            background: accent,
          }}
        />
      </div>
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
  page: { display: "grid", gap: "24px", paddingBottom: "96px" },
  hero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    padding: "28px",
    borderRadius: "28px",
    background: "linear-gradient(145deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.92))",
    border: "1px solid rgba(56, 189, 248, 0.18)",
    flexWrap: "wrap",
  },
  heroRight: {
    display: "grid",
    gap: "10px",
    justifyItems: "end",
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
  subtitle: { color: "#cbd5e1", maxWidth: "640px" },
  rangeText: {
    marginTop: "10px",
    color: "#bae6fd",
    fontSize: "0.92rem",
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
  filterInfo: {
    maxWidth: "320px",
    padding: "10px 12px",
    borderRadius: "14px",
    background: "rgba(245, 158, 11, 0.16)",
    border: "1px solid rgba(245, 158, 11, 0.22)",
    color: "#fde68a",
    fontSize: "0.82rem",
  },
  error: {
    padding: "14px 16px",
    borderRadius: "16px",
    background: "rgba(127, 29, 29, 0.32)",
    color: "#fecaca",
    border: "1px solid rgba(248, 113, 113, 0.24)",
  },
  filtersCard: {
    display: "grid",
    gap: "16px",
    padding: "24px",
    borderRadius: "24px",
    background: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.12)",
  },
  filtersHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "center",
    flexWrap: "wrap",
  },
  filtersTitle: {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    color: "#f8fafc",
  },
  periodButtons: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },
  periodButton: {
    padding: "10px 14px",
    borderRadius: "14px",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(2, 6, 23, 0.4)",
    color: "#cbd5e1",
    cursor: "pointer",
    fontWeight: 700,
  },
  periodButtonActive: {
    background: "linear-gradient(135deg, rgba(56, 189, 248, 0.22), rgba(34, 197, 94, 0.14))",
    color: "#f8fafc",
    border: "1px solid rgba(56, 189, 248, 0.26)",
  },
  filtersGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "14px",
    alignItems: "end",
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
  filterSummary: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "12px",
    alignItems: "center",
    padding: "14px 16px",
    borderRadius: "18px",
    background: "rgba(2, 6, 23, 0.45)",
    color: "#e2e8f0",
  },
  summaryLabel: {
    display: "block",
    marginBottom: "6px",
    color: "#94a3b8",
    fontSize: "0.78rem",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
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
  metricLabel: { color: "#94a3b8", fontSize: "0.88rem" },
  metricValue: { fontSize: "1.55rem", color: "#f8fafc" },
  analyticsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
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
    gap: "16px",
  },
  cardTitle: { margin: 0, color: "#f8fafc", fontSize: "1.1rem" },
  cardText: { color: "#94a3b8" },
  barList: { display: "grid", gap: "12px" },
  barRow: {
    display: "grid",
    gap: "10px",
    padding: "14px 16px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.48)",
  },
  barMeta: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
    color: "#cbd5e1",
  },
  barTrack: {
    width: "100%",
    height: "10px",
    borderRadius: "999px",
    background: "rgba(148, 163, 184, 0.12)",
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: "999px",
    background: "linear-gradient(135deg, #38bdf8, #22c55e)",
  },
  emptyState: {
    padding: "22px",
    borderRadius: "18px",
    background: "rgba(30, 41, 59, 0.35)",
    color: "#94a3b8",
    textAlign: "center",
  },
  list: { display: "grid", gap: "12px" },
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
  rowTitle: { margin: 0, fontWeight: 700, color: "#f8fafc" },
  rowMeta: { marginTop: "6px", color: "#94a3b8", fontSize: "0.88rem" },
  processMeta: { marginTop: "4px", color: "#cbd5e1", fontSize: "0.8rem" },
  rowActions: { display: "flex", alignItems: "center", gap: "8px" },
  statusChip: {
    padding: "8px 10px",
    borderRadius: "999px",
    fontSize: "0.75rem",
    textTransform: "uppercase",
    fontWeight: 800,
    background: "rgba(148, 163, 184, 0.12)",
    color: "#cbd5e1",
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
  centered: { minHeight: "240px", display: "grid", placeItems: "center" },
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
    width: "min(760px, 100%)",
    maxHeight: "90vh",
    overflow: "auto",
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
  modalTitle: { margin: 0, color: "#f8fafc" },
  modalText: { marginTop: "6px", color: "#94a3b8" },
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
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "12px",
  },
  section: { display: "grid", gap: "10px" },
  sectionTitle: { margin: 0, color: "#f8fafc", fontSize: "1rem" },
  modalList: { display: "grid", gap: "10px" },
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
