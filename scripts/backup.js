// Respaldo: copia consistente de la base de datos. Uso: npm run backup
const path = require('path');
const fs = require('fs');
const db = require('../server/db');
const dir = path.join(__dirname, '..', 'data', 'backups');
fs.mkdirSync(dir, { recursive: true });
const dest = path.join(dir, `app-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
try {
  db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
  console.log('Respaldo creado:', dest);
} catch (e) { console.error('Error en el respaldo:', e.message); process.exit(1); }
// Recuperar: detener el servidor y copiar el respaldo sobre data/app.db