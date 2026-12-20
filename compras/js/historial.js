
// compras/js/historial.js - lista de compras con filtros
import { exigirSesion } from '../../comun/js/sesion.js';
import { dibujarMenu } from '../../comun/js/menu.js';
import { mostrarError } from '../../comun/js/mensajes.js';
import { dinero, fecha, hoyLima, sumarDias } from '../../comun/js/formato.js';
import { crearTabla } from '../../comun/js/tablas.js';
import { crearInsignia, ESTADOS_COMPRA, ESTADOS_PAGO, textoComprobante } from '../../comun/js/estados.js';
import * as api from './api.js';

const $ = (id) => document.getElementById(id);

function filtros() {
    return {
        desde: $('fDesde').value,
        hasta: $('fHasta').value,
        proveedorId: $('fProveedor').value ? Number($('fProveedor').value) : null,
        estado: $('fEstado').value,
        estadoPago: $('fPago').value,
        texto: $('fTexto').value.trim()
    };
}

function insigniasDePago(c) {
    const caja = document.createElement('span');
    if (c.estado !== 'anulada') caja.appendChild(crearInsignia(ESTADOS_PAGO[c.estado_pago]));
    if (c.deuda_vencida) {
        caja.appendChild(document.createTextNode(' '));
        caja.appendChild(crearInsignia(['Vencida', 'error']));
    }
    return caja;
}

function enlaceVer(c) {
    const a = document.createElement('a');
    a.href = `detalle.html?id=${encodeURIComponent(c.id)}`;
    a.textContent = 'Ver';
    return a;
}

async function buscar() {
    try {
        const { filas, total } = await api.listarCompras(filtros());

        const vigentes = filas.filter((c) => c.estado !== 'anulada');
        const suma = vigentes.reduce((s, c) => s + Number(c.total), 0);
        let texto = `${filas.length} compra(s) · total ${dinero(suma)} (sin contar anuladas)`;
        if (total > filas.length) texto += ` · se muestran las ${filas.length} más recientes de ${total}; afina los filtros para ver el resto`;
        $('resumen').textContent = texto;

        $('tablaCompras').replaceChildren(crearTabla([
            { titulo: 'N.º', celda: (c) => c.id },
            { titulo: 'Fecha', celda: (c) => fecha(c.fecha_compra) },
            { titulo: 'Proveedor', celda: (c) => c.proveedor },
            { titulo: 'Comprobante', celda: (c) => textoComprobante(c.tipo_comprobante, c.nro_comprobante) },
            { titulo: 'Total', num: true, celda: (c) => dinero(c.total) },
            { titulo: 'Estado', celda: (c) => crearInsignia(ESTADOS_COMPRA[c.estado]) },
            { titulo: 'Pago', celda: insigniasDePago },
            { titulo: 'Registró', celda: (c) => c.usuario || '—' },
            { titulo: '', celda: enlaceVer }
        ], filas, { vacio: 'No hay compras con esos filtros.' }));
    } catch (error) {
        mostrarError(error);
    }
}

async function iniciar() {
    try {
        const perfil = await exigirSesion('compras');
        if (!perfil) return;
        dibujarMenu($('menu'), perfil);

        const proveedores = await api.listarProveedores();
        proveedores.forEach((p) => $('fProveedor').append(new Option(p.empresa, String(p.id))));

        $('fHasta').value = hoyLima();
        $('fDesde').value = sumarDias(hoyLima(), -30);
        $('formFiltros').addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
        await buscar();
    } catch (error) {
        mostrarError(error);
    }
}

iniciar();
