
// compras/js/devoluciones.js - reclamos y devoluciones a proveedores (defectuoso, faltante, vencido)
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { fecha, cantidad } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia, textoComprobante } from '../../comun/js/estados.js';
import { urlDe } from '../../comun/js/rutas.js';
import * as api from './api-devoluciones.js';

const $ = (id) => document.getElementById(id);

const MOTIVOS = { defectuoso: 'Defectuoso', faltante: 'Faltante', vencido: 'Vencido' };
const RESOLUCIONES = {
    pendiente: ['Pendiente', 'aviso'],
    repuesto: ['Repuesto', 'exito'],
    descontado: ['Descontado', 'info']
};
const AYUDA_MOTIVO = {
    defectuoso: 'Sale del stock defectuoso del lote. Solo puedes devolver lo que ya se marcó como defectuoso en la recepción.',
    faltante: 'No mueve el inventario: reclamas mercadería que se pagó pero nunca llegó. Máximo lo que aún falta recibir.',
    vencido: 'Sale del stock bueno del lote. Máximo lo que queda en el lote.'
};

const estado = { lineas: [], entradas: new Map() };
const unidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');

function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
}

function boton(texto, clase, accion) {
    const b = el('button', `boton ${clase}`, texto);
    b.type = 'button';
    b.addEventListener('click', accion);
    return b;
}

// ---- lista de devoluciones
async function recargarLista() {
    const filas = await api.listarDevoluciones({
        proveedorId: $('fProveedor').value ? Number($('fProveedor').value) : null,
        resolucion: $('fResolucion').value
    });
    const pend = filas.filter((d) => d.resolucion === 'pendiente').length;
    $('resumen').textContent = `${filas.length} devolución(es)` + (pend ? ` · ${pend} pendiente(s) de resolver con el proveedor` : '');
    $('tablaDevoluciones').replaceChildren(crearTabla([
        { titulo: 'Fecha', celda: (d) => fecha(d.fecha) },
        { titulo: 'Proveedor', celda: (d) => d.proveedor },
        { titulo: 'Compra', celda: (d) => {
            const a = el('a', null, d.nro_comprobante || `N.º ${d.compra_id}`);
            a.href = `${urlDe('compras/detalle.html')}?id=${encodeURIComponent(d.compra_id)}`;
            return a;
        } },
        { titulo: 'Motivo', celda: (d) => MOTIVOS[d.motivo] || d.motivo },
        { titulo: 'Líneas', num: true, celda: (d) => d.lineas },
        { titulo: 'Resolución', celda: (d) => crearInsignia(RESOLUCIONES[d.resolucion]) },
        { titulo: 'Nota', celda: (d) => d.observacion || '' },
        { titulo: '', celda: (d) => {
            if (d.resolucion !== 'pendiente') return '';
            const caja = el('div', 'acciones-fila');
            caja.append(
                boton('Repuesto', 'boton-secundario', () => resolver(d, 'repuesto')),
                boton('Descontado', 'boton-secundario', () => resolver(d, 'descontado'))
            );
            return caja;
        } }
    ], filas, { vacio: 'No hay devoluciones con esos filtros.' }));
}

async function resolver(d, resolucion) {
    try {
        await api.resolverDevolucion(d.id, resolucion);
        mostrarMensaje(`Marcada como ${RESOLUCIONES[resolucion][0].toLowerCase()}.`, 'exito');
        await recargarLista();
    } catch (e) {
        mostrarError(e);
    }
}

// ---- nueva devolucion
function maximo(linea, motivo) {
    if (motivo === 'faltante') return Number(linea.pendiente);
    if (!linea.lote) return 0;
    return Number(motivo === 'defectuoso' ? linea.lote.stock_defectuoso : linea.lote.stock);
}

