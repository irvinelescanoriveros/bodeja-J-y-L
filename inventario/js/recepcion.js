// inventario/js/recepcion.js
// Confirma lo que llego de una compra. Al confirmar, el stock sube y se escribe el Kardex.
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fecha, hoyLima } from '../../comun/js/formato.js';
import { textoComprobante } from '../../comun/js/estados.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);
const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const redondear3 = (n) => Math.round(n * 1000) / 1000;

const estado = { compras: [], compra: null, filas: [] };

function mostrarErrorForm(texto) {
    const caja = $('errorRecepcion');
    caja.textContent = texto;
    caja.hidden = !texto;
}

function entrada(tipo, valor, extra = {}) {
    const i = document.createElement('input');
    i.type = tipo;
    i.value = valor;
    Object.assign(i, extra);
    return i;
}

function celda(fila, contenido, clase) {
    const td = fila.insertCell();
    if (clase) td.className = clase;
    if (contenido instanceof Node) td.appendChild(contenido); else td.textContent = contenido;
    return td;
}

function dibujarLineas(lineas) {
    estado.filas = [];
    const tabla = document.createElement('table');
    tabla.className = 'tabla';
    const cab = tabla.createTHead().insertRow();
    ['Producto', 'Comprado', 'Ya recibido', 'Pendiente', 'Llegó bien', 'Defectuoso', 'Estante', 'Vencimiento']
        .forEach((t, i) => { const th = document.createElement('th'); th.textContent = t; if (i >= 1 && i <= 5) th.className = 'num'; cab.appendChild(th); });

    const cuerpo = tabla.createTBody();
    for (const l of lineas) {
        const u = textoUnidad(l.unidad_base);
        const pendiente = Number(l.pendiente);
        const tr = cuerpo.insertRow();
        if (pendiente <= 0) tr.className = 'linea-agotada';

        celda(tr, `${l.producto} (${l.codigo})`);
        celda(tr, `${cantidad(l.cantidad_base)} ${u}`, 'num');
        celda(tr, `${cantidad(l.recibido)} ${u}`, 'num');
        celda(tr, `${cantidad(pendiente)} ${u}`, 'num');

        const paso = l.unidad_base === 'kilo' ? '0.001' : '1';
        const inpRec = entrada('number', '', { min: '0', step: paso });
        const inpDef = entrada('number', '', { min: '0', step: paso });
        const inpEst = entrada('text', '', { maxLength: 30 });
        const inpVenc = entrada('date', l.fecha_vencimiento || '');
        // si ya llego una parte del lote, su fecha de vencimiento no se puede cambiar
        if (Number(l.recibido) > 0) inpVenc.disabled = true;
        if (pendiente <= 0) { inpRec.disabled = true; inpDef.disabled = true; inpEst.disabled = true; inpVenc.disabled = true; }

        inpRec.setAttribute('aria-label', `Llegó bien: ${l.producto}`);
        inpDef.setAttribute('aria-label', `Defectuoso: ${l.producto}`);
        inpEst.setAttribute('aria-label', `Estante: ${l.producto}`);
        inpVenc.setAttribute('aria-label', `Vencimiento: ${l.producto}`);

        celda(tr, inpRec, 'num');
        celda(tr, inpDef, 'num');
        celda(tr, inpEst);
        celda(tr, inpVenc);
        estado.filas.push({ linea: l, pendiente, inpRec, inpDef, inpEst, inpVenc });
    }
    $('tablaLineas').replaceChildren(tabla);
}

async function elegirCompra(id) {
    mostrarErrorForm('');
    estado.compra = estado.compras.find((c) => String(c.id) === String(id)) || null;
    if (!estado.compra) {
        $('panelRecepcion').hidden = true;
        return;
    }
    try {
        const lineas = await api.lineasDeCompra(estado.compra.id);
        $('tituloCompra').textContent =
            `Compra N.º ${estado.compra.id} · ${estado.compra.proveedor} · ${textoComprobante(estado.compra.tipo_comprobante, estado.compra.nro_comprobante)}`;
        $('btnCerrar').hidden = estado.compra.estado !== 'parcial';
        $('txtObs').value = '';
        dibujarLineas(lineas);
        $('panelRecepcion').hidden = false;
    } catch (error) {
        mostrarError(error);
    }
}

