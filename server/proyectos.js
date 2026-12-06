// Operaciones de proyecto que se ejecutan dentro de una transacción.
const { numero, texto, opcional, fechaValida, sumarDias, hoy, id, estadoSegunTareas, noEncontrado, dinero } = require('./gestion');

// Tareas de un servicio con fechas reales. Sin plan definido, se genera una sola tarea de entrega.
const tareasDe = (s, inicio) => {
  const plan = Array.isArray(s.tareas) && s.tareas.length ? s.tareas : [[Math.max(0, (s.dias || 1) - 1), `Realizar: ${s.nombre}`, '']];
  return plan.map(([dia, nombre, detalle]) => [nombre, detalle || null, sumarDias(inicio, Math.min(Number(dia), Math.max(0, (s.dias || 1) - 1)))]);
};

// Alta en un paso: cliente (nuevo o existente), proyecto, servicios contratados y tareas con fecha.
async function crearProyecto(c, datos, usuarioId) {
  const ids = [...new Set((Array.isArray(datos.servicios) ? datos.servicios : [datos.servicio_id]).filter(Boolean).map(v => id(v, true)))];
  if (!ids.length) throw new Error('Elige al menos un servicio');
  const servicios = (await c.query("SELECT * FROM servicios WHERE id = ANY($1::int[]) AND estado='activo' ORDER BY id", [ids])).rows;
  if (servicios.length !== ids.length) throw new Error('Alguno de los servicios ya no está activo');
  const negocio = texto(datos.negocio, 'Nombre del negocio', 200);
  const inicio = fechaValida(datos.fecha_inicio) || hoy();
  const suma = dinero(servicios.reduce((a, s) => a + Number(s.precio_base), 0));
  const precio = datos.precio === '' || datos.precio == null ? suma : numero(datos.precio, 'Precio', 0);
  const telefono = opcional(datos.telefono, 'Teléfono', 40);
  const contacto = opcional(datos.contacto, 'Contacto', 200);
  const responsable = id(datos.responsable_id) || usuarioId;
  const clave = ids.slice().sort((a, b) => a - b).join(',');

  // Evita que un doble clic o dos usuarios den de alta lo mismo a la vez.
  await c.query('SELECT pg_advisory_xact_lock(hashtext(lower($1)))', [negocio]);
  let cliente = (await c.query('SELECT * FROM clientes WHERE lower(nombre_negocio)=lower($1) ORDER BY id LIMIT 1', [negocio])).rows[0];
  if (!cliente) {
    cliente = (await c.query('INSERT INTO clientes(nombre_negocio,nombre_responsable,telefono,tipo_negocio) VALUES ($1,$2,$3,$4) RETURNING *',
      [negocio, contacto, telefono, servicios.length === 1 ? servicios[0].nombre : 'Varios servicios'])).rows[0];
  }
  const abierto = (await c.query("SELECT id FROM proyectos WHERE cliente_id=$1 AND plantilla=$2 AND estado NOT IN ('entregado','cancelado') LIMIT 1", [cliente.id, clave])).rows[0];
  if (abierto) throw new Error(`Ese negocio ya tiene un proyecto abierto con estos mismos servicios (#${abierto.id})`);

  const dias = Math.max(...servicios.map(s => s.dias || 1));
  const proyecto = (await c.query(`INSERT INTO proyectos(cliente_id,nombre,plantilla,precio,fecha_inicio,fecha_entrega_estimada,responsable_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [cliente.id, negocio, clave, precio, inicio, sumarDias(inicio, dias - 1), responsable])).rows[0];
  for (const s of servicios) {
    await c.query('INSERT INTO proyecto_servicios(proyecto_id,servicio_id,cantidad,precio) VALUES ($1,$2,1,$3)', [proyecto.id, s.id, s.precio_base]);
    for (const [nombre, detalle, fecha] of tareasDe(s, inicio)) {
      await c.query('INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,fecha_limite) VALUES ($1,$2,$3,$4,$5)', [nombre, detalle, proyecto.id, responsable, fecha]);
    }
  }
  return proyecto;
}

// Suma un servicio a un proyecto que ya existe: agrega su línea, sus tareas y ajusta precio y entrega.
async function agregarServicio(c, proyecto, servicio, precio, cantidad) {
  const inicio = proyecto.fecha_inicio || hoy();
  const linea = (await c.query('INSERT INTO proyecto_servicios(proyecto_id,servicio_id,cantidad,precio) VALUES ($1,$2,$3,$4) RETURNING *', [proyecto.id, servicio.id, cantidad, precio])).rows[0];
  let ultima = inicio;
  for (const [nombre, detalle, fecha] of tareasDe(servicio, inicio)) {
    await c.query('INSERT INTO tareas(nombre,descripcion,proyecto_id,responsable_id,fecha_limite) VALUES ($1,$2,$3,$4,$5)', [nombre, detalle, proyecto.id, proyecto.responsable_id, fecha]);
    if (fecha > ultima) ultima = fecha;
  }
  const entrega = !proyecto.fecha_entrega_estimada || ultima > proyecto.fecha_entrega_estimada ? ultima : proyecto.fecha_entrega_estimada;
  await c.query('UPDATE proyectos SET precio=precio+$1, fecha_entrega_estimada=$2 WHERE id=$3', [dinero(precio * cantidad), entrega, proyecto.id]);
  return linea;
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

module.exports = { crearProyecto, agregarServicio, bloquear, sincronizarEstado, totalPagado };
