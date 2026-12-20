// compras/js/calculos-reportes.js
// Cuentas de los reportes, sin tocar la pagina ni Supabase (se pueden probar solas).
import { redondear2 } from '../../comun/js/formato.js';

// compras: filas de vista_compra. Ignora las anuladas.
export function resumenPorProveedor(compras) {
    const mapa = new Map();
    for (const c of compras) {
        if (c.estado === 'anulada') continue;
        const p = mapa.get(c.proveedor_id) || { proveedor: c.proveedor, compras: 0, total: 0, porPagar: 0, vencidas: 0 };
        p.compras += 1;
        p.total += Number(c.total);
        p.porPagar += Number(c.saldo);
        if (c.deuda_vencida) p.vencidas += 1;
        mapa.set(c.proveedor_id, p);
    }
    const filas = [...mapa.values()].map((p) => ({ ...p, total: redondear2(p.total), porPagar: redondear2(p.porPagar) }));
    return filas.sort((a, b) => b.total - a.total || a.proveedor.localeCompare(b.proveedor, 'es'));
}

// lineas: filas de vista_detalle_compra ya filtradas a las compras del rango
export function resumenPorProducto(lineas) {
    const mapa = new Map();
    for (const l of lineas) {
        const p = mapa.get(l.producto_id) || { producto: l.producto, codigo: l.codigo, unidad: l.unidad_base, compras: new Set(), cantidad: 0, gasto: 0 };
        p.compras.add(l.compra_id);
        p.cantidad += Number(l.cantidad_base);
        p.gasto += Number(l.cantidad_base) * Number(l.costo_unitario_base);
        mapa.set(l.producto_id, p);
    }
    return [...mapa.values()].map((p) => ({
        producto: p.producto, codigo: p.codigo, unidad: p.unidad,
        compras: p.compras.size,
        cantidad: Math.round(p.cantidad * 1000) / 1000,
        gasto: redondear2(p.gasto),
        costoPromedio: p.cantidad > 0 ? Math.round((p.gasto / p.cantidad) * 10000) / 10000 : 0
    })).sort((a, b) => b.gasto - a.gasto || a.producto.localeCompare(b.producto, 'es'));
}

// 'alza' (>= umbral %), 'baja' (<= -umbral %) o 'normal'
export function claseVariacion(pct, umbral = 10) {
    if (pct === null || pct === undefined) return 'normal';
    const n = Number(pct);
    if (n >= umbral) return 'alza';
    if (n <= -umbral) return 'baja';
    return 'normal';
}
