import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Scale, Save, History, Calculator, AlertTriangle } from "lucide-react";

export default function Repeso({ session }) {
  const [lotesEnHumo, setLotesEnHumo] = useState([]);
  const [selectedLote, setSelectedLote] = useState(null);
  const [pesoSalida, setPesoSalida] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchEnHumo();
  }, []);

  const fetchEnHumo = async () => {
    const { data } = await supabase
      .from('entradas')
      .select('*, proveedores(nombre)')
      .eq('estado', 'humo');
    setLotesEnHumo(data || []);
  };

  const calcularMerma = () => {
    if (!selectedLote || !pesoSalida) return 0;
    const diff = selectedLote.total_libras - parseFloat(pesoSalida);
    const porcentaje = (diff / selectedLote.total_libras) * 100;
    return porcentaje.toFixed(2);
  };

  const guardarRepeso = async () => {
    if (!selectedLote || !pesoSalida) return alert("Completa los datos");
    setSaving(true);
    
    const merma = calcularMerma();

    try {
      // 1. Actualizar proceso de humo
      await supabase
        .from('procesos_humo')
        .update({ 
          libras_salida: parseFloat(pesoSalida),
          merma_calculada: parseFloat(merma),
          fecha_regreso: new Date().toISOString()
        })
        .eq('entrada_id', selectedLote.id);

      // 2. Cerrar el lote
      await supabase
        .from('entradas')
        .update({ estado: 'cerrado' })
        .eq('id', selectedLote.id);

      alert(`Repeso guardado. Merma calculada: ${merma}%`);
      setSelectedLote(null);
      setPesoSalida("");
      fetchEnHumo();
    } catch (e) {
      alert("Error al guardar repeso");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={s.container}>
      <header style={s.header}>
        <Scale color="#10b981" size={32} />
        <h2 style={s.title}>Repeso de Salida</h2>
      </header>

      <div style={s.grid}>
        {/* Lado Izquierdo: Selección */}
        <div style={s.card}>
          <p style={s.label}>Selecciona Lote que sale del humo:</p>
          <div style={s.list}>
            {lotesEnHumo.map(lote => (
              <div 
                key={lote.id} 
                onClick={() => setSelectedLote(lote)}
                style={{...s.itemSelect, borderColor: selectedLote?.id === lote.id ? '#10b981' : '#1e293b'}}
              >
                <b>{lote.proveedores?.nombre}</b>
                <span>{lote.total_libras} Lbs Iniciales</span>
              </div>
            ))}
          </div>
        </div>

        {/* Lado Derecho: Pesaje */}
        {selectedLote && (
          <div style={s.card}>
            <div style={s.mermaPreview}>
              <Calculator size={20} />
              <span>Peso Inicial: <b>{selectedLote.total_libras} Lbs</b></span>
            </div>
            
            <label style={s.inputLabel}>Libras de Salida (Repeso):</label>
            <input 
              type="number" 
              value={pesoSalida}
              onChange={(e) => setPesoSalida(e.target.value)}
              style={s.inputBig}
              placeholder="0.00"
            />

            {pesoSalida && (
              <div style={s.resultBox}>
                <p>Merma estimada: <b style={{color: '#ef4444'}}>{calcularMerma()}%</b></p>
              </div>
            )}

            <button onClick={guardarRepeso} disabled={saving} style={s.btnSave}>
              <Save size={20} /> {saving ? 'Guardando...' : 'Finalizar Lote'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}