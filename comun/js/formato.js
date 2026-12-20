
// comun/js/formato.js
// Funciones para mostrar dinero, cantidades y fechas siempre igual.
// Las fechas de la base de datos (tipo date) llegan como "2026-12-17";
// se arman como texto para que la zona horaria no las corra un dia.

const formatoDinero = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const formatoCantidad = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 });
const formatoFechaHora = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
});
const formatoHoyLima = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });

export function dinero(valor) {
    return formatoDinero.format(Number(valor) || 0);
}

export function cantidad(valor) {
    return formatoCantidad.format(Number(valor) || 0);
}

export function porcentaje(valor) {
    if (valor === null || valor === undefined) return '—';
    return `${Number(valor).toFixed(1)} %`;
}

// "2026-12-17" -> "17/12/2026"
export function fecha(texto) {
    if (!texto) return '—';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texto));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(texto);
}

// "2026-12-17T10:30:00Z" (con hora) -> "17/12/2026, 05:30" en hora de Lima
export function fechaHora(texto) {
    if (!texto) return '—';
    const d = new Date(texto);
    return Number.isNaN(d.getTime()) ? String(texto) : formatoFechaHora.format(d);
}

// Fecha de hoy en Lima como "2026-12-17"
export function hoyLima() {
    return formatoHoyLima.format(new Date());
}

// Suma dias a una fecha "AAAA-MM-DD" y devuelve "AAAA-MM-DD"
export function sumarDias(texto, dias) {
    const [a, m, d] = texto.split('-').map(Number);
    const f = new Date(Date.UTC(a, m - 1, d + dias));
    return f.toISOString().slice(0, 10);
}

// Diferencia en dias entre dos fechas "AAAA-MM-DD" (segunda - primera)
export function diasEntre(desde, hasta) {
    const t = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
    return Math.round((t(hasta) - t(desde)) / 86400000);
}

export function redondear2(valor) {
    return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}
