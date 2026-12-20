
// comun/js/mensajes.js
// Avisos flotantes y traduccion de errores a un texto que entienda el usuario.
// Todo se escribe con textContent (nunca innerHTML), asi un dato raro
// de la base de datos no puede inyectar codigo en la pagina.

function zonaDeMensajes() {
    let zona = document.getElementById('mensajes');
    if (!zona) {
        zona = document.createElement('div');
        zona.id = 'mensajes';
        document.body.appendChild(zona);
    }
    return zona;
}

// tipo: 'info' | 'exito' | 'aviso' | 'error'
export function mostrarMensaje(texto, tipo = 'info', milisegundos = 4500) {
    const aviso = document.createElement('div');
    aviso.className = `toast toast-${tipo}`;
    aviso.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    aviso.textContent = texto;
    zonaDeMensajes().appendChild(aviso);
    setTimeout(() => aviso.remove(), milisegundos);
}

// Convierte un error (de Supabase o de red) en un texto claro.
// Los mensajes que escribimos en las funciones SQL ya estan en espanol
// y se muestran tal cual.
export function traducirError(error) {
    const texto = (error && error.message) ? String(error.message) : '';
    const codigo = error && error.code ? String(error.code) : '';

    if (/failed to fetch|networkerror|load failed/i.test(texto)) {
        return 'No hay conexión con el servidor. Revisa tu internet.';
    }
    if (/jwt expired|invalid jwt/i.test(texto)) {
        return 'Tu sesión venció. Vuelve a iniciar sesión.';
    }
    if (/permission denied|row-level security|violates row-level/i.test(texto)) {
        return 'No tienes permiso para esta acción.';
    }
    if (codigo === '23505') return 'Ese dato ya existe.';
    if (codigo === '23503') return 'Ese dato está en uso o no existe.';
    if (codigo === '23514' || codigo === '23502') return 'Algún dato no cumple las reglas. Revísalo.';
    return texto || 'Ocurrió un error inesperado.';
}

export function mostrarError(error) {
    mostrarMensaje(traducirError(error), 'error', 7000);
}
