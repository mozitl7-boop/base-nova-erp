const { Pool, types } = require('pg');
types.setTypeParser(1082, value => value);

if (!process.env.DATABASE_URL) {
  console.warn('⚠️  DATABASE_URL no está definida. Configúrala con la cadena de conexión de Supabase (Connection Pooling, puerto 6543).');
}

const esLocal = (process.env.DATABASE_URL || '').includes('localhost') || (process.env.DATABASE_URL || '').includes('127.0.0.1');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: esLocal ? false : { rejectUnauthorized: false }, // Supabase requiere SSL; localhost normalmente no
  connectionTimeoutMillis: 10000,
  max: 5, // conservador: las funciones serverless abren muchas conexiones concurrentes
});

// Ejecuta una consulta suelta (fuera de transacción)
function query(text, params) {
  return pool.query(text, params);
}

// Ejecuta varias operaciones dentro de una sola transacción.
// `fn` recibe un `client` con el mismo método `.query(text, params)`.
// Uso: await withTransaction(async (client) => { ...; await client.query(...); });
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { query, withTransaction, pool };
