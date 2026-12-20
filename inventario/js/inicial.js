// inventario/js/inicial.js
// Carga rapida del inventario que ya existe en la tienda, pensada para el celular.
// Un producto por vez: busca por codigo, completa los datos, foto opcional, "Guardar y siguiente".
// Lo guardado en la base lo hace la funcion cargar_producto_inicial (todo o nada).
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { cantidad as formatoCantidad, fecha, hoyLima, sumarDias, dinero, fechaHora } from '../../comun/js/formato.js';
import { reducirImagen } from '../../comun/js/fotos.js';
import { crearImagenProducto, codigoValidoParaFoto, IMAGEN_REFERENCIAL } from '../../comun/js/imagenes.js';
import * as api from './api-inicial.js';
import { leerNumero, margen, validarCarga, validarCorreccion } from './calculos-inicial.js';

const $ = (id) => document.getElementById(id);
const textoUnidad = (u) => (u === 'kilo' ? 'kg' : 'unid.');

const estado = {
    codigoBuscado: '',
    producto: null,
    foto: null,
    recordar: {},
    ocupado: false
};

function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
}

function llenarSelect(select, filas, valorTexto, textoVacio) {
    const previo = select.value;
    select.replaceChildren();
    if (textoVacio !== null) select.append(new Option(textoVacio, ''));
    for (const f of filas) select.append(new Option(valorTexto(f), String(f.id)));
    if ([...select.options].some((o) => o.value === previo)) select.value = previo;
}

function mostrarErrorEnPantalla(texto) {
    $('errorGuardar').textContent = texto;
    $('errorGuardar').hidden = !texto;
}

// ------------------------------------------------------------------ catalogos
async function cargarCategorias() {
    llenarSelect($('selCategoria'), await api.listarCategorias(), (c) => c.nombre, 'Elige…');
}
async function cargarMarcas() {
    llenarSelect($('selMarca'), await api.listarMarcas(), (m) => m.nombre, 'Sin marca');
}
async function cargarProveedores() {
    llenarSelect($('selProveedor'), await api.listarProveedores(), (p) => p.empresa, 'Ninguno');
}

// "+ Nueva": muestra una casilla para escribir el nombre y crearlo al instante
function configurarCreador({ boton, fila, entrada, crear, crearApi, recargar, select, etiqueta }) {
    $(boton).addEventListener('click', () => {
        $(fila).hidden = !$(fila).hidden;
        if (!$(fila).hidden) $(entrada).focus();
    });
    $(crear).addEventListener('click', async () => {
        const nombre = $(entrada).value.trim();
        if (!nombre) { mostrarMensaje(`Escribe el nombre ${etiqueta}.`, 'aviso'); return; }
        $(crear).disabled = true;
        try {
            const id = await crearApi(nombre);
            await recargar();
            $(select).value = String(id);
            $(entrada).value = '';
            $(fila).hidden = true;
            mostrarMensaje(`Creado: ${nombre}`, 'exito');
        } catch (error) {
            mostrarError(error);
        } finally {
            $(crear).disabled = false;
        }
    });
}

// ------------------------------------------------------------------ foto
function liberarFoto() {
    if (estado.foto && estado.foto.url) URL.revokeObjectURL(estado.foto.url);
    estado.foto = null;
}

function dibujarFoto() {
    const zona = $('zonaFoto');
    if (estado.foto) {
        const img = el('img', 'foto-local');
        img.alt = 'Foto nueva';
        img.src = estado.foto.url;
        zona.replaceChildren(img);
    } else if (estado.producto) {
        zona.replaceChildren(crearImagenProducto(estado.producto.codigo, 'Foto del producto'));
    } else {
        const img = el('img', 'imagen-producto');
        img.alt = 'Sin foto';
        img.src = IMAGEN_REFERENCIAL;
        zona.replaceChildren(img);
    }

    const permitida = codigoValidoParaFoto(estado.codigoBuscado);
    $('btnFoto').disabled = !permitida || estado.ocupado;
    if (!permitida) {
        $('notaFoto').textContent = 'Este código tiene símbolos que no se pueden usar en el nombre de una foto (solo letras, números, - _ .).';
    } else if (estado.foto) {
        $('notaFoto').textContent = 'Foto lista: se sube al guardar.';
    } else {
        $('notaFoto').textContent = 'Opcional. Se guarda en dos tamaños (normal y miniatura).';
    }
}

