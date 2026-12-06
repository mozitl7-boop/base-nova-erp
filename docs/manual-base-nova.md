# Manual de usuario: BASE NOVA

Para el equipo de BASE NOVA. Sirve para dar de alta proyectos, seguir tareas, cobrar y administrar el catálogo de servicios.

## 1. Entrar
1. Abre la dirección del sistema e ingresa tu correo y contraseña.
2. Para salir, usa el botón de la esquina inferior izquierda, junto a tu nombre.
3. Si no recuerdas la contraseña, pide a un Admin que la cambie en **Equipo**.

Hay dos roles: **Admin** (todo, incluidas cuentas, quitar movimientos y cancelar proyectos) y **Equipo** (trabajo diario).

## 2. Recorrido por la pantalla
- **Barra lateral:** Proyectos, Agenda, Clientes, Servicios y paquetes, Finanzas y Equipo. La insignia roja indica tareas atrasadas.
- **Encabezado:** título y cifras clave de la pantalla en la que estás.
- **Buscar (Ctrl K):** encuentra proyectos, clientes y tareas desde cualquier lugar.

## 3. Proyectos
Es la pantalla de inicio. Muestra:
- **Para hoy y mañana:** tareas pendientes. Marca el círculo para completarlas.
- **Próximos 7 días:** cuántas tareas vencen cada día.
- **Todos los proyectos:** con avance, siguiente tarea, días que faltan, cobrado y saldo. Filtra por Activos, Entregados o Todos.

### Crear un proyecto
1. Pulsa **Nuevo proyecto**.
2. Escribe el nombre del negocio (si no existe, el cliente se crea solo).
3. Elige uno o varios servicios o paquetes. El resumen te dice cuántas tareas se crearán, las fechas y el cobro sugerido.
4. Ajusta fecha de inicio, precio o responsable si hace falta y guarda.

El sistema crea las tareas con fechas, la entrega estimada y el precio. Si el negocio ya tiene un proyecto abierto con esos mismos servicios, el sistema lo rechaza y te da el número del existente.

### Ficha del proyecto
Abre un proyecto para ver:
- **Plan:** lista de tareas. Márcalas al terminarlas; el avance y el estado se calculan solos. Desmarcar una tarea reabre el proyecto.
- **Servicios:** lo contratado. Con **Agregar servicio** se suman sus tareas y precio; **Quitar** los retira.
- **Cobros:** pagos y gastos. Los botones **Cobrar anticipo** y **Cobrar saldo** traen el monto calculado (50 % de anticipo). No se puede cobrar más que el saldo.
- **Enlaces:** sitio, carpeta, mapa u otros vínculos del proyecto.
- **Datos:** nombre, fechas, responsable y notas. Cambiar la fecha de inicio recorre las tareas pendientes.

## 4. Agenda
Todas las tareas por fecha. Úsala para planear la semana.

## 5. Clientes
Lista de negocios con su contacto y cuántos proyectos tienen. Los clientes se crean solos al dar de alta un proyecto.

## 6. Servicios y paquetes
Es tu catálogo. Cada servicio o paquete tiene nombre, descripción, precio, días de duración y plan de tareas.

- **Nuevo:** pulsa el botón de la parte superior.
- **Plan de tareas:** una línea por tarea con el formato `día | tarea | detalle`. El día 0 es el inicio. Ejemplo:
  ```
  0 | Reunión inicial | Pedir logo y fotos
  3 | Primer avance
  6 | Entrega y saldo
  ```
  Los días deben estar entre 0 y la duración menos 1.
- **Editar, Duplicar, Desactivar:** un servicio desactivado no aparece al crear proyectos. Los ya contratados no se eliminan, solo se desactivan.
- **Un paquete** es un servicio cuyo plan incluye todo lo que ofreces. Duplica uno existente para crear variantes rápido.

## 7. Finanzas
Resumen de lo cobrado, lo pendiente y los gastos. Los cobros se registran desde cada proyecto; los gastos con **+ Registrar gasto**. Solo un Admin puede quitar movimientos.

## 8. Equipo (Admin)
Crea cuentas con correo, puesto, rol y contraseña de al menos 12 caracteres, y desactiva a quien deje de colaborar.

## 9. Problemas comunes
| Situación | Qué hacer |
|---|---|
| "Ese negocio ya tiene un proyecto abierto con estos mismos servicios" | Abre el proyecto indicado o cambia los servicios. |
| Una tarea cae fuera de los días del servicio | Corrige el día en el plan (de 0 a duración menos 1). |
| No puedo cobrar | Revisa el saldo: no se acepta un cobro mayor. |
| No veo un servicio al crear el proyecto | Está desactivado; actívalo en Servicios y paquetes. |
| Sesión vencida | Vuelve a entrar con tu correo y contraseña. |
