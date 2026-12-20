
// comun/js/fotos.js
// Reduce el peso de una foto ANTES de subirla (el bucket acepta maximo 1 MB).
// Una foto de celular de 4 MB baja a unos 150-400 KB sin perder lo legible.

export async function reducirImagen(archivo, { ladoMaximo = 1280, bytesMaximos = 900 * 1024 } = {}) {
    if (!archivo || !String(archivo.type).startsWith('image/')) {
        throw new Error('El archivo no es una imagen.');
    }

    let imagen;
    try {
        imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    } catch (e) {
        imagen = await createImageBitmap(archivo);
    }

    try {
        let escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
        let calidad = 0.8;

        for (let intento = 0; intento < 10; intento++) {
            const lienzo = document.createElement('canvas');
            lienzo.width = Math.max(1, Math.round(imagen.width * escala));
            lienzo.height = Math.max(1, Math.round(imagen.height * escala));
            const dibujo = lienzo.getContext('2d');
            dibujo.fillStyle = '#ffffff';
            dibujo.fillRect(0, 0, lienzo.width, lienzo.height);
            dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

            const blob = await new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', calidad));
            if (blob && blob.size <= bytesMaximos) return blob;

            calidad -= 0.1;
            if (calidad < 0.4) {
                calidad = 0.7;
                escala *= 0.8;
            }
        }

        throw new Error('No se pudo reducir la foto lo suficiente. Prueba con otra.');
    } finally {
        if (imagen.close) imagen.close();
    }
}