async function alElegirFoto() {
    const archivo = $('inpFoto').files[0];
    if (!archivo) return;
    $('btnFoto').disabled = true;
    $('notaFoto').textContent = 'Preparando la foto…';
    try {
        const normal = await reducirImagen(archivo, { ladoMaximo: 800, bytesMaximos: 150 * 1024 });
        const mini = await reducirImagen(archivo, { ladoMaximo: 320, bytesMaximos: 40 * 1024 });
        liberarFoto();
        estado.foto = { normal, mini, url: URL.createObjectURL(normal) };
    } catch (error) {
        mostrarError(error);
    } finally {
        $('inpFoto').value = '';
        dibujarFoto();
    }
}

// ------------------------------------------------------------------ formulario
function leerFormulario() {
    const sel = (id) => { const v = $(id).value; return v === '' ? null : Number(v); };
    const txt = (id) => { const t = $(id).value.trim(); return t === '' ? null : t; };
    return {
        producto_id: estado.producto ? estado.producto.id : null,
        codigo: estado.producto ? estado.producto.codigo : estado.codigoBuscado,
        nombre: txt('inpNombre'),
        categoria_id: sel('selCategoria'),
        marca_id: sel('selMarca'),
        unidad_base: $('selUnidad').value,
        conservacion: $('selConservacion').value,
        vida_util_dias: estado.producto ? estado.producto.vida_util_dias : null,
        stock_minimo: leerNumero($('inpMinimo').value),
        precio_venta: leerNumero($('inpPrecio').value),
        proveedor_id: sel('selProveedor'),
        cantidad: leerNumero($('inpCantidad').value),
        costo: leerNumero($('inpCosto').value),
        fecha_vencimiento: $('inpVenc').value || null,
        estante: txt('inpEstante')
    };
}

function actualizarMargen() {
    const m = margen(leerNumero($('inpPrecio').value), leerNumero($('inpCosto').value));
    const texto = $('textoMargen');
    texto.className = 'texto-margen';
    if (m.nivel === 'sin_dato') { texto.textContent = ''; return; }
    if (m.nivel === 'perdida') {
        texto.textContent = `Ojo: vendes por debajo del costo (pierdes ${dinero(-m.monto)} por unidad).`;
        texto.classList.add('margen-perdida');
    } else {
        texto.textContent = `Ganas ${dinero(m.monto)} por unidad (${m.pct} % del precio).${m.nivel === 'bajo' ? ' Margen bajo.' : ''}`;
        texto.classList.add(m.nivel === 'bajo' ? 'margen-bajo' : 'margen-ok');
    }
}

function ponerAviso(texto, clase) {
    const aviso = $('avisoProducto');
    aviso.textContent = texto;
    aviso.className = `aviso-producto${clase ? ` ${clase}` : ''}`;
    aviso.hidden = !texto;
}

function limpiarStock() {
    for (const id of ['inpCantidad', 'inpCosto', 'inpVenc']) $(id).value = '';
    actualizarMargen();
}

function mostrarPaneles(visible) {
    $('panelProducto').hidden = !visible;
    $('panelStock').hidden = !visible;
    $('barraGuardar').hidden = !visible;
}

function empezarDeNuevo() {
    estado.codigoBuscado = '';
    estado.producto = null;
    liberarFoto();
    mostrarPaneles(false);
    ponerAviso('', '');
    mostrarErrorEnPantalla('');
    $('inpCodigo').value = '';
    $('inpCodigo').focus();
}

