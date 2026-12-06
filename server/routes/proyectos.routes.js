const express = require('express');
const { query, withTransaction } = require('../db');
const { avance, registrar, url, texto, fechaValida, id, opcion } = require('../gestion');
const router = express.Router();
const TIPO_SIMULACION_OPERATIVA = 'antojos_operativa';
let simulacionSchemaPromise;

async function asegurarTablaSimulaciones() {
  if (!simulacionSchemaPromise) {
    simulacionSchemaPromise = (async () => {
      await query(`CREATE TABLE IF NOT EXISTS simulaciones_proyecto (
        id serial PRIMARY KEY,
        proyecto_id integer REFERENCES proyectos(id) ON DELETE CASCADE,
        tipo text NOT NULL CHECK (tipo IN ('antojos_operativa')),
        datos jsonb NOT NULL,
        creado_por integer REFERENCES usuarios(id),
        creado_en timestamptz NOT NULL DEFAULT now(),
        UNIQUE (proyecto_id, tipo)
      )`);
      await query('ALTER TABLE simulaciones_proyecto ALTER COLUMN proyecto_id DROP NOT NULL');
      await query("CREATE UNIQUE INDEX IF NOT EXISTS idx_simulaciones_proyecto_global ON simulaciones_proyecto(tipo) WHERE proyecto_id IS NULL");
      await query('ALTER TABLE simulaciones_proyecto ENABLE ROW LEVEL SECURITY');
    })();
  }
  try {
    await simulacionSchemaPromise;
  } catch (err) {
    simulacionSchemaPromise = null;
    throw err;
  }
}

const PLAN_MENU_DIGITAL = [
  ['Agenda y alertas: programar fechas clave', '', 1],
  ['CRM: registrar prospecto, cliente, diagnóstico y seguimiento', '', 1],
  ['Marketing: registrar promoción del menú', '', 1],
  ['Ventas: cotizar Catálogo por MXN 1,800, enviar y registrar aprobación', '', 1],
  ['Operación: crear proyecto, asignar responsable y tareas', '', 1],
  ['Catálogo: cargar categorías, productos y precios', '', 1],
  ['Inventario: registrar existencias y productos agotados', '', 1],
  ['Operación: revisar soporte y recursos digitales', '', 1],
  ['Abastecimiento: registrar proveedores y compras necesarias', '', 1],
  ['Talento humano: asignar equipo y revisar expediente, nómina y vacantes', '', 1],
  ['Administración: registrar pagos recibidos y revisar rentabilidad y flujo', '', 1],
  ['Probar el menú, generar el QR, publicar y entregar', '', 1],
];

function construirDatosSimulados(cliente) {
  const monto = 1800;
  return {
    simulado: true,
    aviso: 'Escenario ficticio para práctica. No representa registros contables, pagos recibidos ni existencias físicas.',
    cliente: {
      nombre_negocio: cliente?.nombre_negocio || 'Los Antojos del Patrón',
      nombre_responsable: cliente?.nombre_responsable || 'Por confirmar',
      telefono: cliente?.telefono || '+52 222 105 0793',
      correo: cliente?.correo || null,
      tipo_negocio: cliente?.tipo_negocio || 'Restaurante',
      estado: 'activo'
    },
    cotizacion: {
      estado: 'borrador',
      total_mxn: monto,
      fuente_monto: 'Servicio Catálogo del catálogo de BASE NOVA: MXN 1,800.',
      conceptos: [
        { servicio_nombre: 'Catálogo digital', cantidad: 1, precio_unitario: 1800, subtotal: 1800 }
      ]
    },
    areas_erp: [
      { grupo: 'General', modulos: ['Agenda y alertas'] },
      { grupo: 'CRM', modulos: ['Prospectos', 'Clientes', 'Diagnóstico digital', 'Seguimientos', 'Marketing'] },
      { grupo: 'Ventas', modulos: ['Cotizaciones', 'Catálogo de servicios'] },
      { grupo: 'Operación', modulos: ['Proyectos', 'Tareas', 'Soporte', 'Recursos digitales'] },
      { grupo: 'Abastecimiento', modulos: ['Proveedores', 'Compras y pagos'] },
      { grupo: 'Talento humano', modulos: ['Equipo y cuentas', 'Expedientes', 'Nómina administrativa', 'Vacantes'] },
      { grupo: 'Administración', modulos: ['Rentabilidad y cobros', 'Pagos recibidos', 'Flujo de efectivo'] }
    ],
    pagos: [
      { concepto: 'Anticipo (50%)', monto_mxn: Math.round(monto * 50) / 100, estado: 'Pendiente' },
      { concepto: 'Pago contra entrega (saldo)', monto_mxn: monto - Math.round(monto * 50) / 100, estado: 'Pendiente' }
    ],
    inventario: [
      { insumo: 'Huevo', cantidad: 120, unidad: 'piezas', minimo: 24 },
      { insumo: 'Pechuga de pollo', cantidad: 8, unidad: 'kg', minimo: 2 },
      { insumo: 'Frijol', cantidad: 6, unidad: 'kg', minimo: 1.5 },
      { insumo: 'Quesillo', cantidad: 4, unidad: 'kg', minimo: 1 },
      { insumo: 'Aguacate', cantidad: 18, unidad: 'piezas', minimo: 4 },
      { insumo: 'Jitomate', cantidad: 8, unidad: 'kg', minimo: 2 }
    ].map(insumo => ({ ...insumo, estado: 'Disponible' })),
    actividades: PLAN_MENU_DIGITAL.map(([nombre, descripcion, peso]) => ({
      nombre,
      descripcion,
      peso,
      estado: 'pendiente'
    }))
  };
}

