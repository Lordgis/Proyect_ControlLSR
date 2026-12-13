import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ClipboardCheck, Loader2, PackageCheck, Scale, Save, Plus, Trash2, Pencil } from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

function formatDate(value) {
  if (!value) return "Sin fecha";
  return new Date(value).toLocaleString("es-GT", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function RepesoReportPage() {
  const [report, setReport] = useState({ completed: [], damaged: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [weights, setWeights] = useState({});
  const [lines, setLines] = useState({});
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState({});
  const [savingId, setSavingId] = useState("");

  const load = useCallback(async () => {
    try {
      setReport(await dataService.getReporteRecepciones());
      setError("");
    } catch (loadError) {
      setError(loadError.message || "No se pudo cargar el reporte de repeso.");
    } finally {
      setLoading(false);
    }
  }, []);

  async function saveRepeso(processId) {
    setSavingId(processId);
    try {
      const entries = lines[processId] || [];
      const totalWeight = entries.reduce((sum, line) => sum + Number(line.libras || 0), 0);
      const totalBundles = entries.reduce((sum, line) => sum + Number(line.bultos || 0), 0);
      if (!entries.length || entries.some((line) => Number(line.libras) <= 0 || Number(line.bultos) <= 0)) {
        setError("Completa libras y bultos en cada pesada antes de guardar.");
        return;
      }
      const result = await dataService.guardarRepeso(processId, totalWeight);
      setWeights((current) => ({ ...current, [processId]: String(totalWeight) }));
      setError("");
      await load();
      setError(`Repeso guardado: ${totalBundles} bultos, ${totalWeight.toFixed(2)} lb. ${result.status === "peso_superior" ? `El peso recibido supera la referencia estimada en ${Math.abs(result.mermaPorcentaje)}%. Verifica que las pesadas y el lote sean correctos.` : `Merma ${result.mermaPorcentaje}%. ${result.status === "aceptable" ? "Aceptable." : result.status === "advertencia" ? "Requiere atención." : "Excesiva, revisar."}`}`);
    } catch (saveError) {
      setError(saveError.message || "No se pudo guardar el repeso.");
    } finally {
      setSavingId("");
    }
  }

  function addLine(processId) {
    const draft = drafts[processId] || {};
    if (Number(draft.libras) <= 0 || Number(draft.bultos) <= 0) {
      setError("Indica libras y bultos válidos para agregar la pesada.");
      return;
    }
    setLines((current) => {
      const list = current[processId] || [];
      if (editing[processId] !== undefined) {
        return { ...current, [processId]: list.map((line, index) => index === editing[processId] ? { ...draft, libras: Number(draft.libras), bultos: Number(draft.bultos) } : line) };
      }
      return { ...current, [processId]: [...list, { libras: Number(draft.libras), bultos: Number(draft.bultos) }] };
    });
    setDrafts((current) => ({ ...current, [processId]: { libras: "", bultos: "1" } }));
    setEditing((current) => ({ ...current, [processId]: undefined }));
    setError("");
  }

  function getTotals(processId) {
    return (lines[processId] || []).reduce((totals, line) => ({
      libras: totals.libras + Number(line.libras || 0),
      bultos: totals.bultos + Number(line.bultos || 0),
    }), { libras: 0, bultos: 0 });
  }

  function getLiveMerma(item) {
    const totalLbs = Number(item.entradas?.total_libras || 0);
    const totalBundles = Number(item.entradas?.total_bultos || 0);
    const sentBundles = Number(item.piezas_enviadas || 0);
    const actualWeight = Number(weights[item.id] || 0);
    if (!totalLbs || !totalBundles || !actualWeight) return null;
    const referenceWeight = (totalLbs / totalBundles) * sentBundles;
    const percentage = Math.max(0, ((referenceWeight - actualWeight) / referenceWeight) * 100);
    return { referenceWeight, percentage, status: percentage < 0 ? "peso_superior" : percentage <= 10 ? "aceptable" : percentage <= 15 ? "advertencia" : "excesiva" };
  }

  useEffect(() => {
    load();
    const channel = supabase.channel("repeso-report-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "procesos_humo" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "recepciones_humo" }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  return <main style={s.page}>
    <header><p style={s.eyebrow}>Control de recepción</p><h1 style={s.title}>Repeso</h1><p style={s.muted}>Consulta las carretadas regresadas y revisa los incidentes de producto dañado.</p></header>
    {error && <p style={s.error}>{error}</p>}
    {loading ? <div style={s.loading}><Loader2 className="spin"/></div> : <>
      <section style={s.metrics}>
        <Metric icon={<ClipboardCheck size={19}/>} label="Carretadas recibidas" value={report.completed.length}/>
        <Metric icon={<PackageCheck size={19}/>} label="Bultos regresados" value={report.completed.reduce((sum, item) => sum + item.bultos_recibidos, 0)}/>
        <Metric icon={<AlertTriangle size={19}/>} label="Registros con daño" value={report.damaged.length}/>
      </section>
      <section style={s.card}>
        <h2 style={s.heading}>Carretadas recibidas</h2>
        {!report.completed.length ? <p style={s.muted}>Todavía no hay carretadas cerradas.</p> : <div style={s.list}>{report.completed.map((item) => <article key={item.id} style={s.row}>
          <div style={s.rowHead}><div><strong>{item.entradas?.proveedores?.nombre || "Proveedor"}</strong><p style={s.muted}>{item.ahumador_asignado} · Enviado {formatDate(item.fecha_envio)}</p></div><span style={s.badge}>{item.estado === "alerta_merma" ? "Cerrada con faltante/daño" : "Completa"}</span></div>
          <p style={s.text}>Regresaron {item.bultos_recibidos} de {item.piezas_enviadas} bultos · Recepción {formatDate(item.fecha_regreso)}</p>
          <div style={s.reweigh}>
            <div style={s.reweighHead}><Scale size={18}/><strong>Repeso del lote</strong></div>
            <p style={s.muted}>Lote {formatDate(item.entradas?.fecha)} · {item.entradas?.proveedores?.nombre || "Proveedor"}. Agrega cada pesada; los bultos pueden variar por cortes.</p>
            <div style={s.lineInputs}>
              <label style={s.weightLabel}>Libras<input style={s.weightInput} type="number" min="0.01" step="0.01" value={drafts[item.id]?.libras || ""} onChange={(e) => setDrafts((c) => ({ ...c, [item.id]: { ...(c[item.id] || { bultos: "1" }), libras: e.target.value } }))} placeholder="0.00"/></label>
              <label style={s.weightLabel}>Bultos<input style={s.weightInput} type="number" min="1" step="1" value={drafts[item.id]?.bultos ?? "1"} onChange={(e) => setDrafts((c) => ({ ...c, [item.id]: { ...(c[item.id] || { libras: "" }), bultos: e.target.value } }))}/></label>
              <button type="button" style={s.addLine} onClick={() => addLine(item.id)}>{editing[item.id] !== undefined ? <Pencil size={16}/> : <Plus size={16}/>} {editing[item.id] !== undefined ? "Actualizar" : "Agregar"}</button>
            </div>
            {(lines[item.id] || []).map((line, index) => <div key={`${item.id}-${index}`} style={s.weightLine}><span>Pesada {index + 1}</span><strong>{Number(line.libras).toFixed(2)} lb · {line.bultos} bultos</strong><div style={s.lineActions}><button type="button" onClick={() => { setDrafts((c) => ({ ...c, [item.id]: { ...line } })); setEditing((c) => ({ ...c, [item.id]: index })); }} aria-label="Editar pesada"><Pencil size={15}/></button><button type="button" onClick={() => setLines((c) => ({ ...c, [item.id]: c[item.id].filter((_, i) => i !== index) }))} aria-label="Eliminar pesada"><Trash2 size={15}/></button></div></div>)}
            {(() => { const totals = getTotals(item.id); const result = getLiveMerma({ ...item, libras_regreso: totals.libras }); return <><div style={s.totals}><span>Total repesado</span><strong>{totals.libras.toFixed(2)} lb · {totals.bultos} bultos</strong></div>{result && <div style={s[result.status] || s.advertencia}><strong>{result.status === "peso_superior" ? `Peso ${Math.abs(result.percentage).toFixed(2)}% arriba de referencia` : `Merma estimada: ${result.percentage.toFixed(2)}%`}</strong><span>Referencia de salida estimada: {result.referenceWeight.toFixed(2)} lb · Recibido: {totals.libras.toFixed(2)} lb</span><span>{result.status === "peso_superior" ? "Verifica la selección de lote y las pesadas." : result.status === "aceptable" ? "Aceptable (hasta 10%)." : result.status === "advertencia" ? "Poco habitual (más de 10% y hasta 15%)." : "Excesiva (más de 15%). Revise el lote."}</span></div>}</>; })()}
            {item.libras_regreso ? <p style={s.muted}>Último repeso guardado: {Number(item.libras_regreso).toFixed(2)} lb · Merma {Number(item.merma_porcentaje || 0).toFixed(2)}%</p> : null}
            <button type="button" style={s.saveWeight} disabled={savingId === item.id || !(lines[item.id] || []).length} onClick={() => saveRepeso(item.id)}>{savingId === item.id ? <Loader2 size={16} className="spin"/> : <Save size={16}/>} Confirmar repeso</button>
          </div>
          <div style={s.returnList}>{item.recepciones_humo.map((row) => <div key={row.id} style={row.estado === "danado" ? s.damage : s.returnItem}><span><strong>{row.bultos} bultos</strong> · {row.estado === "bueno" ? "Buen estado" : "Dañados"}</span><span>Trajo: {row.trabajador_nombre}</span>{row.estado === "danado" && <><span>Motivo: {row.motivo_danado}</span><span>Condición: {row.descripcion_estado}</span></>}</div>)}</div>
        </article>)}</div>}
      </section>
      <section style={s.card}>
        <h2 style={s.heading}>Reporte de bultos dañados</h2>
        {!report.damaged.length ? <p style={s.muted}>No hay daños reportados.</p> : <div style={s.list}>{report.damaged.map((row) => <article key={row.id} style={s.damage}>
          <strong>{row.bultos} bultos · {row.proceso.entradas?.proveedores?.nombre || "Proveedor"}</strong>
          <span>Motivo: {row.motivo_danado}</span><span>Cómo llegaron: {row.descripcion_estado}</span>
          <small>Trabajador: {row.trabajador_nombre} · {formatDate(row.created_at)} · Ahumador: {row.proceso.ahumador_asignado}</small>
        </article>)}</div>}
      </section>
    </>}
  </main>;
}

function Metric({ icon, label, value }) {
  return <article style={s.metric}><span style={s.metricIcon}>{icon}</span><span style={s.muted}>{label}</span><strong style={s.metricValue}>{value}</strong></article>;
}

const s = {
  page:{display:"grid",gap:20,paddingBottom:100,color:"#e2e8f0"}, eyebrow:{margin:0,color:"#7dd3fc",fontSize:".8rem",fontWeight:800,letterSpacing:".08em",textTransform:"uppercase"}, title:{margin:"8px 0",color:"#f8fafc",fontSize:"clamp(1.8rem,3vw,2.6rem)"}, muted:{margin:"6px 0 0",color:"#94a3b8"}, text:{margin:"12px 0",color:"#cbd5e1"}, error:{padding:14,borderRadius:14,background:"rgba(127,29,29,.3)",color:"#fecaca"}, loading:{minHeight:240,display:"grid",placeItems:"center"}, metrics:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:14}, metric:{display:"grid",gap:10,padding:20,borderRadius:20,background:"rgba(15,23,42,.88)",border:"1px solid rgba(148,163,184,.12)"}, metricIcon:{color:"#7dd3fc"}, metricValue:{color:"#f8fafc",fontSize:"1.5rem"}, card:{display:"grid",gap:16,padding:22,borderRadius:22,background:"rgba(15,23,42,.88)",border:"1px solid rgba(148,163,184,.12)"}, heading:{margin:0,color:"#f8fafc",fontSize:"1.1rem"}, list:{display:"grid",gap:12}, row:{padding:16,borderRadius:16,background:"rgba(30,41,59,.45)",border:"1px solid rgba(148,163,184,.1)"}, rowHead:{display:"flex",justifyContent:"space-between",alignItems:"start",gap:12,flexWrap:"wrap",color:"#f8fafc"}, badge:{padding:"6px 10px",borderRadius:999,background:"rgba(56,189,248,.14)",color:"#bae6fd",fontSize:".78rem"}, reweigh:{display:"grid",gap:10,padding:14,borderRadius:14,background:"rgba(2,6,23,.36)"}, reweighHead:{display:"flex",alignItems:"center",gap:8,color:"#bae6fd"}, lineInputs:{display:"grid",gridTemplateColumns:"minmax(100px,1fr) minmax(90px,.7fr) auto",alignItems:"end",gap:10}, weightLabel:{display:"grid",gap:6,color:"#cbd5e1"}, weightInput:{boxSizing:"border-box",width:"100%",padding:12,borderRadius:11,border:"1px solid rgba(148,163,184,.2)",background:"#07111f",color:"#f8fafc"}, addLine:{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,padding:12,border:0,borderRadius:11,background:"rgba(56,189,248,.16)",color:"#bae6fd",fontWeight:700,cursor:"pointer"}, weightLine:{display:"grid",gridTemplateColumns:"1fr 1.5fr auto",alignItems:"center",gap:8,padding:11,borderRadius:11,background:"rgba(30,41,59,.5)",color:"#cbd5e1"}, lineActions:{display:"flex",gap:5}, totals:{display:"flex",justifyContent:"space-between",gap:10,padding:12,borderRadius:11,background:"rgba(56,189,248,.08)",color:"#e0f2fe"}, acceptable:{display:"grid",gap:5,padding:12,borderRadius:12,background:"rgba(34,197,94,.16)",border:"1px solid rgba(34,197,94,.35)",color:"#bbf7d0"}, advertencia:{display:"grid",gap:5,padding:12,borderRadius:12,background:"rgba(234,179,8,.16)",border:"1px solid rgba(234,179,8,.35)",color:"#fef08a"}, excesiva:{display:"grid",gap:5,padding:12,borderRadius:12,background:"rgba(239,68,68,.17)",border:"1px solid rgba(239,68,68,.35)",color:"#fecaca"}, saveWeight:{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8,padding:12,border:0,borderRadius:12,background:"linear-gradient(135deg,#22c55e,#0ea5e9)",fontWeight:800,cursor:"pointer"}, returnList:{display:"grid",gap:8}, returnItem:{display:"grid",gap:4,padding:12,borderRadius:12,background:"rgba(2,6,23,.35)",color:"#cbd5e1"}, damage:{display:"grid",gap:6,padding:14,borderRadius:14,background:"rgba(127,29,29,.2)",border:"1px solid rgba(248,113,113,.2)",color:"#fecaca"}
};
