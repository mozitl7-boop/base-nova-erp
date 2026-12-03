require('dotenv').config();
const bcrypt=require('bcryptjs');
const {withTransaction,pool}=require('../server/db');
async function run(){await withTransaction(async c=>{
 await c.query(`INSERT INTO roles(nombre,descripcion) VALUES ('Admin','Administración y gestión de cuentas'),('Equipo','Operación interna de BASE NOVA') ON CONFLICT(nombre) DO NOTHING`);
 const roles=(await c.query('SELECT id,nombre FROM roles')).rows;const rol=n=>roles.find(r=>r.nombre===n).id;
 if(!Number((await c.query('SELECT COUNT(*) AS c FROM usuarios')).rows[0].c)){
  const password=process.env.ADMIN_PASSWORD;
  if(!password||password.length<12)throw new Error('Define ADMIN_PASSWORD de al menos 12 caracteres para crear el administrador.');
  const cuentas=[[process.env.ADMIN_NAME||'Administración',process.env.ADMIN_EMAIL||'admin@empresa.com',password,'Dirección general',rol('Admin')]];
  for(const [n,e,p,puesto,r] of cuentas)await c.query('INSERT INTO usuarios(nombre,correo,password_hash,puesto,rol_id,fecha_ingreso) VALUES ($1,$2,$3,$4,$5,CURRENT_DATE)',[n,e,bcrypt.hashSync(p,10),puesto,r]);
 }
 if(!Number((await c.query('SELECT COUNT(*) AS c FROM servicios')).rows[0].c))for(const item of [
 ['Página web inicial','Sitio adaptable con información y contacto',1800,'1–2 semanas'],['Base de datos sencilla','Organización de clientes, citas o productos',2200,'1–2 semanas'],['Catálogo digital','Catálogo de productos y servicios en línea',650,'3–5 días'],['Digitalización de procesos','Diagnóstico e implementación de flujos prácticos',2500,'2–3 semanas'],['Sistema administrativo básico','Módulos ajustados a las necesidades de una PyME',4500,'3–4 semanas'],['Capacitación','Sesión de capacitación y guía de uso',350,'1 sesión'],['Soporte y mantenimiento','Mantenimiento básico y atención acordada',450,'Mensual']])await c.query('INSERT INTO servicios(nombre,descripcion,precio_base,duracion_estimada) VALUES ($1,$2,$3,$4)',item);
 });console.log('Configuración inicial completada.');}
if(require.main===module)run().then(()=>pool.end()).catch(e=>{console.error(e.message);process.exitCode=1;return pool.end();});module.exports={run};
