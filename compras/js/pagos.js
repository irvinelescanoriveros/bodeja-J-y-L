// compras/js/pagos.js - cuentas por pagar: lo que se debe a cada proveedor y el registro de pagos
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, fecha, hoyLima, diasEntre, redondear2 } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia, textoComprobante, MEDIOS_PAGO } from '../../comun/js/estados.js';
import { urlDe } from '../../comun/js/rutas.js';
import * as api from './api-pagos.js';

const $ = (id) => document.getElementById(id);
const estado = { cuentas: [], compra: null, anulando: null };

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

function insigniaLimite(c) {
    if (c.estado_pago === 'pagado') return crearInsignia(['Pagada', 'exito']);
    const dias = diasEntre(hoyLima(), c.fecha_limite_pago);
    if (dias < 0) return crearInsignia([`Vencida hace ${-dias} día(s)`, 'error']);
    if (dias === 0) return crearInsignia(['Vence hoy', 'aviso']);
    return crearInsignia([`Vence en ${dias} día(s)`, dias <= 3 ? 'aviso' : 'info']);
}

function dibujarResumen() {
    const pend = estado.cuentas.filter((c) => c.estado_pago !== 'pagado');
    const deuda = redondear2(pend.reduce((s, c) => s + Number(c.saldo), 0));
    const venc = pend.filter((c) => c.deuda_vencida);
    const deudaVenc = redondear2(venc.reduce((s, c) => s + Number(c.saldo), 0));
    $('resumen').textContent = pend.length === 0
        ? 'No hay deudas pendientes con los filtros elegidos.'
        : `Se debe ${dinero(deuda)} en ${pend.length} compra(s)` +
          (venc.length ? ` · ya vencido: ${dinero(deudaVenc)} en ${venc.length} compra(s)` : ' · nada vencido');
}

function dibujarCuentas() {
    dibujarResumen();
    $('tablaCuentas').replaceChildren(crearTabla([
        { titulo: 'Proveedor', celda: (c) => c.proveedor },
        { titulo: 'Comprobante', celda: (c) => {
            const a = el('a', null, textoComprobante(c.tipo_comprobante, c.nro_comprobante));
            a.href = `${urlDe('compras/detalle.html')}?id=${encodeURIComponent(c.id)}`;
            return a;
        } },
        { titulo: 'Compra', celda: (c) => fecha(c.fecha_compra) },
        { titulo: 'Límite de pago', celda: (c) => { const s = el('span'); s.append(`${fecha(c.fecha_limite_pago)} `, insigniaLimite(c)); return s; } },
        { titulo: 'Total', num: true, celda: (c) => dinero(c.total) },
        { titulo: 'Pagado', num: true, celda: (c) => dinero(c.pagado) },
        { titulo: 'Saldo', num: true, celda: (c) => dinero(c.saldo) },
        { titulo: '', celda: (c) => boton(c.estado_pago === 'pagado' ? 'Ver pagos' : 'Pagar', 'boton-secundario', () => abrir(c)) }
    ], estado.cuentas, { vacio: 'No hay compras a crédito para mostrar.' }));
}

// ---- panel de pago de una compra
async function abrir(compra) {
    estado.compra = compra;
    estado.anulando = null;
    $('tituloPago').textContent = `${compra.proveedor} · ${textoComprobante(compra.tipo_comprobante, compra.nro_comprobante)} · saldo ${dinero(compra.saldo)}`;
    $('fFecha').value = hoyLima();
    $('fFecha').max = hoyLima();
    $('fMonto').value = Number(compra.saldo) > 0 ? String(redondear2(compra.saldo)) : '';
    $('fMedio').value = 'efectivo';
    $('fObs').value = '';
    $('formPago').hidden = Number(compra.saldo) <= 0;
    $('errorPago').hidden = true;
    $('panelPago').hidden = false;
    $('panelPago').scrollIntoView({ behavior: 'smooth', block: 'center' });
    await dibujarPagos();
}