async function buscar() {
    const codigo = $('inpCodigo').value.trim();
    if (!codigo) { mostrarMensaje('Escribe el código del producto.', 'aviso'); $('inpCodigo').focus(); return; }
    $('btnBuscar').disabled = true;
    mostrarErrorEnPantalla('');
    try {
        const producto = await api.buscarProducto(codigo);
        liberarFoto();
        estado.codigoBuscado = codigo;
        estado.producto = producto || null;
        limpiarStock();

        if (producto) {
            $('inpNombre').value = producto.nombre;
            $('selCategoria').value = String(producto.categoria_id);
            $('selMarca').value = producto.marca_id ? String(producto.marca_id) : '';
            $('selUnidad').value = producto.unidad_base;
            $('selConservacion').value = producto.conservacion;
            $('inpPrecio').value = producto.precio_venta;
            $('inpMinimo').value = Number(producto.stock_minimo) > 0 ? producto.stock_minimo : '';
            $('inpEstante').value = '';
            $('selProveedor').value = '';

            const stock = await api.stockDeProducto(producto.id);
            const actual = stock ? Number(stock.stock) : 0;
            $('selUnidad').disabled = stock !== null && (Number(stock.lotes_con_stock) > 0 || actual > 0);
            $('stockActual').textContent = actual > 0
                ? `Stock actual: ${formatoCantidad(actual)} ${textoUnidad(producto.unidad_base)}. Lo que cargues se suma como un lote nuevo.`
                : 'Todavía no tiene stock.';
            ponerAviso(producto.activo
                ? `Ya existe: ${producto.nombre}. Se actualizan sus datos y se agrega un lote.`
                : `${producto.nombre} está inactivo. Actívalo en Catálogos para poder venderlo.`,
                producto.activo ? 'existente' : 'inactivo');
        } else {
            const r = estado.recordar;
            $('inpNombre').value = '';
            $('selCategoria').value = r.categoria_id || '';
            $('selMarca').value = r.marca_id || '';
            $('selUnidad').value = r.unidad_base || 'unidad';
            $('selUnidad').disabled = false;
            $('selConservacion').value = r.conservacion || 'ambiente';
            $('selProveedor').value = r.proveedor_id || '';
            $('inpPrecio').value = '';
            $('inpMinimo').value = '';
            $('inpEstante').value = r.estante || '';
            $('stockActual').textContent = 'Producto nuevo.';
            ponerAviso('Producto nuevo: completa los datos.', '');
        }
        mostrarPaneles(true);
        dibujarFoto();
        actualizarMargen();
        $('inpNombre').focus();
    } catch (error) {
        mostrarError(error);
    } finally {
        $('btnBuscar').disabled = false;
    }
}

