
// compras/js/nueva-compra.js
// Pantalla "Nueva compra". Registra la compra; NO mueve el inventario
// (el stock sube despues, al confirmar la recepcion).
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, cantidad as formatoCantidad, fecha as formatoFecha, hoyLima, porcentaje, redondear2 } from '../../comun/js/formato.js';
import { crearImagenProducto } from '../../comun/js/imagenes.js';
import { reducirImagen } from '../../comun/js/fotos.js';
import { crearBotonVoz } from '../../comun/js/voz.js';
import * as api from './api.js';
import { interpretarDictado } from './dictado.js';
import { calcularCompra, cantidadBase, costoReal, margen, cuadra, vencimientoSugerido, MARGEN_MINIMO_PCT } from './calculos.js';

const MAX_FOTOS = 10;
const $ = (id) => document.getElementById(id);

const estado = {
    proveedores: [],
    productos: [],
    lineas: [],
    fotos: [],
    igvManual: null,
    totalManual: null,
    plazoTocado: false,
    contador: 0
};

function el(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
}

function num(valor) {
    const n = parseFloat(valor);
    return Number.isFinite(n) ? n : 0;
}

function campo(textoEtiqueta, entrada, id) {
    entrada.id = id;
    const caja = el('div', 'campo');
    const etiqueta = el('label', null, textoEtiqueta);
    etiqueta.htmlFor = id;
    caja.append(etiqueta, entrada);
    return caja;
}

function entradaNumero(minimo, paso) {
    const i = document.createElement('input');
    i.type = 'number';
    i.min = String(minimo);
    i.step = paso;
    return i;
}

const textoUnidad = (producto) => (producto.unidad_base === 'kilo' ? 'kg' : 'unid.');

function calcular() {
    const tipo = $('selTipo').value;
    const modo = tipo === 'factura' ? $('selModo').value : 'sin_igv';
    const calc = calcularCompra({
        tipo,
        modoPrecio: modo,
        lineas: estado.lineas.map((l) => ({ cantidad: num(l.inpCant.value), precio: num(l.inpPrecio.value) })),
        descuento: num($('inpDescuento').value),
        isc: num($('inpIsc').value),
        percepcion: num($('inpPercepcion').value)
    });
    const igv = tipo === 'factura' ? (estado.igvManual ?? calc.igv) : 0;
    const totalCalculado = redondear2(calc.subtotal - calc.descuento + calc.isc + igv + calc.percepcion);
    const total = estado.totalManual ?? totalCalculado;
    return { tipo, modo, calc, igv, totalCalculado, total };
}

function escribirSiNoEscribe(entrada, valor) {
    if (document.activeElement !== entrada) entrada.value = valor === null ? '' : valor.toFixed(2);
}

function actualizarTodo() {
    const r = calcular();

    $('valSubtotal').textContent = dinero(r.calc.subtotal);
    escribirSiNoEscribe($('inpIgv'), r.igv);
    escribirSiNoEscribe($('inpTotal'), r.total);

    const sinCuadre = !cuadra(r.total, r.totalCalculado);
    const aviso = $('avisoImportes');
    if (r.calc.descuentoExcede) {
        aviso.textContent = 'El descuento no puede ser mayor que el subtotal.';
        aviso.hidden = false;
    } else if (sinCuadre) {
        aviso.textContent = `Los importes no cuadran: el cálculo da ${dinero(r.totalCalculado)} y el total escrito es ${dinero(r.total)}.`;
        aviso.hidden = false;
    } else {
        aviso.hidden = true;
    }
    $('avisoManual').hidden = estado.igvManual === null && estado.totalManual === null;

    estado.lineas.forEach((l, i) => {
        const cantBase = cantidadBase(num(l.inpCant.value), num(l.inpUpp.value));
        const costo = costoReal({
            subtotalLinea: r.calc.lineas[i].subtotal,
            subtotalCompra: r.calc.subtotal,
            total: r.total,
            cantidadBase: cantBase
        });
        const m = margen(l.producto.precio_venta, costo);

        l.valBase.textContent = `${formatoCantidad(cantBase)} ${textoUnidad(l.producto)}`;
        l.valSub.textContent = dinero(r.calc.lineas[i].subtotal);
        l.valCosto.textContent = costo === null ? '—' : dinero(costo);

        l.valMargen.classList.toggle('margen-bajo', m.nivel === 'bajo');
        if (m.nivel === 'sin_precio') l.valMargen.textContent = 'Sin precio de venta';
        else if (m.nivel === 'sin_dato') l.valMargen.textContent = '—';
        else l.valMargen.textContent = `${dinero(m.monto)} (${porcentaje(m.pct)})${m.nivel === 'bajo' ? ` · menor a ${MARGEN_MINIMO_PCT} %` : ''}`;
    });
}

