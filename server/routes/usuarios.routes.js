const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../db');
const { requiereRol } = require('../auth');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { rows } = await query(`SELECT u.id, u.nombre, u.correo, u.puesto, u.activo, u.fecha_ingreso, u.rol_id, r.nombre as rol
      FROM usuarios u JOIN roles r ON r.id = u.rol_id ORDER BY u.nombre`);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/roles', async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM roles ORDER BY id');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Carga de trabajo de un usuario: sus proyectos y tareas asignadas
router.get('/:id/carga', async (req, res) => {
  try {
    const [proyectos, tareas] = await Promise.all([
      query(`SELECT * FROM proyectos WHERE responsable_id = $1 AND estado NOT IN ('entregado','cancelado')`, [req.params.id]),
      query(`SELECT * FROM tareas WHERE responsable_id = $1 AND estado != 'completada'`, [req.params.id]),
    ]);
    res.json({ proyectos: proyectos.rows, tareas: tareas.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', requiereRol('Admin'), async (req, res) => {
  try {
    const b = req.body;
    if (!b.correo || typeof b.password!=='string' || b.password.length<12 || !b.rol_id) return res.status(400).json({ error: 'Correo, rol y contraseña de al menos 12 caracteres son obligatorios' });
    const hash = bcrypt.hashSync(b.password, 10);
    const { rows } = await query(`INSERT INTO usuarios (nombre, correo, password_hash, puesto, rol_id, fecha_ingreso)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [b.nombre, b.correo, hash, b.puesto || null, b.rol_id, b.fecha_ingreso || new Date().toISOString().slice(0, 10)]);
    res.status(201).json({ id: rows[0].id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', requiereRol('Admin'), async (req, res) => {
  try {
    const { rows: existRows } = await query('SELECT * FROM usuarios WHERE id = $1', [req.params.id]);
    const existente = existRows[0];
    if (!existente) return res.status(404).json({ error: 'Usuario no encontrado' });
    const m = { ...existente, ...req.body };
    if(typeof m.activo==='string')m.activo=m.activo==='true';
    if(req.body.password && (typeof req.body.password!=='string'||req.body.password.length<12))return res.status(400).json({error:'La contraseña debe tener al menos 12 caracteres'});
    if(Number(req.params.id)===Number(req.usuario.id)&&(!m.activo||Number(m.rol_id)!==Number(existente.rol_id)))return res.status(400).json({error:'No puedes desactivar tu propia cuenta ni cambiar tu propio rol'});

    if (req.body.password) {
      const hash = bcrypt.hashSync(req.body.password, 10);
      await query(`UPDATE usuarios SET nombre=$1, correo=$2, puesto=$3, rol_id=$4, activo=$5, password_hash=$6 WHERE id=$7`,
        [m.nombre, m.correo, m.puesto, m.rol_id, m.activo, hash, req.params.id]);
    } else {
      await query(`UPDATE usuarios SET nombre=$1, correo=$2, puesto=$3, rol_id=$4, activo=$5 WHERE id=$6`,
        [m.nombre, m.correo, m.puesto, m.rol_id, m.activo, req.params.id]);
    }
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
