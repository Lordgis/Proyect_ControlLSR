import { supabase } from "../lib/supabase";

export const dataService = {
    // === 1. PERFIL Y SEGURIDAD ===
    getProfile: async (userId) => {
        if (!userId) return null;
        try {
            const { data, error } = await supabase
                .from("usuarios")
                .select("rol, nombre")
                .eq("id", userId)
                .single();
            if (error) throw error;
            return data;
        } catch (err) {
            return { rol: 'trabajador', nombre: 'Operador' };
        }
    },

    // === 2. DASHBOARD Y MÉTRICAS (Corrige el "undefined%") ===
    getDashboardStats: async () => {
        try {
            const hoy = new Date().toLocaleDateString('en-CA');
            const [resEntradas, resMermas] = await Promise.all([
                supabase.from('entradas').select('total_libras, total_bultos, fecha').eq('fecha', hoy),
                supabase.from('procesos_humo').select('merma_porcentaje').not('merma_porcentaje', 'is', null)
            ]);

            const hoyData = resEntradas.data || [];
            const mermasValidas = resMermas.data || [];
            
            const mermaAvg = mermasValidas.length > 0 
                ? (mermasValidas.reduce((acc, c) => acc + Number(c.merma_porcentaje), 0) / mermasValidas.length).toFixed(1)
                : 0;

            return {
                totalLbsHoy: hoyData.reduce((acc, c) => acc + (Number(c.total_libras) || 0), 0),
                totalBltHoy: hoyData.reduce((acc, c) => acc + (Number(c.total_bultos) || 0), 0),
                countHoy: hoyData.length,
                mermaPromedio: mermaAvg
            };
        } catch (error) {
            return { totalLbsHoy: 0, totalBltHoy: 0, countHoy: 0, mermaPromedio: 0 };
        }
    },

    // === 3. PROVEEDORES ===
    getProveedores: async () => {
        const { data, error } = await supabase.from('proveedores').select('*').eq('activo', true).order('nombre');
        return error ? [] : data;
    },

    getProveedoresCount: async () => {
        const { count } = await supabase.from('proveedores').select('*', { count: 'exact', head: true }).eq('activo', true);
        return count || 0;
    },

    // === 4. OPERACIONES (Recibo y Humo) ===
    guardarEntradaCompleta: async (entrada, pesadas, userId) => {
        const fechaFinal = entrada.fecha || new Date().toLocaleDateString('en-CA');
        const totalLbs = pesadas.reduce((acc, p) => acc + (parseFloat(p.libras) || 0), 0);
        const totalBlt = pesadas.reduce((acc, p) => acc + (parseInt(p.bultos) || 1), 0);

        const { data: nuevaEntrada, error: errEntrada } = await supabase
            .from('entradas')
            .insert([{
                proveedor_id: entrada.proveedor_id,
                usuario_id: userId,
                fecha: fechaFinal,
                total_libras: totalLbs,
                total_bultos: totalBlt,
                estado: 'disponible'
            }])
            .select().single();

        if (errEntrada) throw errEntrada;
        await supabase.from('pesadas').insert(pesadas.map(p => ({
            entrada_id: nuevaEntrada.id,
            libras: parseFloat(p.libras) || 0,
            bultos: parseInt(p.bultos) || 1
        })));
        return nuevaEntrada;
    },

    finalizarAhumado: async (procesoId, datosRepeso) => {
        const { error } = await supabase.from('procesos_humo').update({
            libras_regreso: parseFloat(datosRepeso.lbsRegreso),
            merma_porcentaje: parseFloat(datosRepeso.mermaPct),
            estado: 'finalizado',
            fecha_regreso: new Date().toISOString()
        }).eq('id', procesoId);
        if (error) throw error;
    },

    // === 5. HISTORIAL Y AUDITORÍA (Solución al Error 400 y TypeError) ===
    getHistorialReciente: async (limit = 10) => {
        const { data, error } = await supabase
            .from('entradas')
            .select('id, fecha, total_libras, estado, created_at, proveedores(nombre)')
            .order('created_at', { ascending: false })
            .limit(limit);
        return error ? [] : (data || []);
    },

    // ESTA ES LA FUNCIÓN QUE FALTA EN TU IMAGEN
    getDetallePesadas: async (entradaId) => {
        const { data, error } = await supabase
            .from('pesadas')
            .select('*')
            .eq('entrada_id', entradaId)
            .order('created_at', { ascending: true });
        return { data, error };
    }
};