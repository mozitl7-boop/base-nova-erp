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
  ['01. Cliente: dar de alta Los Antojos del Patrón y verificar sus datos de contacto', 'Registrar solo datos confirmados; completar o validar la información fiscal y de contacto con el cliente, sin inventarla.', 2],
  ['02. Descubrimiento: confirmar alcance, responsables, canales y criterios de aceptación', 'Acordar menú público, administración de catálogo e inventario, promociones, QR y enlace de pedidos por WhatsApp.', 2],
  ['03. Cotización: preparar propuesta desglosada para el alcance aprobado', 'Usar servicios, costos y precios autorizados de BASE NOVA; no inventar importes ni confundir precios de platillos con el precio del proyecto.', 3],
  ['04. Venta: enviar cotización y registrar aprobación o cambios del cliente', 'Conservar el historial comercial y verificar que el proyecto existente corresponda a la cotización aceptada; no duplicar cliente o proyecto.', 2],
  ['05. Proyecto: definir responsable, calendario, entregables y criterios de aceptación', 'Asignar fechas y responsables acordados; documentar catálogo, panel administrativo, inventario, promoción, publicación y QR.', 2],
  ['06. Costos: registrar presupuesto interno de horas y gastos previstos', 'Capturar estimaciones autorizadas en el presupuesto del proyecto; no registrar horas ni gastos como ejecutados antes de ocurrir.', 2],
  ['07. Cobranza: acordar y programar anticipos e hitos de pago', 'Crear el calendario de cobros con importes y fechas derivados de la cotización aceptada.', 2],
  ['08. Cobranza: registrar anticipo cuando el cliente efectivamente pague', 'Registrar en BASE NOVA solo pagos recibidos y verificables, con fecha, método y comprobante si existe; no simular un cobro.', 2],
  ['09. Cobranza: registrar pagos posteriores y conciliar saldo contra la cotización', 'Actualizar el saldo únicamente al recibir pagos reales; documentar diferencias o vencimientos para seguimiento.', 2],
  ['10. Catálogo: validar categorías, productos, variantes, descripciones y precios', 'Contrastar el catálogo con el menú público actual, incluyendo desayunos, platillos, antojitos, postres y bebidas; confirmar cualquier diferencia con el negocio.', 2],
  ['11. Catálogo: cargar y revisar productos y precios en el panel administrativo', 'Editar el catálogo desde admin.html y comprobar que los cambios publicados coincidan con lo autorizado por el negocio.', 2],
  ['12. Inventario: contar insumos y capturar existencias y mínimos', 'Realizar conteo físico con el responsable y registrar cantidades reales y stock mínimo en la pestaña Inventario del panel; no estimar ni inventar existencias.', 3],
  ['13. Disponibilidad: marcar platillos agotados y validar su reactivación', 'Usar el control Platillos agotados del panel; comprobar que el menú público refleje agotados y que un platillo vuelva a estar disponible tras reabasto confirmado.', 2],
  ['14. Promoción: configurar y revisar promociones autorizadas', 'Publicar únicamente texto, vigencia y condiciones confirmados por el negocio; validar su aparición y retiro en el menú.', 1],
  ['15. Canales: verificar ubicación, teléfono y enlace de pedidos por WhatsApp', 'Probar Maps, llamada y el enlace de WhatsApp publicado; confirmar que los botones abran los destinos correctos.', 1],
  ['16. Seguridad: validar acceso al panel y separación de datos y credenciales', 'Probar el acceso administrativo y confirmar que secretos y datos del menú no se expongan en la página pública ni se mezclen con BASE NOVA.', 3],
  ['17. Publicación: revisar cambios y desplegar la versión aprobada', 'Validar el dominio público y HTTPS; confirmar catálogo, inventario visible solo como disponibilidad, promociones y enlaces después de publicar.', 2],
  ['18. Calidad: probar navegación móvil y cambios de disponibilidad de extremo a extremo', 'Recorrer categorías, precios, agotados, promoción y enlaces en móvil y escritorio; corregir diferencias antes de aceptar la entrega.', 2],
  ['19. Entrega: generar y probar el QR y documentar la operación del panel', 'Generar el QR desde la URL pública final; explicar cómo actualizar productos, existencias, agotados y promociones.', 1],
  ['20. Cierre: obtener aceptación, resolver pendientes y conciliar proyecto', 'Registrar aceptación y pendientes; conciliar pagos reales, gastos y saldo antes de cerrar el proyecto en BASE NOVA.', 2],
];

function construirDatosSimulados(cliente, cotizacion, lineas) {
  const monto = Number(cotizacion?.total) > 0 ? Number(cotizacion.total) : 15000;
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
      fuente_monto: Number(cotizacion?.total) > 0 ? `Referencia de cotización #${cotizacion.id}.` : 'Importe base de MXN 15,000.',
      conceptos: lineas.length ? lineas : [
        { servicio_nombre: 'Configuración de menú digital', cantidad: 1, precio_unitario: 8500, subtotal: 8500 },
        { servicio_nombre: 'Catálogo, inventario, promociones y QR', cantidad: 1, precio_unitario: 6500, subtotal: 6500 }
      ]
    },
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

router.post('/simulacion-antojos', async (req, res) => {
  try {
    await asegurarTablaSimulaciones();
    const resultado = await withTransaction(async c => {
      const existente = (await c.query('SELECT id, datos, creado_en FROM simulaciones_proyecto WHERE proyecto_id IS NULL AND tipo=$1', [TIPO_SIMULACION_OPERATIVA])).rows[0];
      if (existente) return { ...existente, proyecto_id: null, creado: false, tareas_creadas: 0 };

      const datos = construirDatosSimulados(null, null, []);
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
    const { rows } = await query('SELECT datos, creado_en FROM simulaciones_proyecto WHERE proyecto_id=$1 AND tipo=$2', [proyectoId, TIPO_SIMULACION_OPERATIVA]);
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
      const tareasSimuladas = (await c.query("SELECT id FROM tareas WHERE proyecto_id=$1 AND (nombre LIKE 'SIMULACIÓN ·%' OR nombre=$2) LIMIT 1", [proyectoId, PLAN_MENU_DIGITAL[0][0]])).rows;
      let tareasCreadas = 0;
      if (!tareasSimuladas.length) {
        for (const [nombre, descripcion, peso] of PLAN_MENU_DIGITAL) {
          await c.query("INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,prioridad,estado,peso) VALUES ($1,$2,$3,$4,'media','pendiente',$5)", [nombre, descripcion, proyectoId, proyecto.responsable_id, peso]);
          tareasCreadas++;
        }
        await registrar(c, req.usuario.id, 'proyectos', 'plan', proyectoId, '20 actividades del proyecto de menú generadas');
      }
      if (existente) return { ...existente, creado: false, tareas_creadas: tareasCreadas };

      const cliente = (await c.query('SELECT * FROM clientes WHERE id=$1', [proyecto.cliente_id])).rows[0];
      const cotizacion = proyecto.cotizacion_id
        ? (await c.query('SELECT * FROM cotizaciones WHERE id=$1', [proyecto.cotizacion_id])).rows[0]
        : null;
      const lineas = cotizacion
        ? (await c.query(`SELECT cd.cantidad, cd.precio_unitario, cd.subtotal, s.nombre AS servicio_nombre
            FROM cotizacion_detalle cd JOIN servicios s ON s.id=cd.servicio_id
            WHERE cd.cotizacion_id=$1 ORDER BY cd.id`, [cotizacion.id])).rows
        : [];
      const datos = construirDatosSimulados(cliente, cotizacion, lineas);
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
