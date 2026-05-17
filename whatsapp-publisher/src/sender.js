/**
 * sender.js
 * Envía mensajes de texto e imágenes a grupos/canales de WhatsApp.
 */

const path = require('path');
const { MessageMedia } = require('whatsapp-web.js');
const { log, delayRandom, archivoExiste } = require('./utils');
const { actualizarEstado } = require('./database');

const enviarTexto = async (cliente, destino, mensaje) => {
  await cliente.sendMessage(destino, mensaje);
};

const enviarImagen = async (cliente, destino, rutaArchivo, caption = '') => {
  const rutaAbsoluta = path.resolve(rutaArchivo);
  if (!archivoExiste(rutaAbsoluta)) {
    throw new Error(`Archivo no encontrado: ${rutaAbsoluta}`);
  }
  const media = MessageMedia.fromFilePath(rutaAbsoluta);
  await cliente.sendMessage(destino, media, { caption });
};

/**
 * Procesa y envía una publicación completa a todos sus destinos.
 * @param {object} cliente - Cliente WhatsApp
 * @param {object} post - Publicación desde la DB (incluye post.destinos[])
 */
const procesarPublicacion = async (cliente, post) => {
  const { id, tipo, destinos, mensaje, archivo } = post;

  if (!destinos || destinos.length === 0) {
    log(`Post #${id}: sin destinos`, 'warn');
    actualizarEstado(id, 'error', 'Sin destinos definidos');
    return;
  }

  log(`📤 Enviando post #${id} (${tipo}) → ${destinos.length} destino(s)`);

  let exito = true;
  let ultimoError = null;

  for (let i = 0; i < destinos.length; i++) {
    const destino = destinos[i];
    if (i > 0) await delayRandom(5000, 15000);

    try {
      if (tipo === 'texto') {
        await enviarTexto(cliente, destino, mensaje);
        log(`Post #${id} → enviado a ${destino}`, 'ok');
      } else if (tipo === 'imagen') {
        if (!archivo) throw new Error('Post de imagen sin campo "archivo"');
        await enviarImagen(cliente, destino, archivo, mensaje);
        log(`Post #${id} (imagen) → enviado a ${destino}`, 'ok');
      } else {
        throw new Error(`Tipo desconocido: "${tipo}"`);
      }
    } catch (err) {
      log(`Post #${id} → error en ${destino}: ${err.message}`, 'error');
      exito = false;
      ultimoError = err.message;
    }
  }

  actualizarEstado(id, exito ? 'enviado' : 'error', ultimoError);
};

module.exports = { procesarPublicacion };
