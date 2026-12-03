const express = require('express');
const { query, withTransaction } = require('../db');
const { avance, registrar, url, texto, fechaValida, id, opcion } = require('../gestion');
const router = express.Router();

// Avance ponderado: pendiente 0%, en proceso 50%, completada 100%.
// No se guarda en la tabla proyectos: se calcula siempre al vuelo para que nunca quede desactualizado.
async function calcularAvance(proyectoId) {
  const { rows } = await query('SELECT estado, peso FROM tareas WHERE proyecto_id = $1', [proyectoId]);
  return avance(rows);
}

router.get('/', async (req, res) => {
  try {
    const { estado, cliente_id } = req.query;
    let sql = `SELECT pr.*, c.nombre_negocio as cliente_nombre, u.nombre as responsable_nombre
               FROM proyectos pr
               JOIN clientes c ON c.id = pr.cliente_id
               LEFT JOIN usuarios u ON u.id = pr.responsable_id`;
    const conds = []; const params = [];
    if (estado) { params.push(estado); conds.push(`pr.estado = $${params.length}`); }
    if (cliente_id) { params.push(cliente_id); conds.push(`pr.cliente_id = $${params.length}`); }
    if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
    sql += ' ORDER BY pr.creado_en DESC';

    const { rows } = await query(sql, params);
    const {rows: tareas} = await query('SELECT proyecto_id,estado,peso FROM tareas WHERE proyecto_id IS NOT NULL');
    const map = new Map(); for(const t of tareas){if(!map.has(t.proyecto_id))map.set(t.proyecto_id,[]);map.get(t.proyecto_id).push(t);}
    res.json(rows.map(p=>({...p,porcentaje_avance:avance(map.get(p.id)||[])})));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows: proyRows } = await query(`SELECT pr.*, c.nombre_negocio as cliente_nombre, u.nombre as responsable_nombre
      FROM proyectos pr JOIN clientes c ON c.id = pr.cliente_id LEFT JOIN usuarios u ON u.id = pr.responsable_id
      WHERE pr.id = $1`, [req.params.id]);
    const proyecto = proyRows[0];
    if (!proyecto) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const [servicios, tareas, pagos, archivos, recursos] = await Promise.all([
      query(`SELECT ps.*, s.nombre as servicio_nombre FROM proyecto_servicios ps
        JOIN servicios s ON s.id = ps.servicio_id WHERE ps.proyecto_id = $1`, [req.params.id]),
      query(`SELECT t.*, u.nombre as responsable_nombre FROM tareas t
        LEFT JOIN usuarios u ON u.id = t.responsable_id WHERE t.proyecto_id = $1 ORDER BY t.fecha_limite`, [req.params.id]),
      query('SELECT * FROM pagos WHERE proyecto_id = $1 ORDER BY fecha_pago DESC', [req.params.id]),
      query('SELECT * FROM archivos_proyecto WHERE proyecto_id = $1', [req.params.id]),
      query('SELECT * FROM recursos_digitales WHERE proyecto_id = $1', [req.params.id]),
    ]);

    const cotizacion = proyecto.cotizacion_id
      ? (await query('SELECT * FROM cotizaciones WHERE id = $1', [proyecto.cotizacion_id])).rows[0] : null;

    const montoTotal = cotizacion ? Number(cotizacion.total) : 0;
    const montoPagado = pagos.rows.reduce((acc, p) => acc + Number(p.monto), 0);

    res.json({
      ...proyecto,
      porcentaje_avance: await calcularAvance(proyecto.id),
      servicios: servicios.rows, tareas: tareas.rows, pagos: pagos.rows, archivos: archivos.rows, recursos: recursos.rows,
      cotizacion,
      resumen_pago: { monto_total: montoTotal, monto_pagado: montoPagado, saldo_pendiente: montoTotal - montoPagado }
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', async (req, res) => {
 try {
  const k=id(req.params.id,true);
  const r=await withTransaction(async c=>{
    const existente=(await c.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE',[k])).rows[0];
    if(!existente)throw new Error('Proyecto no encontrado');
    const m={...existente,...req.body};
    const inicio=fechaValida(m.fecha_inicio),entrega=fechaValida(m.fecha_entrega_estimada);
    const estado=opcion(m.estado,['planeacion','en_progreso','en_revision','entregado','cancelado'],'Estado');
    if(inicio&&entrega&&entrega<inicio)throw new Error('La fecha de entrega no puede ser anterior al inicio');
    if(estado==='entregado'&&(await c.query("SELECT id FROM entregables WHERE proyecto_id=$1 AND estado<>'aceptado' LIMIT 1",[k])).rows.length)throw new Error('Hay entregables pendientes de aceptación. Revísalos antes de cerrar el proyecto.');
    const r=(await c.query('UPDATE proyectos SET fecha_inicio=$1,fecha_entrega_estimada=$2,estado=$3,responsable_id=$4,notas=$5 WHERE id=$6 RETURNING *',[inicio,entrega,estado,id(m.responsable_id),m.notas||null,k])).rows[0];
    await registrar(c,req.usuario.id,'proyectos','editar',k,estado===existente.estado?'Datos del proyecto actualizados':`Estado del proyecto: ${estado}`);return r;
  });res.json({...r,porcentaje_avance:await calcularAvance(k)});
 }catch(e){res.status(400).json({error:e.code?'No se pudo actualizar el proyecto':e.message});}
});

// Actualizar una línea de servicio dentro del proyecto (estado, observaciones)
router.put('/:id/servicios/:servicioLineaId', async (req, res) => {
  try {
    const { rows: lineaRows } = await query('SELECT * FROM proyecto_servicios WHERE id = $1 AND proyecto_id = $2',
      [req.params.servicioLineaId, req.params.id]);
    const linea = lineaRows[0];
    if (!linea) return res.status(404).json({ error: 'Línea de servicio no encontrada en este proyecto' });
    const m = { ...linea, estado: req.body.estado ?? linea.estado, observaciones: req.body.observaciones ?? linea.observaciones };
    const { rows } = await query(`UPDATE proyecto_servicios SET cantidad=$1, precio=$2, estado=$3, observaciones=$4
      WHERE id=$5 RETURNING *`, [m.cantidad, m.precio, m.estado, m.observaciones, req.params.servicioLineaId]);
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/archivos', async (req, res) => {
  try {
    const b = req.body;
    const { rows } = await query(`INSERT INTO archivos_proyecto (proyecto_id, nombre_archivo, url_o_ruta, subido_por)
      VALUES ($1,$2,$3,$4) RETURNING *`, [req.params.id, texto(b.nombre_archivo,'Nombre',200), url(b.url_o_ruta), req.usuario.id]);
    res.status(201).json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Plantilla inicial: sólo se aplica si aún no hay tareas, sin duplicar trabajo.
router.post('/:id/plan',async(req,res)=>{try{
  const n=await withTransaction(async c=>{
    const p=(await c.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];if(!p)throw new Error('Proyecto no encontrado');
    if(['entregado','cancelado'].includes(p.estado))throw new Error('Proyecto cerrado');
    if((await c.query('SELECT id FROM tareas WHERE proyecto_id=$1 LIMIT 1',[p.id])).rows.length)throw new Error('El proyecto ya tiene tareas. No se duplicó el plan.');
    const servicios=(await c.query('SELECT ps.*,s.nombre FROM proyecto_servicios ps JOIN servicios s ON s.id=ps.servicio_id WHERE proyecto_id=$1',[p.id])).rows;
    const tareas=[['Diagnóstico y alcance con el cliente',2],['Diseño y planificación técnica',2],...servicios.map(s=>['Implementar: '+s.nombre,5]),['Pruebas funcionales y seguridad básica',3],['Capacitación y documentación',2],['Revisión con cliente y entrega',1]];
    for(const [nombre,peso] of tareas)await c.query("INSERT INTO tareas(nombre,proyecto_id,responsable_id,prioridad,estado,peso) VALUES ($1,$2,$3,'media','pendiente',$4)",[nombre,p.id,p.responsable_id,peso]);
    await registrar(c,req.usuario.id,'proyectos','plan',p.id,'Plan de trabajo inicial generado');return tareas.length;
  });res.json({tareas:n});
}catch(e){res.status(400).json({error:e.code?'No se pudo generar el plan':e.message});}});
module.exports = router;
