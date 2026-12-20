// comun/js/permisos.js
// Que rol puede entrar a que modulo.
// OJO: esto solo decide que se MUESTRA en la pagina. La seguridad real
// esta en la base de datos (RLS y funciones); aunque alguien cambie este
// archivo en su navegador, la base de datos le seguira negando el acceso.

export const ROLES = {
    administrador: 'Administrador',
    almacen: 'Almacén',
    vendedor: 'Vendedor'
};

const ACCESO = {
    inicio:     ['administrador', 'almacen', 'vendedor'],
    compras:    ['administrador', 'almacen'],
    inventario: ['administrador', 'almacen'],
    catalogos:  ['administrador', 'almacen'],
    ventas:     ['administrador', 'almacen', 'vendedor'],
    admin:      ['administrador']
};

export function puede(rol, modulo) {
    return (ACCESO[modulo] || []).includes(rol);
}

export function nombreRol(rol) {
    return ROLES[rol] || rol;
}