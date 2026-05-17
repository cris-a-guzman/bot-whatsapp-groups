/**
 * whatsapp.js
 * Inicialización del cliente WhatsApp Web con LocalAuth.
 */

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { log } = require('./utils');

const crearCliente = () => {
  return new Client({
    authStrategy: new LocalAuth({ dataPath: './session' }),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
      ],
    },
  });
};

const inicializarCliente = (cliente) => {
  return new Promise((resolve, reject) => {
    cliente.on('qr', (qr) => {
      log('📱 Escanea el QR con WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    cliente.on('authenticated', () => log('🔐 Sesión autenticada.'));

    cliente.on('auth_failure', (msg) => {
      log(`Fallo de autenticación: ${msg}`, 'error');
      reject(new Error(msg));
    });

    cliente.on('ready', () => {
      log('Cliente WhatsApp listo. 🟢', 'ok');
      resolve(cliente);
    });

    cliente.on('disconnected', (reason) => {
      log(`Desconectado: ${reason}`, 'warn');
      setTimeout(() => {
        cliente.initialize().catch((e) => log(`Error reconectando: ${e.message}`, 'error'));
      }, 10000);
    });

    log('🔄 Iniciando cliente WhatsApp...');
    cliente.initialize().catch(reject);
  });
};

module.exports = { crearCliente, inicializarCliente };
