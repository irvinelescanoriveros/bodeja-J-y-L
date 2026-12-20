// admin/js/api-usuarios.js
// Habla con Supabase para Usuarios y Bitácora (solo administrador; la base de datos lo exige).
import { supabase } from '../../comun/js/supabase.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

export async function listarUsuarios() {
    return resultado(await supabase.rpc('listar_usuarios'));
}

export async function guardarPerfil({ id, nombre, rol, activo }) {
    return resultado(await supabase.rpc('guardar_perfil', {
        p_id: id, p_nombre: nombre, p_rol: rol, p_activo: activo
    }));
}

export const LIMITE_BITACORA = 300;

// filtros: { entidad, accion, desde, hasta } (fechas yyyy-mm-dd en hora de Lima)
export async function listarBitacora({ entidad, accion, desde, hasta } = {}) {
    let consulta = supabase.from('bitacora').select('*', { count: 'exact' });
    if (entidad) consulta = consulta.eq('entidad', entidad);
    if (accion) consulta = consulta.eq('accion', accion);
    if (desde) consulta = consulta.gte('fecha', `${desde}T00:00:00-05:00`);
    if (hasta) consulta = consulta.lte('fecha', `${hasta}T23:59:59.999-05:00`);
    const { data, error, count } = await consulta
        .order('fecha', { ascending: false })
        .order('id', { ascending: false })
        .limit(LIMITE_BITACORA);
    if (error) throw error;
    return { filas: data, total: count ?? data.length };
}
