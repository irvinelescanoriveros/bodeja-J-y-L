// comun/js/estados.js
// Nombres y colores de los estados y tipos que se repiten en varias pantallas.

export const TIPOS_COMPROBANTE = {
    factura: 'Factura',
    boleta: 'Boleta',
    nota_venta: 'Nota de venta',
    sin_comprobante: 'Sin comprobante'
};

// [texto, color]  (color = info | aviso | exito | error)
export const ESTADOS_COMPRA = {
    registrada: ['Registrada', 'info'],
    parcial: ['Recibida parcial', 'aviso'],
    recibida: ['Recibida', 'exito'],
    anulada: ['Anulada', 'error']
};

export const ESTADOS_PAGO = {
    pendiente: ['Pendiente de pago', 'aviso'],
    parcial: ['Pago parcial', 'info'],
    pagado: ['Pagado', 'exito'],
    anulada: ['—', 'info']
};

export const MEDIOS_PAGO = {
    efectivo: 'Efectivo',
    yape: 'Yape',
    plin: 'Plin',
    transferencia: 'Transferencia'
};

export const MOTIVOS_KARDEX = {
    compra: 'Compra',
    venta: 'Venta',
    consumo_interno: 'Consumo interno',
    uso_personal: 'Uso personal',
    merma: 'Merma',
    ajuste: 'Ajuste de stock',
    produccion: 'Producción',
    devolucion_proveedor: 'Devolución a proveedor',
    anulacion: 'Anulación'
};

export const MOVIMIENTOS_KARDEX = {
    entrada: 'Entrada',
    salida: 'Salida',
    ajuste: 'Ajuste',
    reversion: 'Reversión'
};

// Estado de un lote segun su vencimiento
export const ESTADOS_LOTE = {
    vigente: ['Vigente', 'exito'],
    por_vencer: ['Por vencer', 'aviso'],
    vencido: ['Vencido', 'error'],
    sin_stock: ['Sin stock', 'info']
};

export function textoComprobante(tipo, numero) {
    const nombre = TIPOS_COMPROBANTE[tipo] || tipo;
    return numero ? `${nombre} ${numero}` : nombre;
}

export function crearInsignia(par) {
    const [texto, color] = par || ['—', 'info'];
    const span = document.createElement('span');
    span.className = `insignia insignia-${color}`;
    span.textContent = texto;
    return span;
}