
// comun/js/exportar.js
// Convierte filas a CSV (que Excel abre bien) o JSON y las descarga. No usa Supabase.

function celda(valor) {
    if (valor === null || valor === undefined) return '';
    let t = typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
    // evita que Excel ejecute fórmulas si un texto empieza con = + - @
    if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export function filasACsv(filas) {
    if (!filas.length) return '';
    const columnas = Object.keys(filas[0]);
    const lineas = [columnas.join(',')];
    for (const f of filas) lineas.push(columnas.map((c) => celda(f[c])).join(','));
    return lineas.join('\r\n');
}

export function descargar(nombreArchivo, texto, tipo) {
    // BOM al inicio para que Excel respete las tildes y la ñ
    const blob = new Blob(['\uFEFF', texto], { type: `${tipo};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const descargarCsv = (nombre, filas) => descargar(`${nombre}.csv`, filasACsv(filas), 'text/csv');
export const descargarJson = (nombre, datos) => descargar(`${nombre}.json`, JSON.stringify(datos, null, 2), 'application/json');

