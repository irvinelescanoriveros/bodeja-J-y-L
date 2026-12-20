// comun/js/menu.js
// Dibuja el menu lateral segun el rol del usuario.
// Para activar una pantalla nueva, cambia su "true/false" a true en ENLACES.
import { urlDe } from './rutas.js';
import { puede, nombreRol } from './permisos.js';
import { cerrarSesion } from './sesion.js';

// [texto, ruta, listo]  -> "listo" en false se muestra apagado (aun no existe la pagina)
const GRUPOS = [
    { modulo: 'compras', titulo: 'Compras', enlaces: [
        ['Nueva compra', 'compras/nueva-compra.html', true],
        ['Historial', 'compras/historial.html', true],
        ['Devoluciones', 'compras/devoluciones.html', true],
        ['Pagos', 'compras/pagos.html', true],
        ['Reportes', 'compras/reportes.html', true]
    ]},
    { modulo: 'inventario', titulo: 'Inventario', enlaces: [
        ['Inventario inicial', 'inventario/inicial.html', true],
        ['Recepción', 'inventario/recepcion.html', true],
        ['Stock', 'inventario/stock.html', true],
        ['Kardex', 'inventario/kardex.html', true],
        ['Alertas y reposición', 'inventario/alertas.html', true]
    ]},
    { modulo: 'catalogos', titulo: 'Catálogos', enlaces: [
        ['Productos y catálogos', 'catalogos/index.html', true]
    ]},
    { modulo: 'admin', titulo: 'Administración', enlaces: [
        ['Usuarios', 'admin/usuarios.html', true],
        ['Bitácora', 'admin/bitacora.html', true],
        ['Respaldo', 'admin/respaldo.html', true]
    ]}
];

function crearEnlace(texto, ruta, listo) {
    if (!listo) {
        const apagado = document.createElement('span');
        apagado.className = 'menu-pendiente';
        apagado.textContent = texto;
        apagado.title = 'Próximamente';
        return apagado;
    }

    const a = document.createElement('a');
    a.className = 'menu-enlace';
    a.href = urlDe(ruta);
    a.textContent = texto;
    if (location.pathname.endsWith(ruta)) a.classList.add('activo');
    return a;
}

export function dibujarMenu(contenedor, perfil) {
    const menu = document.createElement('aside');
    menu.className = 'menu';

    const marca = document.createElement('div');
    marca.className = 'menu-marca';
    marca.textContent = 'Bodeja J y L';
    menu.appendChild(marca);

    // En el celular el menu queda cerrado y se abre con este boton.
const alternar = document.createElement('button');
alternar.type = 'button';
alternar.className = 'boton boton-secundario menu-alternar';
alternar.textContent = '☰ Menú';
alternar.setAttribute('aria-expanded', 'false');
alternar.addEventListener('click', () => {
    const abierto = menu.classList.toggle('menu-abierto');
    alternar.setAttribute('aria-expanded', String(abierto));
});
menu.appendChild(alternar);

    const nav = document.createElement('nav');
    nav.appendChild(crearEnlace('Inicio', 'inicio/index.html', true));

    for (const grupo of GRUPOS) {
        if (!puede(perfil.rol, grupo.modulo)) continue;
        const titulo = document.createElement('div');
        titulo.className = 'menu-grupo-titulo';
        titulo.textContent = grupo.titulo;
        nav.appendChild(titulo);
        for (const [texto, ruta, listo] of grupo.enlaces) {
            nav.appendChild(crearEnlace(texto, ruta, listo));
        }
    }

    menu.appendChild(nav);

    const usuario = document.createElement('div');
    usuario.className = 'menu-usuario';
    const nombre = document.createElement('div');
    nombre.className = 'menu-usuario-nombre';
    nombre.textContent = perfil.nombre;
    const rol = document.createElement('div');
    rol.className = 'menu-usuario-rol';
    rol.textContent = nombreRol(perfil.rol);
    const salir = document.createElement('button');
    salir.type = 'button';
    salir.className = 'boton boton-secundario boton-completo';
    salir.textContent = 'Cerrar sesión';
    salir.addEventListener('click', cerrarSesion);
    usuario.append(nombre, rol, salir);
    menu.appendChild(usuario);

    contenedor.replaceChildren(menu);
}