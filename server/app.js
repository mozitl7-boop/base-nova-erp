const express = require('express');
const cors = require('cors');
const { requiereAuth } = require('./auth');

const app = express();
app.use(cors());
app.use(express.json());

// ---- Rutas públicas ----
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/portal', require('./routes/portal.routes'));
app.get('/api/salud', (req, res) => res.json({ ok: true, hora: new Date().toISOString() }));

// ---- Todo lo demás bajo /api requiere sesión ----
app.use('/api', requiereAuth);
app.use('/api/servicios', require('./routes/servicios.routes'));
app.use('/api/proyectos', require('./routes/proyectos.routes'));
app.use('/api/tareas', require('./routes/tareas.routes'));
app.use('/api/finanzas', require('./routes/finanzas.routes'));
app.use('/api/clientes', require('./routes/clientes.routes'));
app.use('/api/usuarios', require('./routes/usuarios.routes'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

module.exports = app;
