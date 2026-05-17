/**
 * utils.js
 * Helpers reutilizables en todo el proyecto.
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const delayRandom = async (min = 5000, max = 15000) => {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  log(`⏳ Esperando ${(ms / 1000).toFixed(1)}s antes del próximo envío...`);
  await sleep(ms);
};

const log = (mensaje, nivel = 'info') => {
  const ahora = new Date().toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
  });
  const prefijos = { info: '📋', warn: '⚠️ ', error: '❌', ok: '✅' };
  const prefijo = prefijos[nivel] || '📋';
  console.log(`[${ahora}] ${prefijo} ${mensaje}`);
};

const fechaVencida = (fechaISO) => {
  if (!fechaISO) return false;
  const fecha = new Date(fechaISO);
  if (isNaN(fecha.getTime())) return false;
  return fecha <= new Date();
};

const archivoExiste = (ruta) => {
  const fs = require('fs');
  const path = require('path');
  return fs.existsSync(path.resolve(ruta));
};

module.exports = { sleep, delayRandom, log, fechaVencida, archivoExiste };