function conservarAvance(nuevos, anteriores = []) {
  const estados = new Map(anteriores.map(actividad => [actividad.nombre, actividad.estado]));
  nuevos.actividades.forEach(actividad => {
    if (estados.has(actividad.nombre)) actividad.estado = estados.get(actividad.nombre);
  });
  return nuevos;
}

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

router.get('/simulaciones/operativas', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const { rows } = await query(`SELECT s.id AS simulacion_id, s.proyecto_id, s.datos, s.creado_en,
        COALESCE(c.nombre_negocio, s.datos #>> '{cliente,nombre_negocio}') AS proyecto_cliente
      FROM simulaciones_proyecto s
      LEFT JOIN proyectos p ON p.id=s.proyecto_id
      LEFT JOIN clientes c ON c.id=p.cliente_id
      WHERE s.tipo=$1 ORDER BY s.creado_en DESC`, [TIPO_SIMULACION_OPERATIVA]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/simulaciones/operativas/:simulacionId/actividades/:indice', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const resultado = await withTransaction(async c => {
      const simulacionId = id(req.params.simulacionId, true);
      const indice = Number(req.params.indice);
      const estado = opcion(req.body.estado, ['pendiente', 'en_proceso', 'completada'], 'Estado');
      const simulacion = (await c.query('SELECT datos FROM simulaciones_proyecto WHERE id=$1 FOR UPDATE', [simulacionId])).rows[0];
      if (!simulacion) throw new Error('Proyecto no encontrado');
      const datos = simulacion.datos;
      if (!Number.isInteger(indice) || indice < 0 || indice >= datos.actividades.length) throw new Error('Actividad no encontrada');
      datos.actividades[indice].estado = estado;
      const actualizado = (await c.query('UPDATE simulaciones_proyecto SET datos=$1 WHERE id=$2 RETURNING datos', [datos, simulacionId])).rows[0];
      await registrar(c, req.usuario.id, 'proyectos', 'editar', simulacionId, `Actividad actualizada: ${datos.actividades[indice].nombre}`);
      return actualizado;
    });
    res.json(resultado);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/simulacion-antojos', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const resultado = await withTransaction(async c => {
      const existente = (await c.query('SELECT id, datos, creado_en FROM simulaciones_proyecto WHERE proyecto_id IS NULL AND tipo=$1', [TIPO_SIMULACION_OPERATIVA])).rows[0];
      const datos = conservarAvance(construirDatosSimulados(null), existente?.datos?.actividades);
      if (existente) {
        const actualizado = (await c.query('UPDATE simulaciones_proyecto SET datos=$1,creado_por=$2,creado_en=now() WHERE id=$3 RETURNING id,proyecto_id,datos,creado_en', [datos, req.usuario.id, existente.id])).rows[0];
        await registrar(c, req.usuario.id, 'proyectos', 'editar', existente.id, 'Datos y precio del proyecto actualizados');
        return { ...actualizado, creado: false, actualizado: true, tareas_creadas: 0 };
      }
      const creado = (await c.query(`INSERT INTO simulaciones_proyecto(proyecto_id,tipo,datos,creado_por)
        VALUES (NULL,$1,$2,$3) RETURNING id,proyecto_id,datos,creado_en`, [TIPO_SIMULACION_OPERATIVA, datos, req.usuario.id])).rows[0];
      await registrar(c, req.usuario.id, 'proyectos', 'crear', null, 'Datos de proyecto de Los Antojos del Patrón generados');
      return { ...creado, creado: true, tareas_creadas: datos.actividades.length };
    });
    res.status(resultado.creado ? 201 : 200).json(resultado);
  } catch (err) { res.status(400).json({ error: err.message }); }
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