async function dibujarPagos() {
    try {
        const pagos = await api.listarPagos(estado.compra.id);
        $('tablaPagos').replaceChildren(crearTabla([
            { titulo: 'Fecha', celda: (p) => fecha(p.fecha) },
            { titulo: 'Monto', num: true, celda: (p) => dinero(p.monto) },
            { titulo: 'Medio', celda: (p) => MEDIOS_PAGO[p.medio] || p.medio },
            { titulo: 'Estado', celda: (p) => crearInsignia(p.anulado ? ['Anulado', 'error'] : ['Válido', 'exito']) },
            { titulo: 'Nota', celda: (p) => (p.anulado ? `Anulado: ${p.motivo_anulacion}` : (p.observacion || '')) },
            { titulo: '', celda: (p) => (p.anulado ? '' : dibujarAnular(p)) }
        ], pagos, { vacio: 'Todavía no hay pagos de esta compra.' }));
    } catch (e) {
        mostrarError(e);
    }
}

function dibujarAnular(pago) {
    if (estado.anulando !== pago.id) {
        return boton('Anular', 'boton-secundario', () => { estado.anulando = pago.id; dibujarPagos(); });
    }
    const caja = el('div', 'acciones-fila');
    const motivo = document.createElement('input');
    motivo.type = 'text';
    motivo.maxLength = 150;
    motivo.placeholder = 'Motivo de la anulación';
    motivo.setAttribute('aria-label', 'Motivo de la anulación');
    caja.append(
        motivo,
        boton('Confirmar', 'boton-peligro', async () => {
            try {
                await api.anularPago(pago.id, motivo.value);
                mostrarMensaje('Pago anulado.', 'exito');
                estado.anulando = null;
                await recargar();
            } catch (e) { mostrarError(e); }
        }),
        boton('Cancelar', 'boton-secundario', () => { estado.anulando = null; dibujarPagos(); })
    );
    return caja;
}

async function guardarPago() {
    const errorPago = $('errorPago');
    errorPago.hidden = true;
    const monto = parseFloat($('fMonto').value);
    try {
        if (!Number.isFinite(monto) || monto <= 0) throw new Error('Escribe un monto mayor que 0.');
        if (redondear2(monto) > redondear2(estado.compra.saldo)) throw new Error(`El pago supera el saldo pendiente (${dinero(estado.compra.saldo)}).`);
        if (!$('fFecha').value || $('fFecha').value > hoyLima()) throw new Error('La fecha del pago no puede estar vacía ni ser futura.');
        $('btnPagar').disabled = true;
        await api.registrarPago({
            compraId: estado.compra.id, fecha: $('fFecha').value, monto: redondear2(monto),
            medio: $('fMedio').value, observacion: $('fObs').value.trim() || null
        });
        mostrarMensaje('Pago registrado.', 'exito');
        await recargar();
    } catch (e) {
        errorPago.textContent = traducirError(e);
        errorPago.hidden = false;
    } finally {
        $('btnPagar').disabled = false;
    }
}

// ---- lista
function filtros() {
    return { proveedorId: $('fProveedor').value ? Number($('fProveedor').value) : null, vista: $('fVista').value };
}

async function recargar() {
    estado.cuentas = await api.listarCuentas(filtros());
    dibujarCuentas();
    if (estado.compra) {
        // vuelve a leer la compra abierta (su saldo cambió) y refresca el panel
        const actual = (await api.listarCuentas({ vista: 'todas' })).find((c) => c.id === estado.compra.id);
        if (actual) await abrir(actual);
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);
        (await api.listarProveedores()).forEach((p) => $('fProveedor').append(new Option(p.empresa, String(p.id))));
        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); estado.compra = null; $('panelPago').hidden = true; recargar().catch(mostrarError); });
        $('btnPagar').addEventListener('click', guardarPago);
        $('btnCerrar').addEventListener('click', () => { estado.compra = null; $('panelPago').hidden = true; });
        await recargar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
