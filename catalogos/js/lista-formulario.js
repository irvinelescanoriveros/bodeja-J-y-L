// catalogos/js/lista-formulario.js
// Componente reutilizable: una lista con boton "Nuevo", boton "Editar" por fila
// y un formulario. Lo usan Categorias, Marcas y Proveedores.
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia } from '../../comun/js/estados.js';
import { crearFormulario } from '../../comun/js/formularios.js';

function el(etiqueta, clase, texto) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
}

// opciones = { raiz, nombre ('categoría'), columnas, campos, cargar(), guardar(valores, filaActual), valoresNuevo }
export function crearCatalogo({ raiz, nombre, columnas, campos, cargar, guardar, valoresNuevo = {} }) {
    const estado = { filas: [], editando: null };

    // --- estructura
    const barra = el('div', 'acciones');
    const btnNuevo = el('button', 'boton', `Nuevo (${nombre})`);
    btnNuevo.type = 'button';
    const etiquetaInactivos = el('label', 'campo-ayuda');
    const chkInactivos = document.createElement('input');
    chkInactivos.type = 'checkbox';
    etiquetaInactivos.append(chkInactivos, ' Mostrar también los inactivos');
    barra.append(btnNuevo, etiquetaInactivos);

    const contLista = el('div');

    const tarjetaForm = el('section', 'tarjeta');
    tarjetaForm.hidden = true;
    const titulo = el('h2');
    const formulario = crearFormulario(campos);
    const error = el('p', 'mensaje-error');
    error.hidden = true;
    error.setAttribute('role', 'alert');
    const botones = el('div', 'acciones');
    const btnGuardar = el('button', 'boton', 'Guardar');
    btnGuardar.type = 'button';
    const btnCancelar = el('button', 'boton boton-secundario', 'Cancelar');
    btnCancelar.type = 'button';
    botones.append(btnGuardar, btnCancelar);
    tarjetaForm.append(titulo, formulario.elemento, error, botones);

    raiz.append(barra, contLista, tarjetaForm);

    // --- lista
    function dibujar() {
        const filas = estado.filas.filter((f) => chkInactivos.checked || f.activo);
        const cols = [...columnas,
            { titulo: 'Estado', celda: (f) => crearInsignia(f.activo ? ['Activo', 'exito'] : ['Inactivo', 'error']) },
            { titulo: '', celda: (f) => {
                const b = el('button', 'boton boton-secundario', 'Editar');
                b.type = 'button';
                b.addEventListener('click', () => abrir(f));
                return b;
            } }];
        contLista.replaceChildren(crearTabla(cols, filas, { vacio: `No hay ${nombre}s para mostrar.` }));
    }

    function mostrarErrorForm(texto) {
        error.textContent = texto;
        error.hidden = !texto;
    }

    function abrir(fila) {
        estado.editando = fila;
        titulo.textContent = fila ? `Editar ${nombre}` : `Nueva ${nombre}`;
        formulario.poner(fila ? fila : { activo: true, ...valoresNuevo });
        mostrarErrorForm('');
        tarjetaForm.hidden = false;
        tarjetaForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        formulario.enfocar();
    }

    function cerrar() {
        estado.editando = null;
        tarjetaForm.hidden = true;
    }

    async function recargar() {
        estado.filas = await cargar();
        dibujar();
    }

    btnNuevo.addEventListener('click', () => abrir(null));
    btnCancelar.addEventListener('click', cerrar);
    chkInactivos.addEventListener('change', dibujar);
    btnGuardar.addEventListener('click', async () => {
        mostrarErrorForm('');
        btnGuardar.disabled = true;
        try {
            await guardar(formulario.leer(), estado.editando);
            mostrarMensaje('Guardado.', 'exito');
            cerrar();
            await recargar();
        } catch (e) {
            mostrarErrorForm(traducirError(e));
        } finally {
            btnGuardar.disabled = false;
        }
    });

    return { recargar: () => recargar().catch(mostrarError) };
}
