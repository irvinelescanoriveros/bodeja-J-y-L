
// acceso/login.js - logica de la pagina de ingreso
import { iniciarSesion, perfilDeSesionActiva } from '../comun/js/sesion.js';
import { urlDe } from '../comun/js/rutas.js';

const formulario = document.getElementById('formLogin');
const campoCorreo = document.getElementById('correo');
const campoClave = document.getElementById('clave');
const boton = document.getElementById('botonIngresar');
const cajaError = document.getElementById('errorLogin');

function mostrarError(texto) {
    cajaError.textContent = texto;
    cajaError.hidden = false;
}

function irAlInicio() {
    location.replace(urlDe('inicio/index.html'));
}

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    cajaError.hidden = true;

    const correo = campoCorreo.value.trim();
    const clave = campoClave.value;
    if (!correo || !clave) {
        mostrarError('Escribe tu correo y tu contraseña.');
        return;
    }

    boton.disabled = true;
    boton.textContent = 'Ingresando...';
    try {
        await iniciarSesion(correo, clave);
        irAlInicio();
    } catch (error) {
        mostrarError(error.message);
        campoClave.value = '';
        campoClave.focus();
    } finally {
        boton.disabled = false;
        boton.textContent = 'Ingresar';
    }
});

// Si ya habia una sesion abierta, entra directo.
perfilDeSesionActiva().then((perfil) => { if (perfil) irAlInicio(); });
