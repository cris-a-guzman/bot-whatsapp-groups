# 📲 WhatsApp Auto-Publisher Bot v2.0

Sistema de publicación automática con **panel web** y **SQLite**.

---

## Stack

| Capa | Tecnología |
|---|---|
| Bot WhatsApp | whatsapp-web.js + LocalAuth |
| Base de datos | SQLite (better-sqlite3) |
| API REST | Express |
| Panel web | HTML/CSS/JS vanilla (sin frameworks) |
| Subida de imágenes | Multer |

---

## Estructura

```
project/
├── data/
│   └── publisher.db        ← Base de datos SQLite (auto-creada)
├── media/                  ← Imágenes subidas desde el panel
├── src/
│   ├── index.js            ← Entrada principal
│   ├── database.js         ← Todas las operaciones SQLite
│   ├── scheduler.js        ← Revisa y dispara publicaciones c/30s
│   ├── sender.js           ← Envío de mensajes
│   ├── utils.js            ← Helpers
│   ├── whatsapp.js         ← Cliente WhatsApp Web
│   ├── api/
│   │   ├── routes.js       ← Rutas REST /api/
│   │   └── server.js       ← Servidor Express
│   └── web/
│       └── index.html      ← Panel web completo
├── session/                ← Sesión WhatsApp (auto-generada)
└── package.json
```

---

## Instalación

```bash
npm install
npm start
```

Primera vez: escanear el QR que aparece en consola con WhatsApp.

Panel disponible en: **http://localhost:3000**

---

## API REST

| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/publicaciones | Listar todas |
| POST | /api/publicaciones | Crear nueva (multipart/form-data) |
| PUT | /api/publicaciones/:id | Editar |
| DELETE | /api/publicaciones/:id | Eliminar |
| GET | /api/grupos | Listar grupos |
| POST | /api/grupos | Agregar grupo |
| PUT | /api/grupos/:id | Editar grupo |
| DELETE | /api/grupos/:id | Eliminar grupo |
| POST | /api/upload | Subir imagen suelta |

---

## Obtener IDs de grupos

Agregá temporalmente al final de `main()` en `index.js`:

```javascript
const chats = await cliente.getChats();
chats.filter(c => c.isGroup).forEach(c =>
  console.log(c.name, '→', c.id._serialized)
);
```

Copiá los IDs, creá los grupos desde el panel y eliminá ese código.

---

## Formato de fecha en la API

ISO 8601: `"2026-05-12T10:00:00.000Z"`  
El panel lo convierte automáticamente desde el datetime-local del formulario.

---

## Puerto personalizado

```bash
PORT=8080 npm start
```

---

## Anti-ban

- Delay aleatorio 5–15s entre envíos
- No responde mensajes entrantes
- Sesión persistente con LocalAuth
