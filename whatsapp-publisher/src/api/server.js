/**
 * api/server.js
 * Configura y arranca el servidor Express con el panel web y la API REST.
 */

const express = require('express');
const path = require('path');
const { log } = require('../utils');
const routes = require('./routes');

const PORT = process.env.PORT || 3000;

const iniciarServidor = () => {
  const app = express();

  // Parseo de JSON y form data
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Servir imágenes subidas
  app.use('/media', express.static(path.resolve(__dirname, '../../media')));

  // API REST
  app.use('/api', routes);

  // Panel web (SPA estática)
  app.use(express.static(path.resolve(__dirname, '../web')));

  // Fallback → index.html para cualquier ruta no-API
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(__dirname, '../web/index.html'));
  });

  app.listen(PORT, () => {
    log(`🌐 Panel web disponible en http://localhost:${PORT}`, 'ok');
  });

  return app;
};

module.exports = { iniciarServidor };