function llenarSelector(seleccion) {
    const sel = $('selCompra');
    sel.replaceChildren(new Option(estado.compras.length ? 'Elige una compra' : 'No hay compras pendientes', ''));
    estado.compras.forEach((c) => {
        const parcial = c.estado === 'parcial' ? ' · parcial' : '';
        sel.append(new Option(
            `N.º ${c.id} · ${fecha(c.fecha_compra)} · ${c.proveedor} · ${textoComprobante(c.tipo_comprobante, c.nro_comprobante)} · ${dinero(c.total)}${parcial}`,
            String(c.id)));
    });
    $('sinPendientes').hidden = estado.compras.length > 0;
    sel.value = seleccion && estado.compras.some((c) => String(c.id) === String(seleccion)) ? String(seleccion) : '';
}

function llegoTodo() {
    estado.filas.forEach((f) => {
        if (f.pendiente > 0) { f.inpRec.value = String(f.pendiente); f.inpDef.value = ''; }
    });
}

function validar() {
    const hoy = hoyLima();
    let hayAlgo = false;
    for (const f of estado.filas) {
        const nombre = f.linea.producto;
        const rec = num(f.inpRec.value);
        const def = num(f.inpDef.value);
        if (rec < 0 || def < 0) return `${nombre}: las cantidades no pueden ser negativas.`;
        if (rec + def === 0) continue;
        hayAlgo = true;
        if (f.linea.unidad_base === 'unidad' && (!Number.isInteger(rec) || !Number.isInteger(def))) {
            return `${nombre}: solo admite cantidades enteras.`;
        }
        if (redondear3(rec + def) > redondear3(f.pendiente)) {
            return `${nombre}: estás recibiendo más de lo pendiente (${cantidad(f.pendiente)}).`;
        }
        if (rec > 0 && !f.inpVenc.value) return `${nombre}: falta la fecha de vencimiento.`;
        if (rec > 0 && f.inpVenc.value < hoy) return `${nombre}: llegó vencido. Regístralo como defectuoso.`;
    }
    return hayAlgo ? null : 'Escribe qué llegó en al menos un producto.';
}

async function confirmar() {
    mostrarErrorForm('');
    const problema = validar();
    if (problema) { mostrarErrorForm(problema); return; }

    const items = estado.filas
        .filter((f) => num(f.inpRec.value) + num(f.inpDef.value) > 0)
        .map((f) => ({
            detalle_compra_id: f.linea.id,
            cantidad_recibida: num(f.inpRec.value),
            cantidad_defectuosa: num(f.inpDef.value),
            estante: f.inpEst.value.trim() || null,
            fecha_vencimiento: f.inpVenc.value || null
        }));

    const boton = $('btnConfirmar');
    boton.disabled = true;
    try {
        await api.confirmarRecepcion(estado.compra.id, $('txtObs').value.trim() || null, items);
        mostrarMensaje('Recepción confirmada: el stock ya entró al inventario.', 'exito');
        await recargar(null);
    } catch (error) {
        mostrarErrorForm(traducirError(error));
    } finally {
        boton.disabled = false;
    }
}

async function cerrarConFaltantes() {
    const motivo = (window.prompt('¿Qué faltó? (obligatorio)\nLa compra se dará por recibida con lo que llegó.') || '').trim();
    if (!motivo) return;
    try {
        await api.cerrarRecepcion(estado.compra.id, motivo);
        mostrarMensaje('Recepción cerrada con faltantes.', 'exito');
        await recargar(null);
    } catch (error) {
        mostrarError(error);
    }
}

async function recargar(seleccion) {
    estado.compras = await api.listarComprasPorRecibir();
    llenarSelector(seleccion);
    await elegirCompra($('selCompra').value);
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('inventario');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        $('selCompra').addEventListener('change', () => elegirCompra($('selCompra').value));
        $('btnTodo').addEventListener('click', llegoTodo);
        $('btnConfirmar').addEventListener('click', confirmar);
        $('btnCerrar').addEventListener('click', cerrarConFaltantes);

        await recargar(new URLSearchParams(location.search).get('compra'));
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();