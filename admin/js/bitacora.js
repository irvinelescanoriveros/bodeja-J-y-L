// admin/js/bitacora.js - quien hizo que y cuando (solo lectura, solo administrador)
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarError } from '../../comun/js/mensajes.js';
import { fechaHora, hoyLima, sumarDias } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import * as api from './api-usuarios.js';

const $ = (id) => document.getElementById(id);
const nombres = new Map(); // uuid -> "Nombre (correo)"
const entidadesVistas = new Set();
const accionesVistas = new Set();

function actualizarSelect(select, valores) {
    const actual = select.value;
    const primero = select.options[0];
    select.replaceChildren(primero, ...[...valores].sort().map((v) => new Option(v, v)));
    select.value = actual;
}

function detalle(f) {
    const caja = document.createElement('details');
    const resumen = document.createElement('summary');
    resumen.textContent = 'Ver cambio';
    caja.appendChild(resumen);
    for (const [titulo, valor] of [['Antes', f.valor_anterior], ['Después', f.valor_nuevo]]) {
        if (valor === null || valor === undefined) continue;
        const p = document.createElement('pre');
        p.className = 'bitacora-json';
        p.textContent = `${titulo}: ${JSON.stringify(valor, null, 2)}`;
        caja.appendChild(p);
    }
    return caja;
}

async function buscar() {
    try {
        const { filas, total } = await api.listarBitacora({
            entidad: $('fEntidad').value, accion: $('fAccion').value, desde: $('fDesde').value, hasta: $('fHasta').value
        });
        filas.forEach((f) => { entidadesVistas.add(f.entidad); accionesVistas.add(f.accion); });
        actualizarSelect($('fEntidad'), entidadesVistas);
        actualizarSelect($('fAccion'), accionesVistas);

        let texto = `${filas.length} registro(s)`;
        if (total > filas.length) texto += ` · se muestran los ${filas.length} más recientes de ${total}; afina los filtros para ver el resto`;
        $('resumen').textContent = texto;

        $('tablaBitacora').replaceChildren(crearTabla([
            { titulo: 'Fecha', celda: (f) => fechaHora(f.fecha) },
            { titulo: 'Quién', celda: (f) => (f.usuario_id ? nombres.get(f.usuario_id) || 'Usuario desconocido' : 'Sistema') },
            { titulo: 'Acción', celda: (f) => f.accion },
            { titulo: 'Entidad', celda: (f) => [f.entidad, f.id_entidad].filter(Boolean).join(' #') },
            { titulo: 'Detalle', celda: (f) => (f.valor_anterior || f.valor_nuevo ? detalle(f) : '') }
        ], filas, { vacio: 'No hay registros con esos filtros.' }));
    } catch (error) {
        mostrarError(error);
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('admin');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);
        try {
            (await api.listarUsuarios()).forEach((u) => nombres.set(u.id, `${u.nombre || 'Sin nombre'} (${u.correo})`));
        } catch { /* sin nombres se muestra "Usuario desconocido" */ }

        $('fHasta').value = hoyLima();
        $('fDesde').value = sumarDias(hoyLima(), -30);
        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
        await buscar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
