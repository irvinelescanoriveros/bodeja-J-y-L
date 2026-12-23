
// inventario/js/stock.js
// Stock por producto y por lote. Desde aqui se registran las salidas manuales
// (consumo, uso personal, merma), los ajustes por conteo, las bajas de lote y el estante.
// Las VENTAS no se hacen aqui: tendran su propio modulo.
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, cantidad, fecha } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia, ESTADOS_LOTE } from '../../comun/js/estados.js';
import { crearTarjetaProducto, crearListaTarjetas } from '../../comun/js/tarjetas.js';
import { coincide } from '../../comun/js/busqueda.js';
import { crearBotonVoz } from '../../comun/js/voz.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);
const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

const estado = { productos: [], producto: null, lotes: [], lote: null, accion: null };

function boton(texto, clase, accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `boton ${clase}`;
    b.textContent = texto;
    b.addEventListener('click', accion);
    return b;
}

// ------------------------------------------------------------------ productos
function productosFiltrados() {
    const texto = $('fTexto').value;
    const vista = $('fVista').value;
    return estado.productos.filter((p) => {
        if (!coincide(texto, p.codigo, p.producto, p.categoria, p.marca)) return false;
        if (vista === 'con_stock' && !(Number(p.stock) + Number(p.stock_defectuoso) > 0)) return false;
        if (vista === 'bajo_minimo' && !p.bajo_minimo) return false;
        return true;
    });
}

function dibujarProductos() {
    const filas = productosFiltrados();
    const valor = filas.reduce((s, p) => s + Number(p.valor_stock), 0);
    $('resumen').textContent = `${filas.length} producto(s) · valor del stock a costo real: ${dinero(valor)}`;

    $('tablaProductos').replaceChildren(crearListaTarjetas(filas.map(crearTarjeta),
        { vacio: 'No hay productos con ese filtro.' }));
}

function crearTarjeta(p) {
    const u = textoUnidad(p.unidad_base);
    const principal = document.createElement('span');
    const fuerte = document.createElement('span');
    fuerte.className = 'tp-fuerte';
    fuerte.textContent = `Stock: ${cantidad(p.stock)} ${u}`;
    principal.append(fuerte, ` · Vence: ${fecha(p.proximo_vencimiento)}`);

    const defectuoso = Number(p.stock_defectuoso) > 0 ? `Defectuoso: ${cantidad(p.stock_defectuoso)} ${u}` : '';
    return crearTarjetaProducto({
        codigo: p.codigo,
        nombre: p.producto,
        lineas: [p.codigo, principal, defectuoso],
        insignias: p.bajo_minimo ? [crearInsignia([`Bajo el mínimo (${cantidad(p.stock_minimo)})`, 'aviso'])] : [],
        acciones: [boton('Ver detalles', 'boton-secundario', () => abrirLotes(p))]
    });
}

// ------------------------------------------------------------------ lotes
function lotesVisibles() {
    return estado.lotes.filter((l) => $('chkAgotados').checked || Number(l.stock) + Number(l.stock_defectuoso) > 0);
}

function dibujarLotes() {
    const u = (l) => textoUnidad(l.unidad_base);
    $('tablaLotes').replaceChildren(crearTabla([
        { titulo: 'Lote', celda: (l) => l.lote },
        { titulo: 'Ingresó', celda: (l) => fecha(l.fecha_ingreso) },
        { titulo: 'Vence', celda: (l) => fecha(l.fecha_vencimiento) },
        { titulo: 'Estado', celda: (l) => crearInsignia(ESTADOS_LOTE[l.alerta]) },
        { titulo: 'Stock', num: true, celda: (l) => `${cantidad(l.stock)} ${u(l)}` },
        { titulo: 'Defectuoso', num: true, celda: (l) => Number(l.stock_defectuoso) > 0 ? `${cantidad(l.stock_defectuoso)} ${u(l)}` : '—' },
        { titulo: 'Costo real', num: true, celda: (l) => dinero(l.costo_unitario_base) },
        { titulo: 'Estante', celda: (l) => l.estante || '—' },
        { titulo: 'Acciones', celda: (l) => {
            const caja = document.createElement('div');
            caja.className = 'acciones-fila';
            caja.append(
                boton('Salida', 'boton-secundario', () => abrirAccion(l, 'salida')),
                boton('Ajustar', 'boton-secundario', () => abrirAccion(l, 'ajuste')),
                boton('Estante', 'boton-secundario', () => abrirAccion(l, 'estante')),
                boton('Dar de baja', 'boton-peligro', () => abrirAccion(l, 'baja'))
            );
            return caja;
        } }
    ], lotesVisibles(), { vacio: 'Este producto no tiene lotes con stock.' }));
}

async function abrirLotes(producto) {
    try {
        estado.producto = producto;
        estado.lotes = await api.listarLotes(producto.producto_id);
        $('tituloLotes').textContent = `Lotes de ${producto.producto} (${producto.codigo})`;
        $('panelLotes').hidden = false;
        cerrarAccion();
        dibujarLotes();
        $('panelLotes').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
        mostrarError(error);
    }
}

