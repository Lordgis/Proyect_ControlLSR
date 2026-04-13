import { supabase } from "../lib/supabase";

export const api = {
    // === SECCIÓN: PROVEEDORES ===
    proveedores: {
        getActivos: async () => {
            const { data, error } = await supabase
                .from('proveedores')
                .select('id, nombre, telefono')
                .eq('activo', true)
                .order('nombre', { ascending: true });
            if (error) throw error;
            return data;
        },
        crear: async (nombre, telefono) => {
            const { data, error } = await supabase
                .from('proveedores')
                .insert([{ nombre: nombre.trim(), telefono: telefono?.trim(), activo: true }])
                .select();
            if (error) throw error;
            return data;
        },
        eliminar: async (id) => {
            const { error } = await supabase
                .from('proveedores')
                .update({ activo: false }) 
                .eq('id', id);
            if (error) throw error;
            return true;
        }
    },

    // === SECCIÓN: ENTRADAS Y RECEPCIÓN ===
    entradas: {
        guardarCompleta: async (entradaData, listaPesadas) => {
            const { data: entrada, error: errorEntrada } = await supabase
                .from('entradas')
                .insert([{
                    ...entradaData,
                    total_libras: Number(entradaData.total_libras),
                    total_bultos: Number(entradaData.total_bultos),
                    estado: 'disponible', // Estado inicial al recibir
                    fecha: entradaData.fecha || new Date().toISOString().split('T')[0]
                }])
                .select().single();

            if (errorEntrada) throw errorEntrada;

            const pesadasFormateadas = listaPesadas.map(p => ({
                entrada_id: entrada.id,
                libras: Number(p.libras),
                bultos: Number(p.bultos) || 1
            }));

            const { error: errorPesadas } = await supabase
                .from('pesadas')
                .insert(pesadasFormateadas);

            if (errorPesadas) {
                await supabase.from('entradas').delete().eq('id', entrada.id);
                throw errorPesadas;
            }
            return entrada;
        },
        getDisponibles: async () => {
            const { data, error } = await supabase
                .from('entradas')
                .select('id, fecha, total_libras, total_bultos, proveedores(nombre)')
                .eq('estado', 'disponible')
                .order('fecha', { ascending: true });
            if (error) throw error;
            return data;
        }
    },

    // === SECCIÓN: AHUMADO (ENVÍOS Y RETORNOS) ===
    humo: {
        registrarEnvio: async (usuarioId, totalLbs, entradasSeleccionadas) => {
            const { data: envio, error: errE } = await supabase
                .from("envios_humo")
                .insert([{ 
                    usuario_id: usuarioId, 
                    total_libras: Number(totalLbs), 
                    estado: 'en_proceso'
                }])
                .select().single();

            if (errE) throw errE;

            try {
                const detalles = entradasSeleccionadas.map(s => ({
                    envio_id: envio.id,
                    entrada_id: s.id,
                    libras_enviadas: Number(s.total_libras),
                    bultos_enviados: Number(s.total_bultos)
                }));

                const { error: errD } = await supabase.from("detalle_envio_humo").insert(detalles);
                if (errD) throw errD;

                const { error: errU } = await supabase
                    .from("entradas")
                    .update({ estado: 'en_ahumado' })
                    .in('id', entradasSeleccionadas.map(s => s.id));
                
                if (errU) throw errU;
                return envio;
            } catch (error) {
                await supabase.from("envios_humo").delete().eq("id", envio.id);
                throw error;
            }
        },
        getPendientes: async () => {
            const { data, error } = await supabase
                .from("envios_humo")
                .select(`id, fecha, total_libras, usuarios ( nombre )`)
                .eq('estado', 'en_proceso')
                .order('fecha', { ascending: false });
            if (error) throw error;
            return data;
        },
        registrarRetorno: async (envioId, lbsRecibidas, bultosRecibidos, mermaLbs) => {
            const { data: retorno, error: errR } = await supabase
                .from("retornos_humo")
                .insert([{
                    envio_id: envioId,
                    total_libras: Number(lbsRecibidas),
                    total_bultos: Number(bultosRecibidos),
                    merma_libras: Number(mermaLbs)
                }])
                .select().single();

            if (errR) throw errR;

            await supabase.from("envios_humo").update({ estado: 'finalizado' }).eq("id", envioId);
            return retorno;
        }
    }
};