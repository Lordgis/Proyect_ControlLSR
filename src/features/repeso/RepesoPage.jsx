import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, PackageCheck } from "lucide-react";
import { supabase } from "../../shared/lib/supabaseClient";
import { dataService } from "../../shared/services/dataService";

const emptyForm = { bultos: "", trabajador_nombre: "", estado: "bueno", motivo_danado: "", descripcion_estado: "", declarar_faltante: false };

export default function RepesoPage({ session }) {
  const [processes, setProcesses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    try { setProcesses(await dataService.getLotesEnHumo()); }
    catch (error) { setFeedback({ type: "error", text: error.message || "No se pudieron cargar las carretadas." }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    const channel = supabase.channel("recepciones-humo-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "procesos_humo" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "recepciones_humo" }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  async function saveReturn(event) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const result = await dataService.guardarRecepcionHumo(selected.id, selected.entrada_id, {
        ...form,
        usuario_recibe_id: session?.user?.id,
      });
      setFeedback({ type: "success", text: result.finalizado ? `Recepción completa. Faltan ${result.piezasPendientes} bultos.` : `Regreso guardado. Aún faltan ${result.piezasPendientes} bultos por recibir.` });
      setSelected(null);
      setForm(emptyForm);
      await load();
    } catch (error) { setFeedback({ type: "error", text: error.message || "No se pudo guardar el regreso." }); }
    finally { setSaving(false); }
  }

  return <section style={s.page}>
    <header><p style={s.eyebrow}>Control de bultos</p><h1 style={s.title}>Recepción de ahumado</h1><p style={s.muted}>Registra cada regreso por separado. La carretada puede volver en varias entregas.</p></header>
    {feedback.text && <div style={feedback.type === "error" ? s.error : s.success}>{feedback.text}</div>}
    <div style={s.grid}>
      <article style={s.card}><h2 style={s.heading}>Pendientes de recibir</h2>
        {loading ? <Loader2 className="spin" /> : processes.length === 0 ? <p style={s.muted}>No hay carretadas pendientes.</p> : processes.map((item) => <button key={item.id} style={{ ...s.pick, ...(selected?.id === item.id ? s.active : {}) }} onClick={() => { setSelected(item); setForm(emptyForm); }}>
          <strong>{item.entradas?.proveedores?.nombre || "Proveedor"}</strong><span>{item.bultos_recibidos} de {item.piezas_enviadas} bultos recibidos</span><span>Faltan por regresar: {item.bultos_pendientes}</span><small>Despachó: {item.despachador} · {item.ahumador_asignado}</small>
          {item.recepciones_humo?.map((row) => <small key={row.id}>{row.bultos} bultos · {row.estado === "bueno" ? "Buen estado" : `Dañados: ${row.motivo_danado}`} · Trajo: {row.trabajador_nombre}</small>)}
        </button>)}
      </article>
      <article style={s.card}><h2 style={s.heading}>Registrar regreso</h2>{!selected ? <p style={s.muted}>Selecciona una carretada.</p> : <form style={s.form} onSubmit={saveReturn}>
        <p style={s.callout}><PackageCheck size={18}/> Bultos pendientes: <strong>{selected.bultos_pendientes}</strong></p>
        <label>Bultos que regresaron<input required min="1" step="1" max={selected.piezas_enviadas} type="number" value={form.bultos} onChange={(e) => setForm({ ...form, bultos: e.target.value })} style={s.input}/></label>
        <label>Quién los trajo<input required value={form.trabajador_nombre} onChange={(e) => setForm({ ...form, trabajador_nombre: e.target.value })} placeholder="Nombre del trabajador" style={s.input}/></label>
        <label>Estado al recibir<select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} style={s.input}><option value="bueno">Buen estado</option><option value="danado">Dañado</option></select></label>
        {form.estado === "danado" && <div style={s.damage}><AlertTriangle size={18}/><label>Por qué llegó dañado<input required value={form.motivo_danado} onChange={(e) => setForm({ ...form, motivo_danado: e.target.value })} placeholder="Motivo" style={s.input}/></label><label>Cómo llegó<textarea required value={form.descripcion_estado} onChange={(e) => setForm({ ...form, descripcion_estado: e.target.value })} placeholder="Describe el estado de los bultos" style={s.input}/></label></div>}
        <label style={s.check}><input type="checkbox" checked={form.declarar_faltante} onChange={(e) => setForm({ ...form, declarar_faltante: e.target.checked })}/> Cerrar carretada declarando que el resto no regresará</label>
        <button disabled={saving} style={s.submit}>{saving ? <Loader2 className="spin" size={18}/> : <CheckCircle2 size={18}/>} Guardar regreso</button>
      </form>}</article>
    </div>
  </section>;
}

const s = {
  page:{display:"grid",gap:20,paddingBottom:96,color:"#e2e8f0"}, eyebrow:{color:"#86efac",fontWeight:800,textTransform:"uppercase",letterSpacing:".08em"}, title:{margin:"8px 0",color:"#f8fafc",fontSize:"clamp(1.8rem,3vw,2.5rem)"}, muted:{color:"#94a3b8"}, heading:{margin:0,color:"#f8fafc"}, grid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16}, card:{display:"grid",alignContent:"start",gap:16,padding:24,borderRadius:24,background:"rgba(15,23,42,.88)",border:"1px solid rgba(148,163,184,.12)"}, pick:{display:"grid",textAlign:"left",gap:7,padding:16,borderRadius:16,border:"1px solid rgba(148,163,184,.14)",background:"rgba(30,41,59,.55)",color:"#cbd5e1",cursor:"pointer"}, active:{borderColor:"#38bdf8",background:"rgba(14,165,233,.14)"}, form:{display:"grid",gap:14}, input:{display:"block",boxSizing:"border-box",width:"100%",marginTop:7,padding:12,borderRadius:12,border:"1px solid rgba(148,163,184,.2)",background:"rgba(2,6,23,.56)",color:"#f8fafc"}, callout:{display:"flex",alignItems:"center",gap:8,padding:14,borderRadius:14,background:"rgba(56,189,248,.1)"}, damage:{display:"grid",gap:12,padding:14,borderRadius:14,background:"rgba(239,68,68,.1)",color:"#fecaca"}, check:{display:"flex",gap:10,alignItems:"center",color:"#cbd5e1"}, submit:{display:"flex",justifyContent:"center",alignItems:"center",gap:8,padding:14,border:0,borderRadius:14,background:"linear-gradient(135deg,#22c55e,#0ea5e9)",fontWeight:800,cursor:"pointer"}, error:{padding:14,borderRadius:14,background:"rgba(127,29,29,.3)",color:"#fecaca"}, success:{padding:14,borderRadius:14,background:"rgba(20,83,45,.3)",color:"#bbf7d0"}
};
