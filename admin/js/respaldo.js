// admin/js/respaldo.js - exporta las tablas a CSV o a un solo JSON (solo administrador)
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarMensaje, mostrarError } from '../../comun/js/mensajes.js';
import { hoyLima, fechaHora } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import * as api from './api.js';
import { descargarCsv, descargarJson } from '../../comun/js/exportar.js';

const $ = (id) => document.getElementById(id);
const conteos = {};

function boton(texto, clase, accion) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `boton ${clase}`;
    b.textContent = texto;
    b.addEventListener('click', accion);
    return b;
}

async function descargarTabla(tabla, texto, orden, b) {
    b.disabled = true;
    try {
        const filas = await api.leerTabla(tabla, orden, (n) => { b.textContent = `Leyendo… ${n}`; });
        if (!filas.length) { mostrarMensaje(`${texto} no tiene datos todavía.`, 'info'); return; }
        descargarCsv(`${tabla}_${hoyLima()}`, filas);
        mostrarMensaje(`${texto}: ${filas.length} fila(s) descargadas.`, 'exito');
    } catch (e) {
        mostrarError(e);
    } finally {
        b.textContent = 'CSV';
        b.disabled = false;
    }
}

function dibujarTabla() {
    $('tablaRespaldo').replaceChildren(crearTabla([
        { titulo: 'Datos', celda: ([, texto]) => texto },
        { titulo: 'Filas', num: true, celda: ([tabla]) => (conteos[tabla] === undefined ? '…' : conteos[tabla]) },
        { titulo: '', celda: ([tabla, texto, orden]) => {
            const b = boton('CSV', 'boton-secundario', () => descargarTabla(tabla, texto, orden, b));
            return b;
        } }
    ], api.TABLAS));
}

async function descargarTodo(b) {
    b.disabled = true;
    const original = b.textContent;
    try {
        const datos = { generado: new Date().toISOString(), proyecto: 'Bodeja J y L', tablas: {} };
        for (const [tabla, texto, orden] of api.TABLAS) {
            b.textContent = `Leyendo ${texto}…`;
            datos.tablas[tabla] = await api.leerTabla(tabla, orden);
        }
        descargarJson(`respaldo_bodeja_${hoyLima()}`, datos);
        const total = Object.values(datos.tablas).reduce((s, f) => s + f.length, 0);
        mostrarMensaje(`Respaldo completo descargado (${total} filas).`, 'exito');
        $('ultimo').textContent = `Último respaldo hecho desde este navegador: ${fechaHora(new Date().toISOString())}`;
    } catch (e) {
        mostrarError(e);
    } finally {
        b.textContent = original;
        b.disabled = false;
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('admin');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        $('acciones').appendChild(boton('Descargar respaldo completo (un solo archivo)', '', function () { descargarTodo(this); }));
        dibujarTabla();

        for (const [tabla] of api.TABLAS) {
            try { conteos[tabla] = await api.contarFilas(tabla); } catch { conteos[tabla] = '—'; }
        }
        dibujarTabla();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
