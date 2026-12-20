// inventario/js/alertas.js
// Lotes vencidos o por vencer, y lista sugerida de reposicion (solo un aviso).
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fecha } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia, ESTADOS_LOTE } from '../../comun/js/estados.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);
const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');

const estado = { alertas: [], reposicion: [] };

function textoDias(dias) {
    const d = Number(dias);
    if (d < 0) return `venció hace ${Math.abs(d)} día(s)`;
    if (d === 0) return 'vence hoy';
    return `faltan ${d} día(s)`;
}

// ------------------------------------------------------------------ vencimientos
function dibujarVencimientos() {
    const vencidos = estado.alertas.filter((a) => a.alerta === 'vencido');
    const porVencer = estado.alertas.filter((a) => a.alerta === 'por_vencer');
    const valorVencido = vencidos.reduce((s, a) => s + Number(a.valor_stock), 0);
    const valorPorVencer = porVencer.reduce((s, a) => s + Number(a.valor_stock), 0);
    $('resumenVenc').textContent =
        `${vencidos.length} lote(s) vencido(s) por ${dinero(valorVencido)} y ${porVencer.length} por vencer por ${dinero(valorPorVencer)} (valor a costo real).`;

    const filtro = $('fAlerta').value;
    const filas = estado.alertas.filter((a) => filtro === 'todas' || a.alerta === filtro);
    const u = (a) => textoUnidad(a.unidad_base);

    $('tablaVenc').replaceChildren(crearTabla([
        { titulo: 'Estado', celda: (a) => crearInsignia(ESTADOS_LOTE[a.alerta]) },
        { titulo: 'Producto', celda: (a) => `${a.producto} (${a.codigo})` },
        { titulo: 'Lote', celda: (a) => a.lote },
        { titulo: 'Vence', celda: (a) => `${fecha(a.fecha_vencimiento)} · ${textoDias(a.dias_para_vencer)}` },
        { titulo: 'Stock', num: true, celda: (a) => `${cantidad(a.stock)} ${u(a)}` },
        { titulo: 'Defectuoso', num: true, celda: (a) => Number(a.stock_defectuoso) > 0 ? `${cantidad(a.stock_defectuoso)} ${u(a)}` : '—' },
        { titulo: 'Estante', celda: (a) => a.estante || '—' },
        { titulo: 'Valor', num: true, celda: (a) => dinero(a.valor_stock) }
    ], filas, { vacio: 'No hay lotes vencidos ni por vencer. 👍' }));
}

// ------------------------------------------------------------------ reposicion
function necesitaCompra(r) {
    return Number(r.sugerido) > 0;
}

function costoEstimado(r) {
    if (r.ultimo_costo === null || r.ultimo_costo === undefined) return null;
    return Number(r.sugerido) * Number(r.ultimo_costo);
}

function dibujarReposicion() {
    const todos = $('chkTodos').checked;
    const filas = estado.reposicion
        .filter((r) => todos || necesitaCompra(r))
        // primero por proveedor (para armar el pedido), los sin proveedor al final
        .sort((a, b) => (a.proveedor || '\uffff').localeCompare(b.proveedor || '\uffff', 'es') || a.producto.localeCompare(b.producto, 'es'));

    const aComprar = estado.reposicion.filter(necesitaCompra);
    const total = aComprar.reduce((s, r) => s + (costoEstimado(r) || 0), 0);
    const sinCosto = aComprar.filter((r) => costoEstimado(r) === null).length;
    let texto = `${aComprar.length} producto(s) conviene comprar · costo estimado ${dinero(total)}`;
    if (sinCosto > 0) texto += ` (sin contar ${sinCosto} producto(s) que nunca se compraron: no tienen costo de referencia)`;
    $('resumenRepo').textContent = texto;

    const u = (r) => textoUnidad(r.unidad_base);
    $('tablaRepo').replaceChildren(crearTabla([
        { titulo: 'Producto', celda: (r) => `${r.producto} (${r.codigo})` },
        { titulo: 'Stock', num: true, celda: (r) => `${cantidad(r.stock)} ${u(r)}` },
        { titulo: 'Pedido sin llegar', num: true, celda: (r) => Number(r.pendiente) > 0 ? `${cantidad(r.pendiente)} ${u(r)}` : '—' },
        { titulo: 'Mínimo', num: true, celda: (r) => cantidad(r.stock_minimo) },
        { titulo: 'Rotación', num: true, celda: (r) => r.base_calculo === 'rotacion'
            ? `${cantidad(r.venta_diaria)} ${u(r)}/día · alcanza ${cantidad(r.dias_alcanza)} días` : 'Sin ventas' },
        { titulo: 'Comprar', num: true, celda: (r) => necesitaCompra(r) ? `${cantidad(r.sugerido)} ${u(r)}` : '—' },
        { titulo: 'Según', celda: (r) => necesitaCompra(r)
            ? crearInsignia(r.base_calculo === 'rotacion' ? ['Ventas', 'info'] : ['Stock mínimo', 'aviso']) : '' },
        { titulo: 'Último proveedor', celda: (r) => r.proveedor || 'Nunca comprado' },
        { titulo: 'Costo estimado', num: true, celda: (r) => {
            const c = costoEstimado(r);
            return c === null || !necesitaCompra(r) ? '—' : dinero(c);
        } }
    ], filas, { vacio: 'Por ahora no hace falta comprar nada. 👍' }));
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('inventario');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        [estado.alertas, estado.reposicion] = await Promise.all([api.listarAlertasVencimiento(), api.listarReposicion()]);
        $('fAlerta').addEventListener('change', dibujarVencimientos);
        $('chkTodos').addEventListener('change', dibujarReposicion);
        dibujarVencimientos();
        dibujarReposicion();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();