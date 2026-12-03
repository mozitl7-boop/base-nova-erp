const express = require('express');
const cors = require('cors');
const { requiereAuth } = require('./auth');

const app = express();
app.use(cors());
app.use(express.json());

// ---- Rutas públicas ----
app.use('/api/auth', require('./routes/auth.routes'));

app.get('/api/salud', (req, res) => res.json({ ok: true, hora: new Date().toISOString() }));

// ---- Middleware de autenticación para todo lo demás bajo /api ----
app.use('/api', requiereAuth);

app.use('/api/dashboard', require('./routes/dashboard.routes'));
app.use('/api/prospectos', require('./routes/prospectos.routes'));
app.use('/api/clientes', require('./routes/clientes.routes'));
app.use('/api/servicios', require('./routes/servicios.routes'));
app.use('/api/cotizaciones', require('./routes/cotizaciones.routes'));
app.use('/api/proyectos', require('./routes/proyectos.routes'));
app.use('/api/tareas', require('./routes/tareas.routes'));
app.use('/api/pagos', require('./routes/pagos.routes'));
app.use('/api/soporte', require('./routes/soporte.routes'));
app.use('/api/recursos', require('./routes/recursos.routes'));
app.use('/api/usuarios', require('./routes/usuarios.routes'));
app.use('/api/reportes', require('./routes/reportes.routes'));
app.use('/api/gestion', require('./routes/gestion.routes'));
app.use('/api/empresa', require('./routes/empresa.routes'));

// Manejador de errores por si algo se escapa sin capturar en una ruta
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

module.exports = app;
