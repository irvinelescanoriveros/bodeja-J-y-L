// comun/js/formularios.js
// Arma formularios a partir de una lista de campos y lee sus valores.
// Todo con textContent / value (nunca innerHTML).

// campos = [{ nombre, etiqueta, tipo: 'texto'|'numero'|'select'|'casilla'|'area',
//             opciones: [[valor, texto], ...]   (solo select)
//             ayuda, maximo (texto), minimo, paso (numero), valorInicial, vacioTexto (select) }]
let contador = 0;

export function crearFormulario(campos) {
    const elemento = document.createElement('div');
    elemento.className = 'fila-campos';
    const entradas = {};
    contador += 1;
    const prefijo = `frm${contador}`;

    for (const c of campos) {
        const id = `${prefijo}-${c.nombre}`;
        let entrada;
        if (c.tipo === 'select') {
            entrada = document.createElement('select');
            if (c.vacioTexto !== undefined) entrada.append(new Option(c.vacioTexto, ''));
            (c.opciones || []).forEach(([valor, texto]) => entrada.append(new Option(texto, String(valor))));
        } else if (c.tipo === 'area') {
            entrada = document.createElement('textarea');
            entrada.rows = 2;
            if (c.maximo) entrada.maxLength = c.maximo;
        } else {
            entrada = document.createElement('input');
            if (c.tipo === 'numero') {
                entrada.type = 'number';
                if (c.minimo !== undefined) entrada.min = String(c.minimo);
                entrada.step = c.paso || 'any';
            } else if (c.tipo === 'casilla') {
                entrada.type = 'checkbox';
            } else {
                entrada.type = 'text';
                entrada.autocomplete = 'off';
                if (c.maximo) entrada.maxLength = c.maximo;
            }
        }
        entrada.id = id;

        const caja = document.createElement('div');
        caja.className = 'campo';
        const etiqueta = document.createElement('label');
        etiqueta.htmlFor = id;
        etiqueta.textContent = c.etiqueta;
        if (c.tipo === 'casilla') {
            caja.classList.add('campo-casilla');
            caja.append(entrada, etiqueta);
        } else {
            caja.append(etiqueta, entrada);
        }
        if (c.ayuda) {
            const ayuda = document.createElement('span');
            ayuda.className = 'campo-ayuda';
            ayuda.textContent = c.ayuda;
            caja.appendChild(ayuda);
        }
        elemento.appendChild(caja);
        entradas[c.nombre] = { entrada, campo: c, caja };
    }

    function valorInicial(c) {
        if (c.valorInicial !== undefined) return c.valorInicial;
        return c.tipo === 'casilla' ? false : '';
    }

    function poner(valores = {}) {
        for (const { entrada, campo } of Object.values(entradas)) {
            const v = valores[campo.nombre] !== undefined ? valores[campo.nombre] : valorInicial(campo);
            if (campo.tipo === 'casilla') entrada.checked = Boolean(v);
            else entrada.value = v === null || v === undefined ? '' : String(v);
        }
    }

    // texto vacio -> null ; numero vacio -> null ; casilla -> true/false
    function leer() {
        const valores = {};
        for (const { entrada, campo } of Object.values(entradas)) {
            if (campo.tipo === 'casilla') valores[campo.nombre] = entrada.checked;
            else if (campo.tipo === 'numero') {
                const n = parseFloat(entrada.value);
                valores[campo.nombre] = entrada.value === '' || !Number.isFinite(n) ? null : n;
            } else {
                const t = entrada.value.trim();
                valores[campo.nombre] = t === '' ? null : t;
            }
        }
        return valores;
    }

    poner();
    return {
        elemento,
        leer,
        poner,
        entrada: (nombre) => entradas[nombre].entrada,
        caja: (nombre) => entradas[nombre].caja,
        enfocar: () => {
            const primera = Object.values(entradas)[0];
            if (primera) primera.entrada.focus();
        }
    };
}
