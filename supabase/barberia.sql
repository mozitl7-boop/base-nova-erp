-- Carga el proyecto de ADL Barbería con su planeación completa (22 al 28 de noviembre de 2026, entregado).
-- Ejecutar en el SQL Editor DESPUÉS de migracion_v6.sql. Si ya existe, lo actualiza sin duplicarlo.
-- No registra cobros ni gastos: captura en el sistema solo los que hayan ocurrido.
DO $carga$
DECLARE
  v_usuario integer;
  v_cliente integer;
  v_servicio integer;
  v_proyecto integer;
BEGIN
  SELECT u.id INTO v_usuario FROM usuarios u JOIN roles r ON r.id = u.rol_id
    WHERE u.activo ORDER BY (r.nombre = 'Admin') DESC, u.id LIMIT 1;
  IF v_usuario IS NULL THEN RAISE EXCEPTION 'No hay usuarios activos'; END IF;

  -- Servicio del catálogo (el mismo que ofrece la pantalla Servicios).
  SELECT id INTO v_servicio FROM servicios WHERE lower(nombre) = lower('Página web informativa') ORDER BY id LIMIT 1;
  IF v_servicio IS NULL THEN
    INSERT INTO servicios (nombre, descripcion, precio_base, duracion_estimada, dias, tareas)
    VALUES ('Página web informativa', 'Sitio adaptable para presentar un negocio, sus servicios o productos y sus datos de contacto.', 1800, '10 días', 10,
      '[[0, "Definir alcance y reunir contenido", "Acordar objetivo, secciones, identidad visual y datos de contacto."], [2, "Diseñar la estructura del sitio", "Preparar navegación y presentación para celular y computadora."], [5, "Construir y cargar el contenido", "Agregar textos, imágenes y enlaces aprobados."], [8, "Revisar y corregir", "Validar contenido, navegación y visualización con el cliente."], [9, "Publicar y entregar", "Compartir accesos y explicar cómo solicitar cambios."]]'::jsonb)
    RETURNING id INTO v_servicio;
  END IF;
  UPDATE servicios SET estado = 'inactivo' WHERE lower(nombre) = lower('Sitio web para barbería') AND id <> v_servicio;

  -- Si ya existe el proyecto de una carga anterior, solo se ponen al día nombre, notas y servicio.
  SELECT id INTO v_proyecto FROM proyectos WHERE nombre = 'ADL Barbería' OR plantilla IN ('barberia', v_servicio::text) ORDER BY id LIMIT 1;
  IF v_proyecto IS NOT NULL THEN
    UPDATE clientes c SET nombre_negocio = 'ADL Barbería' FROM proyectos p
      WHERE p.id = v_proyecto AND p.cliente_id = c.id AND c.nombre_negocio IN ('Barbería (nombre por confirmar)', 'Barbería La Navaja');
    UPDATE proyectos SET nombre = 'ADL Barbería', plantilla = v_servicio::text WHERE id = v_proyecto;
    UPDATE proyectos SET notas = 'La barbería necesita que la encuentren en internet y que le pidan cita por WhatsApp sin tener que contestar llamadas a media rasurada.

Vamos a entregar una página con precios, horario, ubicación, formulario de cita y un QR para el mostrador. No incluye apartar horarios en automático, cobrar en línea ni llevar inventario.

Se trabaja del 22 al 28 de noviembre y se entrega el sábado 28. Son $1,800: $900 para arrancar y $900 al entregar.

Del negocio necesitamos nombre y logo, lista de precios, horario, quiénes atienden, número de WhatsApp, dirección y fotos. Hay que pedirlo todo en la primera visita, porque si llega tarde se atrasa la semana.

Se da por terminado cuando la página se ve bien en el celular, el dueño aprueba precios y horario, llega un mensaje de prueba al WhatsApp y el QR abre la página.