async function guardar() {
    if (estado.ocupado) return;
    const datos = leerFormulario();
    const problema = validarCarga(datos, hoyLima());
    mostrarErrorEnPantalla(problema);
    if (problema) return;

    estado.ocupado = true;
    $('btnGuardar').disabled = true;
    $('btnGuardar').textContent = 'Guardando…';
    try {
        const r = await api.cargarProductoInicial(datos);
        const conStock = datos.cantidad !== null && datos.cantidad > 0;

        // lo que se conserva para el siguiente producto
        estado.recordar = {
            categoria_id: $('selCategoria').value, marca_id: $('selMarca').value,
            proveedor_id: $('selProveedor').value, unidad_base: datos.unidad_base,
            conservacion: datos.conservacion, estante: datos.estante || ''
        };

        let fotoPendiente = false;
        if (estado.foto) {
            try {
                await api.subirFotoProducto(datos.codigo, estado.foto.normal, estado.foto.mini);
                liberarFoto();
            } catch (error) {
                fotoPendiente = true;
                mostrarMensaje(`Se guardó el producto, pero la foto no subió: ${traducirError(error)}`, 'aviso', 9000);
            }
        }

        mostrarMensaje(
            conStock
                ? `Guardado: ${datos.nombre} · ${formatoCantidad(datos.cantidad)} ${textoUnidad(datos.unidad_base)}`
                : `Producto guardado (sin stock): ${datos.nombre}`,
            'exito');
        await recargarHoy();

        if (fotoPendiente) {
            // el producto y su stock ya quedaron: se vacia el stock para no cargarlo dos veces
            // y se deja la foto lista para reintentar con el mismo boton
            estado.producto = { ...(estado.producto || {}), id: r.producto_id, codigo: datos.codigo,
                                vida_util_dias: datos.vida_util_dias, activo: true };
            limpiarStock();
            ponerAviso('La foto no subió. Toca "Guardar y siguiente" otra vez para reintentar solo la foto.', 'inactivo');
        } else {
            empezarDeNuevo();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    } catch (error) {
        mostrarErrorEnPantalla(traducirError(error));
    } finally {
        estado.ocupado = false;
        $('btnGuardar').disabled = false;
        $('btnGuardar').textContent = 'Guardar y siguiente';
        if (!$('panelProducto').hidden) dibujarFoto();
    }
}

// ------------------------------------------------------------------ lo que ya cargaste
let contadorCampos = 0;
function campoDe(etiqueta, entrada) {
    contadorCampos += 1;
    entrada.id = `lote-campo-${contadorCampos}`;
    const caja = el('div', 'campo');
    const rotulo = el('label', '', etiqueta);
    rotulo.htmlFor = entrada.id;
    caja.append(rotulo, entrada);
    return caja;
}
function entradaTexto(valor, maximo) {
    const e = document.createElement('input');
    e.type = 'text';
    e.autocomplete = 'off';
    if (maximo) e.maxLength = maximo;
    e.value = valor === null || valor === undefined ? '' : String(valor);
    return e;
}
function boton(texto, clase, accion) {
    const b = el('button', `boton ${clase}`, texto);
    b.type = 'button';
    b.addEventListener('click', accion);
    return b;
}

// Panel para corregir cantidad, costo, vencimiento y estante de un lote
function crearPanelCorregir(f, alTerminar) {
    const panel = el('div', 'panel-lote');
    const cantidad = entradaTexto(Number(f.stock));
    cantidad.inputMode = 'decimal';
    const costo = entradaTexto(Number(f.costo_unitario_base));
    costo.inputMode = 'decimal';
    const venc = document.createElement('input');
    venc.type = 'date';
    venc.value = f.fecha_vencimiento || '';
    const estante = entradaTexto(f.estante || '', 30);
    const error = el('p', 'mensaje-error');
    error.hidden = true;
    error.setAttribute('role', 'alert');

    const guardarCambios = boton('Guardar cambios', '', async () => {
        const datos = {
            cantidad: leerNumero(cantidad.value),
            costo: leerNumero(costo.value),
            fecha_vencimiento: venc.value || null,
            estante: estante.value.trim() || null
        };
        const problema = validarCorreccion({ ...datos, unidad_base: f.unidad_base }, hoyLima());
        error.textContent = problema;
        error.hidden = !problema;
        if (problema) return;
        guardarCambios.disabled = true;
        try {
            await api.corregirLote(f.inventario_id, datos);
            mostrarMensaje(`Lote corregido: ${f.producto}`, 'exito');
            await alTerminar();
        } catch (e) {
            error.textContent = traducirError(e);
            error.hidden = false;
            guardarCambios.disabled = false;
        }
    });
    const cancelar = boton('Cancelar', 'boton-secundario', () => { panel.hidden = true; });
    const acciones = el('div', 'item-acciones');
    acciones.append(guardarCambios, cancelar);
    panel.append(
        campoDe(`Cantidad (${textoUnidad(f.unidad_base)})`, cantidad),
        campoDe('Costo por unidad (con IGV)', costo),
        campoDe('Vencimiento', venc),
        campoDe('Estante', estante),
        error, acciones);
    panel.hidden = true;
    return panel;
}

// Panel para anular un lote (queda en 0)
function crearPanelAnular(f, alTerminar) {
    const panel = el('div', 'panel-lote');
    const motivo = entradaTexto('Error de carga', 100);
    const error = el('p', 'mensaje-error');
    error.hidden = true;
    error.setAttribute('role', 'alert');
    const si = boton('Sí, anular', 'boton-peligro', async () => {
        const texto = motivo.value.trim();
        if (texto.length < 3) { error.textContent = 'Escribe el motivo de la anulación.'; error.hidden = false; return; }
        si.disabled = true;
        try {
            await api.anularLote(f.inventario_id, texto);
            mostrarMensaje(`Lote anulado: ${f.producto}`, 'exito');
            await alTerminar();
        } catch (e) {
            error.textContent = traducirError(e);
            error.hidden = false;
            si.disabled = false;
        }
    });
    const no = boton('No', 'boton-secundario', () => { panel.hidden = true; });
    const acciones = el('div', 'item-acciones');
    acciones.append(si, no);
    panel.append(
        el('p', '', `¿Anular este lote de ${f.producto}? Quedará en 0 y se registra en el Kardex.`),
        campoDe('Motivo', motivo), error, acciones);
    panel.hidden = true;
    return panel;
}

function crearItemLote(f) {
    const item = el('div', 'item-lote');
    const fila = el('div', 'item-hoy');
    fila.append(crearImagenProducto(f.codigo || '', '', { miniatura: true }));
    const texto = el('div', 'item-hoy-texto');
    texto.append(
        el('div', 'item-hoy-nombre', f.producto || '—'),
        el('div', 'item-hoy-detalle',
            `${f.codigo || ''} · ${formatoCantidad(f.stock)} ${textoUnidad(f.unidad_base)} · costo ${dinero(f.costo_unitario_base)}`
            + ` · vence ${fecha(f.fecha_vencimiento)}${f.estante ? ` · estante ${f.estante}` : ''}`
            + ` · ${fecha(String(f.fecha_recepcion).slice(0, 10))} ${fechaHora(f.fecha_recepcion).slice(-5)}`
            + ` · ${f.lote}`));
    fila.append(texto);
    item.append(fila);

    const acciones = el('div', 'item-acciones');
    acciones.append(boton('Datos del producto', 'boton-secundario', () => {
        $('inpCodigo').value = f.codigo || '';
        buscar();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    item.append(acciones);

    if (f.editable) {
        const corregir = crearPanelCorregir(f, recargarHoy);
        const anular = crearPanelAnular(f, recargarHoy);
        acciones.append(
            boton('Corregir lote', 'boton-secundario', () => { anular.hidden = true; corregir.hidden = !corregir.hidden; }),
            boton('Anular lote', 'boton-secundario', () => { corregir.hidden = true; anular.hidden = !anular.hidden; }));
        item.append(corregir, anular);
    } else {
        item.append(el('p', 'lote-bloqueado', 'Este lote ya tuvo otros movimientos (ventas, salidas…). Corrígelo en Inventario > Stock con "Ajuste por conteo".'));
    }
    return item;
}

async function recargarHoy() {
    const dias = Number($('selDias').value) || 1;
    const filas = await api.lotesCargados(sumarDias(hoyLima(), -(dias - 1)));
    const lista = $('listaHoy');
    if (!filas.length) {
        lista.replaceChildren(el('p', 'vacio', dias === 1 ? 'Todavía no cargaste nada hoy.' : 'No hay cargas en ese período.'));
        return;
    }
    lista.replaceChildren(
        el('p', 'campo-ayuda', `${filas.length} lote(s). Toca "Corregir lote" o "Anular lote" si te equivocaste.`),
        ...filas.map(crearItemLote));
}

// ------------------------------------------------------------------ menu plegable en el celular
function plegarMenuEnCelular() {
    const menu = document.querySelector('.menu');
    if (!menu) return;
    const boton = el('button', 'boton boton-secundario menu-alternar', 'Menú');
    boton.type = 'button';
    boton.setAttribute('aria-expanded', 'false');
    boton.addEventListener('click', () => {
        const abierto = menu.classList.toggle('menu-abierto');
        boton.setAttribute('aria-expanded', String(abierto));
    });
    menu.querySelector('.menu-marca').after(boton);
}

// ------------------------------------------------------------------ inicio
async function iniciar() {
    try {
        const perfil = await exigirSesion('inventario');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);
        plegarMenuEnCelular();

        await Promise.all([cargarCategorias(), cargarMarcas(), cargarProveedores()]);

        configurarCreador({ boton: 'btnNuevaMarca', fila: 'filaNuevaMarca', entrada: 'inpNuevaMarca',
            crear: 'btnCrearMarca', crearApi: api.crearMarca, recargar: cargarMarcas, select: 'selMarca', etiqueta: 'de la marca' });
        configurarCreador({ boton: 'btnNuevaCategoria', fila: 'filaNuevaCategoria', entrada: 'inpNuevaCategoria',
            crear: 'btnCrearCategoria', crearApi: api.crearCategoria, recargar: cargarCategorias, select: 'selCategoria', etiqueta: 'de la categoría' });
        configurarCreador({ boton: 'btnNuevoProveedor', fila: 'filaNuevoProveedor', entrada: 'inpNuevoProveedor',
            crear: 'btnCrearProveedor', crearApi: api.crearProveedor, recargar: cargarProveedores, select: 'selProveedor', etiqueta: 'del proveedor' });

        $('btnBuscar').addEventListener('click', buscar);
        $('inpCodigo').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } });
        // si cambian el codigo despues de buscar, lo mostrado ya no corresponde
        $('inpCodigo').addEventListener('input', () => {
            if (estado.codigoBuscado && $('inpCodigo').value.trim() !== estado.codigoBuscado) {
                estado.codigoBuscado = '';
                estado.producto = null;
                liberarFoto();
                mostrarPaneles(false);
                ponerAviso('', '');
            }
        });
        $('btnFoto').addEventListener('click', () => $('inpFoto').click());
        $('inpFoto').addEventListener('change', alElegirFoto);
        $('inpPrecio').addEventListener('input', actualizarMargen);
        $('inpCosto').addEventListener('input', actualizarMargen);
        $('btnGuardar').addEventListener('click', guardar);

        $('selDias').addEventListener('change', () => recargarHoy().catch(mostrarError));
        await recargarHoy();
        $('inpCodigo').focus();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
