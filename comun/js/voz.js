// comun/js/voz.js
// Boton de microfono para llenar un cuadro de texto hablando.
// Usa el reconocimiento de voz del navegador (Chrome en Android): gratis, necesita internet.
// Si el navegador no lo trae, no se dibuja ningun boton (el microfono del teclado sigue sirviendo).
import { mostrarMensaje } from './mensajes.js';

export function vozDisponible() {
    return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

const AVISOS = {
    'not-allowed': 'Permite el micrófono en el navegador para poder dictar.',
    'service-not-allowed': 'Permite el micrófono en el navegador para poder dictar.',
    'no-speech': 'No se escuchó nada. Intenta de nuevo.',
    'network': 'El dictado necesita internet.',
    'audio-capture': 'No se encontró un micrófono.'
};

// Devuelve el boton, o null si no hay reconocimiento de voz.
// alTexto(texto, esFinal) se llama mientras se habla; por defecto escribe en el cuadro.
export function crearBotonVoz(cuadro, { alTexto, idioma = 'es-PE' } = {}) {
    if (!vozDisponible()) return null;
    const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton boton-secundario boton-voz';
    boton.textContent = '🎤';
    boton.setAttribute('aria-label', 'Buscar hablando');
    boton.title = 'Hablar';

    let rec = null;
    const reposo = () => {
        rec = null;
        boton.classList.remove('escuchando');
        boton.textContent = '🎤';
        boton.setAttribute('aria-pressed', 'false');
    };

    boton.addEventListener('click', () => {
        if (rec) { rec.stop(); return; }
        rec = new Reconocimiento();
        rec.lang = idioma;
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        rec.onresult = (e) => {
            let texto = '';
            for (const r of e.results) texto += r[0].transcript;
            const final = e.results[e.results.length - 1].isFinal;
            if (alTexto) alTexto(texto.trim(), final);
            else {
                cuadro.value = texto.trim();
                cuadro.dispatchEvent(new Event('input', { bubbles: true }));
            }
        };
        rec.onerror = (e) => { if (AVISOS[e.error]) mostrarMensaje(AVISOS[e.error], 'aviso'); };
        rec.onend = reposo;
        boton.classList.add('escuchando');
        boton.textContent = '⏹';
        boton.setAttribute('aria-pressed', 'true');
        try { rec.start(); } catch { reposo(); }
    });
    return boton;
}