Pendiente: sustituir los datos de muestra por los reales.'
      WHERE id = v_proyecto AND (notas IS NULL OR notas LIKE 'PLANEACIÓN DEL PROYECTO%' OR notas LIKE 'La barbería necesita%');
    DELETE FROM archivos_proyecto WHERE proyecto_id = v_proyecto AND url_o_ruta = '/barberia/';
    UPDATE proyecto_servicios ps SET servicio_id = v_servicio
      FROM servicios s
      WHERE ps.proyecto_id = v_proyecto AND ps.servicio_id = s.id AND lower(s.nombre) = lower('Sitio web para barbería')
        AND NOT EXISTS (SELECT 1 FROM proyecto_servicios actual WHERE actual.proyecto_id = v_proyecto AND actual.servicio_id = v_servicio);
    IF NOT EXISTS (SELECT 1 FROM proyecto_servicios WHERE proyecto_id = v_proyecto AND servicio_id = v_servicio) THEN
      INSERT INTO proyecto_servicios (proyecto_id, servicio_id, cantidad, precio, estado) VALUES (v_proyecto, v_servicio, 1, 1800, 'completado');
    END IF;
    RAISE NOTICE 'Ya existía el proyecto de la barbería: se actualizó, no se creó otro.';
    RETURN;
  END IF;

  SELECT id INTO v_cliente FROM clientes WHERE nombre_negocio = 'ADL Barbería' ORDER BY id LIMIT 1;
  IF v_cliente IS NULL THEN
    INSERT INTO clientes (nombre_negocio, tipo_negocio, direccion)
    VALUES ('ADL Barbería', 'Barbería', 'Priv. 5 de Mayo, San Pablo Xochimehuacan, 72014 Heroica Puebla de Zaragoza, Pue.') RETURNING id INTO v_cliente;
  END IF;

  INSERT INTO proyectos (cliente_id, nombre, plantilla, precio, fecha_inicio, fecha_entrega_estimada, estado, responsable_id, notas)
  VALUES (v_cliente, 'ADL Barbería', v_servicio::text, 1800, DATE '2026-11-22', DATE '2026-11-28', 'entregado', v_usuario, 'La barbería necesita que la encuentren en internet y que le pidan cita por WhatsApp sin tener que contestar llamadas a media rasurada.

Vamos a entregar una página con precios, horario, ubicación, formulario de cita y un QR para el mostrador. No incluye apartar horarios en automático, cobrar en línea ni llevar inventario.

Se trabaja del 22 al 28 de noviembre y se entrega el sábado 28. Son $1,800: $900 para arrancar y $900 al entregar.

Del negocio necesitamos nombre y logo, lista de precios, horario, quiénes atienden, número de WhatsApp, dirección y fotos. Hay que pedirlo todo en la primera visita, porque si llega tarde se atrasa la semana.

Se da por terminado cuando la página se ve bien en el celular, el dueño aprueba precios y horario, llega un mensaje de prueba al WhatsApp y el QR abre la página.

Pendiente: sustituir los datos de muestra por los reales.')
  RETURNING id INTO v_proyecto;

  INSERT INTO proyecto_servicios (proyecto_id, servicio_id, cantidad, precio, estado) VALUES (v_proyecto, v_servicio, 1, 1800, 'completado');

  INSERT INTO tareas (nombre, descripcion, proyecto_id, responsable_id, fecha_limite, estado, completado_en)
  SELECT t.nombre, t.detalle, v_proyecto, v_usuario, DATE '2026-11-22' + t.dia, 'completada',
         ((DATE '2026-11-22' + t.dia) + TIME '18:00') AT TIME ZONE 'America/Mexico_City'
  FROM jsonb_array_elements((SELECT tareas FROM servicios WHERE id = v_servicio)) AS e(x),
       LATERAL (SELECT (e.x->>0)::int AS dia, e.x->>1 AS nombre, NULLIF(e.x->>2, '') AS detalle) AS t;
END
$carga$;
