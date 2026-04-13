import { useEffect, useState } from "react";
import { dataService } from "../services/dataService";
import { supabase } from "../lib/supabase";
import { 
  Plus, Edit2, Trash2, X, Save, ShieldAlert, Loader2, Search, Phone, AlertCircle 
} from "lucide-react";

export default function Proveedores({ userRole }) {
  const [proveedores, setProveedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  const [showModal, setShowModal] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [selectedProv, setSelectedProv] = useState({ nombre: "", telefono: "" });
  const [passConfirm, setPassConfirm] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProveedores();
  }, []);

  const fetchProveedores = async () => {
    try {
      setLoading(true);
      const data = await dataService.getProveedores();
      setProveedores(data);
    } catch (err) {
      setError("No se pudieron cargar los proveedores.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setError(null);
    try {
      await dataService.saveProveedor(selectedProv);
      setShowModal(false);
      setSelectedProv({ nombre: "", telefono: "" });
      await fetchProveedores(); // Recarga la lista automáticamente
    } catch (err) {
      console.error(err);
      setError("Error de permisos: Verifica las políticas RLS en Supabase.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    setActionLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const isValid = await dataService.verificarPassword(user.email, passConfirm);

      if (!isValid) {
        alert("Contraseña incorrecta.");
        return;
      }

      await dataService.deleteProveedor(selectedProv.id);
      setShowConfirmDelete(false);
      setPassConfirm("");
      await fetchProveedores();
    } catch (err) {
      alert("Error: Este proveedor tiene registros vinculados y no puede eliminarse.");
    } finally {
      setActionLoading(false);
    }
  };

  const filtered = proveedores.filter(p => 
    p.nombre?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading && proveedores.length === 0) return (
    <div style={s.center}><Loader2 className="animate-spin" color="#38bdf8" size={40} /></div>
  );

  return (
    <div style={s.container}>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Gestión de Proveedores</h1>
          <p style={s.subtitle}>{proveedores.length} proveedores en sistema</p>
        </div>
        <button style={s.addBtn} onClick={() => { setSelectedProv({ nombre: "", telefono: "" }); setShowModal(true); }}>
          <Plus size={20} /> Nuevo Proveedor
        </button>
      </header>

      {error && (
        <div style={s.errorBar}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      <div style={s.searchBar}>
        <Search size={18} color="#64748b" />
        <input 
          style={s.searchInput} 
          placeholder="Buscar por nombre..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div style={s.tableCard}>
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>Nombre</th>
              <th style={s.th}>Contacto</th>
              <th style={s.th}>Estado</th>
              <th style={s.th}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? filtered.map(p => (
              <tr key={p.id} style={s.tr}>
                <td style={s.td}><span style={s.provName}>{p.nombre}</span></td>
                <td style={s.td}>
                  <div style={s.phoneBox}><Phone size={12} /> {p.telefono || 'Sin asignar'}</div>
                </td>
                <td style={s.td}>
                  <span style={p.activo ? s.badgeActive : s.badgeInactive}>
                    {p.activo ? 'ACTIVO' : 'INACTIVO'}
                  </span>
                </td>
                <td style={s.td}>
                  <div style={s.actions}>
                    <button style={s.editBtn} title="Editar" onClick={() => { setSelectedProv(p); setShowModal(true); }}>
                      <Edit2 size={16} />
                    </button>
                    <button style={s.deleteBtn} title="Eliminar" onClick={() => { setSelectedProv(p); setShowConfirmDelete(true); }}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="4" style={{...s.td, textAlign: 'center', color: '#64748b'}}>No se encontraron resultados</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL FORMULARIO */}
      {showModal && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <div style={s.modalHeader}>
              <h3 style={{margin:0}}>{selectedProv.id ? 'Editar Proveedor' : 'Nuevo Proveedor'}</h3>
              <X style={{cursor: 'pointer'}} onClick={() => setShowModal(false)} />
            </div>
            <form onSubmit={handleSave}>
              <div style={{marginBottom: '20px'}}>
                <label style={s.label}>Nombre del Proveedor</label>
                <input 
                  required style={s.input} 
                  value={selectedProv.nombre}
                  onChange={e => setSelectedProv({...selectedProv, nombre: e.target.value})}
                  placeholder="Ej: Lácteos La Fuente"
                />
              </div>
              <div style={{marginBottom: '25px'}}>
                <label style={s.label}>Teléfono</label>
                <input 
                  style={s.input} 
                  value={selectedProv.telefono}
                  onChange={e => setSelectedProv({...selectedProv, telefono: e.target.value})}
                  placeholder="8888-8888"
                />
              </div>
              <button disabled={actionLoading} type="submit" style={s.saveBtn}>
                {actionLoading ? <Loader2 className="animate-spin" size={18} /> : 'Guardar Cambios'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR */}
      {showConfirmDelete && (
        <div style={s.overlay}>
          <div style={{...s.modal, border: '1px solid #ef4444'}}>
            <h3 style={{color: '#ef4444', marginTop: 0, display: 'flex', alignItems: 'center', gap: '10px'}}>
              <ShieldAlert size={24} /> Confirmar Eliminación
            </h3>
            <p style={{color: '#94a3b8', fontSize: '14px'}}>
              Escribe tu contraseña para borrar a <b>{selectedProv.nombre}</b>.
            </p>
            <input 
              type="password" 
              style={s.input}
              value={passConfirm}
              placeholder="Contraseña requerida"
              onChange={e => setPassConfirm(e.target.value)}
            />
            <div style={{display: 'flex', gap: '10px', marginTop: '10px'}}>
              <button style={s.cancelBtn} onClick={() => setShowConfirmDelete(false)}>Cancelar</button>
              <button 
                disabled={actionLoading || !passConfirm} 
                style={s.confirmDeleteBtn}
                onClick={handleDelete}
              >
                {actionLoading ? 'Procesando...' : 'Confirmar Borrado'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  container: { padding: '30px', maxWidth: '1000px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' },
  title: { fontSize: '24px', fontWeight: '900', color: '#fff', margin: 0 },
  subtitle: { color: '#64748b', fontSize: '14px', margin: 0 },
  addBtn: { background: '#38bdf8', color: '#0b1220', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', transition: 'transform 0.2s' },
  searchBar: { background: '#111827', padding: '10px 15px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', border: '1px solid #1e293b' },
  searchInput: { background: 'transparent', border: 'none', color: '#fff', width: '100%', outline: 'none', fontSize: '14px' },
  tableCard: { background: '#111827', borderRadius: '20px', border: '1px solid #1e293b', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '15px 20px', textAlign: 'left', background: '#1e293b', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px' },
  td: { padding: '15px 20px', borderBottom: '1px solid #1e293b', color: '#f1f5f9', fontSize: '14px' },
  provName: { fontWeight: '700' },
  phoneBox: { display: 'flex', alignItems: 'center', gap: '6px', color: '#64748b' },
  badgeActive: { background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '900' },
  badgeInactive: { background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '4px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: '900' },
  actions: { display: 'flex', gap: '8px' },
  editBtn: { background: '#1e293b', border: 'none', color: '#38bdf8', padding: '6px', borderRadius: '6px', cursor: 'pointer' },
  deleteBtn: { background: '#1e293b', border: 'none', color: '#ef4444', padding: '6px', borderRadius: '6px', cursor: 'pointer' },
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(2, 6, 23, 0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, backdropFilter: 'blur(8px)' },
  modal: { background: '#0f172a', padding: '25px', borderRadius: '24px', border: '1px solid #1e293b', width: '90%', maxWidth: '400px' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', color: '#f8fafc' },
  label: { display: 'block', color: '#94a3b8', fontSize: '12px', marginBottom: '6px', fontWeight: '700', textTransform: 'uppercase' },
  input: { width: '100%', background: '#1e293b', border: '1px solid #334155', padding: '12px', borderRadius: '10px', color: '#fff', outline: 'none', fontSize: '14px' },
  saveBtn: { width: '100%', background: '#38bdf8', color: '#0b1220', border: 'none', padding: '12px', borderRadius: '10px', fontWeight: '900', cursor: 'pointer', display: 'flex', justifyContent: 'center' },
  cancelBtn: { flex: 1, background: '#1e293b', border: '1px solid #334155', color: '#94a3b8', padding: '10px', borderRadius: '10px', cursor: 'pointer', fontWeight: '700' },
  confirmDeleteBtn: { flex: 2, background: '#ef4444', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontWeight: '700', cursor: 'pointer' },
  errorBar: { background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '12px', borderRadius: '12px', marginBottom: '20px', border: '1px solid rgba(239, 68, 68, 0.2)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' },
  center: { height: '60vh', display: 'flex', justifyContent: 'center', alignItems: 'center' }
};