function actualizarVisibilidad() {
    const tipo = $('selTipo').value;
    const esFactura = tipo === 'factura';
    const conIgv = esFactura && $('selModo').value === 'con_igv';

    $('campoNro').hidden = tipo === 'sin_comprobante';
    $('campoModo').hidden = !esFactura;
    $('filaIsc').hidden = !esFactura || conIgv;
    $('filaIgv').hidden = !esFactura;
    $('filaPercepcion').hidden = !esFactura;
    $('campoPlazo').hidden = $('selCondicion').value !== 'credito';
    $('lblDescuento').textContent = conIgv ? 'Descuento (con IGV)' : 'Descuento';

    const sufijo = esFactura ? (conIgv ? ' (con IGV)' : ' (sin IGV)') : '';
    estado.lineas.forEach((l) => { l.etiquetaPrecio.textContent = `Precio por presentación${sufijo}`; });
}

function plazoDelProveedor() {
    const p = estado.proveedores.find((x) => String(x.id) === $('selProveedor').value);
    return p ? p.plazo_credito_dias : 0;
}

function crearLinea(producto) {
    estado.contador += 1;
    const n = estado.contador;
    const linea = { producto, ultima: null, vencTocado: false };

    const caja = el('div', 'linea');

    const cab = el('div', 'linea-cabecera');
    cab.appendChild(crearImagenProducto(producto.codigo, producto.nombre));
    const nombre = el('div', 'linea-nombre');
    nombre.append(el('strong', null, producto.nombre), document.createElement('br'),
                  el('span', 'linea-codigo', `Código ${producto.codigo} · se vende por ${producto.unidad_base}`));
    const quitar = el('button', 'boton boton-secundario', 'Quitar');
    quitar.type = 'button';
    quitar.addEventListener('click', () => {
        estado.lineas = estado.lineas.filter((x) => x !== linea);
        caja.remove();
        $('sinLineas').hidden = estado.lineas.length > 0;
        actualizarTodo();
    });
    cab.append(nombre, quitar);

    const selPres = document.createElement('select');
    selPres.append(new Option(`Por ${producto.unidad_base}`, ''));
    producto.presentaciones.forEach((p) => selPres.append(new Option(`${p.nombre} (${formatoCantidad(p.unidades_base)} ${textoUnidad(producto)})`, String(p.id))));

    const inpUpp = entradaNumero(0, 'any');
    const inpCant = entradaNumero(0, 'any');
    const inpPrecio = entradaNumero(0, 'any');
    const inpVenc = document.createElement('input');
    inpVenc.type = 'date';

    Object.assign(linea, { selPres, inpUpp, inpCant, inpPrecio, inpVenc });

    const datos = el('div', 'linea-datos');
    const campoPrecio = campo('Precio por presentación', inpPrecio, `lin${n}-precio`);
    linea.etiquetaPrecio = campoPrecio.querySelector('label');
    datos.append(
        campo('Presentación', selPres, `lin${n}-pres`),
        campo(`${producto.unidad_base === 'kilo' ? 'Kilos' : 'Unidades'} por presentación`, inpUpp, `lin${n}-upp`),
        campo('Cantidad', inpCant, `lin${n}-cant`),
        campoPrecio,
        campo(producto.vida_util_dias ? 'Vencimiento' : 'Vencimiento (obligatorio)', inpVenc, `lin${n}-venc`)
    );

    const calculo = el('div', 'linea-calculo');
    const dato = (titulo) => {
        const caja2 = el('div', 'dato-calculado');
        const valor = el('strong', null, '—');
        caja2.append(el('small', null, titulo), valor);
        calculo.appendChild(caja2);
        return valor;
    };
    linea.valBase = dato('Total en unidades base');
    linea.valSub = dato('Subtotal (sin IGV)');
    linea.valCosto = dato('Costo real por unidad (con IGV)');
    linea.valMargen = dato('Ganancia por unidad');

    const pv = el('div', 'linea-precio-venta');
    const inpPV = entradaNumero(0, '0.01');
    inpPV.value = Number(producto.precio_venta).toFixed(2);
    inpPV.id = `lin${n}-pv`;
    const etiquetaPV = el('label', null, 'Precio de venta (con IGV):');
    etiquetaPV.htmlFor = inpPV.id;
    const btnPV = el('button', 'boton boton-secundario', 'Actualizar precio');
    btnPV.type = 'button';
    pv.append(etiquetaPV, inpPV, btnPV);
    linea.inpPV = inpPV;

    linea.pista = el('div', 'linea-pista');
    linea.alerta = el('div', 'linea-alerta');
    linea.alerta.hidden = true;

    caja.append(cab, datos, calculo, pv, linea.pista, linea.alerta);

    const aplicarPresentacion = () => {
        const p = producto.presentaciones.find((x) => String(x.id) === selPres.value);
        inpUpp.value = p ? String(p.unidades_base) : '1';
        inpUpp.disabled = !p;
    };
    selPres.addEventListener('change', () => { aplicarPresentacion(); actualizarTodo(); });
    if (producto.presentaciones.length > 0) selPres.value = String(producto.presentaciones[0].id);
    aplicarPresentacion();

    inpVenc.value = vencimientoSugerido($('inpFecha').value, producto.vida_util_dias);
    inpVenc.addEventListener('input', () => { linea.vencTocado = true; revisarVencimiento(linea); });
    [inpUpp, inpCant, inpPrecio].forEach((i) => i.addEventListener('input', actualizarTodo));

    btnPV.addEventListener('click', () => cambiarPrecio(linea));

    estado.lineas.push(linea);
    $('contLineas').appendChild(caja);
    $('sinLineas').hidden = true;
    actualizarVisibilidad();
    actualizarTodo();
    inpCant.focus();

    api.ultimaCompraProducto(producto.id).then((u) => {
        if (!u) { linea.pista.textContent = 'Primera compra de este producto.'; return; }
        linea.ultima = u;
        linea.pista.textContent = `Última compra: ${formatoFecha(u.fecha_compra)} · ${u.proveedor} · ${dinero(u.costo_unitario_base)} por ${textoUnidad(producto)} · vencía ${formatoFecha(u.fecha_vencimiento)}`;
        revisarVencimiento(linea);
    }).catch(() => {});
}

