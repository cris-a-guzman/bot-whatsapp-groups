/**
 * api/routes.js
 * Rutas REST para el panel web.
 * Todas bajo el prefijo /api/
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const db = require('../database');
const { log } = require('../utils');

// ─── Multer: subida de imágenes ───────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.resolve(__dirname, '../../media');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const permitidos = /jpeg|jpg|png|gif|webp/;
    if (permitidos.test(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes (jpg, png, gif, webp)'));
    }
  },
});

// ─── GRUPOS ───────────────────────────────────────────────────────────────────

// GET /api/grupos
router.get('/grupos', (_req, res) => {
  try {
    const grupos = db.obtenerGrupos();
    res.json({ ok: true, datos: grupos });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// POST /api/grupos
router.post('/grupos', (req, res) => {
  try {
    const { nombre, wa_id, descripcion } = req.body;
    if (!nombre || !wa_id) {
      return res.status(400).json({ ok: false, error: 'nombre y wa_id son requeridos' });
    }
    const result = db.crearGrupo({ nombre, wa_id, descripcion });
    res.json({ ok: true, id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// PUT /api/grupos/:id
router.put('/grupos/:id', (req, res) => {
  try {
    const { nombre, descripcion, activo } = req.body;
    db.actualizarGrupo(req.params.id, { nombre, descripcion, activo });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// DELETE /api/grupos/:id
router.delete('/grupos/:id', (req, res) => {
  try {
    db.eliminarGrupo(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ─── PUBLICACIONES ────────────────────────────────────────────────────────────

// GET /api/publicaciones
router.get('/publicaciones', (_req, res) => {
  try {
    const posts = db.obtenerPublicaciones();
    res.json({ ok: true, datos: posts });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// GET /api/publicaciones/:id
router.get('/publicaciones/:id', (req, res) => {
  try {
    const post = db.obtenerPublicacionPorId(Number(req.params.id));
    if (!post) return res.status(404).json({ ok: false, error: 'No encontrado' });
    res.json({ ok: true, datos: post });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// POST /api/publicaciones
router.post('/publicaciones', upload.single('archivo'), (req, res) => {
  try {
    let { tipo, mensaje, fecha, destinos } = req.body;

    // destinos puede venir como string JSON o array
    if (typeof destinos === 'string') {
      try { destinos = JSON.parse(destinos); } catch { destinos = [destinos]; }
    }

    if (!tipo || !fecha || !destinos || destinos.length === 0) {
      return res.status(400).json({ ok: false, error: 'tipo, fecha y destinos son requeridos' });
    }

    let archivo = null;
    if (req.file) {
      archivo = `./media/${req.file.filename}`;
    } else if (req.body.archivo) {
      archivo = req.body.archivo;
    }

    if (tipo === 'imagen' && !archivo) {
      return res.status(400).json({ ok: false, error: 'Imagen requerida para tipo "imagen"' });
    }

    const id = db.crearPublicacion({ tipo, mensaje, archivo, fecha, destinos });
    log(`Post #${id} creado desde el panel web.`);
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// PUT /api/publicaciones/:id
router.put('/publicaciones/:id', upload.single('archivo'), (req, res) => {
  try {
    const id = Number(req.params.id);
    let { tipo, mensaje, fecha, destinos, archivoActual } = req.body;

    if (typeof destinos === 'string') {
      try { destinos = JSON.parse(destinos); } catch { destinos = [destinos]; }
    }

    let archivo = archivoActual || null;
    if (req.file) {
      archivo = `./media/${req.file.filename}`;
    }

    db.actualizarPublicacion(id, { tipo, mensaje, archivo, fecha, destinos });
    log(`Post #${id} actualizado desde el panel web.`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// DELETE /api/publicaciones/:id
router.delete('/publicaciones/:id', (req, res) => {
  try {
    db.eliminarPublicacion(Number(req.params.id));
    log(`Post #${req.params.id} eliminado desde el panel web.`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ─── MEDIA ────────────────────────────────────────────────────────────────────

// POST /api/upload  (subida suelta de imágenes)
router.post('/upload', upload.single('archivo'), (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: 'Sin archivo' });
  res.json({ ok: true, ruta: `./media/${req.file.filename}`, nombre: req.file.filename });
});

module.exports = router;
