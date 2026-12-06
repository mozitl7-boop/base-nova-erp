# Manual de usuario: sitio de la barbería

Dos partes: **clientes** (usan el sitio) y **dueño** (lo mantiene). El sitio no tiene base de datos ni reservas automáticas: las citas llegan por WhatsApp.

## Para los clientes
1. Entra al sitio desde el celular o escaneando el código QR del local.
2. Revisa servicios, precios, horario y ubicación. El botón del mapa abre Google Maps.
3. En **Aparta tu hora** escribe tu nombre y elige servicio, barbero, día y hora.
4. Pulsa **Pedir por WhatsApp**: se abre WhatsApp con el mensaje listo. Envíalo.
5. Tu hora queda apartada cuando la barbería te contesta.

## Para el dueño: cambiar información
Todo se edita en un solo archivo: `public/config.js`.

| Campo | Qué es |
|---|---|
| `nombre`, `lema` | Título y frase de portada |
| `whatsapp` | Lada y número, solo dígitos (ejemplo `522221234567`) |
| `direccion`, `mapa` | Dirección y enlace de Google Maps |
| `servicios` | Lista con nombre, minutos y precio. Agrega o quita líneas |
| `barberos` | Nombres que aparecen al pedir cita |
| `horario` | Por día de la semana (0 = domingo … 6 = sábado). `null` = cerrado |
| `borrador` | `true` muestra aviso de datos de muestra. Cambia a `false` con datos reales |

Después de editar, guarda el cambio en GitHub; Vercel publica el sitio solo. Si no usas Git, vuelve a subir el proyecto desde Vercel.

## Antes de publicar con datos reales
- [ ] Poner el WhatsApp real.
- [ ] Revisar precios y horarios con el dueño.
- [ ] Cambiar `borrador` a `false`.
- [ ] Enviarte una solicitud de cita de prueba y confirmar que llega.

## Código QR
1. Abre `/qr.html` (enlace al pie del sitio) en el dominio ya publicado.
2. Escanéalo con un celular y confirma que abre el sitio.
3. Pulsa **Imprimir** y colócalo en el local.

El QR apunta al dominio desde el que lo generas; si cambias de dominio, genéralo de nuevo.

## Publicación en Vercel
Proyecto independiente del ERP: Root Directory `sitios/barberia`, Framework Preset Other, sin variables de entorno. Detalles en `README.md`.

## Problemas comunes
| Situación | Qué hacer |
|---|---|
| El botón de cita no abre WhatsApp | Falta el número en `whatsapp` o tiene símbolos. |
| Aparece "datos de muestra" | `borrador` sigue en `true`. |
| El QR no abre el sitio | Se generó desde otro dominio; genéralo desde el definitivo. |
| Un cambio no se ve | Espera a que Vercel termine de publicar y recarga la página. |
