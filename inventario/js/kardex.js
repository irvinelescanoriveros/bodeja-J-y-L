// inventario/js/kardex.js - historial de movimientos del inventario
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fechaHora, hoyLima, sumarDias } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { MOTIVOS_KARDEX, MOVIMIENTOS_KARDEX } from '../../comun/js/estados.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);

const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');

function filtros() {
    return {
        productoId: $('fProducto').value ? Number($('fProducto').value) : null,
        motivo: $('fMotivo').value,
        desde: $('fDesde').value,
        hasta: $('fHasta').value
    };
}

// +22 (verde) o -4 (rojo); el cero se muestra vacio
function variacion(valor, unidad) {
    const n = Number(valor);
    if (!n) return '';
    const span = document.createElement('span');
    span.className = n > 0 ? 'kardex-entrada' : 'kardex-salida';
    span.textContent = `${n > 0 ? '+' : '−'}${cantidad(Math.abs(n))} ${unidad}`;
    return span;
}

function referencia(k) {
    if (k.tipo_referencia === 'recepcion') return `Recepción ${k.id_referencia}`;
    if (k.tipo_referencia === 'compra') return `Compra ${k.id_referencia}`;
    if (k.tipo_referencia === 'devolucion') return `Devolución ${k.id_referencia}`;
    return k.tipo_referencia ? `${k.tipo_referencia} ${k.id_referencia ?? ''}`.trim() : '';
}

async function buscar() {
    try {
        const { filas, total } = await api.listarKardex(filtros());
        let texto = `${filas.length} movimiento(s)`;
        if (total > filas.length) texto += ` · se muestran los ${filas.length} más recientes de ${total}; afina los filtros para ver el resto`;
        $('resumen').textContent = texto;

        const unidad = (k) => textoUnidad(k.producto && k.producto.unidad_base);
        $('tablaKardex').replaceChildren(crearTabla([
            { titulo: 'Fecha', celda: (k) => fechaHora(k.fecha) },
            { titulo: 'Producto', celda: (k) => k.producto ? `${k.producto.nombre} (${k.producto.codigo})` : '—' },
            { titulo: 'Lote', celda: (k) => (k.inventario && k.inventario.lote) || '—' },
            { titulo: 'Movimiento', celda: (k) => `${MOVIMIENTOS_KARDEX[k.movimiento] || k.movimiento} · ${MOTIVOS_KARDEX[k.motivo] || k.motivo}` },
            { titulo: 'Cantidad', num: true, celda: (k) => variacion(k.cantidad, unidad(k)) },
            { titulo: 'Defectuosos', num: true, celda: (k) => variacion(k.cantidad_defectuosa, unidad(k)) },
            { titulo: 'Stock después', num: true, celda: (k) => `${cantidad(k.stock_despues)} ${unidad(k)}` },
            { titulo: 'Costo unit.', num: true, celda: (k) => dinero(k.costo_unitario) },
            { titulo: 'Quién', celda: (k) => k.usuario },
            { titulo: 'Detalle', celda: (k) => [referencia(k), k.observacion].filter(Boolean).join(' · ') }
        ], filas, { vacio: 'No hay movimientos con esos filtros.' }));
    } catch (error) {
        mostrarError(error);
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('inventario');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        const productos = await api.listarProductosSimple();
        productos.forEach((p) => $('fProducto').append(new Option(`${p.codigo} — ${p.nombre}`, String(p.id))));

        $('fHasta').value = hoyLima();
        $('fDesde').value = sumarDias(hoyLima(), -30);
        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
        await buscar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();