router.get('/:id/simulacion-operativa', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const proyectoId = id(req.params.id, true);
    const { rows } = await query('SELECT id, datos, creado_en FROM simulaciones_proyecto WHERE proyecto_id=$1 AND tipo=$2', [proyectoId, TIPO_SIMULACION_OPERATIVA]);
    res.json(rows[0] || null);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/simulacion-operativa', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const resultado = await withTransaction(async c => {
      const proyectoId = id(req.params.id, true);
      const proyecto = (await c.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE', [proyectoId])).rows[0];
      if (!proyecto) throw new Error('Proyecto no encontrado');
      if (proyecto.estado === 'cancelado') throw new Error('No se puede simular un proyecto cancelado');

      const existente = (await c.query('SELECT datos, creado_en FROM simulaciones_proyecto WHERE proyecto_id=$1 AND tipo=$2', [proyectoId, TIPO_SIMULACION_OPERATIVA])).rows[0];
      await c.query("DELETE FROM tareas WHERE proyecto_id=$1 AND nombre LIKE 'SIMULACIÓN ·%'", [proyectoId]);
      const tareasSimuladas = (await c.query('SELECT id FROM tareas WHERE proyecto_id=$1 AND nombre = ANY($2::text[]) LIMIT 1', [proyectoId, PLAN_MENU_DIGITAL.map(([nombre]) => nombre)])).rows;
      let tareasCreadas = 0;
      if (!tareasSimuladas.length) {
        for (const [nombre, descripcion, peso] of PLAN_MENU_DIGITAL) {
          await c.query("INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,prioridad,estado,peso) VALUES ($1,$2,$3,$4,'media','pendiente',$5)", [nombre, descripcion, proyectoId, proyecto.responsable_id, peso]);
          tareasCreadas++;
        }
        await registrar(c, req.usuario.id, 'proyectos', 'plan', proyectoId, '12 actividades del proyecto de menú generadas');
      }
      const cliente = (await c.query('SELECT * FROM clientes WHERE id=$1', [proyecto.cliente_id])).rows[0];
      const datos = conservarAvance(construirDatosSimulados(cliente), existente?.datos?.actividades);
      if (existente) {
        const actualizado = (await c.query('UPDATE simulaciones_proyecto SET datos=$1,creado_por=$2,creado_en=now() WHERE proyecto_id=$3 AND tipo=$4 RETURNING id,proyecto_id,datos,creado_en', [datos, req.usuario.id, proyectoId, TIPO_SIMULACION_OPERATIVA])).rows[0];
        await registrar(c, req.usuario.id, 'proyectos', 'editar', proyectoId, 'Datos y precio del proyecto actualizados');
        return { ...actualizado, creado: false, actualizado: true, tareas_creadas: tareasCreadas };
      }
      const creado = (await c.query(`INSERT INTO simulaciones_proyecto(proyecto_id,tipo,datos,creado_por)
        VALUES ($1,$2,$3,$4) RETURNING id,proyecto_id,datos,creado_en`, [proyectoId, TIPO_SIMULACION_OPERATIVA, datos, req.usuario.id])).rows[0];
      await registrar(c, req.usuario.id, 'proyectos', 'crear', proyectoId, 'Datos de proyecto de Los Antojos del Patrón generados');
      return { ...creado, creado: true, tareas_creadas: tareasCreadas };
    });
    res.status(resultado.creado ? 201 : 200).json(resultado);
  } catch (err) { res.status(400).json({ error: err.message }); }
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

// Las plantillas se aplican sólo a proyectos existentes que aún no tienen tareas.
router.post('/:id/plan',async(req,res)=>{try{
  const n=await withTransaction(async c=>{
    const p=(await c.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE',[req.params.id])).rows[0];if(!p)throw new Error('Proyecto no encontrado');
    if(['entregado','cancelado'].includes(p.estado))throw new Error('Proyecto cerrado');
    const tipo=req.body?.tipo||'estandar';
    if(!['estandar','menu_digital_simulado'].includes(tipo))throw new Error('Tipo de plan no válido');
    const tareasExistentes=tipo==='menu_digital_simulado'
      ? await c.query("SELECT id FROM tareas WHERE proyecto_id=$1 AND (nombre LIKE 'SIMULACIÓN ·%' OR nombre=$2) LIMIT 1",[p.id,PLAN_MENU_DIGITAL[0][0]])
      : await c.query('SELECT id FROM tareas WHERE proyecto_id=$1 LIMIT 1',[p.id]);
    if(tareasExistentes.rows.length)throw new Error(tipo==='menu_digital_simulado'?'La simulación ya se agregó a este proyecto.':'El proyecto ya tiene tareas. No se duplicó el plan.');
    let tareas;
    if(tipo==='menu_digital_simulado') tareas=PLAN_MENU_DIGITAL;
    else {
      const servicios=(await c.query('SELECT ps.*,s.nombre FROM proyecto_servicios ps JOIN servicios s ON s.id=ps.servicio_id WHERE proyecto_id=$1',[p.id])).rows;
      tareas=[['Diagnóstico y alcance con el cliente','',2],['Diseño y planificación técnica','',2],...servicios.map(s=>['Implementar: '+s.nombre,'',5]),['Pruebas funcionales y seguridad básica','',3],['Capacitación y documentación','',2],['Revisión con cliente y entrega','',1]];
    }
    for(const [nombre,descripcion,peso] of tareas)await c.query("INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,prioridad,estado,peso) VALUES ($1,$2,$3,$4,'media','pendiente',$5)",[nombre,descripcion||null,p.id,p.responsable_id,peso]);
    await registrar(c,req.usuario.id,'proyectos','plan',p.id,tipo==='menu_digital_simulado'?'Simulación de planeación integral de menú digital generada':'Plan de trabajo inicial generado');return tareas.length;
  });res.json({tareas:n});
}catch(e){res.status(400).json({error:e.code?'No se pudo generar el plan':e.message});}});
module.exports = router;
