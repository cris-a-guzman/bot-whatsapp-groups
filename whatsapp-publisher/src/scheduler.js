/**
 * scheduler.js
 * Revisa publicaciones pendientes cada 30 segundos y las envía si ya vencieron.
 */

const { log, fechaVencida, delayRandom } = require('./utils');
const { obtenerPendientes } = require('./database');
const { procesarPublicacion } = require('./sender');

const INTERVALO_MS = 30 * 1000;
let revisando = false;

const revisarPublicaciones = async (cliente) => {
  if (revisando) {
    log('Revisión en curso, saltando...', 'warn');
    return;
  }
  revisando = true;

  try {
    const pendientes = obtenerPendientes();
    if (pendientes.length === 0) {
      log('Sin publicaciones pendientes.');
      return;
    }

    const aEnviar = pendientes.filter((p) => {
      if (!p.fecha) {
        log(`Post #${p.id}: sin fecha, ignorando`, 'warn');
        return false;
      }
      return fechaVencida(p.fecha);
    });

    if (aEnviar.length === 0) {
      log(`${pendientes.length} pendiente(s), ninguna lista todavía.`);
      return;
    }

    log(`🚀 ${aEnviar.length} publicación(es) para enviar.`);

    for (let i = 0; i < aEnviar.length; i++) {
      if (i > 0) await delayRandom(5000, 15000);
      await procesarPublicacion(cliente, aEnviar[i]);
    }

    log('✔️ Revisión completa.');
  } catch (err) {
    log(`Error en scheduler: ${err.message}`, 'error');
  } finally {
    revisando = false;
  }
};

const iniciarScheduler = (cliente) => {
  log(`📅 Scheduler activo. Revisando cada ${INTERVALO_MS / 1000}s.`);
  revisarPublicaciones(cliente);
  setInterval(() => revisarPublicaciones(cliente), INTERVALO_MS);
};

module.exports = { iniciarScheduler, revisarPublicaciones };