function revisarVencimiento(linea) {
    const repite = linea.ultima && linea.inpVenc.value && linea.inpVenc.value === linea.ultima.fecha_vencimiento;
    linea.alerta.hidden = !repite;
    if (repite) linea.alerta.textContent = 'Esta fecha de vencimiento es igual a la de la compra anterior. Confirma que sea correcta.';
}

async function cambiarPrecio(linea) {
    const nuevo = num(linea.inpPV.value);
    const producto = linea.producto;
    if (!(nuevo >= 0) || nuevo === Number(producto.precio_venta)) {
        mostrarMensaje('El precio no cambió.', 'info');
        return;
    }
    if (!window.confirm(`¿Cambiar el precio de venta de ${producto.nombre} de ${dinero(producto.precio_venta)} a ${dinero(nuevo)}?`)) return;
    try {
        await api.cambiarPrecioVenta(producto, nuevo);
        producto.precio_venta = nuevo;
        estado.lineas.filter((l) => l.producto.id === producto.id).forEach((l) => { l.inpPV.value = nuevo.toFixed(2); });
        actualizarTodo();
        mostrarMensaje('Precio de venta actualizado.', 'exito');
    } catch (error) {
        mostrarError(error);
    }
}

function buscarProducto(texto) {
    const t = texto.trim().toLowerCase();
    if (!t) return null;
    const exacto = estado.productos.find((p) => `${p.codigo} — ${p.nombre}`.toLowerCase() === t || p.codigo.toLowerCase() === t);
    if (exacto) return exacto;
    const coinciden = estado.productos.filter((p) => p.nombre.toLowerCase().includes(t));
    return coinciden.length === 1 ? coinciden[0] : null;
}

