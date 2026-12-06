const express = require('express');
const { query } = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [proyectos, servicios] = await Promise.all([
      query(`SELECT c.nombre_negocio AS cliente, COALESCE(p.nombre, c.nombre_negocio) AS proyecto,
          p.fecha_entrega_estimada, p.precio,
          COALESCE((SELECT array_agg(DISTINCT s.nombre ORDER BY s.nombre)
            FROM proyecto_servicios ps JOIN servicios s ON s.id=ps.servicio_id
            WHERE ps.proyecto_id=p.id), ARRAY[]::text[]) AS servicios,
          COALESCE((SELECT json_agg(json_build_object('nombre', a.nombre_archivo, 'url', a.url_o_ruta) ORDER BY a.id)
            FROM archivos_proyecto a
            WHERE a.proyecto_id=p.id AND a.nombre_archivo ILIKE 'PORTAFOLIO:%' AND a.url_o_ruta ILIKE 'https://%'), '[]'::json) AS enlaces
        FROM proyectos p JOIN clientes c ON c.id=p.cliente_id
        WHERE p.estado = 'entregado'
        ORDER BY p.id DESC`),
      query(`SELECT nombre AS servicio, descripcion, precio_base AS precio
        FROM servicios WHERE estado='activo' ORDER BY lower(nombre)`),
    ]);
    res.set('Cache-Control', 'no-store');
    res.json({
      proyectos: proyectos.rows.map(p => ({
        ...p,
        precio: Number(p.precio),
        enlaces: (p.enlaces || []).filter(enlace => {
          try {
            const url = new URL(enlace.url);
            return url.protocol === 'https:' && !url.username && !url.password;
          } catch {
            return false;
          }
        }),
      })),
      servicios: servicios.rows.map(s => ({ ...s, precio: Number(s.precio) })),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;