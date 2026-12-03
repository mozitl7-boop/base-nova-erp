const express = require('express');
const { query, withTransaction } = require('../db');
const { dinero, numero, id, fechaValida, hoy, registrar } = require('../gestion');
const router = express.Router();
const fallo=(mensaje,status=400)=>Object.assign(new Error(mensaje),{status});
const wrap=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){res.status(e.status|| (e.code?409:400)).json({error:e.code?'No se pudo guardar la cotización. Revisa los datos.':e.message});}};
const leer=async(c,k)=> (await c.query('SELECT * FROM cotizaciones WHERE id=$1',[k])).rows[0];
const detalleValido=detalle=>{
 if(!Array.isArray(detalle)||!detalle.length||detalle.length>100)throw fallo('Agrega entre 1 y 100 servicios');
 return detalle.map(d=>{const cantidad=numero(d.cantidad,'Cantidad',1,10000);if(!Number.isInteger(cantidad))throw fallo('La cantidad debe ser entera');return {servicio_id:id(d.servicio_id,true),cantidad,precio_unitario:numero(d.precio_unitario,'Precio unitario')};});
};
function importes(detalle,descuento){const subtotal=dinero(detalle.reduce((a,d)=>a+Number(d.cantidad)*Number(d.precio_unitario),0));const desc=numero(descuento??0,'Descuento');if(desc>subtotal)throw fallo('El descuento excede el subtotal');return {desc,total:dinero(subtotal-desc)};}
async function guardarLineas(c,k,detalle){for(const d of detalle)await c.query('INSERT INTO cotizacion_detalle(cotizacion_id,servicio_id,cantidad,precio_unitario,subtotal) VALUES ($1,$2,$3,$4,$5)',[k,d.servicio_id,d.cantidad,d.precio_unitario,dinero(d.cantidad*d.precio_unitario)]);}
router.get('/',wrap(async(req,res)=>{
 const {estado}=req.query;const {rows}=await query(`SELECT c.*,p.nombre_negocio AS prospecto_nombre,cl.nombre_negocio AS cliente_nombre FROM cotizaciones c LEFT JOIN prospectos p ON p.id=c.prospecto_id LEFT JOIN clientes cl ON cl.id=c.cliente_id ${estado?'WHERE c.estado=$1':''} ORDER BY c.fecha DESC,c.id DESC`,estado?[estado]:[]);res.json(rows);
}));
router.get('/:id',wrap(async(req,res)=>{
 const {rows}=await query(`SELECT c.*,p.nombre_negocio AS prospecto_nombre,cl.nombre_negocio AS cliente_nombre,COALESCE(cl.nombre_responsable,p.nombre_contacto) AS contacto,COALESCE(cl.correo,p.correo) AS correo FROM cotizaciones c LEFT JOIN prospectos p ON p.id=c.prospecto_id LEFT JOIN clientes cl ON cl.id=c.cliente_id WHERE c.id=$1`,[id(req.params.id,true)]);const c=rows[0];if(!c)throw fallo('Cotización no encontrada',404);
 const detalle=(await query('SELECT cd.*,s.nombre AS servicio_nombre FROM cotizacion_detalle cd JOIN servicios s ON s.id=cd.servicio_id WHERE cd.cotizacion_id=$1 ORDER BY cd.id',[c.id])).rows;res.json({...c,detalle});
}));
router.post('/',wrap(async(req,res)=>{
 const b=req.body,p=id(b.prospecto_id),c=id(b.cliente_id),detalle=detalleValido(b.detalle),{desc,total}=importes(detalle,b.descuento),fecha=fechaValida(b.fecha)||hoy(),vigencia=fechaValida(b.vigencia_hasta);
 if((!p&&!c)||(p&&c))throw fallo('Selecciona un prospecto o un cliente como origen');if(vigencia&&vigencia<fecha)throw fallo('La vigencia debe ser posterior o igual a la fecha de cotización');
 const r=await withTransaction(async client=>{
  if(p){const pr=(await client.query('SELECT estado FROM prospectos WHERE id=$1 FOR UPDATE',[p])).rows[0];if(!pr||['cliente','descartado'].includes(pr.estado))throw fallo('Selecciona un prospecto activo');}
  const cot=(await client.query(`INSERT INTO cotizaciones(prospecto_id,cliente_id,fecha,estado,descuento,observaciones,total,creado_por,vigencia_hasta,costo_estimado) VALUES ($1,$2,$3,'borrador',$4,$5,$6,$7,$8,$9) RETURNING *`,[p,c,fecha,desc,b.observaciones||null,total,req.usuario.id,vigencia,numero(b.costo_estimado??0,'Costo estimado')])).rows[0];
  await guardarLineas(client,cot.id,detalle);await registrar(client,req.usuario.id,'cotizaciones','crear',cot.id,'Cotización preparada');return cot;
 });res.status(201).json(r);
}));
router.put('/:id',wrap(async(req,res)=>{
 const k=id(req.params.id,true),b=req.body;
 const r=await withTransaction(async client=>{
  const cot=(await client.query('SELECT * FROM cotizaciones WHERE id=$1 FOR UPDATE',[k])).rows[0];if(!cot)throw fallo('Cotización no encontrada',404);if(cot.estado==='aceptada'||cot.estado==='rechazada')throw fallo('Esta cotización está cerrada; crea una nueva propuesta');
  const estado=b.estado??cot.estado;if(!['borrador','enviada'].includes(estado))throw fallo('Utiliza las acciones Aceptar o Rechazar para cerrar la cotización');
  const detalle=b.detalle!==undefined?detalleValido(b.detalle):(await client.query('SELECT * FROM cotizacion_detalle WHERE cotizacion_id=$1',[k])).rows;
  const {desc,total}=importes(detalle,b.descuento??cot.descuento);const vigencia=b.vigencia_hasta!==undefined?fechaValida(b.vigencia_hasta):cot.vigencia_hasta;
  if(vigencia&&String(vigencia).slice(0,10)<String(cot.fecha).slice(0,10))throw fallo('La vigencia no puede ser anterior a la fecha de cotización');
  if(estado==='enviada'&&vigencia&&String(vigencia).slice(0,10)<hoy())throw fallo('Actualiza la vigencia antes de enviar');
  if(b.detalle!==undefined){await client.query('DELETE FROM cotizacion_detalle WHERE cotizacion_id=$1',[k]);await guardarLineas(client,k,detalle);}
  const r=(await client.query(`UPDATE cotizaciones SET estado=$1,descuento=$2,observaciones=$3,total=$4,vigencia_hasta=$5,costo_estimado=$6 WHERE id=$7 RETURNING *`,[estado,desc,b.observaciones??cot.observaciones,total,vigencia,numero(b.costo_estimado??cot.costo_estimado??0,'Costo estimado'),k])).rows[0];
  if(estado==='enviada'&&cot.prospecto_id)await client.query(`UPDATE prospectos SET estado='propuesta_enviada' WHERE id=$1 AND estado NOT IN ('cliente','descartado')`,[cot.prospecto_id]);
  await registrar(client,req.usuario.id,'cotizaciones',estado==='enviada'&&cot.estado!=='enviada'?'enviar':'editar',k,estado==='enviada'&&cot.estado!=='enviada'?'Cotización marcada como enviada':'Cotización actualizada');return r;
 });res.json(r);
}));
router.post('/:id/aceptar',wrap(async(req,res)=>{
 const k=id(req.params.id,true);
 const result=await withTransaction(async client=>{
  const cot=(await client.query('SELECT * FROM cotizaciones WHERE id=$1 FOR UPDATE',[k])).rows[0];if(!cot)throw fallo('Cotización no encontrada',404);
  if(cot.estado==='aceptada'){const p=(await client.query('SELECT id FROM proyectos WHERE cotizacion_id=$1 ORDER BY id LIMIT 1',[k])).rows[0];if(p)return {cotizacion:cot,proyecto_id:p.id,mensaje:'La cotización ya tiene un proyecto.'};throw fallo('Cotización aceptada sin proyecto. Requiere revisión administrativa.',409);}
  if(cot.estado==='rechazada')throw fallo('La cotización está rechazada');if(cot.vigencia_hasta&&String(cot.vigencia_hasta).slice(0,10)<hoy())throw fallo('La cotización venció. Actualiza su vigencia antes de aceptarla');
  const detalle=(await client.query('SELECT * FROM cotizacion_detalle WHERE cotizacion_id=$1',[k])).rows;if(!detalle.length)throw fallo('La cotización no tiene servicios');
  let clienteId=cot.cliente_id;
  if(cot.prospecto_id){
   const p=(await client.query('SELECT * FROM prospectos WHERE id=$1 FOR UPDATE',[cot.prospecto_id])).rows[0];if(!p)throw fallo('Prospecto no encontrado');
   const previo=(await client.query('SELECT id FROM clientes WHERE prospecto_origen_id=$1 ORDER BY id LIMIT 1',[p.id])).rows[0];
   if(!clienteId)clienteId=previo?.id||(await client.query(`INSERT INTO clientes(prospecto_origen_id,nombre_negocio,nombre_responsable,telefono,correo,tipo_negocio,estado) VALUES ($1,$2,$3,$4,$5,$6,'activo') RETURNING id`,[p.id,p.nombre_negocio,p.nombre_contacto,p.telefono,p.correo,p.tipo_negocio])).rows[0].id;
   if(previo&&Number(clienteId)!==Number(previo.id))throw fallo('El prospecto ya pertenece a otro cliente',409);
   await client.query("UPDATE prospectos SET estado='cliente',proximo_seguimiento=NULL WHERE id=$1",[p.id]);
   for(const tabla of ['diagnosticos','seguimientos'])await client.query(`UPDATE ${tabla} SET cliente_id=$1 WHERE prospecto_id=$2 AND cliente_id IS NULL`,[clienteId,p.id]);
  }
  await client.query("UPDATE cotizaciones SET cliente_id=$1,estado='aceptada' WHERE id=$2",[clienteId,k]);
  const p=(await client.query(`INSERT INTO proyectos(cliente_id,cotizacion_id,fecha_inicio,estado,responsable_id) VALUES ($1,$2,$3,'planeacion',$4) RETURNING id`,[clienteId,k,hoy(),id(req.body.responsable_id)])).rows[0];
  for(const d of detalle)await client.query(`INSERT INTO proyecto_servicios(proyecto_id,servicio_id,cantidad,precio,estado) VALUES ($1,$2,$3,$4,'pendiente')`,[p.id,d.servicio_id,d.cantidad,d.precio_unitario]);
  await registrar(client,req.usuario.id,'cotizaciones','aceptar',k,`Cotización aceptada · proyecto #${p.id}`);
  return {cotizacion:await leer(client,k),proyecto_id:p.id,mensaje:'Cotización aceptada. Proyecto generado.'};
 });res.json(result);
}));
router.post('/:id/rechazar',wrap(async(req,res)=>{
 const k=id(req.params.id,true);
 const r=await withTransaction(async client=>{
  const c=(await client.query('SELECT * FROM cotizaciones WHERE id=$1 FOR UPDATE',[k])).rows[0];if(!c)throw fallo('Cotización no encontrada',404);if(c.estado==='aceptada')throw fallo('No se puede rechazar una cotización aceptada');
  await client.query("UPDATE cotizaciones SET estado='rechazada' WHERE id=$1",[k]);
  if(c.prospecto_id){await client.query('SELECT id FROM prospectos WHERE id=$1 FOR UPDATE',[c.prospecto_id]);await client.query(`UPDATE prospectos SET estado='descartado' WHERE id=$1 AND estado<>'cliente' AND NOT EXISTS (SELECT 1 FROM cotizaciones WHERE prospecto_id=$1 AND estado IN ('borrador','enviada','aceptada'))`,[c.prospecto_id]);}
  await registrar(client,req.usuario.id,'cotizaciones','rechazar',k,'Cotización rechazada');return leer(client,k);
 });res.json(r);
}));
module.exports=router;