function agregarDesdeBuscador() {
    const producto = buscarProducto($('inpProducto').value);
    if (!producto) {
        mostrarMensaje('No encontré ese producto. Elige uno de la lista o escribe su código exacto.', 'aviso');
        return;
    }
    $('inpProducto').value = '';
    crearLinea(producto);
}

// ------------------------------ dictado de productos
function numeroDe(texto) {
    const t = String(texto).trim().replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
}

function armarDictado() {
    const caja = el('div', 'dictado');
    caja.appendChild(el('p', 'campo-ayuda', 'También puedes dictar: producto, cantidad, vencimiento y costo por unidad. Ej.: "rellenitas fresa 12 unidades vence 25 de agosto del 2027 costo 0.45".'));

    const fila = el('div', 'agregar-producto');
    const inpDictado = document.createElement('input');
    inpDictado.type = 'text';
    inpDictado.id = 'inpDictado';
    inpDictado.placeholder = 'Dicta o escribe la frase';
    inpDictado.autocomplete = 'off';
    inpDictado.maxLength = 200;
    const btnEntender = el('button', 'boton boton-secundario', 'Entender');
    btnEntender.type = 'button';
    btnEntender.id = 'btnEntender';
    const btnVoz = crearBotonVoz(inpDictado, {
        alTexto: (texto, final) => {
            inpDictado.value = texto;
            if (final) entender();
        }
    });
    fila.appendChild(inpDictado);
    if (btnVoz) fila.appendChild(btnVoz);
    fila.appendChild(btnEntender);
    caja.appendChild(fila);

    const revision = el('div', 'dictado-revision');
    revision.id = 'revisionDictado';
    revision.hidden = true;
    caja.appendChild(revision);

    let elegido = null;

    function pintar(r) {
        revision.replaceChildren();
        elegido = r.producto;
        revision.appendChild(el('strong', null, 'Entendí:'));

        const filaProducto = el('div', 'dictado-producto');
        const dibujarProducto = () => {
            filaProducto.replaceChildren();
            if (elegido) {
                filaProducto.append(el('span', null, 'Producto: '), el('strong', null, elegido.nombre), el('span', 'linea-codigo', ` · ${elegido.codigo}`));
            } else if (r.opciones.length) {
                filaProducto.appendChild(el('div', null, '¿Cuál de estos es?'));
                r.opciones.forEach((p) => {
                    const b = el('button', 'boton boton-secundario', p.nombre);
                    b.type = 'button';
                    b.addEventListener('click', () => { elegido = p; dibujarProducto(); actualizarBoton(); });
                    filaProducto.appendChild(b);
                });
            } else {
                filaProducto.appendChild(el('span', 'dictado-falta', 'Producto: no lo encontré. Intenta de nuevo con el nombre o el código.'));
            }
        };
        dibujarProducto();
        revision.appendChild(filaProducto);

        const inpCantidad = document.createElement('input');
        inpCantidad.type = 'text';
        inpCantidad.inputMode = 'decimal';
        inpCantidad.value = r.cantidad === null ? '' : String(r.cantidad);
        const inpCosto = document.createElement('input');
        inpCosto.type = 'text';
        inpCosto.inputMode = 'decimal';
        inpCosto.value = r.costo === null ? '' : String(r.costo);
        const inpFechaV = document.createElement('input');
        inpFechaV.type = 'date';
        inpFechaV.value = r.vencimiento || '';

        const tipo = $('selTipo').value;
        const sufijo = tipo === 'factura' ? ($('selModo').value === 'con_igv' ? ' (con IGV)' : ' (sin IGV)') : '';
        const campos = el('div', 'fila-campos');
        campos.append(
            campo('Cantidad (unidades)', inpCantidad, 'dic-cantidad'),
            campo(`Costo por unidad${sufijo}`, inpCosto, 'dic-costo'),
            campo('Vencimiento', inpFechaV, 'dic-venc')
        );
        revision.appendChild(campos);

        if (r.avisos.length) {
            const lista = el('ul', 'dictado-avisos');
            r.avisos.forEach((a) => lista.appendChild(el('li', null, a)));
            revision.appendChild(lista);
        }

        const error = el('p', 'mensaje-error');
        error.hidden = true;
        const acciones = el('div', 'dictado-acciones');
        const btnAgregar = el('button', 'boton', 'Agregar a la compra');
        btnAgregar.type = 'button';
        const btnDescartar = el('button', 'boton boton-secundario', 'Descartar');
        btnDescartar.type = 'button';
        acciones.append(btnAgregar, btnDescartar);
        revision.append(error, acciones);

        function actualizarBoton() { btnAgregar.disabled = !elegido; }
        actualizarBoton();

        btnDescartar.addEventListener('click', () => { revision.hidden = true; revision.replaceChildren(); });
        btnAgregar.addEventListener('click', () => {
            const cant = numeroDe(inpCantidad.value);
            const costo = numeroDe(inpCosto.value);
            let problema = '';
            if (!elegido) problema = 'Elige el producto.';
            else if (cant === null || Number.isNaN(cant) || cant <= 0) problema = 'Escribe la cantidad (mayor que 0).';
            else if (elegido.unidad_base === 'unidad' && !Number.isInteger(cant)) problema = 'Este producto se cuenta por unidades enteras.';
            else if (Number.isNaN(costo) || (costo !== null && costo < 0)) problema = 'El costo no es válido.';
            else if (inpFechaV.value && inpFechaV.value < hoyLima()) problema = 'El vencimiento ya pasó.';
            if (problema) { error.textContent = problema; error.hidden = false; return; }

            crearLinea(elegido);
            const linea = estado.lineas[estado.lineas.length - 1];
            linea.selPres.value = '';
            linea.selPres.dispatchEvent(new Event('change'));
            linea.inpCant.value = String(cant);
            if (costo !== null) linea.inpPrecio.value = String(costo);
            if (inpFechaV.value) { linea.inpVenc.value = inpFechaV.value; linea.vencTocado = true; revisarVencimiento(linea); }
            actualizarTodo();
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

            mostrarMensaje(`Agregado: ${elegido.nombre} · ${cant}${costo === null ? ' · falta el costo' : ''}`, costo === null ? 'aviso' : 'exito');
            inpDictado.value = '';
            revision.hidden = true;
            revision.replaceChildren();
        });
        revision.hidden = false;
    }

    function entender() {
        const texto = inpDictado.value.trim();
        if (!texto) { mostrarMensaje('Dicta o escribe primero la frase.', 'aviso'); return; }
        pintar(interpretarDictado(texto, estado.productos, hoyLima()));
    }

    btnEntender.addEventListener('click', entender);
    inpDictado.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); entender(); } });
    return caja;
}

