// Operaciones de proyecto que se ejecutan dentro de una transacción.
const PLANTILLAS = require('./plantillas');
const { numero, texto, opcional, fechaValida, sumarDias, hoy, id, estadoSegunTareas, noEncontrado } = require('./gestion');

// Alta en un paso: cliente (nuevo o existente), proyecto, tareas con fecha y enlaces.
async function crearProyecto(c, datos, usuarioId) {
  const plantilla = PLANTILLAS.find(p => p.id === datos.plantilla);
  if (!plantilla) throw new Error('Elige un tipo de proyecto');
  const negocio = texto(datos.negocio, 'Nombre del negocio', 200);
  const inicio = fechaValida(datos.fecha_inicio) || hoy();
  const precio = datos.precio === '' || datos.precio == null ? plantilla.precio : numero(datos.precio, 'Precio', 0);
  const telefono = opcional(datos.telefono, 'Teléfono', 40);
  const contacto = opcional(datos.contacto, 'Contacto', 200);
  const responsable = id(datos.responsable_id) || usuarioId;

  // Evita que un doble clic o dos usuarios den de alta lo mismo a la vez.
  await c.query('SELECT pg_advisory_xact_lock(hashtext(lower($1)))', [negocio]);
  let cliente = (await c.query('SELECT * FROM clientes WHERE lower(nombre_negocio)=lower($1) ORDER BY id LIMIT 1', [negocio])).rows[0];
  if (!cliente) {
    cliente = (await c.query('INSERT INTO clientes(nombre_negocio,nombre_responsable,telefono,tipo_negocio) VALUES ($1,$2,$3,$4) RETURNING *',
      [negocio, contacto, telefono, plantilla.giro])).rows[0];
  }
  const abierto = (await c.query("SELECT id FROM proyectos WHERE cliente_id=$1 AND plantilla=$2 AND estado NOT IN ('entregado','cancelado') LIMIT 1", [cliente.id, plantilla.id])).rows[0];
  if (abierto) throw new Error(`Ese negocio ya tiene un proyecto abierto de este tipo (#${abierto.id})`);

  const proyecto = (await c.query(`INSERT INTO proyectos(cliente_id,nombre,plantilla,precio,fecha_inicio,fecha_entrega_estimada,responsable_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [cliente.id, negocio, plantilla.id, precio, inicio, sumarDias(inicio, plantilla.dias - 1), responsable])).rows[0];
  for (const [dia, nombre, detalle] of plantilla.tareas) {
    await c.query('INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,fecha_limite) VALUES ($1,$2,$3,$4,$5)',
      [nombre, detalle || null, proyecto.id, responsable, sumarDias(inicio, dia)]);
  }
  for (const [nombre, destino] of plantilla.enlaces) {
    await c.query('INSERT INTO archivos_proyecto(proyecto_id,nombre_archivo,url_o_ruta,subido_por) VALUES ($1,$2,$3,$4)', [proyecto.id, nombre, destino, usuarioId]);
  }
  return proyecto;
}

// Bloquea el proyecto para que los cambios simultáneos de tareas y pagos se apliquen en orden.
async function bloquear(c, proyectoId) {
  const p = (await c.query('SELECT * FROM proyectos WHERE id=$1 FOR UPDATE', [proyectoId])).rows[0];
  if (!p) throw noEncontrado('Proyecto no encontrado');
  return p;
}

async function sincronizarEstado(c, proyecto) {
  const tareas = (await c.query('SELECT estado FROM tareas WHERE proyecto_id=$1', [proyecto.id])).rows;
  const estado = estadoSegunTareas(tareas, proyecto.estado);
  if (estado !== proyecto.estado) await c.query('UPDATE proyectos SET estado=$1 WHERE id=$2', [estado, proyecto.id]);
  return estado;
}

const totalPagado = async (c, proyectoId) => Number((await c.query('SELECT COALESCE(SUM(monto),0) AS t FROM pagos WHERE proyecto_id=$1', [proyectoId])).rows[0].t);

module.exports = { crearProyecto, bloquear, sincronizarEstado, totalPagado };
