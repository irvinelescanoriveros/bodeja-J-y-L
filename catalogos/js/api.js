// catalogos/js/api.js
// ÚNICO archivo de Catalogos que habla con Supabase.
import { supabase } from '../../comun/js/supabase.js';
import { BUCKET_FOTOS, claveFotoProducto } from '../../comun/js/imagenes.js';

function resultado({ data, error }) {
    if (error) throw error;
    return data;
}

// ---- categorias
export async function listarCategorias() {
    return resultado(await supabase.from('categoria').select('*').order('nombre'));
}
export async function guardarCategoria(c) {
    return resultado(await supabase.rpc('guardar_categoria', {
        p_id: c.id, p_nombre: c.nombre, p_vida_util_dias: c.vida_util_dias,
        p_dias_aviso: c.dias_aviso_vencimiento, p_activo: c.activo
    }));
}

// ---- marcas
export async function listarMarcas() {
    return resultado(await supabase.from('marca').select('*').order('nombre'));
}
export async function guardarMarca(m) {
    return resultado(await supabase.rpc('guardar_marca', { p_id: m.id, p_nombre: m.nombre, p_activo: m.activo }));
}

// ---- proveedores
export async function listarProveedores() {
    return resultado(await supabase.from('proveedor').select('*').order('empresa'));
}
export async function guardarProveedor(p) {
    return resultado(await supabase.rpc('guardar_proveedor', {
        p_id: p.id, p_empresa: p.empresa, p_ruc: p.ruc, p_contacto: p.contacto, p_telefono: p.telefono,
        p_correo: p.correo, p_direccion: p.direccion, p_plazo_credito_dias: p.plazo_credito_dias, p_activo: p.activo
    }));
}

// ---- productos y presentaciones
export async function listarProductos() {
    const filas = resultado(await supabase
        .from('producto')
        .select('*, categoria(nombre), marca(nombre), presentacion_producto(*)')
        .order('nombre'));
    return filas.map((p) => ({
        ...p,
        presentaciones: (p.presentacion_producto || []).slice().sort((a, b) => a.id - b.id)
    }));
}
export async function guardarProducto(p) {
    return Number(resultado(await supabase.rpc('guardar_producto', {
        p_id: p.id, p_codigo: p.codigo, p_nombre: p.nombre, p_categoria_id: p.categoria_id, p_marca_id: p.marca_id,
        p_unidad_base: p.unidad_base, p_tipo: p.tipo, p_conservacion: p.conservacion,
        p_vida_util_dias: p.vida_util_dias, p_dias_aviso: p.dias_aviso_vencimiento,
        p_stock_minimo: p.stock_minimo, p_dias_cobertura: p.dias_cobertura,
        p_precio_venta: p.precio_venta, p_activo: p.activo
    })));
}
export async function guardarPresentacion(x) {
    return resultado(await supabase.rpc('guardar_presentacion', {
        p_id: x.id, p_producto_id: x.producto_id, p_nombre: x.nombre,
        p_unidades_base: x.unidades_base, p_activo: x.activo
    }));
}

// ---- foto del producto (bucket publico "productos"): normal y miniatura. Si ya existian, las reemplaza.
export async function subirFotoProducto(codigo, normal, miniatura) {
    const cubo = supabase.storage.from(BUCKET_FOTOS);
    const opciones = { contentType: 'image/jpeg', upsert: true, cacheControl: '3600' };
    const a = await cubo.upload(claveFotoProducto(codigo, false), normal, opciones);
    if (a.error) throw a.error;
    const b = await cubo.upload(claveFotoProducto(codigo, true), miniatura, opciones);
    if (b.error) throw b.error;
}
