const express = require('express');
const { query, withTransaction } = require('../db');
const { dinero,numero,texto,opcion,hoy,fechaValida,id,url,eje,recomendar,distribuirCobros,registrar } = require('../gestion');
const router = express.Router();
const wrap = fn => async(req,res) => { try { await fn(req,res); } catch(e) { const codigo=e.status || (e.code || /constraint|foreign key|SQLITE/i.test(e.message) ? 409 : 400); res.status(codigo).json({error: e.code || /constraint|SQLITE/i.test(e.message) ? 'No se pudo guardar o consultar. Revisa los datos y sus relaciones.' : e.message}); } };
const rows = async (q, p) => (await query(q,p)).rows;
const one = async (q,p) => (await rows(q,p))[0];
const dateStr = d => d ? (typeof d==='string'?d.slice(0,10):d.toISOString().slice(0,10)) : null;
const notFound = msg => Object.assign(new Error(msg),{status:404});
const keys = ['presencia','gestion','datos','seguridad','capacitacion'];
const origen = async(b,client) => {
  let p=id(b.prospecto_id),c=id(b.cliente_id);
  if(!p&&!c) throw new Error('Selecciona un prospecto o cliente');
  if(p){const r=(await client.query('SELECT id FROM prospectos WHERE id=$1',[p])).rows[0]; if(!r)throw notFound('Prospecto no encontrado');
    const asociado=(await client.query('SELECT id FROM clientes WHERE prospecto_origen_id=$1 ORDER BY id LIMIT 1',[p])).rows[0];
    if(asociado){if(c&&c!==asociado.id)throw new Error('El cliente no corresponde al prospecto'); c=asociado.id;}
    else if(c)throw new Error('Selecciona un solo origen');}
  if(c&&!(await client.query('SELECT id FROM clientes WHERE id=$1',[c])).rows.length)throw notFound('Cliente no encontrado');
  return [p,c];
};
const filtrosOrigen = (req) => {
 const p=id(req.query.prospecto_id), c=id(req.query.cliente_id);
 if(p)return [' WHERE x.prospecto_id=$1',[p]];
 if(c)return [' WHERE (x.cliente_id=$1 OR x.prospecto_id IN (SELECT prospecto_origen_id FROM clientes WHERE id=$1))',[c]];
 return ['',[]];
};
router.get('/diagnosticos',wrap(async(req,res)=>{
 const [f,p]=filtrosOrigen(req);
 const data=await rows(`SELECT x.*,COALESCE(c.nombre_negocio,pr.nombre_negocio) AS negocio,u.nombre AS autor FROM diagnosticos x LEFT JOIN prospectos pr ON pr.id=x.prospecto_id LEFT JOIN clientes c ON c.id=x.cliente_id LEFT JOIN usuarios u ON u.id=x.creado_por${f} ORDER BY x.fecha DESC,x.id DESC`,p);
 res.json(data.map(x=>({...x,indice:Math.round(keys.reduce((a,k)=>a+Number(x[k]),0)/20*100)})));
}));
router.post('/diagnosticos',wrap(async(req,res)=>{
 const b=req.body; const d=Object.fromEntries(keys.map(k=>[k,eje(b[k])]));
 const r=await withTransaction(async client=>{
  const [p,c]=await origen(b,client);
  const r=(await client.query(`INSERT INTO diagnosticos(prospecto_id,cliente_id,fecha,presencia,gestion,datos,seguridad,capacitacion,presupuesto,objetivo,recomendacion,creado_por) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,[p,c,fechaValida(b.fecha)||hoy(),...keys.map(k=>d[k]),numero(b.presupuesto??0,'Presupuesto'),texto(b.objetivo,'Objetivo'),b.recomendacion?.trim()?texto(b.recomendacion,'Recomendación'):recomendar(d),req.usuario.id])).rows[0];
  await registrar(client,req.usuario.id,'diagnosticos','crear',r.id,'Diagnóstico de madurez digital registrado');return r;
 });res.status(201).json(r);
}));
router.get('/seguimientos',wrap(async(req,res)=>{
 const [f,p]=filtrosOrigen(req);
 res.json(await rows(`SELECT x.*,COALESCE(c.nombre_negocio,pr.nombre_negocio) AS negocio,u.nombre AS autor FROM seguimientos x LEFT JOIN prospectos pr ON pr.id=x.prospecto_id LEFT JOIN clientes c ON c.id=x.cliente_id LEFT JOIN usuarios u ON u.id=x.creado_por${f} ORDER BY x.fecha DESC,x.id DESC`,p));
}));
router.post('/seguimientos',wrap(async(req,res)=>{
 const b=req.body;const fecha=fechaValida(b.fecha)||hoy(),prox=fechaValida(b.proxima_fecha); if(prox&&prox<fecha)throw new Error('El seguimiento próximo no puede ser anterior al contacto');
 const r=await withTransaction(async client=>{
  const [p,c]=await origen(b,client);
  const r=(await client.query(`INSERT INTO seguimientos(prospecto_id,cliente_id,fecha,canal,resultado,proxima_fecha,creado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[p,c,fecha,opcion(b.canal,['llamada','whatsapp','correo','reunion','otro'],'Canal'),texto(b.resultado,'Resultado'),prox,req.usuario.id])).rows[0];
  if(p&&!c)await client.query(`UPDATE prospectos SET fecha_ultimo_contacto=$1,proximo_seguimiento=$2,estado=CASE WHEN estado='nuevo' THEN 'contactado' ELSE estado END WHERE id=$3 AND estado NOT IN ('cliente','descartado') AND (fecha_ultimo_contacto IS NULL OR fecha_ultimo_contacto <= $1)`,[fecha,prox,p]);
  await registrar(client,req.usuario.id,'seguimientos','crear',r.id,'Interacción comercial registrada');return r;
 });res.status(201).json(r);
}));
async function cartera() {
 const [proyectos,horas,gastos,pagos,hitos]=await Promise.all([
 rows(`SELECT p.*,c.nombre_negocio AS cliente_nombre,q.total AS contratado,q.costo_estimado AS costo_cotizado FROM proyectos p JOIN clientes c ON c.id=p.cliente_id LEFT JOIN cotizaciones q ON q.id=p.cotizacion_id ORDER BY p.id DESC`),
 rows('SELECT proyecto_id,SUM(horas) AS horas,SUM(horas*tarifa) AS costo FROM horas_proyecto GROUP BY proyecto_id'),
 rows('SELECT proyecto_id,SUM(monto) AS costo FROM gastos_proyecto WHERE proyecto_id IS NOT NULL GROUP BY proyecto_id'),
 rows('SELECT proyecto_id,SUM(monto) AS pagado FROM pagos GROUP BY proyecto_id'),
 rows('SELECT * FROM hitos_cobro ORDER BY fecha_limite,id')]);
 const map = a=>new Map(a.map(x=>[Number(x.proyecto_id),x]));const mh=map(horas),mg=map(gastos),mp=map(pagos);
 const hitosPorProyecto=new Map();hitos.forEach(h=>{const k=Number(h.proyecto_id);if(!hitosPorProyecto.has(k))hitosPorProyecto.set(k,[]);hitosPorProyecto.get(k).push({...h,fecha_limite:dateStr(h.fecha_limite)});});
 return proyectos.map(p=>{
   const k=Number(p.id), venta=Number(p.contratado||0), cobrado=Number(mp.get(k)?.pagado||0), costoHoras=Number(mh.get(k)?.costo||0), costoGastos=Number(mg.get(k)?.costo||0), costo=dinero(costoHoras+costoGastos);
   const plan=dinero(Number(p.horas_estimadas)*Number(p.tarifa_estimada)+Number(p.gastos_estimados));
   const estimado=plan || Number(p.costo_cotizado||0);
   return {...p,contratado:venta,cobrado,saldo:dinero(Math.max(venta-cobrado,0)),horas_reales:Number(mh.get(k)?.horas||0),costo_horas:dinero(costoHoras),costo_gastos:dinero(costoGastos),costo_real:costo,costo_plan:estimado,margen_estimado:dinero(venta-estimado),margen_actual:dinero(venta-costo),margen_pct:venta?dinero((venta-costo)/venta*100):null,hitos:distribuirCobros(hitosPorProyecto.get(k)||[],cobrado)};
 });
}
router.get('/cartera',wrap(async(req,res)=>res.json(await cartera())));
router.get('/gastos',wrap(async(req,res)=>res.json(await rows(`SELECT g.*, c.nombre_negocio AS cliente_nombre,u.nombre AS autor FROM gastos_proyecto g LEFT JOIN proyectos p ON p.id=g.proyecto_id LEFT JOIN clientes c ON c.id=p.cliente_id LEFT JOIN usuarios u ON u.id=g.creado_por WHERE ($1::boolean OR g.categoria<>'nomina') ORDER BY g.fecha DESC,g.id DESC`,[req.usuario.rol==='Admin']))));
router.get('/proyecto/:id',wrap(async(req,res)=>{
 const p=(await cartera()).find(p=>p.id==req.params.id); if(!p)throw notFound('Proyecto no encontrado');
 const [entregables,horas,gastos]=await Promise.all([
 rows('SELECT * FROM entregables WHERE proyecto_id=$1 ORDER BY fecha_limite,id',[p.id]),
 rows('SELECT h.*,u.nombre AS usuario_nombre FROM horas_proyecto h JOIN usuarios u ON u.id=h.usuario_id WHERE h.proyecto_id=$1 ORDER BY fecha DESC,h.id DESC',[p.id]),
 rows('SELECT * FROM gastos_proyecto WHERE proyecto_id=$1 ORDER BY fecha DESC,id DESC',[p.id])]);res.json({ ...p,entregables,horas,gastos });
}));
router.put('/proyecto/:id/presupuesto',wrap(async(req,res)=>{
 const b=req.body,k=id(req.params.id,true);
 const result=await withTransaction(async client=>{
  const r=(await client.query(`UPDATE proyectos SET horas_estimadas=$1,tarifa_estimada=$2,gastos_estimados=$3 WHERE id=$4 RETURNING id`,[numero(b.horas_estimadas,'Horas estimadas'),numero(b.tarifa_estimada,'Costo por hora'),numero(b.gastos_estimados,'Gastos estimados'),k])).rows[0];if(!r)throw notFound('Proyecto no encontrado');
  await registrar(client,req.usuario.id,'proyectos','presupuesto',k,'Presupuesto de costos actualizado');return r;
 });res.json(result);
}));
const tipos = {
 entregables: {tabla:'entregables',campos:['proyecto_id','nombre','criterio','fecha_limite','estado','evidencia_url'], parse:b=>[id(b.proyecto_id,true),texto(b.nombre,'Entregable',200),texto(b.criterio,'Criterio de aceptación'),fechaValida(b.fecha_limite),opcion(b.estado||'pendiente',['pendiente','en_revision','aceptado'],'Estado'),url(b.evidencia_url)]},
 horas: {tabla:'horas_proyecto',campos:['proyecto_id','usuario_id','fecha','horas','tarifa','actividad'],parse:b=>[id(b.proyecto_id,true),id(b.usuario_id,true),fechaValida(b.fecha)||hoy(),numero(b.horas,'Horas',.01,24),numero(b.tarifa,'Tarifa'),texto(b.actividad,'Actividad')]},
 gastos: {tabla:'gastos_proyecto',campos:['proyecto_id','fecha','concepto','categoria','monto','notas'],parse:b=>[id(b.proyecto_id),fechaValida(b.fecha)||hoy(),texto(b.concepto,'Concepto',200),opcion(b.categoria,['hosting','licencias','servicios_externos','transporte','nomina','otros'],'Categoría'),numero(b.monto,'Monto',.01),b.notas?.trim()||null]},
 hitos: {tabla:'hitos_cobro',campos:['proyecto_id','concepto','fecha_limite','monto'],parse:b=>[id(b.proyecto_id,true),texto(b.concepto,'Concepto',200),fechaValida(b.fecha_limite,true),numero(b.monto,'Monto',.01)]}
};
async function guardar(req,res,editar) {
 const t=tipos[req.params.tipo];if(!t)throw notFound('Módulo no encontrado');
 const k=editar?id(req.params.id,true):null;
 const resultado=await withTransaction(async client=>{
  const ant=editar?(await client.query(`SELECT * FROM ${t.tabla} WHERE id=$1 FOR UPDATE`,[k])).rows[0]:null;
  if(editar&&!ant)throw notFound('Registro no encontrado');
  if(ant && req.params.tipo==='gastos' && (await client.query('SELECT id FROM compras WHERE gasto_id=$1 UNION ALL SELECT id FROM nomina_administrativa WHERE gasto_id=$1',[k])).rows.length)throw new Error('Este gasto procede de Compras o Nómina. Corrígelo desde su módulo de origen.');
  const b={...ant,...req.body}; if(ant)b.proyecto_id=ant.proyecto_id; // no cambiar origen de movimientos existentes
  const valores=t.parse(b);
  if(['horas','gastos'].includes(req.params.tipo)&&b.fecha&&dateStr(b.fecha)>hoy())throw new Error('La fecha del registro no puede ser futura');
  if(b.proyecto_id){const p=(await client.query('SELECT id,estado,cotizacion_id FROM proyectos WHERE id=$1 FOR UPDATE',[id(b.proyecto_id,true)])).rows[0];if(!p)throw notFound('Proyecto no encontrado');
    if(req.params.tipo==='hitos'){
      const total=Number((await client.query('SELECT total FROM cotizaciones WHERE id=$1',[p.cotizacion_id])).rows[0]?.total||0);
      const suma=Number((await client.query('SELECT COALESCE(SUM(monto),0) AS total FROM hitos_cobro WHERE proyecto_id=$1 AND id<>$2',[p.id,k||0])).rows[0].total);
      if(dinero(suma+Number(b.monto))>total)throw new Error('El plan de cobro excede el total contratado');
    }
    if(req.params.tipo==='entregables'&&p.estado==='entregado'&&b.estado!=='aceptado')throw new Error('Reabre el proyecto antes de añadir o reabrir entregables');
  }
  let r;
  if(editar){r=(await client.query(`UPDATE ${t.tabla} SET ${t.campos.map((c,i)=>`${c}=$${i+1}`).join(',')}${req.params.tipo==='entregables'?`,aceptado_en=CASE WHEN $5='aceptado' THEN COALESCE(aceptado_en,CURRENT_TIMESTAMP) ELSE NULL END`:''} WHERE id=$${valores.length+1} RETURNING *`,[...valores,k])).rows[0];}
  else {r=(await client.query(`INSERT INTO ${t.tabla}(${t.campos.join(',')},creado_por${req.params.tipo==='entregables'?',aceptado_en':''}) VALUES (${valores.map((v,i)=>'$'+(i+1)).join(',')},$${valores.length+1}${req.params.tipo==='entregables'?",CASE WHEN $5='aceptado' THEN CURRENT_TIMESTAMP ELSE NULL END":''}) RETURNING *`,[...valores,req.usuario.id])).rows[0];}
  await registrar(client,req.usuario.id,req.params.tipo,editar?'editar':'crear',r.id,`${editar?'Actualización':'Alta'} de ${req.params.tipo}`);return r;
 });res.status(editar?200:201).json(resultado);
}
router.post('/registros/:tipo',wrap((req,res)=>guardar(req,res,false)));
router.put('/registros/:tipo/:id',wrap((req,res)=>guardar(req,res,true)));
router.delete('/registros/:tipo/:id',wrap(async(req,res)=>{
 const t=tipos[req.params.tipo],k=id(req.params.id,true);if(!t)throw notFound('Módulo no encontrado');
 await withTransaction(async client=>{
 const r=(await client.query(`SELECT * FROM ${t.tabla} WHERE id=$1 FOR UPDATE`,[k])).rows[0];if(!r)throw notFound('Registro no encontrado');
 if(req.params.tipo==='gastos' && (await client.query('SELECT id FROM compras WHERE gasto_id=$1 UNION ALL SELECT id FROM nomina_administrativa WHERE gasto_id=$1',[k])).rows.length)throw new Error('Este gasto procede de Compras o Nómina. Corrígelo desde su módulo de origen.');
 if(req.params.tipo==='entregables'&&r.estado==='aceptado')throw new Error('No se puede eliminar un entregable aceptado');
 await client.query(`DELETE FROM ${t.tabla} WHERE id=$1`,[k]);await registrar(client,req.usuario.id,req.params.tipo,'eliminar',k,`Baja de ${req.params.tipo}`);
 });res.status(204).end();
}));
router.get('/bitacora',wrap(async(req,res)=>res.json(await rows(`SELECT b.*,u.nombre AS usuario_nombre FROM bitacora b LEFT JOIN usuarios u ON u.id=b.usuario_id ORDER BY b.id DESC LIMIT 200`))));
async function agenda() {
 const [tareas,proyectos,prospectos,seguimientos,recursos,entregables,cots,soporte,cart]=await Promise.all([
 rows(`SELECT id,nombre,fecha_limite FROM tareas WHERE estado<>'completada' AND fecha_limite IS NOT NULL`),
 rows(`SELECT p.id,c.nombre_negocio AS nombre,p.fecha_entrega_estimada AS fecha FROM proyectos p JOIN clientes c ON c.id=p.cliente_id WHERE p.estado NOT IN ('entregado','cancelado') AND p.fecha_entrega_estimada IS NOT NULL`),
 rows(`SELECT id,nombre_negocio AS nombre,proximo_seguimiento AS fecha FROM prospectos WHERE estado NOT IN ('cliente','descartado') AND proximo_seguimiento IS NOT NULL`),
 rows(`SELECT s.id,c.nombre_negocio AS nombre,s.proxima_fecha AS fecha,c.id AS cliente_id FROM seguimientos s JOIN clientes c ON c.id=s.cliente_id WHERE s.proxima_fecha IS NOT NULL AND c.estado='activo' AND s.id=(SELECT z.id FROM seguimientos z WHERE z.cliente_id=s.cliente_id ORDER BY z.fecha DESC,z.id DESC LIMIT 1)`),
 rows(`SELECT id,nombre,fecha_renovacion AS fecha FROM recursos_digitales WHERE fecha_renovacion IS NOT NULL`),
 rows(`SELECT id,proyecto_id,nombre,fecha_limite FROM entregables WHERE estado<>'aceptado' AND fecha_limite IS NOT NULL`),
 rows(`SELECT id,vigencia_hasta AS fecha FROM cotizaciones WHERE estado IN ('borrador','enviada') AND vigencia_hasta IS NOT NULL`),
 rows(`SELECT id,fecha,prioridad,problema_solicitud FROM solicitudes_soporte WHERE estado IN ('abierta','en_proceso') AND prioridad IN ('alta','urgente')`),cartera()]);
 const crear=(tipo,modulo,id,nombre,fecha)=>({tipo,modulo,id,nombre,fecha:dateStr(fecha)});
 return [...tareas.map(x=>crear('Tarea','tareas',x.id,x.nombre,x.fecha_limite)),...proyectos.map(x=>crear('Entrega de proyecto','proyectos',x.id,x.nombre,x.fecha)),...prospectos.map(x=>crear('Seguimiento comercial','prospectos',x.id,x.nombre,x.fecha)),...seguimientos.map(x=>crear('Seguimiento a cliente','seguimientos',x.cliente_id,x.nombre,x.fecha)),...recursos.map(x=>crear('Renovación','recursos',x.id,x.nombre,x.fecha)),...entregables.map(x=>crear('Entregable','proyectos',x.proyecto_id,x.nombre,x.fecha_limite)),...cots.map(x=>crear('Vigencia de cotización','cotizaciones',x.id,`Cotización #${x.id}`,x.fecha)),...soporte.map(x=>crear('Soporte prioritario','soporte',x.id,x.problema_solicitud,x.fecha)),...cart.flatMap(p=>p.estado==='cancelado'?[]:p.hitos.filter(h=>h.saldo>0).map(h=>crear('Cobro programado','finanzas',p.id,`${p.cliente_nombre} · ${h.concepto}`,h.fecha_limite)))].filter(x=>x.fecha).sort((a,b)=>a.fecha.localeCompare(b.fecha));
}
router.get('/agenda',wrap(async(req,res)=>res.json(await agenda())));
router.get('/resumen',wrap(async(req,res)=>{
 const [cart,agendaData,prospectos,cots,meses,gastosMes,bitacora,diagnosticos,trabajo]=await Promise.all([
 cartera(),agenda(),rows('SELECT estado,COUNT(*) AS cantidad FROM prospectos GROUP BY estado'),rows('SELECT estado,COUNT(*) AS cantidad,COALESCE(SUM(total),0) AS monto FROM cotizaciones GROUP BY estado'),rows(`SELECT to_char(fecha_pago,'YYYY-MM') AS mes,SUM(monto) AS total FROM pagos GROUP BY mes ORDER BY mes DESC LIMIT 12`),rows('SELECT COALESCE(SUM(monto),0) AS total FROM gastos_proyecto WHERE fecha >= $1 AND fecha <= $2',[hoy().slice(0,7)+'-01',hoy()]),rows(`SELECT b.*,u.nombre AS usuario_nombre FROM bitacora b LEFT JOIN usuarios u ON u.id=b.usuario_id ORDER BY b.id DESC LIMIT 10`),rows('SELECT COUNT(*) AS cantidad FROM diagnosticos'),rows(`SELECT u.id,u.nombre, (SELECT COUNT(*) FROM tareas t WHERE t.responsable_id=u.id AND t.estado<>'completada') AS pendientes,(SELECT COUNT(*) FROM tareas t WHERE t.responsable_id=u.id AND t.estado<>'completada' AND t.fecha_limite<$1) AS vencidas FROM usuarios u WHERE activo=true ORDER BY nombre`,[hoy()])]);
 const activ=cart.filter(p=>p.estado!=='cancelado');const sum=k=>dinero(activ.reduce((a,p)=>a+Number(p[k]||0),0));
 res.json({cartera:cart,agenda:agendaData,prospectos,cotizaciones:cots,meses,gastos_mes:Number(gastosMes[0].total),bitacora,diagnosticos:Number(diagnosticos[0].cantidad),trabajo,contratado:sum('contratado'),saldo:sum('saldo'),costos:sum('costo_real'),vencido:dinero(activ.flatMap(p=>p.hitos).filter(h=>h.estado==='vencido').reduce((a,h)=>a+h.saldo,0))});
}));
module.exports=router;
