/**
 * database.js
 * Inicializa la base de datos SQLite y expone todas las operaciones
 * de lectura/escritura sobre publicaciones y grupos.
 *
 * Reemplaza completamente al posts.json y groups.json anteriores.
 * better-sqlite3 es síncrono, simple y perfecto para este caso de uso.
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { log } = require('./utils');

const DB_PATH = path.resolve(__dirname, '../data/publisher.db');

let db;

// ─────────────────────────────────────────────
// Inicialización
// ─────────────────────────────────────────────

const inicializar = () => {
  // Crear carpeta data/ si no existe
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

  db = new Database(DB_PATH);

  // WAL mejora performance de escrituras concurrentes
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Tabla de grupos
  db.exec(`
    CREATE TABLE IF NOT EXISTS grupos (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre    TEXT NOT NULL,
      wa_id     TEXT NOT NULL UNIQUE,
      descripcion TEXT DEFAULT '',
      activo    INTEGER DEFAULT 1,
      creado_en TEXT DEFAULT (datetime('now'))
    );
  `);

  // Tabla de publicaciones
  db.exec(`
    CREATE TABLE IF NOT EXISTS publicaciones (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo        TEXT NOT NULL CHECK(tipo IN ('texto', 'imagen')),
      mensaje     TEXT NOT NULL DEFAULT '',
      archivo     TEXT DEFAULT NULL,
      fecha       TEXT NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'pendiente'
                    CHECK(estado IN ('pendiente', 'enviado', 'error')),
      error_msg   TEXT DEFAULT NULL,
      enviado_en  TEXT DEFAULT NULL,
      creado_en   TEXT DEFAULT (datetime('now'))
    );
  `);

  // Tabla relacional publicacion ↔ grupos (muchos a muchos)
  db.exec(`
    CREATE TABLE IF NOT EXISTS publicacion_destinos (
      publicacion_id INTEGER NOT NULL REFERENCES publicaciones(id) ON DELETE CASCADE,
      grupo_wa_id    TEXT NOT NULL,
      PRIMARY KEY (publicacion_id, grupo_wa_id)
    );
  `);

  log('Base de datos SQLite inicializada.', 'ok');
  return db;
};

const getDb = () => {
  if (!db) throw new Error('Base de datos no inicializada. Llamá a inicializar() primero.');
  return db;
};

// ─────────────────────────────────────────────
// Grupos
// ─────────────────────────────────────────────

const obtenerGrupos = () => {
  return getDb().prepare('SELECT * FROM grupos WHERE activo = 1 ORDER BY nombre').all();
};

const obtenerTodosGrupos = () => {
  return getDb().prepare('SELECT * FROM grupos ORDER BY nombre').all();
};

const crearGrupo = ({ nombre, wa_id, descripcion = '' }) => {
  const stmt = getDb().prepare(
    'INSERT INTO grupos (nombre, wa_id, descripcion) VALUES (?, ?, ?)'
  );
  return stmt.run(nombre, wa_id, descripcion);
};

const actualizarGrupo = (id, { nombre, descripcion, activo }) => {
  return getDb()
    .prepare('UPDATE grupos SET nombre=?, descripcion=?, activo=? WHERE id=?')
    .run(nombre, descripcion, activo ? 1 : 0, id);
};

const eliminarGrupo = (id) => {
  return getDb().prepare('DELETE FROM grupos WHERE id=?').run(id);
};

// ─────────────────────────────────────────────
// Publicaciones
// ─────────────────────────────────────────────

/**
 * Obtiene todas las publicaciones con sus destinos como array.
 */
const obtenerPublicaciones = () => {
  const posts = getDb()
    .prepare('SELECT * FROM publicaciones ORDER BY fecha DESC')
    .all();

  return posts.map(_adjuntarDestinos);
};

/**
 * Obtiene solo publicaciones pendientes.
 */
const obtenerPendientes = () => {
  const posts = getDb()
    .prepare("SELECT * FROM publicaciones WHERE estado = 'pendiente' ORDER BY fecha ASC")
    .all();

  return posts.map(_adjuntarDestinos);
};

/**
 * Obtiene una publicación por ID con sus destinos.
 */
const obtenerPublicacionPorId = (id) => {
  const post = getDb().prepare('SELECT * FROM publicaciones WHERE id = ?').get(id);
  if (!post) return null;
  return _adjuntarDestinos(post);
};

/**
 * Crea una publicación con sus destinos en una transacción atómica.
 * @param {object} datos - { tipo, mensaje, archivo, fecha, destinos[] }
 */
const crearPublicacion = ({ tipo, mensaje, archivo, fecha, destinos }) => {
  const db = getDb();

  const insertar = db.transaction(() => {
    const result = db
      .prepare(
        'INSERT INTO publicaciones (tipo, mensaje, archivo, fecha) VALUES (?, ?, ?, ?)'
      )
      .run(tipo, mensaje || '', archivo || null, fecha);

    const postId = result.lastInsertRowid;

    const stmtDestino = db.prepare(
      'INSERT OR IGNORE INTO publicacion_destinos (publicacion_id, grupo_wa_id) VALUES (?, ?)'
    );

    for (const waId of destinos) {
      stmtDestino.run(postId, waId);
    }

    return postId;
  });

  return insertar();
};

/**
 * Actualiza una publicación existente y reemplaza sus destinos.
 */
const actualizarPublicacion = (id, { tipo, mensaje, archivo, fecha, destinos }) => {
  const db = getDb();

  const actualizar = db.transaction(() => {
    db.prepare(
      'UPDATE publicaciones SET tipo=?, mensaje=?, archivo=?, fecha=?, estado=? WHERE id=?'
    ).run(tipo, mensaje || '', archivo || null, fecha, 'pendiente', id);

    // Reemplazar destinos
    db.prepare('DELETE FROM publicacion_destinos WHERE publicacion_id = ?').run(id);

    const stmtDestino = db.prepare(
      'INSERT OR IGNORE INTO publicacion_destinos (publicacion_id, grupo_wa_id) VALUES (?, ?)'
    );

    for (const waId of destinos) {
      stmtDestino.run(id, waId);
    }
  });

  actualizar();
};

/**
 * Elimina una publicación (CASCADE borra sus destinos).
 */
const eliminarPublicacion = (id) => {
  return getDb().prepare('DELETE FROM publicaciones WHERE id = ?').run(id);
};

/**
 * Actualiza el estado de una publicación tras un intento de envío.
 */
const actualizarEstado = (id, estado, errorMsg = null) => {
  getDb()
    .prepare(
      `UPDATE publicaciones
       SET estado=?, error_msg=?, enviado_en=datetime('now')
       WHERE id=?`
    )
    .run(estado, errorMsg, id);
};

// ─────────────────────────────────────────────
// Helpers internos
// ─────────────────────────────────────────────

const _adjuntarDestinos = (post) => {
  const destinos = getDb()
    .prepare('SELECT grupo_wa_id FROM publicacion_destinos WHERE publicacion_id = ?')
    .all(post.id)
    .map((r) => r.grupo_wa_id);

  return { ...post, destinos };
};

module.exports = {
  inicializar,
  getDb,
  // Grupos
  obtenerGrupos,
  obtenerTodosGrupos,
  crearGrupo,
  actualizarGrupo,
  eliminarGrupo,
  // Publicaciones
  obtenerPublicaciones,
  obtenerPendientes,
  obtenerPublicacionPorId,
  crearPublicacion,
  actualizarPublicacion,
  eliminarPublicacion,
  actualizarEstado,
};
