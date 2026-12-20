// admin/js/usuarios.js - asignar nombre y rol a las cuentas creadas en Supabase Authentication
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError, traducirError } from '../../comun/js/mensajes.js';
import { fechaHora } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia } from '../../comun/js/estados.js';
import { ROLES } from '../../comun/js/permisos.js';
import { crearFormulario } from '../../comun/js/formularios.js';
import * as api from './api-usuarios.js';

const $ = (id) => document.getElementById(id);
const estado = { usuarios: [], miId: null, editando: null };
let formulario = null;

function dibujar() {
    $('tablaUsuarios').replaceChildren(crearTabla([
        { titulo: 'Correo', celda: (u) => u.correo },
        { titulo: 'Nombre', celda: (u) => u.nombre || '—' },
        { titulo: 'Rol', celda: (u) => (u.rol ? ROLES[u.rol] || u.rol : '—') },
        { titulo: 'Estado', celda: (u) => {
            if (!u.rol) return crearInsignia(['Sin rol: no puede entrar', 'aviso']);
            return crearInsignia(u.activo ? ['Activo', 'exito'] : ['Inactivo', 'error']);
        } },
        { titulo: 'Creado', celda: (u) => (u.creado_en ? fechaHora(u.creado_en) : '—') },
        { titulo: '', celda: (u) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'boton boton-secundario';
            b.textContent = u.rol ? 'Editar' : 'Dar acceso';
            b.addEventListener('click', () => abrir(u));
            return b;
        } }
    ], estado.usuarios, { vacio: 'No hay cuentas. Créalas en Supabase → Authentication → Users.' }));
}

function abrir(usuario) {
    estado.editando = usuario;
    $('tituloForm').textContent = `${usuario.rol ? 'Editar' : 'Dar acceso a'} ${usuario.correo}`;
    formulario = crearFormulario([
        { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'texto', maximo: 80 },
        { nombre: 'rol', etiqueta: 'Rol', tipo: 'select', vacioTexto: 'Elige un rol', opciones: Object.entries(ROLES) },
        { nombre: 'activo', etiqueta: 'Activo (puede entrar)', tipo: 'casilla', valorInicial: true }
    ]);
    formulario.poner({ nombre: usuario.nombre || '', rol: usuario.rol || '', activo: usuario.rol ? usuario.activo : true });
    $('contForm').replaceChildren(formulario.elemento);
    $('errorForm').hidden = true;
    $('tarjetaForm').hidden = false;
    $('tarjetaForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    formulario.enfocar();
}

async function recargar() {
    estado.usuarios = await api.listarUsuarios();
    dibujar();
}

async function guardar() {
    $('errorForm').hidden = true;
    $('btnGuardar').disabled = true;
    try {
        const v = formulario.leer();
        if (!v.rol) throw new Error('Elige un rol.');
        await api.guardarPerfil({ id: estado.editando.id, nombre: v.nombre || '', rol: v.rol, activo: v.activo });
        mostrarMensaje('Usuario guardado.', 'exito');
        $('tarjetaForm').hidden = true;
        await recargar();
    } catch (e) {
        $('errorForm').textContent = traducirError(e);
        $('errorForm').hidden = false;
    } finally {
        $('btnGuardar').disabled = false;
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('admin');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);
        $('btnGuardar').addEventListener('click', guardar);
        $('btnCancelar').addEventListener('click', () => { $('tarjetaForm').hidden = true; });
        await recargar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
