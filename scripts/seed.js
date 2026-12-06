require('dotenv').config();
const bcrypt=require('bcryptjs');
const {withTransaction,pool}=require('../server/db');
const {sembrarCatalogo}=require('../server/catalogo');
async function run(){await withTransaction(async c=>{
 await c.query(`INSERT INTO roles(nombre,descripcion) VALUES ('Admin','Administración y gestión de cuentas'),('Equipo','Operación interna de BASE NOVA') ON CONFLICT(nombre) DO NOTHING`);
 const roles=(await c.query('SELECT id,nombre FROM roles')).rows;const rol=n=>roles.find(r=>r.nombre===n).id;
 if(!Number((await c.query('SELECT COUNT(*) AS c FROM usuarios')).rows[0].c)){
  const password=process.env.ADMIN_PASSWORD;
  if(!password||password.length<12)throw new Error('Define ADMIN_PASSWORD de al menos 12 caracteres para crear el administrador.');
  const cuentas=[[process.env.ADMIN_NAME||'Administración',process.env.ADMIN_EMAIL||'admin@empresa.com',password,'Dirección general',rol('Admin')]];
  for(const [n,e,p,puesto,r] of cuentas)await c.query('INSERT INTO usuarios(nombre,correo,password_hash,puesto,rol_id,fecha_ingreso) VALUES ($1,$2,$3,$4,$5,CURRENT_DATE)',[n,e,bcrypt.hashSync(p,10),puesto,r]);
 }
 await sembrarCatalogo(c);
 });console.log('Configuración inicial completada.');}
if(require.main===module)run().then(()=>pool.end()).catch(e=>{console.error(e.message);process.exitCode=1;return pool.end();});module.exports={run};
