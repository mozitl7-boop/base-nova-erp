const express=require('express');
const {query,withTransaction}=require('../db');
const {numero,id,fechaValida,hoy,url,dinero,registrar}=require('../gestion');
const router=express.Router();
router.get('/',async(req,res)=>{try{const k=id(req.query.proyecto_id);const {rows}=await query(`SELECT pg.*,pr.id AS proyecto_ref,c.nombre_negocio AS cliente_nombre FROM pagos pg JOIN proyectos pr ON pr.id=pg.proyecto_id JOIN clientes c ON c.id=pr.cliente_id ${k?'WHERE pg.proyecto_id=$1':''} ORDER BY pg.fecha_pago DESC,pg.id DESC`,k?[k]:[]);res.json(rows);}catch(e){res.status(400).json({error:'No se pudieron consultar los pagos'});}});
router.post('/',async(req,res)=>{try{
 const b=req.body,k=id(b.proyecto_id,true),monto=numero(b.monto,'Monto',.01),fecha=fechaValida(b.fecha_pago)||hoy();
 if(fecha>hoy())throw new Error('Registra únicamente pagos ya realizados; usa hitos para cobros futuros');
 const r=await withTransaction(async client=>{
  const p=(await client.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE',[k])).rows[0];if(!p)throw new Error('Proyecto no encontrado');if(p.estado==='cancelado')throw new Error('Proyecto cancelado');
  const total=Number((await client.query('SELECT total FROM cotizaciones WHERE id=$1',[p.cotizacion_id])).rows[0]?.total||0);const pagado=Number((await client.query('SELECT COALESCE(SUM(monto),0) AS total FROM pagos WHERE proyecto_id=$1',[k])).rows[0].total);if(dinero(pagado+monto)>total)throw new Error('El pago excede el saldo pendiente');
  const r=(await client.query('INSERT INTO pagos(proyecto_id,monto,metodo_pago,fecha_pago,comprobante_url,notas,registrado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',[k,monto,b.metodo_pago||null,fecha,url(b.comprobante_url),b.notas||null,req.usuario.id])).rows[0];await registrar(client,req.usuario.id,'pagos','crear',r.id,`Pago registrado · proyecto #${k}`);return r;
 });res.status(201).json(r);
}catch(e){res.status(400).json({error:e.code?'No fue posible registrar el pago':e.message});}});
router.delete('/:id',require('../auth').requiereRol('Admin'),async(req,res)=>{try{await withTransaction(async c=>{const r=(await c.query('SELECT * FROM pagos WHERE id=$1',[req.params.id])).rows[0];if(!r)throw new Error('Pago no encontrado');await c.query('SELECT id FROM proyectos WHERE id=$1 FOR UPDATE',[r.proyecto_id]);await c.query('DELETE FROM pagos WHERE id=$1',[r.id]);await registrar(c,req.usuario.id,'pagos','eliminar',r.id,'Corrección de pago registrada');});res.status(204).end();}catch(e){res.status(400).json({error:'No se pudo eliminar el pago'});}});
module.exports=router;