function dibujarFotos() {
    const cont = $('contFotos');
    cont.replaceChildren();
    estado.fotos.forEach((foto, i) => {
        const caja = el('div', 'foto-previa');
        const img = document.createElement('img');
        img.src = foto.url;
        img.alt = `Foto ${i + 1} del comprobante`;
        const quitar = el('button', null, '×');
        quitar.type = 'button';
        quitar.setAttribute('aria-label', `Quitar foto ${i + 1}`);
        quitar.addEventListener('click', () => {
            URL.revokeObjectURL(foto.url);
            estado.fotos.splice(i, 1);
            dibujarFotos();
        });
        caja.append(img, quitar);
        cont.appendChild(caja);
    });
}

async function agregarFotos(archivos) {
    for (const archivo of archivos) {
        if (estado.fotos.length >= MAX_FOTOS) {
            mostrarMensaje(`Máximo ${MAX_FOTOS} fotos por compra.`, 'aviso');
            break;
        }
        try {
            const blob = await reducirImagen(archivo);
            estado.fotos.push({ blob, url: URL.createObjectURL(blob) });
        } catch (error) {
            mostrarMensaje(`${archivo.name}: ${error.message}`, 'error');
        }
    }
    dibujarFotos();
}

function validar() {
    const r = calcular();
    if (!$('selProveedor').value) return 'Elige el proveedor.';
    if (!$('inpFecha').value) return 'Escribe la fecha de la compra.';
    if ($('inpFecha').value > hoyLima()) return 'La fecha de compra no puede ser futura.';
    if (r.tipo !== 'sin_comprobante' && !$('inpNro').value.trim()) return 'Escribe el número del comprobante.';
    if (estado.lineas.length === 0) return 'Agrega al menos un producto.';

    for (const l of estado.lineas) {
        const nombre = l.producto.nombre;
        if (!(num(l.inpCant.value) > 0)) return `${nombre}: la cantidad debe ser mayor que 0.`;
        if (!(num(l.inpUpp.value) > 0)) return `${nombre}: las unidades por presentación deben ser mayores que 0.`;
        if (l.inpPrecio.value === '' || num(l.inpPrecio.value) < 0) return `${nombre}: escribe el precio.`;
        if (!l.inpVenc.value) return `${nombre}: escribe la fecha de vencimiento.`;
        if (l.inpVenc.value < hoyLima()) return `${nombre}: el vencimiento ya pasó.`;
    }
    if (r.calc.descuentoExcede) return 'El descuento no puede ser mayor que el subtotal.';
    if (!cuadra(r.total, r.totalCalculado)) return 'Los importes no cuadran. Revisa el IGV y el total.';
    if ($('selCondicion').value === 'credito' && $('inpPlazo').value !== '' && num($('inpPlazo').value) < 0) return 'El plazo no puede ser negativo.';
    return null;
}

