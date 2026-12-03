const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../db');
const { generarToken } = require('../auth');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { correo, password } = req.body;
    if (typeof correo!=='string'||typeof password!=='string'||!correo.trim()||!password||password.length>256) return res.status(400).json({ error: 'Correo y contraseña requeridos' });

    const { rows } = await query(`
      SELECT u.*, r.nombre as rol
      FROM usuarios u JOIN roles r ON r.id = u.rol_id
      WHERE u.correo = $1 AND u.activo = true
    `, [correo]);
    const usuario = rows[0];

    if (!usuario || !bcrypt.compareSync(password, usuario.password_hash)) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const token = generarToken(usuario);
    res.json({
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, puesto: usuario.puesto }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
