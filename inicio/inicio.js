
// inicio/inicio.js - pagina de bienvenida despues del login
import { exigirSesion } from '../comun/js/sesion.js';
import { dibujarMenu } from '../comun/js/menu.js';
import { mostrarError } from '../comun/js/mensajes.js';

async function iniciar() {
    try {
        const perfil = await exigirSesion('inicio');
        if (!perfil) return;                       // ya se redirigio

        dibujarMenu(document.getElementById('menu'), perfil);
        document.getElementById('saludo').textContent = `Bienvenido, ${perfil.nombre}`;

        if (new URLSearchParams(location.search).get('sin_permiso') === '1') {
            document.getElementById('avisoPermiso').hidden = false;
        }
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
