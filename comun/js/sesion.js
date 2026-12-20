
// comun/js/sesion.js
// Login, cierre de sesion y control de acceso de cada pagina.
import { supabase } from './supabase.js';
import { urlDe } from './rutas.js';
import { puede } from './permisos.js';

function textoDeLogin(error) {
    const t = String(error.message || '');
    if (/invalid login credentials/i.test(t)) return 'Correo o contraseña incorrectos.';
    if (/email not confirmed/i.test(t)) return 'Tu correo aún no está confirmado. Habla con el administrador.';
    if (/failed to fetch|networkerror|load failed/i.test(t)) return 'No hay conexión con el servidor. Revisa tu internet.';
    if (/rate limit|too many/i.test(t)) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    return 'No se pudo iniciar sesión.';
}

function irAlLogin() {
    location.replace(urlDe('index.html'));
}

// Devuelve { id, nombre, rol } o null si el usuario no tiene perfil activo.
export async function obtenerPerfil() {
    const { data, error } = await supabase.rpc('mi_perfil');
    if (error) throw error;
    return data || null;
}

export async function iniciarSesion(correo, clave) {
    const { error } = await supabase.auth.signInWithPassword({
        email: String(correo).trim(),
        password: clave
    });
    if (error) throw new Error(textoDeLogin(error));

    const perfil = await obtenerPerfil();
    if (!perfil) {
        await supabase.auth.signOut();
        throw new Error('Tu usuario no está habilitado. Habla con el administrador.');
    }
    return perfil;
}

export async function cerrarSesion() {
    await supabase.auth.signOut();
    irAlLogin();
}

// Hay una sesion guardada y con perfil activo? (se usa en la pagina de login)
export async function perfilDeSesionActiva() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    try {
        return await obtenerPerfil();
    } catch (e) {
        return null;
    }
}

// Se llama al abrir cada pagina interna:
//   const perfil = await exigirSesion('compras');
// Si no hay sesion, o el rol no puede entrar al modulo, redirige y devuelve null.
export async function exigirSesion(modulo) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
        irAlLogin();
        return null;
    }

    let perfil;
    try {
        perfil = await obtenerPerfil();
    } catch (error) {
        if (/jwt/i.test(String(error.message || ''))) {   // sesion vencida
            await supabase.auth.signOut();
            irAlLogin();
            return null;
        }
        throw error;
    }

    if (!perfil) {                                         // usuario sin perfil o desactivado
        await supabase.auth.signOut();
        irAlLogin();
        return null;
    }

    if (modulo && !puede(perfil.rol, modulo)) {
        location.replace(urlDe('inicio/index.html?sin_permiso=1'));
        return null;
    }
    return perfil;
}
