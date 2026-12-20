// catalogos/js/productos.js
// Lista de productos con formulario completo y sus presentaciones.
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { dinero, cantidad } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia } from '../../comun/js/estados.js';
import { crearFormulario } from '../../comun/js/formularios.js';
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
    const estado = { productos: [], categorias: [], marcas: [], editando: null };

    // ---- barra y filtros
    const barra = el('div', 'acciones');
    const btnNuevo = el('button', 'boton', 'Nuevo producto');
    btnNuevo.type = 'button';
    const buscador = document.createElement('input');
    buscador.type = 'text';
    buscador.placeholder = 'Buscar por código o nombre';
    buscador.setAttribute('aria-label', 'Buscar producto');
    buscador.maxLength = 60;
    const etiquetaInactivos = el('label', 'campo-ayuda');
    const chkInactivos = document.createElement('input');
    chkInactivos.type = 'checkbox';
    etiquetaInactivos.append(chkInactivos, ' Mostrar también los inactivos');
    barra.append(btnNuevo, buscador, etiquetaInactivos);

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

    // ---- presentaciones (solo con el producto ya guardado)
    const zonaPres = el('div', 'presentaciones');
    tarjeta.append(titulo, contForm, error, botones, zonaPres);
    raiz.append(barra, contLista, tarjeta);

    function construirFormulario() {
        formulario = crearFormulario([
            { nombre: 'codigo', etiqueta: 'Código', tipo: 'texto', maximo: 30,
              ayuda: 'También es el nombre de la foto: imagenes/productos/CODIGO.jpg' },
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
        const t = buscador.value.trim().toLowerCase();
        return estado.productos.filter((p) =>
            (chkInactivos.checked || p.activo) &&
            (!t || p.codigo.toLowerCase().includes(t) || p.nombre.toLowerCase().includes(t)));
    }

    function dibujar() {
        contLista.replaceChildren(crearTabla([
            { titulo: 'Código', celda: (p) => p.codigo },
            { titulo: 'Producto', celda: (p) => p.nombre },
            { titulo: 'Categoría', celda: (p) => (p.categoria && p.categoria.nombre) || '—' },
            { titulo: 'Marca', celda: (p) => (p.marca && p.marca.nombre) || '—' },
            { titulo: 'Unidad', celda: (p) => UNIDADES[p.unidad_base] || p.unidad_base },
            { titulo: 'Precio venta', num: true, celda: (p) => dinero(p.precio_venta) },
            { titulo: 'Stock mín.', num: true, celda: (p) => cantidad(p.stock_minimo) },
            { titulo: 'Estado', celda: (p) => crearInsignia(p.activo ? ['Activo', 'exito'] : ['Inactivo', 'error']) },
            { titulo: '', celda: (p) => {
                const b = el('button', 'boton boton-secundario', 'Editar');
                b.type = 'button';
                b.addEventListener('click', () => abrir(p));
                return b;
            } }
        ], filtrados(), { vacio: 'No hay productos para mostrar.' }));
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
        estado.editando = producto;
        titulo.textContent = producto ? `Editar producto: ${producto.nombre}` : 'Nuevo producto';
        construirFormulario();
        if (producto) formulario.poner(producto);
        error.hidden = true;
        tarjeta.hidden = false;
        dibujarPresentaciones();
        tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        formulario.enfocar();
    }

    function cerrar() {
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
    buscador.addEventListener('input', dibujar);
    chkInactivos.addEventListener('change', dibujar);

    btnGuardar.addEventListener('click', async () => {
        error.hidden = true;
        btnGuardar.disabled = true;
        try {
            const v = formulario.leer();
            if (!v.categoria_id) throw new Error('Elige una categoría.');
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