function armarDatos() {
    const r = calcular();
    const credito = $('selCondicion').value === 'credito';
    return {
        proveedorId: Number($('selProveedor').value),
        fecha: $('inpFecha').value,
        tipo: r.tipo,
        nro: r.tipo === 'sin_comprobante' ? null : $('inpNro').value.trim(),
        descuento: r.calc.descuento,
        isc: r.calc.isc,
        igv: r.igv,
        percepcion: r.calc.percepcion,
        total: r.total,
        condicion: credito ? 'credito' : 'contado',
        plazo: credito && $('inpPlazo').value !== '' ? parseInt($('inpPlazo').value, 10) : null,
        observacion: $('txtObservacion').value.trim() || null,
        items: estado.lineas.map((l, i) => ({
            producto_id: l.producto.id,
            presentacion_id: l.selPres.value ? Number(l.selPres.value) : null,
            cantidad: num(l.inpCant.value),
            unidades_por_presentacion: l.selPres.value ? num(l.inpUpp.value) : null,
            precio: r.calc.lineas[i].precioBase,
            subtotal: r.calc.lineas[i].subtotal,
            fecha_vencimiento: l.inpVenc.value
        }))
    };
}

function mostrarErrorForm(texto) {
    const caja = $('errorForm');
    caja.textContent = texto;
    caja.hidden = false;
    caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function guardar() {
    $('errorForm').hidden = true;
    const problema = validar();
    if (problema) { mostrarErrorForm(problema); return; }

    const datos = armarDatos();
    const boton = $('btnGuardar');
    boton.disabled = true;
    boton.textContent = 'Guardando...';

    let compraId;
    try {
        compraId = await api.registrarCompra(datos);
    } catch (error) {
        mostrarErrorForm(traducirError(error));
        boton.disabled = false;
        boton.textContent = 'Guardar compra';
        return;
    }

    let fallidas = 0;
    for (let i = 0; i < estado.fotos.length; i++) {
        try {
            await api.subirFotoComprobante(compraId, estado.fotos[i].blob, `${Date.now()}-${i + 1}.jpg`);
        } catch (error) {
            fallidas += 1;
        }
    }
    mostrarExito(compraId, datos.total, fallidas);
}

function mostrarExito(compraId, total, fotosFallidas) {
    $('pantallaCompra').hidden = true;
    $('pantallaExito').hidden = false;
    $('textoExito').textContent = `Compra N.º ${compraId} por ${dinero(total)}.`;
    if (fotosFallidas > 0) {
        mostrarMensaje(`La compra se guardó, pero ${fotosFallidas} foto(s) no se pudieron subir.`, 'aviso', 9000);
    }
    window.scrollTo(0, 0);
}

function conectarEventos() {
    $('btnAgregar').addEventListener('click', agregarDesdeBuscador);
    $('inpProducto').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); agregarDesdeBuscador(); } });

    $('selTipo').addEventListener('change', () => { actualizarVisibilidad(); actualizarTodo(); });
    $('selModo').addEventListener('change', () => { actualizarVisibilidad(); actualizarTodo(); });
    $('selCondicion').addEventListener('change', () => {
        if ($('selCondicion').value === 'credito' && !estado.plazoTocado) $('inpPlazo').value = String(plazoDelProveedor());
        actualizarVisibilidad();
    });
    $('selProveedor').addEventListener('change', () => {
        if ($('selCondicion').value === 'credito' && !estado.plazoTocado) $('inpPlazo').value = String(plazoDelProveedor());
    });
    $('inpPlazo').addEventListener('input', () => { estado.plazoTocado = true; });

    $('inpFecha').addEventListener('change', () => {
        estado.lineas.forEach((l) => {
            if (!l.vencTocado) l.inpVenc.value = vencimientoSugerido($('inpFecha').value, l.producto.vida_util_dias);
            revisarVencimiento(l);
        });
    });

    ['inpDescuento', 'inpIsc', 'inpPercepcion'].forEach((id) => $(id).addEventListener('input', actualizarTodo));
    $('inpIgv').addEventListener('input', () => {
        estado.igvManual = $('inpIgv').value === '' ? null : num($('inpIgv').value);
        actualizarTodo();
    });
    $('inpTotal').addEventListener('input', () => {
        estado.totalManual = $('inpTotal').value === '' ? null : num($('inpTotal').value);
        actualizarTodo();
    });
    $('btnRecalcular').addEventListener('click', () => {
        estado.igvManual = null;
        estado.totalManual = null;
        $('inpIgv').blur();
        $('inpTotal').blur();
        actualizarTodo();
    });

    $('inpFotos').addEventListener('change', async (e) => {
        const archivos = Array.from(e.target.files);
        e.target.value = '';
        await agregarFotos(archivos);
    });

    $('btnGuardar').addEventListener('click', guardar);
    $('btnOtra').addEventListener('click', () => location.reload());
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        const [proveedores, productos] = await Promise.all([api.listarProveedores(), api.listarProductos()]);
        estado.proveedores = proveedores;
        estado.productos = productos;

        $('selProveedor').append(new Option('Elige un proveedor', ''));
        proveedores.forEach((p) => $('selProveedor').append(new Option(p.ruc ? `${p.empresa} (RUC ${p.ruc})` : `${p.empresa} (sin RUC)`, String(p.id))));
        productos.forEach((p) => $('listaProductos').append(new Option('', `${p.codigo} — ${p.nombre}`)));

        $('inpFecha').value = hoyLima();
        $('inpFecha').max = hoyLima();

        $('btnAgregar').closest('.agregar-producto').after(armarDictado());
        conectarEventos();
        actualizarVisibilidad();
        actualizarTodo();
        $('pantallaCompra').hidden = false;
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
            