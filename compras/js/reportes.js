// compras/js/reportes.js - reportes de compras con exportación a CSV (Excel)
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fecha, hoyLima, sumarDias } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia } from '../../comun/js/estados.js';
import { descargarCsv } from '../../comun/js/exportar.js';
import { resumenPorProveedor, resumenPorProducto, claseVariacion } from './calculos-reportes.js';
import * as api from './api-reportes.js';

const $ = (id) => document.getElementById(id);
const unidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');
let exportable = null; // { nombre, filas } del reporte que se ve en pantalla

function mostrar(resumen, tabla, csvNombre, csvFilas) {
    $('resumen').textContent = resumen;
    $('tablaReporte').replaceChildren(tabla);
    exportable = csvFilas.length ? { nombre: csvNombre, filas: csvFilas } : null;
    $('btnExportar').disabled = !exportable;
}

async function reporteProveedores(desde, hasta) {
    const compras = await api.listarComprasRango({ desde, hasta });
    const filas = resumenPorProveedor(compras);
    const total = filas.reduce((s, f) => s + f.total, 0);
    const porPagar = filas.reduce((s, f) => s + f.porPagar, 0);
    mostrar(
        `${compras.length} compra(s) · total comprado ${dinero(total)} · por pagar ${dinero(porPagar)}`,
        crearTabla([
            { titulo: 'Proveedor', celda: (f) => f.proveedor },
            { titulo: 'Compras', num: true, celda: (f) => f.compras },
            { titulo: 'Total comprado', num: true, celda: (f) => dinero(f.total) },
            { titulo: 'Por pagar', num: true, celda: (f) => dinero(f.porPagar) },
            { titulo: 'Vencidas', num: true, celda: (f) => f.vencidas }
        ], filas, { vacio: 'No hay compras en ese período.' }),
        `compras_por_proveedor_${desde}_${hasta}`,
        filas.map((f) => ({ Proveedor: f.proveedor, Compras: f.compras, 'Total comprado': f.total, 'Por pagar': f.porPagar, 'Compras vencidas': f.vencidas }))
    );
}

async function reporteProductos(desde, hasta) {
    const compras = await api.listarComprasRango({ desde, hasta });
    const lineas = await api.lineasDeCompras(compras.map((c) => c.id));
    const filas = resumenPorProducto(lineas);
    const total = filas.reduce((s, f) => s + f.gasto, 0);
    mostrar(
        `${filas.length} producto(s) en ${compras.length} compra(s) · gasto real ${dinero(total)} (incluye impuestos y descuentos repartidos)`,
        crearTabla([
            { titulo: 'Producto', celda: (f) => `${f.producto} (${f.codigo})` },
            { titulo: 'Compras', num: true, celda: (f) => f.compras },
            { titulo: 'Cantidad', num: true, celda: (f) => `${cantidad(f.cantidad)} ${unidad(f.unidad)}` },
            { titulo: 'Gasto real', num: true, celda: (f) => dinero(f.gasto) },
            { titulo: 'Costo promedio', num: true, celda: (f) => `${dinero(f.costoPromedio)} / ${unidad(f.unidad)}` }
        ], filas, { vacio: 'No hay compras en ese período.' }),
        `compras_por_producto_${desde}_${hasta}`,
        filas.map((f) => ({ Código: f.codigo, Producto: f.producto, Unidad: f.unidad, Compras: f.compras, Cantidad: f.cantidad, 'Gasto real': f.gasto, 'Costo promedio': f.costoPromedio }))
    );
}

function insigniaVariacion(pct) {
    if (pct === null || pct === undefined) return '—';
    const clase = claseVariacion(pct);
    const texto = `${Number(pct) > 0 ? '+' : ''}${cantidad(pct)} %`;
    return crearInsignia([texto, clase === 'alza' ? 'error' : clase === 'baja' ? 'exito' : 'info']);
}

async function reportePrecios(desde, hasta) {
    const productoId = $('fProducto').value ? Number($('fProducto').value) : null;
    const { filas, total } = await api.historialPrecios({ productoId, desde, hasta });
    let texto = `${filas.length} compra(s)`;
    if (total > filas.length) texto += ` · se muestran las ${filas.length} más recientes de ${total}; elige un producto o acorta el período`;
    texto += ' · rojo = subió 10 % o más, verde = bajó 10 % o más';
    mostrar(
        texto,
        crearTabla([
            { titulo: 'Fecha', celda: (f) => fecha(f.fecha_compra) },
            { titulo: 'Producto', celda: (f) => `${f.producto} (${f.codigo})` },
            { titulo: 'Proveedor', celda: (f) => f.proveedor },
            { titulo: 'Presentación', celda: (f) => f.presentacion_nombre || 'Unidad' },
            { titulo: 'Precio pagado', num: true, celda: (f) => dinero(f.precio_presentacion) },
            { titulo: 'Costo unitario', num: true, celda: (f) => dinero(f.costo_unitario_base) },
            { titulo: 'Costo anterior', num: true, celda: (f) => (f.costo_anterior === null ? '—' : dinero(f.costo_anterior)) },
            { titulo: 'Variación', num: true, celda: (f) => insigniaVariacion(f.variacion_pct) }
        ], filas, { vacio: 'No hay compras con esos filtros.' }),
        `historial_precios_${desde}_${hasta}`,
        filas.map((f) => ({ Fecha: f.fecha_compra, Código: f.codigo, Producto: f.producto, Proveedor: f.proveedor, Presentación: f.presentacion_nombre || 'Unidad', 'Precio pagado': f.precio_presentacion, 'Costo unitario': f.costo_unitario_base, 'Costo anterior': f.costo_anterior, 'Variación %': f.variacion_pct }))
    );
}

const REPORTES = { proveedores: reporteProveedores, productos: reporteProductos, precios: reportePrecios };

async function generar() {
    const desde = $('fDesde').value;
    const hasta = $('fHasta').value;
    if (desde && hasta && desde > hasta) {
        mostrarMensaje('La fecha "Desde" no puede ser posterior a "Hasta".', 'error');
        return;
    }
    $('btnBuscar').disabled = true;
    try {
        await REPORTES[$('fReporte').value](desde, hasta);
    } catch (e) {
        mostrarError(e);
    } finally {
        $('btnBuscar').disabled = false;
    }
}

function alCambiarReporte() {
    $('campoProducto').hidden = $('fReporte').value !== 'precios';
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);
        (await api.listarProductosSimple()).forEach((p) => $('fProducto').append(new Option(`${p.codigo} — ${p.nombre}`, String(p.id))));

        $('fHasta').value = hoyLima();
        $('fDesde').value = sumarDias(hoyLima(), -30);
        $('fReporte').addEventListener('change', alCambiarReporte);
        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); generar(); });
        $('btnExportar').addEventListener('click', () => {
            if (!exportable) return;
            descargarCsv(exportable.nombre, exportable.filas);
            mostrarMensaje('Archivo descargado. Ábrelo con Excel.', 'exito');
        });
        alCambiarReporte();
        await generar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
