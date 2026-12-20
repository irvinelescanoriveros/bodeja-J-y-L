// inventario/js/calculos-inicial.js
// Reglas de la carga rápida de Inventario inicial. Son funciones puras
// (no tocan la página ni Supabase), por eso se pueden probar solas.

export const MARGEN_MINIMO_PCT = 10;

const redondear = (valor, decimales) => {
    const f = 10 ** decimales;
    return Math.round((Number(valor) + Number.EPSILON) * f) / f;
};

export function leerNumero(texto) {
    if (texto === null || texto === undefined) return null;
    const t = String(texto).trim().replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
}

export function margen(precioVenta, costo) {
    const pv = Number(precioVenta) || 0;
    const c = Number(costo) || 0;
    if (!(pv > 0) || !(c > 0)) return { monto: null, pct: null, nivel: 'sin_dato' };
    const monto = redondear(pv - c, 4);
    const pct = redondear((monto / pv) * 100, 1);
    if (monto < 0) return { monto, pct, nivel: 'perdida' };
    return { monto, pct, nivel: pct < MARGEN_MINIMO_PCT ? 'bajo' : 'ok' };
}

export function validarCarga(d, hoy) {
    if (!d.codigo) return 'Escribe el código del producto.';
    if (d.codigo.length > 30) return 'El código admite máximo 30 caracteres.';
    if (!d.nombre) return 'Escribe el nombre del producto.';
    if (!d.categoria_id) return 'Elige la categoría.';
    if (!d.unidad_base) return 'Elige si se vende por unidad o por kilo.';
    if (!(d.precio_venta > 0)) return 'Indica el precio de venta (con IGV).';
    if (d.stock_minimo !== null && d.stock_minimo !== undefined) {
        if (d.stock_minimo < 0) return 'El stock mínimo no puede ser negativo.';
        if (d.unidad_base === 'unidad' && !Number.isInteger(d.stock_minimo)) {
            return 'El stock mínimo de un producto por unidad debe ser un número entero.';
        }
    }

    const cant = d.cantidad === null || d.cantidad === undefined ? 0 : d.cantidad;
    if (cant < 0) return 'La cantidad no puede ser negativa.';
    if (cant === 0) {
        if (d.costo || d.fecha_vencimiento) {
            return 'Indica la cantidad que hay ahora, o borra el costo y el vencimiento para guardar solo el producto.';
        }
        return '';
    }
    if (d.unidad_base === 'unidad' && !Number.isInteger(cant)) {
        return 'Un producto por unidad solo admite cantidades enteras.';
    }
    if (!(d.costo > 0)) return 'Indica el costo por unidad (con IGV).';
    if (!d.fecha_vencimiento) return 'Indica la fecha de vencimiento.';
    if (d.fecha_vencimiento < hoy) return 'Ese producto ya está vencido: no se carga al inventario.';
    return '';
}

export function validarCorreccion(d, hoy) {
    if (!(d.cantidad > 0)) return 'La cantidad debe ser mayor que 0. Para quitar el lote usa "Anular".';
    if (d.unidad_base === 'unidad' && !Number.isInteger(d.cantidad)) {
        return 'Un producto por unidad solo admite cantidades enteras.';
    }
    if (!(d.costo > 0)) return 'Indica el costo por unidad (con IGV).';
    if (!d.fecha_vencimiento) return 'Indica la fecha de vencimiento.';
    if (d.fecha_vencimiento < hoy) return 'Ese producto ya está vencido: no se carga al inventario.';
    return '';
}
