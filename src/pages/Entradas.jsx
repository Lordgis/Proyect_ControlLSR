import { useState, useEffect } from "react";
import { dataService } from "../services/dataService"; 
import { Package, Plus, Trash2, Save, Loader2, Scale, AlertCircle, Edit3, History } from "lucide-react";

export default function Entradas({ user }) {
  const [loading, setLoading] = useState(false);
  const [proveedores, setProveedores] = useState([]);
  const [error, setError] = useState(null);
  
  // --- PERSISTENCIA DE ESTADO (MEMORIA) ---
  const [listaPesadas, setListaPesadas] = useState(() => {
    const saved = localStorage.getItem("operacion_pesadas");
    return saved ? JSON.parse(saved) : [];
  });

  const [form, setForm] = useState(() => {
    return { 
      proveedor_id: localStorage.getItem("operacion_proveedor_id") || "", 
      libras: "", 
      bultos: "" 
    };
  });

  const [editandoId, setEditandoId] = useState(null);

  // Sincronizar con LocalStorage para que NUNCA se pierda el avance
  useEffect(() => {
    localStorage.setItem("operacion_pesadas", JSON.stringify(listaPesadas));
    localStorage.setItem("operacion_proveedor_id", form.proveedor_id);
  }, [listaPesadas, form.proveedor_id]);

  useEffect(() => {
    fetchProveedores();
  }, []);

  const fetchProveedores = async () => {
    try {
      const data = await dataService.getProveedores();
      setProveedores(data);
    } catch (err) {
      setError("Error de conexión con proveedores.");
    }
  };

  const handleAgregarOEditar = () => {
    if (!form.libras || parseFloat(form.libras) <= 0) return;

    if (editandoId) {
      setListaPesadas(listaPesadas.map(p => 
        p.id === editandoId ? { ...p, libras: parseFloat(form.libras), bultos: parseInt(form.bultos) || 1 } : p
      ));
      setEditandoId(null);
    } else {
      const nueva = { id: Date.now(), libras: parseFloat(form.libras), bultos: parseInt(form.bultos) || 1 };
      setListaPesadas([nueva, ...listaPesadas]);
    }
    setForm({ ...form, libras: "", bultos: "" });
  };

  const finalizarLote = async () => {
    if (!form.proveedor_id || listaPesadas.length === 0) return alert("Datos incompletos");
    
    setLoading(true);
    try {
      const loteData = {
        proveedor_id: form.proveedor_id,
        fecha: new Date().toISOString().split('T')[0] // Trazabilidad temporal
      };

      // Se envía al servicio para crear el EVENTO en la DB
      await dataService.guardarEntradaCompleta(loteData, listaPesadas, user.id);

      // Limpiar memoria solo si la DB confirma recepción
      localStorage.removeItem("operacion_pesadas");
      localStorage.removeItem("operacion_proveedor_id");
      setListaPesadas([]);
      setForm({ proveedor_id: "", libras: "", bultos: "" });
      alert("✅ Lote registrado en el historial de trazabilidad.");
    } catch (err) {
      setError("Fallo al registrar evento: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.container}>
      <header style={s.header}>
        <div style={s.iconTitle}>
          <History size={32} color="#38bdf8" />
          <div>
            <h2 style={s.title}>REGISTRO DE LOTE (ENTRADA)</h2>
            <p style={s.subtitle}>Paso 1: Control y pesaje de materia prima</p>
          </div>
        </div>
      </header>

      {error && <div style={s.errorBar}><AlertCircle size={18} /> {error}</div>}

      <div style={s.card}>
        <label style={s.label}>PROVEEDOR ORIGEN</label>
        <select 
          style={s.select}
          value={form.proveedor_id}
          onChange={(e) => setForm({...form, proveedor_id: e.target.value})}
        >
          <option value="">Seleccionar proveedor...</option>
          {proveedores.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>

        <div style={s.row}>
          <div style={s.inputGroup}>
            <label style={s.label}>LIBRAS</label>
            <input 
              type="number" style={s.input} value={form.libras}
              onChange={(e) => setForm({...form, libras: e.target.value})}
              onKeyPress={(e) => e.key === 'Enter' && handleAgregarOEditar()}
              placeholder="0.00"
            />
          </div>
          <div style={s.inputGroup}>
            <label style={s.label}>BULTOS</label>
            <input 
              type="number" style={s.input} value={form.bultos}
              onChange={(e) => setForm({...form, bultos: e.target.value})}
              onKeyPress={(e) => e.key === 'Enter' && handleAgregarOEditar()}
              placeholder="1"
            />
          </div>
        </div>

        <button onClick={handleAgregarOEditar} style={{...s.btnAdd, background: editandoId ? '#fbbf24' : '#38bdf8'}}>
          {editandoId ? "GUARDAR CAMBIOS" : "REGISTRAR PESADA"}
        </button>
      </div>

      <div style={s.tableCard}>
        <div style={s.tableHeader}>
          <span>PESADAS DEL LOTE ACTUAL</span>
          <span style={s.badge}>{listaPesadas.length} REGISTROS</span>
        </div>
        <div style={s.tableBody}>
          {listaPesadas.map((p, i) => (
            <div key={p.id} style={s.tableRow}>
              <span style={s.rowLbs}>{p.libras.toFixed(2)} Lbs</span>
              <span style={s.rowBlt}>{p.bultos} bulto(s)</span>
              <div style={s.actions}>
                <button style={s.btnEdit} onClick={() => { setEditandoId(p.id); setForm({...form, libras: p.libras, bultos: p.bultos})}}><Edit3 size={16}/></button>
                <button style={s.btnDel} onClick={() => setListaPesadas(listaPesadas.filter(x => x.id !== p.id))}><Trash2 size={16}/></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button onClick={finalizarLote} disabled={loading || listaPesadas.length === 0} style={s.btnSave}>
        {loading ? <Loader2 className="animate-spin" /> : <Save size={20} />}
        CREAR LOTE Y CERRAR RECEPCIÓN
      </button>
    </div>
  );
}

const s = {
  container: { maxWidth: '650px', margin: '0 auto', padding: '20px' },
  header: { marginBottom: '25px' },
  iconTitle: { display: 'flex', alignItems: 'center', gap: '15px' },
  title: { fontSize: '22px', fontWeight: '900', color: '#fff' },
  subtitle: { color: '#64748b', fontSize: '13px' },
  card: { background: '#111827', padding: '24px', borderRadius: '20px', border: '1px solid #1e293b' },
  row: { display: 'flex', gap: '15px', marginTop: '15px' },
  inputGroup: { flex: 1 },
  label: { fontSize: '11px', fontWeight: '800', color: '#475569', marginBottom: '5px', display: 'block' },
  input: { width: '100%', background: '#0b1220', border: '1px solid #1e293b', padding: '12px', borderRadius: '10px', color: '#fff' },
  select: { width: '100%', background: '#0b1220', border: '1px solid #1e293b', padding: '12px', borderRadius: '10px', color: '#fff' },
  btnAdd: { width: '100%', marginTop: '15px', padding: '12px', borderRadius: '10px', border: 'none', fontWeight: '900', cursor: 'pointer' },
  tableCard: { marginTop: '20px', background: '#111827', borderRadius: '20px', border: '1px solid #1e293b', overflow: 'hidden' },
  tableHeader: { padding: '12px 20px', background: '#1e293b', display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 'bold' },
  badge: { color: '#38bdf8' },
  tableBody: { padding: '0 20px', maxHeight: '300px', overflowY: 'auto' },
  tableRow: { display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #1e293b', alignItems: 'center' },
  rowLbs: { fontWeight: 'bold', fontSize: '16px', color: '#f8fafc' },
  rowBlt: { color: '#64748b', fontSize: '13px' },
  actions: { display: 'flex', gap: '10px' },
  btnEdit: { background: 'none', border: 'none', color: '#fbbf24', cursor: 'pointer' },
  btnDel: { background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' },
  btnSave: { width: '100%', marginTop: '20px', padding: '18px', borderRadius: '15px', background: '#f8fafc', color: '#0f172a', fontWeight: '900', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'center', gap: '10px' },
  errorBar: { background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '12px', borderRadius: '10px', marginBottom: '15px', border: '1px solid rgba(239, 68, 68, 0.2)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '10px' }
};