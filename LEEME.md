# Administración | THEAVEN

Aplicación independiente para llevar pedidos, ventas y diezmos desde cualquier navegador. No usa ChatGPT para iniciar sesión. Ustedes dos usan la misma base de datos de Netlify.

## Publicar en tu cuenta de Netlify

1. Descarga y descomprime este ZIP. Sube los archivos a un repositorio **privado** de GitHub, conservando las carpetas. No subas contraseñas al repositorio.
2. Desde Netlify elige **Add new project → Import an existing project**, conecta ese repositorio y déjalo con la configuración de `netlify.toml`. No arrastres solo la carpeta public al Drop: eso no publica las funciones ni el registro compartido.
3. En **Project configuration → Environment variables**, agrega `ADMIN_CLAVE` y `SOCIO_CLAVE` para **Functions** en producción. Usa dos claves largas, aleatorias y distintas (mínimo 16 caracteres; mejor 24 o más). No las escribas en el código ni las mandes por el chat. Si el primer despliegue ya terminó, vuelve a desplegar después de guardar las variables.
4. Abre el enlace `.netlify.app`. En el cuadro de inicio de sesión, tu usuario es **admin** y el de tu socio es **socio**. Cada uno usa su propia clave. Pueden ver y editar los mismos movimientos. Los cambios aparecen al actualizar o tras unos segundos, siempre que no estén editando un formulario.
5. Antes de cargar datos reales, abre el enlace en una ventana privada: debe pedir usuario y clave. Prueba con ambos usuarios. No compartas las claves fuera del equipo. Si alguien deja de tener acceso, cambia su clave en Netlify y vuelve a desplegar.

## Tasas y cálculos

- Para el día actual, **Referencia del día** consulta la [página pública de Al Cambio](https://alcambio.app/tasas) desde Netlify. Se muestran BCV y compra/venta de USDT P2P cuando la fecha coincide. No hay API de Al Cambio comprometida en este proyecto. Si su página cambia o no responde, la operación se puede registrar igual. Las referencias pasadas y de otros medios se pueden anotar manualmente.
- La tasa efectiva del movimiento siempre va aparte. No se usa el indicador de Al Cambio para calcular un monto real a menos que esa haya sido la tasa que tú elegiste y registraste como la efectiva.
- La moneda original (USD, Bs o USDT) y el medio (Binance, Zelle, Zinli, tarjeta, efectivo, transferencia u otro) se registran por separado. Si el movimiento es en Bs, escribe la tasa efectiva. El control usa USDT con valor nominal de un dólar; la comisión registrada en una venta es informativa porque el importe neto ya debe venir después de descontarla.
- Los costos del producto, los envíos, el seguro y las comisiones se anotan en cada pedido. Si un pago representa el 90 % y su diezmo aún no se cubrió, el pendiente es importe / 9: $39 → $4,33.
- La ganancia se calcula sobre lo recibido, después de recuperar el costo total. Cierra costos solo cuando todos estén anotados. El total de diezmos pendientes combina costos y ganancias y permite marcar varios juntos. La app **no mueve dinero**.
- La versión de Netlify arranca vacía; no importa los datos de Excel ni los de la versión del chat.

## Verificación local

`npm test` comprueba inicio de sesión, acceso de los dos usuarios, registro compartido simulado, conflictos de guardado y extracción de tasas a partir de una muestra. El despliegue de Netlify y el acceso compartido real se comprueban usando tu cuenta. Guías: [Funciones](https://docs.netlify.com/build/functions/get-started/) · [Variables](https://docs.netlify.com/build/functions/environment-variables/) · [Datos compartidos](https://docs.netlify.com/build/data-and-storage/netlify-blobs/).
