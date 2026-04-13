import { supabase } from "../lib/supabase";

/**
 * Servicio de datos centralizado para operaciones empresariales.
 * Todas las funciones deben manejar errores y retornar datos consistentes.
 */
export const dataService = {
    // === PERFIL Y AUTH ===
    getProfile: async (userId) => {
        try {
            const { data, error } = await supabase
                .from("usuarios")
                .select("rol, nombre")
                .eq("id", userId)
                .single();
            if (error) throw error;
            return data;
        } catch (err) {
            // Retorna perfil básico si falla
            return { rol: 'trabajador', nombre: 'Operador' };
        }
    },

    verificarPassword: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });
        return !error;
    },

    // === DASHBOARD & ESTADÍSTICAS ===
    getDashboardStats: async () => {
        try {
            const hoy = new Date().toISOString().split('T')[0];
            const { data, error } = await supabase
                .from('entradas')
                .select('total_libras, total_bultos, fecha');
            if (error) throw error;
            const hoyData = data.filter(e => e.fecha === hoy);
            return {
                totalLbsHoy: hoyData.reduce((acc, curr) => acc + Number(curr.total_libras), 0),
                totalBltHoy: hoyData.reduce((acc, curr) => acc + Number(curr.total_bultos), 0),
                countHoy: hoyData.length
            };
        } catch (error) {
            return { totalLbsHoy: 0, totalBltHoy: 0, countHoy: 0 };
        }
    },

    getHistorialReciente: async (limit = 6) => {
        const { data, error } = await supabase
            .from('entradas')
            .select(`
                id,
                fecha,
                total_libras,
                estado,
                proveedores ( nombre )
            `)
            .order('created_at', { ascending: false })
            .limit(limit);
        return error ? [] : data;
    },

    // === PROVEEDORES (CRUD) ===
    getProveedores: async () => {
        const { data, error } = await supabase
            .from('proveedores')
            .select('*')
            .order('nombre', { ascending: true });
        if (error) throw error;
        return data;
    },

    getProveedoresCount: async () => {
        const { count, error } = await supabase
            .from('proveedores')
            .select('*', { count: 'exact', head: true })
            .eq('activo', true);
        return error ? 0 : count;
    },

    saveProveedor: async (proveedor) => {
        const { data, error } = await supabase
            .from('proveedores')
            .upsert({
                id: proveedor.id || undefined,
                nombre: proveedor.nombre,
                telefono: proveedor.telefono,
                activo: proveedor.activo ?? true
            })
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    deleteProveedor: async (id) => {
        const { error } = await supabase
            .from('proveedores')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    },

    // === OPERACIONES DE ENTRADA ===
    guardarEntradaCompleta: async (entrada, pesadas, userId) => {
        // 1. Insertar cabecera
        const fechaFinal = entrada.fecha || new Date().toISOString().split('T')[0];
        const { data: nuevaEntrada, error: errEntrada } = await supabase
            .from('entradas')
            .insert([{
                proveedor_id: entrada.proveedor_id,
                usuario_id: userId,
                fecha: fechaFinal,
                estado: 'abierta'
            }])
            .select().single();
        if (errEntrada) throw errEntrada;

        // 2. Insertar pesadas
        const pesadasData = pesadas.map(p => ({
            entrada_id: nuevaEntrada.id,
            libras: parseFloat(p.libras),
            bultos: parseInt(p.bultos) || 1
        }));
        const { error: errPesadas } = await supabase
            .from('pesadas')
            .insert(pesadasData);
        if (errPesadas) throw errPesadas;

        return nuevaEntrada;
    }
};