
// compras/js/detalle.js - una compra completa: productos, importes, recepciones, pagos y fotos
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fecha, fechaHora } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { urlDe } from '../../comun/js/rutas.js';
import { crearInsignia, ESTADOS_COMPRA, ESTADOS_PAGO, MEDIOS_PAGO, textoComprobante } from '../../comun/js/estados.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);
const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');
let perfil;
let compraId;

function dato(titulo, valor) {
    const caja = document.createElement('div');
    const t = document.createElement('small');
    t.textContent = titulo;
    const v = document.createElement('strong');
    if (valor instanceof Node) v.appendChild(valor); else v.textContent = valor;
    caja.append(t, v);
    return caja;
}

function boton(texto, clase, accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `boton ${clase}`;
    b.textContent = texto;
    b.addEventListener('click', accion);
    return b;
}

function dibujarCabecera(c) {
    $('titulo').textContent = `Compra N.º ${c.id}`;
    const pago = c.condicion_pago === 'credito'
        ? `A crédito (${c.plazo_credito_dias} días, hasta ${fecha(c.fecha_limite_pago)})`
        : 'Al contado';
    const estados = document.createElement('span');
    estados.appendChild(crearInsignia(ESTADOS_COMPRA[c.estado]));
    if (c.estado !== 'anulada' && c.condicion_pago === 'credito') {
        estados.append(' ', crearInsignia(ESTADOS_PAGO[c.estado_pago]));
        if (c.deuda_vencida) estados.append(' ', crearInsignia(['Vencida', 'error']));
    }
    const caja = $('cabecera');
    caja.replaceChildren(
        dato('Estado', estados),
        dato('Proveedor', c.proveedor),
        dato('Fecha de compra', fecha(c.fecha_compra)),
        dato('Comprobante', textoComprobante(c.tipo_comprobante, c.nro_comprobante)),
        dato('Pago', pago),
        dato('Registrada por', c.usuario || '—')
    );
    if (c.observacion) caja.appendChild(dato('Observación', c.observacion));
    if (c.estado === 'anulada') caja.appendChild(dato('Motivo de anulación', c.motivo_anulacion || '—'));
    if (c.recepcion_cerrada_con_faltantes) caja.appendChild(dato('Recepción', 'Cerrada con faltantes'));
}

function dibujarLineas(lineas) {
    $('tablaLineas').replaceChildren(crearTabla([
        { titulo: 'Producto', celda: (l) => `${l.producto} (${l.codigo})` },
        { titulo: 'Comprado', num: true, celda: (l) => `${cantidad(l.cantidad_comprada)} ${l.presentacion_nombre || textoUnidad(l.unidad_base)}` },
        { titulo: 'En unid. base', num: true, celda: (l) => `${cantidad(l.cantidad_base)} ${textoUnidad(l.unidad_base)}` },
        { titulo: 'Subtotal', num: true, celda: (l) => dinero(l.subtotal_linea) },
        { titulo: 'Costo real / unid.', num: true, celda: (l) => dinero(l.costo_unitario_base) },
        { titulo: 'Vence', celda: (l) => fecha(l.fecha_vencimiento) },
        { titulo: 'Lote', celda: (l) => l.lote },
        { titulo: 'Recibido', num: true, celda: (l) => cantidad(l.recibido) },
        { titulo: 'Pendiente', num: true, celda: (l) => cantidad(l.pendiente) }
    ], lineas));
}

function dibujarImportes(c) {
    const caja = $('importes');
    caja.replaceChildren(
        dato('Subtotal', dinero(c.subtotal)),
        dato('Descuento', dinero(c.descuento)),
        dato('ISC', dinero(c.isc)),
        dato('IGV', dinero(c.igv)),
        dato('Percepción', dinero(c.percepcion)),
        dato('Total', dinero(c.total))
    );
    if (c.condicion_pago === 'credito' && c.estado !== 'anulada') {
        caja.append(dato('Pagado', dinero(c.pagado)), dato('Saldo', dinero(c.saldo)));
    }
}

function textoDeRecepcion(r, lineas) {
    return (r.detalle_recepcion || []).map((d) => {
        const l = lineas.find((x) => x.id === d.detalle_compra_id);
        const nombre = l ? l.producto : 'Producto';
        const defectuosos = Number(d.cantidad_defectuosa) > 0 ? `, ${cantidad(d.cantidad_defectuosa)} defectuosos` : '';
        return `${nombre}: ${cantidad(d.cantidad_recibida)} bien${defectuosos}`;
    }).join(' · ');
}

