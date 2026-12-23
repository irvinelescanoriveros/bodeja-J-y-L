
// catalogos/js/productos.js
// Lista de productos con formulario completo y sus presentaciones.
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, cantidad } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia } from '../../comun/js/estados.js';
import { crearFormulario } from '../../comun/js/formularios.js';
import { crearTarjetaProducto, crearListaTarjetas } from '../../comun/js/tarjetas.js';
import { crearImagenProducto, codigoValidoParaFoto, marcarFotoNueva, IMAGEN_REFERENCIAL } from '../../comun/js/imagenes.js';
import { reducirImagen } from '../../comun/js/fotos.js';
import { coincide } from '../../comun/js/busqueda.js';
import { crearBotonVoz } from '../../comun/js/voz.js';
import * as api from './api.js';

const TIPOS = { venta: 'Para la venta', insumo: 'Insumo', producido: 'Producido' };
const CONSERVACION = { ambiente: 'Ambiente', refrigerado: 'Refrigerado', congelado: 'Congelado' };
const UNIDADES = { unidad: 'Unidad', kilo: 'Kilo' };

function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
}
const opciones = (obj) => Object.entries(obj);

export function iniciarProductos(raiz) {
    const estado = { productos: [], categorias: [], marcas: [], editando: null, fotoPendiente: null };

    // ---- barra y filtros
    const barra = el('div', 'acciones');
    const btnNuevo = el('button', 'boton', 'Nuevo producto');
    btnNuevo.type = 'button';
    const buscador = document.createElement('input');
    buscador.type = 'text';
    buscador.placeholder = 'Buscar: nombre, marca, código…';
    buscador.setAttribute('aria-label', 'Buscar producto');
    buscador.maxLength = 60;
    const etiquetaInactivos = el('label', 'campo-ayuda');
    const chkInactivos = document.createElement('input');
    chkInactivos.type = 'checkbox';
    etiquetaInactivos.append(chkInactivos, ' Mostrar también los inactivos');
    const cajaBuscador = document.createElement('div');
    cajaBuscador.className = 'buscador-voz';
    cajaBuscador.appendChild(buscador);
    const btnVoz = crearBotonVoz(buscador);
    if (btnVoz) cajaBuscador.appendChild(btnVoz);
    barra.append(btnNuevo);
    const filaFiltros = el('div');
    filaFiltros.style.marginBottom = 'var(--espacio-3, 12px)';
    etiquetaInactivos.style.display = 'flex';
    etiquetaInactivos.style.alignItems = 'center';
    etiquetaInactivos.style.gap = '8px';
    etiquetaInactivos.style.marginTop = '8px';
    filaFiltros.append(cajaBuscador, etiquetaInactivos);

    const contLista = el('div');

    // ---- formulario de producto
    const tarjeta = el('section', 'tarjeta');
    tarjeta.hidden = true;
    const titulo = el('h2');
    let formulario = null;
    const contForm = el('div');
    const error = el('p', 'mensaje-error');
    error.hidden = true;
    error.setAttribute('role', 'alert');
    const botones = el('div', 'acciones');
    const btnGuardar = el('button', 'boton', 'Guardar producto');
    btnGuardar.type = 'button';
    const btnCancelar = el('button', 'boton boton-secundario', 'Cerrar');
    btnCancelar.type = 'button';
    botones.append(btnGuardar, btnCancelar);

    // ---- foto (solo con el producto ya guardado)
    const zonaFoto = el('div', 'zona-foto');
    const inpFoto = document.createElement('input');
    inpFoto.type = 'file';
    inpFoto.accept = 'image/*';
    inpFoto.setAttribute('capture', 'environment');
    inpFoto.hidden = true;

    // ---- presentaciones (solo con el producto ya guardado)
    const zonaPres = el('div', 'presentaciones');
    tarjeta.append(titulo, zonaFoto, contForm, error, botones, zonaPres);
    raiz.append(barra, filaFiltros, contLista, tarjeta);

    function construirFormulario() {
        formulario = crearFormulario([
            { nombre: 'codigo', etiqueta: 'Código', tipo: 'texto', maximo: 30,
              ayuda: 'También es el nombre de la foto del producto.' },
            { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'texto', maximo: 120 },
            { nombre: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', vacioTexto: 'Elige una categoría',
              opciones: estado.categorias.filter((c) => c.activo).map((c) => [c.id, c.nombre]) },
            { nombre: 'marca_id', etiqueta: 'Marca (opcional)', tipo: 'select', vacioTexto: 'Sin marca',
              opciones: estado.marcas.filter((m) => m.activo).map((m) => [m.id, m.nombre]) },
            { nombre: 'unidad_base', etiqueta: 'Se vende por', tipo: 'select', opciones: opciones(UNIDADES), valorInicial: 'unidad',
              ayuda: 'Todo se guarda y se vende en esta unidad.' },
            { nombre: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: opciones(TIPOS), valorInicial: 'venta' },
            { nombre: 'conservacion', etiqueta: 'Conservación', tipo: 'select', opciones: opciones(CONSERVACION), valorInicial: 'ambiente' },
            { nombre: 'vida_util_dias', etiqueta: 'Vida útil (días)', tipo: 'numero', minimo: 1, paso: '1',
              ayuda: 'Se usa para sugerir el vencimiento al comprar. No se copia de la categoría.' },
            { nombre: 'dias_aviso_vencimiento', etiqueta: 'Avisar vencimiento (días antes)', tipo: 'numero', minimo: 0, paso: '1' },
            { nombre: 'stock_minimo', etiqueta: 'Stock mínimo', tipo: 'numero', minimo: 0, valorInicial: 0 },
            { nombre: 'dias_cobertura', etiqueta: 'Días de cobertura (reposición)', tipo: 'numero', minimo: 1, paso: '1' },
            { nombre: 'precio_venta', etiqueta: 'Precio de venta (incluye IGV)', tipo: 'numero', minimo: 0, paso: '0.01', valorInicial: 0 },
            { nombre: 'activo', etiqueta: 'Activo', tipo: 'casilla', valorInicial: true }
        ]);
        contForm.replaceChildren(formulario.elemento);
    }

    // ---- lista
    function filtrados() {
        const t = buscador.value;
        return estado.productos.filter((p) =>
            (chkInactivos.checked || p.activo) &&
            coincide(t, p.codigo, p.nombre, p.categoria && p.categoria.nombre, p.marca && p.marca.nombre));
    }

    function crearTarjeta(p) {
        const editar = el('button', 'boton boton-secundario', 'Editar');
        editar.type = 'button';
        editar.addEventListener('click', () => abrir(p));
        const quien = [p.categoria && p.categoria.nombre, p.marca && p.marca.nombre].filter(Boolean).join(' · ');
        return crearTarjetaProducto({
            codigo: p.codigo,
            nombre: p.nombre,
            lineas: [
                p.codigo,
                quien,
                `${dinero(p.precio_venta)} por ${p.unidad_base === 'kilo' ? 'kilo' : 'unidad'} · mín. ${cantidad(p.stock_minimo)}`
            ],
            insignias: p.activo ? [] : [crearInsignia(['Inactivo', 'error'])],
            acciones: [editar]
        });
    }

    function dibujar() {
        const filas = filtrados();
        contLista.replaceChildren(crearListaTarjetas(filas.map(crearTarjeta), { vacio: 'No hay productos para mostrar.' }));
    }

    // ---- foto del producto
    function liberarFotoPendiente() {
        if (estado.fotoPendiente && estado.fotoPendiente.url) URL.revokeObjectURL(estado.fotoPendiente.url);
        estado.fotoPendiente = null;
    }

    async function alElegirFoto() {
        const producto = estado.editando;
        const archivo = inpFoto.files[0];
        if (!archivo) return;
        const boton = zonaFoto.querySelector('button');
        const nota = zonaFoto.querySelector('.campo-ayuda');
        if (boton) boton.disabled = true;
        if (nota) nota.textContent = producto ? 'Preparando y subiendo la foto…' : 'Preparando la foto…';
        try {
            const normal = await reducirImagen(archivo, { ladoMaximo: 800, bytesMaximos: 150 * 1024 });
            const mini = await reducirImagen(archivo, { ladoMaximo: 320, bytesMaximos: 40 * 1024 });
            if (producto) {
                // producto ya guardado: la foto se sube de inmediato
                await api.subirFotoProducto(producto.codigo, normal, mini);
                marcarFotoNueva(producto.codigo);
                mostrarMensaje('Foto guardada.', 'exito');
                dibujar();
            } else {
                // producto nuevo: la foto queda lista y se sube al guardar (asi se puede tomar antes de escribir el codigo)
                liberarFotoPendiente();
                estado.fotoPendiente = { normal, mini, url: URL.createObjectURL(normal) };
            }
        } catch (e) {
            mostrarError(e);
        } finally {
            inpFoto.value = '';
            dibujarFoto();
        }
    }

    function dibujarFoto() {
        zonaFoto.replaceChildren(inpFoto);
        const producto = estado.editando;
        const fila = el('div', 'foto-fila');
        const lado = el('div');
        const btn = el('button', 'boton boton-secundario', 'Tomar foto');
        btn.type = 'button';
        btn.addEventListener('click', () => inpFoto.click());

        if (!producto) {
            // producto nuevo: se puede tomar la foto antes de escribir el codigo
            const img = el('img', estado.fotoPendiente ? 'foto-local' : 'imagen-producto');
            img.alt = estado.fotoPendiente ? 'Foto nueva' : 'Sin foto';
            img.src = estado.fotoPendiente ? estado.fotoPendiente.url : IMAGEN_REFERENCIAL;
            fila.appendChild(img);
            if (estado.fotoPendiente) btn.textContent = 'Cambiar foto';
            lado.append(btn, el('p', 'campo-ayuda', estado.fotoPendiente
                ? 'Foto lista: se sube al tocar Guardar producto, con el código que escribas.'
                : 'Opcional. Puedes tomarla ahora y escribir el código después.'));
            fila.appendChild(lado);
            zonaFoto.appendChild(fila);
            return;
        }

        fila.appendChild(crearImagenProducto(producto.codigo, 'Foto del producto'));
        const permitida = codigoValidoParaFoto(producto.codigo);
        btn.textContent = 'Tomar o cambiar foto';
        btn.disabled = !permitida;
        lado.append(btn, el('p', 'campo-ayuda', permitida
            ? 'Se guarda en dos tamaños (normal y miniatura). Si cambias el código del producto, la foto queda con el código anterior.'
            : 'Este código tiene símbolos que no se pueden usar en el nombre de una foto (solo letras, números, - _ .).'));
        fila.appendChild(lado);
        zonaFoto.appendChild(fila);
    }


    // ---- presentaciones
    function dibujarPresentaciones() {
        zonaPres.replaceChildren();
        const producto = estado.editando;
        if (!producto) {
            zonaPres.appendChild(el('p', 'campo-ayuda', 'Guarda el producto para poder agregarle presentaciones (caja, saco, bandeja…).'));
            return;
        }
        const unidad = producto.unidad_base === 'kilo' ? 'kg' : 'unid.';
        zonaPres.appendChild(el('h3', null, 'Presentaciones de compra'));
        zonaPres.appendChild(el('p', 'campo-ayuda', `Sirven para comprar por caja, saco, etc. Cada una indica cuántos ${unidad} trae.`));

        const filas = producto.presentaciones;
        const lista = crearTabla([
            { titulo: 'Presentación', celda: (x) => x.nombre },
            { titulo: `Trae (${unidad})`, num: true, celda: (x) => cantidad(x.unidades_base) },
            { titulo: 'Estado', celda: (x) => crearInsignia(x.activo ? ['Activa', 'exito'] : ['Inactiva', 'error']) },
            { titulo: '', celda: (x) => {
                const b = el('button', 'boton boton-secundario', x.activo ? 'Desactivar' : 'Activar');
                b.type = 'button';
                b.addEventListener('click', () => guardarPres({ ...x, activo: !x.activo }));
                return b;
            } }
        ], filas, { vacio: 'Este producto aún no tiene presentaciones.' });
        zonaPres.appendChild(lista);

        const formPres = crearFormulario([
            { nombre: 'nombre', etiqueta: 'Nueva presentación', tipo: 'texto', maximo: 40 },
            { nombre: 'unidades_base', etiqueta: `Trae (${unidad})`, tipo: 'numero', minimo: 0, paso: producto.unidad_base === 'kilo' ? '0.001' : '1' }
        ]);
        const btn = el('button', 'boton', 'Agregar presentación');
        btn.type = 'button';
        btn.addEventListener('click', () => {
            const v = formPres.leer();
            guardarPres({ id: null, nombre: v.nombre, unidades_base: v.unidades_base, activo: true });
        });
        zonaPres.append(formPres.elemento, btn);
    }

    async function guardarPres(x) {
        error.hidden = true;
        try {
            await api.guardarPresentacion({
                id: x.id, producto_id: estado.editando.id, nombre: x.nombre,
                unidades_base: x.unidades_base, activo: x.activo
            });
            mostrarMensaje('Presentación guardada.', 'exito');
            await recargar();
            estado.editando = estado.productos.find((p) => p.id === estado.editando.id) || null;
            dibujarPresentaciones();
        } catch (e) {
            mostrarError(e);
        }
    }

    // ---- abrir / cerrar / guardar
    function abrir(producto) {
        liberarFotoPendiente();
        estado.editando = producto;
        titulo.textContent = producto ? `Editar producto: ${producto.nombre}` : 'Nuevo producto';
        construirFormulario();
        if (producto) formulario.poner(producto);
        error.hidden = true;
        tarjeta.hidden = false;
        dibujarFoto();
        dibujarPresentaciones();
        tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        formulario.enfocar();
    }

    function cerrar() {
        liberarFotoPendiente();
        estado.editando = null;
        tarjeta.hidden = true;
    }

    async function recargar() {
        const [productos, categorias, marcas] = await Promise.all([
            api.listarProductos(), api.listarCategorias(), api.listarMarcas()
        ]);
        estado.productos = productos;
        estado.categorias = categorias;
        estado.marcas = marcas;
        dibujar();
    }

    btnNuevo.addEventListener('click', () => abrir(null));
    btnCancelar.addEventListener('click', cerrar);
    inpFoto.addEventListener('change', alElegirFoto);
    buscador.addEventListener('input', dibujar);
    chkInactivos.addEventListener('change', dibujar);

    btnGuardar.addEventListener('click', async () => {
        error.hidden = true;
        btnGuardar.disabled = true;
        try {
            const v = formulario.leer();
            if (!v.categoria_id) throw new Error('Elige una categoría.');
            const foto = !estado.editando ? estado.fotoPendiente : null;
            if (foto && !codigoValidoParaFoto(v.codigo)) {
                throw new Error('El código tiene símbolos que no se pueden usar en el nombre de la foto (solo letras, números, - _ .). Corrígelo o abre de nuevo "Nuevo producto" para quitar la foto.');
            }
            const datos = {
                id: estado.editando ? estado.editando.id : null,
                ...v,
                categoria_id: Number(v.categoria_id),
                marca_id: v.marca_id ? Number(v.marca_id) : null,
                stock_minimo: v.stock_minimo ?? 0,
                precio_venta: v.precio_venta ?? 0
            };
            const id = await api.guardarProducto(datos);
            mostrarMensaje('Producto guardado.', 'exito');
            if (foto) {
                try {
                    await api.subirFotoProducto(v.codigo, foto.normal, foto.mini);
                    marcarFotoNueva(v.codigo);
                    mostrarMensaje('Foto guardada.', 'exito');
                } catch (errorFoto) {
                    mostrarError(new Error(`El producto se guardó, pero la foto no se pudo subir: ${traducirError(errorFoto)} Vuelve a intentarlo con "Tomar o cambiar foto".`));
                }
            }
            await recargar();
            // si era nuevo, lo dejamos abierto para agregar presentaciones
            abrir(estado.productos.find((p) => p.id === id) || null);
        } catch (e) {
            error.textContent = traducirError(e);
            error.hidden = false;
        } finally {
            btnGuardar.disabled = false;
        }
    });

    return { recargar: () => recargar().catch(mostrarError) };
}
