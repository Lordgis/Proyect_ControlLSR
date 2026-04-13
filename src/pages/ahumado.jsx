import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Flame, Send, Package, Search, Loader2, CheckCircle } from "lucide-react";

export default function Ahumado({ session }) {
  const [lotesPendientes, setLotesPendientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    fetchPendientes();
  }, []);

  const fetchPendientes = async () => {
    // Solo trae lotes que están en estado 'recibido'
    const { data, error } = await supabase
      .from('entradas')
      .select('*, proveedores(nombre)')
      .eq('estado', 'recibido')
      .order('created_at', { ascending: false });
    
    if (!error) setLotesPendientes(data);
    setLoading(false);
  };

  const enviarAHumo = async (loteId) => {
    setSending(true);
    try {
      // 1. Cambiamos estado de la entrada
      const { error: err1 } = await supabase
        .from('entradas')
        .update({ estado: 'humo' })
        .eq('id', loteId);

      // 2. Creamos el registro en la tabla de procesos
      const { error: err2 } = await supabase
        .from('procesos_humo')
        .insert([{ 
          entrada_id: loteId, 
          usuario_envio_id: session.user.id,
          fecha_envio: new Date().toISOString()
        }]);

      if (err1 || err2) throw new Error("Error en registro");
      
      setMsg({ type: 'success', text: "Lote enviado a ahumado correctamente" });
      fetchPendientes();
    } catch (e) {
      setMsg({ type: 'error', text: "No se pudo procesar el envío" });
    } finally {
      setSending(false);
      setTimeout(() => setMsg(null), 3000);
    }
  };

  return (
    <div style={s.container}>
      <header style={s.header}>
        <Flame color="#f59e0b" size={32} />
        <h2 style={s.title}>Envío a Ahumado</h2>
      </header>

      {msg && <div style={msg.type === 'success' ? s.successMsg : s.errorMsg}>{msg.text}</div>}

      <div style={s.card}>
        <p style={s.label}>Lotes listos para ahumar:</p>
        {loading ? <Loader2 className="animate-spin" /> : (
          <div style={s.list}>
            {lotesPendientes.map(lote => (
              <div key={lote.id} style={s.item}>
                <div>
                  <p style={s.itemMain}>{lote.proveedores?.nombre}</p>
                  <p style={s.itemSub}>{lote.total_libras} Lbs - {new Date(lote.fecha).toLocaleDateString()}</p>
                </div>
                <button 
                  disabled={sending}
                  onClick={() => enviarAHumo(lote.id)} 
                  style={s.btnSend}
                >
                  <Send size={16} /> Enviar
                </button>
              </div>
            ))}
            {lotesPendientes.length === 0 && <p style={s.empty}>No hay lotes pendientes de ahumado.</p>}
          </div>
        )}
      </div>
    </div>
  );
}