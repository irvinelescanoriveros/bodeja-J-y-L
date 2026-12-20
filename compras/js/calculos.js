
// compras/js/calculos.js
// Calculos de una compra: IGV, totales, costo real y margen.
// Son funciones puras (no tocan la pagina ni Supabase), por eso se pueden probar solas.

import { redondear2, sumarDias } from '../../comun/js/formato.js';

export const TASA_IGV = 0.18;
export const MARGEN_MINIMO_PCT = 10;
export const TOLERANCIA_TOTAL = 0.05;

const redondear = (valor, decimales) => {
    const f = 10 ** decimales;
    return Math.round((Number(valor) + Number.EPSILON) * f) / f;
};

// Cuantas unidades base entran (3 cajas x 12 = 36)
export function cantidadBase(cantidad, unidadesPorPresentacion) {
    return redondear(Number(cantidad) * Number(unidadesPorPresentacion), 3);
}

// Fecha de vencimiento sugerida: fecha de compra + vida util del producto
export function vencimientoSugerido(fechaCompra, vidaUtilDias) {
    if (!fechaCompra || !vidaUtilDias) return '';
    return sumarDias(fechaCompra, Number(vidaUtilDias));
}

// Calcula los importes de una compra.
export function calcularCompra(entrada) {
    const llevaIgv = entrada.tipo === 'factura';
    const conIgv = llevaIgv && entrada.modoPrecio === 'con_igv';
    const factor = conIgv ? 1 + TASA_IGV : 1;

    const lineas = entrada.lineas.map((l) => {
        const cantidad = Number(l.cantidad) || 0;
        const precio = Number(l.precio) || 0;

        return {
            precioBase: redondear(precio / factor, 6),
            subtotal: redondear2((cantidad * precio) / factor)
        };
    });

    const subtotal = redondear2(
        lineas.reduce((suma, l) => suma + l.subtotal, 0)
    );

    const descuento = redondear2(
        (Number(entrada.descuento) || 0) / factor
    );

    const isc = llevaIgv && !conIgv
        ? redondear2(Number(entrada.isc) || 0)
        : 0;

    const percepcion = llevaIgv
        ? redondear2(Number(entrada.percepcion) || 0)
        : 0;

    const baseIgv = redondear2(subtotal - descuento + isc);
    const igv = llevaIgv
        ? redondear2(Math.max(baseIgv, 0) * TASA_IGV)
        : 0;

    const total = redondear2(
        subtotal - descuento + isc + igv + percepcion
    );

    return {
        lineas,
        subtotal,
        descuento,
        isc,
        igv,
        percepcion,
        total,
        descuentoExcede: descuento > subtotal
    };
}

// Costo real de una unidad base.
export function costoReal({ subtotalLinea, subtotalCompra, total, cantidadBase: base }) {
    if (!(base > 0) || !(subtotalCompra > 0)) return null;

    return redondear(
        ((subtotalLinea / subtotalCompra) * total) / base,
        4
    );
}

// Margen con el precio de venta final.
export function margen(precioVenta, costo) {
    const pv = Number(precioVenta) || 0;

    if (costo === null || costo === undefined) {
        return { monto: null, pct: null, nivel: 'sin_dato' };
    }

    if (pv <= 0) {
        return { monto: null, pct: null, nivel: 'sin_precio' };
    }

    const monto = redondear(pv - costo, 4);
    const pct = redondear((monto / pv) * 100, 1);

    return {
        monto,
        pct,
        nivel: pct < MARGEN_MINIMO_PCT ? 'bajo' : 'ok'
    };
}

// Comprueba si el total coincide con el comprobante.
export function cuadra(totalEscrito, totalCalculado) {
    return Math.abs(
        redondear2(totalEscrito) - redondear2(totalCalculado)
    ) <= TOLERANCIA_TOTAL + 1e-9;
}