function dibujarRecepciones(recepciones, lineas) {
    $('tablaRecepciones').replaceChildren(crearTabla([
        { titulo: 'Fecha', celda: (r) => fechaHora(r.fecha_recepcion) },
        { titulo: 'Recibió', celda: (r) => r.usuario },
        { titulo: 'Qué llegó', celda: (r) => textoDeRecepcion(r, lineas) },
        { titulo: 'Estado', celda: (r) => r.revertida
            ? crearInsignia(['Revertida', 'error'])
            : crearInsignia(r.estado === 'observada' ? ['Observada', 'aviso'] : ['Completa', 'exito']) },
        { titulo: 'Observación', celda: (r) => r.revertida ? `Revertida: ${r.motivo_reversion}` : (r.observacion || '') },
        { titulo: '', celda: (r) => (perfil.rol === 'administrador' && !r.revertida)
            ? boton('Revertir', 'boton-secundario', () => revertir(r)) : '' }
    ], recepciones, { vacio: 'Todavía no se recibió nada de esta compra.' }));
}

function dibujarPagos(pagos, c) {
    $('seccionPagos').hidden = c.condicion_pago !== 'credito' && pagos.length === 0;
    $('tablaPagos').replaceChildren(crearTabla([
        { titulo: 'Fecha', celda: (p) => fecha(p.fecha) },
        { titulo: 'Monto', num: true, celda: (p) => dinero(p.monto) },
        { titulo: 'Medio', celda: (p) => MEDIOS_PAGO[p.medio] || p.medio },
        { titulo: 'Estado', celda: (p) => p.anulado ? crearInsignia(['Anulado', 'error']) : crearInsignia(['Válido', 'exito']) },
        { titulo: 'Nota', celda: (p) => p.anulado ? `Anulado: ${p.motivo_anulacion}` : (p.observacion || '') }
    ], pagos, { vacio: 'Todavía no hay pagos registrados.' }));
}

async function dibujarFotos(fotos) {
    $('seccionFotos').hidden = fotos.length === 0;
    if (fotos.length === 0) return;
    try {
        const urls = await api.urlsDeFotos(fotos.map((f) => f.ruta));
        const cajas = urls.map((u, i) => {
            const a = document.createElement('a');
            a.href = u.signedUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            const img = document.createElement('img');
            img.src = u.signedUrl;
            img.alt = `Foto ${i + 1} del comprobante`;
            a.appendChild(img);
            return a;
        });
        $('galeria').replaceChildren(...cajas);
    } catch (error) {
        $('galeria').textContent = 'No se pudieron cargar las fotos.';
    }
}

function dibujarAcciones(c) {
    const acciones = $('acciones');
    acciones.replaceChildren();
    if (c.estado === 'registrada' || c.estado === 'parcial') {
        const a = document.createElement('a');
        a.className = 'boton';
        a.href = urlDe(`inventario/recepcion.html?compra=${encodeURIComponent(c.id)}`);
        a.textContent = 'Recibir mercadería';
        acciones.appendChild(a);
    }
    if (c.estado === 'registrada') {
        acciones.appendChild(boton('Anular compra', 'boton-peligro', anular));
    }
}

async function anular() {
    const motivo = (window.prompt('¿Por qué se anula esta compra? (obligatorio)') || '').trim();
    if (!motivo) return;
    try {
        await api.anularCompra(compraId, motivo);
        mostrarMensaje('Compra anulada.', 'exito');
        await cargar();
    } catch (error) {
        mostrarError(error);
    }
}

async function revertir(recepcion) {
    const motivo = (window.prompt('¿Por qué se revierte esta recepción? (obligatorio)\nEl stock que entró se descuenta.') || '').trim();
    if (!motivo) return;
    try {
        await api.revertirRecepcion(recepcion.id, motivo);
        mostrarMensaje('Recepción revertida.', 'exito');
        await cargar();
    } catch (error) {
        mostrarError(error);
    }
}

async function cargar() {
    const datos = await api.obtenerCompra(compraId);
    if (!datos) {
        $('contenido').hidden = true;
        $('noExiste').hidden = false;
        return;
    }
    dibujarCabecera(datos.compra);
    dibujarLineas(datos.lineas);
    dibujarImportes(datos.compra);
    dibujarRecepciones(datos.recepciones, datos.lineas);
    dibujarPagos(datos.pagos, datos.compra);
    dibujarAcciones(datos.compra);
    $('contenido').hidden = false;
    $('noExiste').hidden = true;
    await dibujarFotos(datos.fotos);
}

async function iniciar() {
    try {
        perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        const id = new URLSearchParams(location.search).get('id');
        if (!/^\d+$/.test(id || '')) {
            $('noExiste').hidden = false;
            return;
        }
        compraId = Number(id);
        await cargar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