function dibujarLineas() {
    const motivo = $('fMotivo').value;
    $('ayudaMotivo').textContent = AYUDA_MOTIVO[motivo];
    estado.entradas = new Map();
    if (estado.lineas.length === 0) {
        $('tablaLineas').replaceChildren(el('p', 'vacio', 'Elige una compra para ver sus productos.'));
        return;
    }
    const filas = estado.lineas.map((l) => ({ ...l, max: maximo(l, motivo) }));
    $('tablaLineas').replaceChildren(crearTabla([
        { titulo: 'Producto', celda: (l) => `${l.producto} (${l.codigo})` },
        { titulo: 'Lote', celda: (l) => (l.lote ? l.lote.lote : 'Sin recibir') },
        { titulo: 'Comprado', num: true, celda: (l) => `${cantidad(l.cantidad_base)} ${unidad(l.unidad_base)}` },
        { titulo: 'Puedes devolver', num: true, celda: (l) => `${cantidad(l.max)} ${unidad(l.unidad_base)}` },
        { titulo: 'Cantidad a devolver', celda: (l) => {
            if (l.max <= 0) return '—';
            const i = document.createElement('input');
            i.type = 'number';
            i.min = '0';
            i.max = String(l.max);
            i.step = l.unidad_base === 'kilo' ? '0.001' : '1';
            i.setAttribute('aria-label', `Cantidad a devolver de ${l.producto}`);
            estado.entradas.set(l.id, i);
            return i;
        } }
    ], filas, { vacio: 'Esta compra no tiene productos.' }));
}

async function elegirCompra() {
    $('errorForm').hidden = true;
    const id = $('fCompra').value;
    if (!id) { estado.lineas = []; dibujarLineas(); return; }
    try {
        estado.lineas = await api.lineasDeCompra(Number(id));
        dibujarLineas();
    } catch (e) {
        mostrarError(e);
    }
}

async function guardar() {
    const error = $('errorForm');
    error.hidden = true;
    try {
        const compraId = Number($('fCompra').value);
        if (!compraId) throw new Error('Elige la compra.');
        const items = [];
        for (const linea of estado.lineas) {
            const entrada = estado.entradas.get(linea.id);
            if (!entrada || entrada.value === '') continue;
            const n = parseFloat(entrada.value);
            if (!Number.isFinite(n) || n < 0) throw new Error(`Cantidad no válida en ${linea.producto}.`);
            if (n === 0) continue;
            if (n > maximo(linea, $('fMotivo').value) + 1e-9) {
                throw new Error(`${linea.producto}: no puedes devolver más de ${cantidad(maximo(linea, $('fMotivo').value))} ${unidad(linea.unidad_base)}.`);
            }
            items.push({ detalle_compra_id: linea.id, cantidad: n });
        }
        if (items.length === 0) throw new Error('Escribe la cantidad a devolver de al menos un producto.');
        $('btnGuardar').disabled = true;
        await api.registrarDevolucion({
            compraId, motivo: $('fMotivo').value, resolucion: $('fResolucionNueva').value,
            observacion: $('fObs').value.trim() || null, items
        });
        mostrarMensaje('Devolución registrada.', 'exito');
        cerrarNueva();
        await recargarLista();
    } catch (e) {
        error.textContent = traducirError(e);
        error.hidden = false;
    } finally {
        $('btnGuardar').disabled = false;
    }
}

function cerrarNueva() {
    $('panelNueva').hidden = true;
    estado.lineas = [];
}

async function abrirNueva() {
    $('fCompra').value = '';
    $('fMotivo').value = 'defectuoso';
    $('fResolucionNueva').value = 'pendiente';
    $('fObs').value = '';
    $('errorForm').hidden = true;
    estado.lineas = [];
    dibujarLineas();
    $('panelNueva').hidden = false;
    $('panelNueva').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        (await api.listarProveedores()).forEach((p) => $('fProveedor').append(new Option(p.empresa, String(p.id))));
        (await api.listarComprasDevolvibles()).forEach((c) => $('fCompra').append(new Option(
            `${fecha(c.fecha_compra)} · ${c.proveedor} · ${textoComprobante(c.tipo_comprobante, c.nro_comprobante)}`, String(c.id))));

        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); recargarLista().catch(mostrarError); });
        $('btnNueva').addEventListener('click', abrirNueva);
        $('btnCancelar').addEventListener('click', cerrarNueva);
        $('btnGuardar').addEventListener('click', guardar);
        $('fCompra').addEventListener('change', elegirCompra);
        $('fMotivo').addEventListener('change', dibujarLineas);
        await recargarLista();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();

