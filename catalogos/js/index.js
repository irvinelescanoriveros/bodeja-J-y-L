// catalogos/js/index.js - pestanas de Catalogos
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarError } from '../../comun/js/mensajes.js';
import { iniciarProductos } from './productos.js';
import { iniciarCategorias } from './categorias.js';
import { iniciarMarcas } from './marcas.js';
import { iniciarProveedores } from './proveedores.js';

const $ = (id) => document.getElementById(id);

const PESTANAS = [
    ['productos', iniciarProductos],
    ['categorias', iniciarCategorias],
    ['marcas', iniciarMarcas],
    ['proveedores', iniciarProveedores]
];

async function iniciar() {
    try {
        const perfil = await exigirSesion('catalogos');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        const paneles = {};
        const botones = {};
        const cargadas = new Set();
        const controladores = {};

        function mostrar(nombre) {
            for (const [n] of PESTANAS) {
                $(`panel-${n}`).hidden = n !== nombre;
                botones[n].classList.toggle('activa', n === nombre);
                botones[n].setAttribute('aria-selected', String(n === nombre));
            }
            if (!cargadas.has(nombre)) {
                cargadas.add(nombre);
                controladores[nombre].recargar();
            }
        }

        for (const [nombre, iniciarPestana] of PESTANAS) {
            paneles[nombre] = $(`panel-${nombre}`);
            botones[nombre] = $(`pestana-${nombre}`);
            controladores[nombre] = iniciarPestana(paneles[nombre]);
            botones[nombre].addEventListener('click', () => mostrar(nombre));
        }
        mostrar('productos');
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