// ------------------------------------------------------------------ acciones sobre un lote
const TITULOS = {
    salida: 'Registrar salida (consumo, uso personal o merma)',
    ajuste: 'Ajustar el stock por conteo',
    estante: 'Cambiar el estante',
    baja: 'Dar de baja el lote completo'
};

function abrirAccion(lote, tipo) {
    estado.lote = lote;
    estado.accion = tipo;
    $('tituloAccion').textContent = `${TITULOS[tipo]} · lote ${lote.lote}`;
    $('campoMotivo').hidden = tipo !== 'salida';
    $('campoCantidad').hidden = tipo !== 'salida' && tipo !== 'ajuste';
    $('campoEstante').hidden = tipo !== 'estante';
    $('campoObs').hidden = tipo === 'estante';

    const u = textoUnidad(lote.unidad_base);
    $('lblCantidad').textContent = tipo === 'salida' ? `Cantidad que sale (${u})` : `Stock contado (${u})`;
    $('inpCantidad').step = lote.unidad_base === 'kilo' ? '0.001' : '1';
    $('inpCantidad').value = tipo === 'ajuste' ? String(Number(lote.stock)) : '';
    $('inpEstante').value = lote.estante || '';
    $('txtObs').value = '';
    $('lblObs').textContent = tipo === 'salida' ? 'Observación (opcional)' : 'Motivo (obligatorio)';
    $('btnAplicar').textContent = tipo === 'baja' ? 'Dar de baja' : 'Aplicar';
    $('btnAplicar').className = tipo === 'baja' ? 'boton boton-peligro' : 'boton';
    mostrarErrorAccion('');
    $('panelAccion').hidden = false;
    $('panelAccion').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cerrarAccion() {
    estado.lote = null;
    estado.accion = null;
    $('panelAccion').hidden = true;
}

function mostrarErrorAccion(texto) {
    $('errorAccion').textContent = texto;
    $('errorAccion').hidden = !texto;
}

function validarAccion() {
    const l = estado.lote;
    const obs = $('txtObs').value.trim();
    const soloEnteros = l.unidad_base === 'unidad';
    if (estado.accion === 'salida') {
        const c = num($('inpCantidad').value);
        if (!(c > 0)) return 'La cantidad debe ser mayor que 0.';
        if (soloEnteros && !Number.isInteger(c)) return 'Este producto solo admite cantidades enteras.';
        if (c > Number(l.stock) + 1e-9) return `Solo hay ${cantidad(l.stock)} en este lote.`;
    }
    if (estado.accion === 'ajuste') {
        const c = num($('inpCantidad').value);
        if (Number.isNaN(c) || c < 0) return 'Escribe el stock contado (0 o más).';
        if (soloEnteros && !Number.isInteger(c)) return 'Este producto solo admite cantidades enteras.';
        if (c === Number(l.stock)) return 'El stock contado es igual al del sistema: no hay nada que ajustar.';
        if (!obs) return 'Explica el motivo del ajuste.';
    }
    if (estado.accion === 'baja' && !obs) return 'Explica por qué se da de baja el lote.';
    return null;
}

async function aplicarAccion() {
    mostrarErrorAccion('');
    const problema = validarAccion();
    if (problema) { mostrarErrorAccion(problema); return; }

    const id = estado.lote.id;
    const obs = $('txtObs').value.trim() || null;
    const boton = $('btnAplicar');
    boton.disabled = true;
    try {
        if (estado.accion === 'salida') await api.registrarSalida(id, num($('inpCantidad').value), $('selMotivo').value, obs);
        if (estado.accion === 'ajuste') await api.ajustarStock(id, num($('inpCantidad').value), obs);
        if (estado.accion === 'baja') await api.darBajaLote(id, obs);
        if (estado.accion === 'estante') await api.actualizarEstante(id, $('inpEstante').value.trim() || null);
        mostrarMensaje('Listo. El movimiento quedó en el Kardex.', 'exito');
        await recargar();
    } catch (error) {
        mostrarErrorAccion(traducirError(error));
    } finally {
        boton.disabled = false;
    }
}

async function recargar() {
    estado.productos = await api.listarStockProductos();
    dibujarProductos();
    if (estado.producto) {
        const actual = estado.productos.find((p) => p.producto_id === estado.producto.producto_id);
        if (actual) await abrirLotes(actual);
    }
    cerrarAccion();
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('inventario');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); dibujarProductos(); });
        $('fTexto').addEventListener('input', dibujarProductos);
        const btnVoz = crearBotonVoz($('fTexto'));
        if (btnVoz) {
            const cuadro = $('fTexto');
            const caja = document.createElement('div');
            caja.className = 'buscador-voz';
            cuadro.replaceWith(caja);
            caja.append(cuadro, btnVoz);
        }
        $('fVista').addEventListener('change', dibujarProductos);
        $('chkAgotados').addEventListener('change', dibujarLotes);
        $('btnAplicar').addEventListener('click', aplicarAccion);
        $('btnCancelar').addEventListener('click', cerrarAccion);

        estado.productos = await api.listarStockProductos();
        dibujarProductos();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
