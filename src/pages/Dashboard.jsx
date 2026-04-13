import { useEffect, useState, useCallback } from "react";
import { dataService } from "../services/dataService";
import { supabase } from "../lib/supabase";
import { 
  TrendingUp, Package, Users, History, 
  ShieldCheck, Loader2, AlertCircle, Eye, X, Clock, 
  User as UserIcon, Flame, ArrowRightLeft, Percent 
} from "lucide-react";

export default function Dashboard({ session }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({ libras: 0, bultos: 0, conteo: 0, proveedores: 0, mermaGlobal: 0 });
  const [recentEntradas, setRecentEntradas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Estados para el Modal de Auditoría y Trazabilidad
  const [selectedLote, setSelectedLote] = useState(null);
  const [pesadasDetalle, setPesadasDetalle] = useState([]);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  const loadAllData = useCallback(async () => {
    try {
      if (!session?.user?.id) return;
      
      const [perfil, resumen, totalProvs, historial] = await Promise.all([
        dataService.getProfile(session.user.id),
        dataService.getDashboardStats(),
        dataService.getProveedoresCount(),
        dataService.getHistorialReciente(10)
      ]);

      setUser(perfil);
      setStats({
        libras: resumen.totalLbsHoy || 0,
        bultos: resumen.totalBltHoy || 0,
        conteo: resumen.countHoy || 0,
        proveedores: totalProvs || 0,
        mermaGlobal: resumen.mermaPromedio || 0
      });
      setRecentEntradas(historial);
      setError(null);
    } catch (err) {
      console.error("Error en Dashboard:", err);
      setError("Error de sincronización con la base de datos.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadAllData();
    const channel = supabase.channel('cambios-operativos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entradas' }, () => loadAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'procesos_humo' }, () => loadAllData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [loadAllData]);

  const verDetallesPesadas = async (lote) => {
    setSelectedLote(lote);
    setLoadingDetalle(true);
    try {
      // Trazabilidad extendida: Pesadas + Proceso de Humo + Usuario
      const { data, error } = await supabase
        .from('pesadas')
        .select(`
          *,
          entradas (
            usuario_id,
            usuarios ( nombre ),
            procesos_humo (
              estado,
              libras_salida,
              fecha_regreso,
              merma_calculada
            )
          )
        `)
        .eq('entrada_id', lote.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setPesadasDetalle(data);
    } catch (err) {
      alert("Error al cargar auditoría");
    } finally {
      setLoadingDetalle(false);
    }
  };

  const formatTime12h = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  };

  if (loading) return (
    <div style={s.center}>
      <Loader2 className="animate-spin" size={40} color="#38bdf8" />
    </div>
  );

  return (
    <div style={s.main}>
      <header style={s.header}>
        <div style={s.welcomeBox}>
          <h2 style={s.welcomeText}>Panel de Control</h2>
          <p style={s.subtitle}>Operando como <span style={s.userName}>{user?.nombre}</span></p>
        </div>
        <div style={user?.rol === 'admin' ? s.adminBadge : s.workerBadge}>
          <ShieldCheck size={14} /> <span>{user?.rol?.toUpperCase()}</span>
        </div>
      </header>

      {/* KPI GRID: Ahora con enfoque en Merma y Proceso */}
      <div style={s.statsGrid}>
        <StatCard icon={<TrendingUp size={22} color="#10b981" />} label="Lbs Entradas" value={stats.libras.toFixed(1)} color="#10b981" />
        <StatCard icon={<Flame size={22} color="#f59e0b" />} label="En Humo" value={stats.bultos} color="#f59e0b" />
        <StatCard icon={<Percent size={22} color="#ef4444" />} label="Merma Prom." value={`${stats.mermaGlobal}%`} color="#ef4444" />
        <StatCard icon={<History size={22} color="#38bdf8" />} label="Lotes Hoy" value={stats.conteo} color="#38bdf8" />
      </div>

      <div style={s.activityCard}>
        <h3 style={s.cardTitle}>Trazabilidad de Producción</h3>
        <div style={s.divider} />
        <div style={s.listContainer}>
          {recentEntradas.map((item) => (
            <div key={item.id} style={s.listItem}>
              <div style={{flex: 1}}>
                <p style={s.itemProvider}>{item.proveedores?.nombre}</p>
                <div style={s.statusFlex}>
                   <span style={item.estado === 'humo' ? s.badgeHumo : s.badgeEntrada}>
                     {item.estado === 'humo' ? 'EN AHUMADO' : 'RECIBIDO'}
                   </span>
                   <p style={s.itemDate}>{new Date(item.fecha).toLocaleDateString()}</p>
                </div>
              </div>
              <div style={s.itemStats}>
                <div style={{textAlign: 'right'}}>
                  <p style={s.itemLbs}>{item.total_libras} <small>Lbs</small></p>
                  {item.merma && <p style={s.itemMerma}>-{item.merma}% merma</p>}
                </div>
                <button onClick={() => verDetallesPesadas(item)} style={s.btnView}>
                  <Eye size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL DE AUDITORÍA: ENTRADA -> HUMO -> REPESO -> MERMA */}
      {selectedLote && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <div style={s.modalHeader}>
              <div>
                <h4 style={{margin:0, color: '#fff'}}>Expediente de Lote</h4>
                <p style={{margin:0, fontSize:11, color:'#38bdf8'}}>ID: #{selectedLote.id.toString().slice(-5)}</p>
              </div>
              <button onClick={() => setSelectedLote(null)} style={s.btnClose}><X size={20}/></button>
            </div>
            
            <div style={s.modalBody}>
              {loadingDetalle ? (
                <div style={s.center}><Loader2 className="animate-spin" color="#38bdf8" /></div>
              ) : (
                <>
                  <div style={s.auditInfoCard}>
                    <div style={s.auditRow}><UserIcon size={14}/> <span>Registró: <b>{pesadasDetalle[0]?.entradas?.usuarios?.nombre}</b></span></div>
                    <div style={s.auditRow}><Clock size={14}/> <span>Entrada: {formatTime12h(selectedLote.created_at)}</span></div>
                  </div>

                  {/* SECCIÓN DE REPESO Y MERMA (VALOR DEL NEGOCIO) */}
                  <div style={s.mermaCard}>
                    <div style={s.mermaHeader}>
                      <ArrowRightLeft size={16} /> <span>CÁLCULO DE RENDIMIENTO</span>
                    </div>
                    <div style={s.mermaGrid}>
                       <div style={s.mermaBox}>
                         <label>PESO INICIAL</label>
                         <p>{selectedLote.total_libras} Lbs</p>
                       </div>
                       <div style={s.mermaBox}>
                         <label>REPESO (SALIDA)</label>
                         <p style={{color: '#10b981'}}>{pesadasDetalle[0]?.entradas?.procesos_humo?.libras_salida || '---'} Lbs</p>
                       </div>
                       <div style={s.mermaBox}>
                         <label>MERMA</label>
                         <p style={{color: '#ef4444'}}>{pesadasDetalle[0]?.entradas?.procesos_humo?.merma_calculada || '0'}%</p>
                       </div>
                    </div>
                  </div>

                  <div style={s.timeline}>
                    <p style={s.sectionTitle}>PESADAS INDIVIDUALES</p>
                    {pesadasDetalle.map((p, idx) => (
                      <div key={p.id} style={s.pesadaItem}>
                        <div style={s.pesadaMain}>
                          <span style={s.badgeIdx}>{idx + 1}</span>
                          <div>
                            <p style={s.pesadaLbs}>{p.libras.toFixed(2)} Lbs</p>
                            <p style={s.pesadaTime}>{formatTime12h(p.created_at)}</p>
                          </div>
                        </div>
                        <span style={s.pesadaBultos}>{p.bultos} bulto(s)</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div style={s.statCard}>
      <div style={{...s.statIcon, backgroundColor: `${color}15`}}>{icon}</div>
      <div>
        <p style={s.statLabel}>{label}</p>
        <h3 style={s.statValue}>{value}</h3>
      </div>
    </div>
  );
}

const s = {
  main: { flex: 1, padding: "30px", color: "#f8fafc" },
  center: { height: "150px", display: "flex", justifyContent: "center", alignItems: "center" },
  header: { display: "flex", justifyContent: "space-between", marginBottom: "30px" },
  welcomeBox: { display: "flex", flexDirection: "column" },
  welcomeText: { fontSize: "28px", fontWeight: "900", margin: 0 },
  subtitle: { color: "#94a3b8", margin: 0 },
  userName: { color: "#38bdf8", fontWeight: "700" },
  adminBadge: { background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "6px 12px", borderRadius: "8px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "5px" },
  workerBadge: { background: "#1e293b", color: "#94a3b8", padding: "6px 12px", borderRadius: "8px", fontSize: "11px", fontWeight: "800", display: "flex", alignItems: "center", gap: "5px" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "20px", marginBottom: "30px" },
  statCard: { background: "#111827", padding: "20px", borderRadius: "20px", border: "1px solid #1e293b", display: "flex", alignItems: "center", gap: "15px" },
  statIcon: { padding: "10px", borderRadius: "12px" },
  statLabel: { color: "#64748b", fontSize: "11px", fontWeight: "700", margin: 0 },
  statValue: { fontSize: "20px", fontWeight: "900", margin: 0 },
  activityCard: { background: "#111827", padding: "25px", borderRadius: "25px", border: "1px solid #1e293b" },
  cardTitle: { fontSize: "17px", fontWeight: "800", margin: 0 },
  divider: { height: "1px", background: "#1e293b", margin: "15px 0" },
  listContainer: { display: "flex", flexDirection: "column", gap: "12px" },
  listItem: { display: "flex", justifyContent: "space-between", padding: "14px", borderRadius: "16px", background: "#1e293b50", alignItems: 'center', border: '1px solid transparent', transition: '0.3s' },
  statusFlex: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' },
  badgeEntrada: { fontSize: '9px', background: '#10b98115', color: '#10b981', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' },
  badgeHumo: { fontSize: '9px', background: '#f59e0b15', color: '#f59e0b', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' },
  itemProvider: { margin: 0, fontWeight: "700", color: "#f1f5f9", fontSize: '15px' },
  itemDate: { margin: 0, fontSize: "10px", color: "#64748b" },
  itemStats: { display: 'flex', alignItems: 'center', gap: '15px' },
  itemLbs: { margin: 0, fontWeight: "800", color: "#38bdf8", fontSize: '16px' },
  itemMerma: { margin: 0, fontSize: '10px', color: '#ef4444', fontWeight: 'bold' },
  btnView: { background: '#1e293b', border: 'none', color: '#38bdf8', padding: '10px', borderRadius: '12px', cursor: 'pointer' },
  
  // Estilos del Modal y Merma
  overlay: { position: 'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(0,0,0,0.85)', display:'flex', justifyContent:'center', alignItems:'center', zIndex:1000, backdropFilter: 'blur(4px)' },
  modal: { background: '#111827', width: '90%', maxWidth: '420px', borderRadius: '30px', border: '1px solid #1e293b', overflow:'hidden' },
  modalHeader: { padding: '20px', background: '#1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  modalBody: { padding: '20px' },
  auditInfoCard: { background: '#0b1220', padding: '15px', borderRadius: '15px', marginBottom: '15px', display: 'flex', flexDirection: 'column', gap: '6px' },
  auditRow: { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#94a3b8' },
  mermaCard: { background: '#0b1220', borderRadius: '20px', padding: '15px', border: '1px solid #1e293b', marginBottom: '20px' },
  mermaHeader: { fontSize: '11px', fontWeight: 'bold', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' },
  mermaGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' },
  mermaBox: { textAlign: 'center' },
  sectionTitle: { fontSize: '11px', fontWeight: 'bold', color: '#475569', marginBottom: '10px', letterSpacing: '1px' },
  timeline: { maxHeight: '250px', overflowY: 'auto' },
  pesadaItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #1e293b' },
  pesadaMain: { display: 'flex', alignItems: 'center', gap: '12px' },
  badgeIdx: { background: '#1e293b', color: '#38bdf8', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', fontSize: '10px', fontWeight: 'bold' },
  pesadaLbs: { margin: 0, fontWeight: '700', color: '#f1f5f9' },
  pesadaTime: { margin: 0, fontSize: '10px', color: '#64748b' },
  pesadaBultos: { color: '#94a3b8', fontSize: '12px' },
  btnClose: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }
};