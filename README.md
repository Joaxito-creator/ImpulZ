# IMPULZ - Gestión y mercado para emprendedores (ODS 1) · CODE BATTLE 2026

Un sitio web con dos grupos de secciones:
- **Mi negocio**: Panel, Ventas, Gastos, Inventario, Costos y precios, Historial. Los datos se guardan en el servidor, por cuenta.
- **Comunidad**: Mercado, Publicar, Solicitudes, **Centro de oportunidades** y **Academia (IMPULZ CRECE V38)**.
- **Panel de administración** (`/admin`): actividad en vivo, moderación, explorador de registros (incluye inventario, ventas y gastos), respaldos y modo proyección.

## Acceso y animación de módulos (public/acceso.html, acceso.css, acceso.js)
Los botones "Crear cuenta" de la landing llevan a `/acceso` (página propia con el mismo fondo de agua y vidrio). Pestañas **Entrar / Crear cuenta** (solo crear cuenta pide repetir la clave; el recuadro no cambia de tamaño). Justo después de entrar o crear la cuenta:
1. Cae un **rayo real** (línea quebrada con ramas, generada al azar cada vez), amarillo; 2. en la **chispa** de impacto aparece el símbolo del logo (sin palabras); 3. el logo se achica y **abajo aparece el nombre**; 4. los **4 módulos** (vidrio líquido amarillo) salen del logo, **giran 2 veces** y quedan fijos para elegir.
- Si ya hay sesión, o se llega con "Elegir módulo" desde la app, **no se repite la animación**: se ve directo el logo al centro y los módulos a los costados.
- `logo-mark.svg` (símbolo) y `logo-name.svg` (nombre) salen de `logo-white.svg`, sin el texto "Tecnología y código".
- Fluidez: sin filtros animados; el rayo y la chispa usan Web Animations API (opacity/transform/trazo) y la órbita es un único `requestAnimationFrame` que solo escribe `transform` de 4 elementos. No hay botón de saltar; solo se omite con "Reducir animaciones".
- `/app#entrar` y las sesiones caducadas redirigen a `/acceso`.

## Landing page (public/landing.html, landing.css, landing.js)
Página de inicio en `/`: problemática, solución, cuatro módulos (Mercado digital, Gestión del negocio, Academia y **Centro de oportunidades**, que ahora incluye la guía de formalización), cómo funciona, preguntas frecuentes y llamadas a crear cuenta. La aplicación está en `/app` (los botones abren `/app#entrar`).
- El inicio muestra el **logo** sobre una lente de vidrio líquido (flota despacio y deja pasar un destello). No hay calculadora, cifras en vivo, barra de progreso ni productos del mercado: **la landing no muestra nada del mercado** (no hay enlaces a `/app#mercado` ni llamadas a `/api/products`).
- El pie de página es solo el logo y una frase corta. Hay un único botón de acción ("Crear mi cuenta", grande y con brillo); no hay botón de "Ya tengo cuenta".
- Los campos de fecha de la app usan un calendario propio (`public/datepicker.js`, grande y con el tema de la página) en vez del del navegador.
- Las **preguntas frecuentes** abren y cierran con animación (alto, texto e icono) usando la Web Animations API (`landing.js`, bloque "Preguntas frecuentes").
- Tema claro/oscuro compartido con la app y scroll suave con [Lenis](https://github.com/darkroomengineering/lenis) (`npm install` lo instala y el servidor lo entrega en `/vendor/lenis.js`). Respeta "Reducir animaciones".

### Un solo fondo y animaciones de entrada y salida
- **Fondo continuo**: las secciones no tienen fondo propio; hay un único velo fijo sobre el agua (`.lp-bg::after`, variable `--lp-flat`). El agua del shader se desplaza con el scroll (`window.setShaderScroll(y / 900)`).
- **Animaciones** (`landing.js`, bloque "Animaciones"): los titulares (`.rh`) entran palabra por palabra y los bloques (`.rv`) suben y se aclaran. **Se repiten cada vez**: al salir de la pantalla hacen su animación de salida y, al volver (subiendo o bajando), entran desde el lado por el que se fueron. Solo usan `opacity`, `translate` y `transform`. Para animar otro elemento basta con ponerle `rv` o `rh`.

### Fondo animado y vidrio de la landing y de la app
- `public/shader/shader-gradient.js`: fondo "water plane" en WebGL puro, ahora más liviano (3 llamadas de ruido por píxel en lugar de 8, resolución adaptable, 30 cuadros por segundo en reposo y cuadro completo solo con scroll o puntero). API: `window.mountShaderGradient(elemento)` / `unmountShaderGradient()` / `setShaderTheme('dark'|'light')`.
- **Liquid glass siempre**: tanto la landing como la app usan relleno translúcido, brillo superior, desenfoque saturado y luz en el borde (arriba-izquierda y abajo-derecha). Solo se vuelve sólido si el sistema pide "reducir transparencias".
- **Apariencia fija** (landing y app): no hay paletas, estilos ni ajustes. Lo único que cambia es **oscuro ↔ claro** con el botón de icono de la barra superior (arranca en oscuro; se comparte entre landing y app).
- `public/app-skin.css`: la app (`/app`) usa el mismo fondo de agua y el mismo vidrio que la landing. El scroll suave es Lenis, igual que en la landing.

## Academia = IMPULZ CRECE V38 (public/academia/, server/crece.js)
La Academia anterior se **reemplazó** por IMPULZ CRECE V38 (clases, retos, Mi negocio, ImpulZ IA, mensajes, perfil y su panel de administración). Vive en `/academia/` y **solo con sesión de IMPULZ** (sin sesión vuelve a `/acceso`): no tiene un segundo inicio de sesión.
- `academia/crece-bridge.js`: redirige las llamadas `/api/...` de Crece a `/api/crece/...` (servidor Node de IMPULZ), prepara el usuario desde la sesión de IMPULZ y carga los scripts originales de Crece en orden, y al final `crece-after.js`.
- `academia/crece-after.js`: "Cerrar sesión" cierra la sesión de IMPULZ y vuelve a `/acceso`.
- `server/crece.js`: progreso, nivel, solicitudes de cambio de nivel, mensajes y ayuda del administrador, y la IA (clave `GEMINI_API_KEY` opcional en `.env`). Tablas `crece_*` en `data/app.db`.
- **Apariencia original de Crece** (tema negro cinematográfico), sin cambios. Siempre se muestra la vista de **estudiante**, incluso con una cuenta admin: no hay panel de administración ni datos de otras personas dentro de la Academia (la gestión de IMPULZ está en `/admin`).

## Centro de oportunidades (public/opportunities.js/css, server/opportunities*.js)
Antes era un proyecto aparte (IMPULZ SCROLL FIXED). Ahora es una sección de `/app` (`#oportunidades`, también desde el selector de módulos de `/acceso`) con el mismo vidrio y los mismos tonos de IMPULZ: catálogo por necesidad (dinero, negocio, clases, vender), detector de ruta personal, requisitos con checklist, "Mis pasos", alertas y gestión del administrador. Los avisos usan las notificaciones de IMPULZ y todo queda en el historial del panel admin (tipos `oportunidad` y `detector`). Tablas `opp_*` en `data/app.db`.

## Iconos
Todos los emojis de la interfaz se reemplazaron por iconos SVG en línea (`ICO` en `public/app.js`, estilo en `.ic` de `style.css`; en la landing, el sprite al inicio de `landing.html`). Heredan el color del texto, así que respetan paletas y tema oscuro.

## Estructura
```
server/   index.js (rutas y tiempo real) · biz.js (ventas, gastos, inventario) · db.js · admin-extras.js · crece.js (Academia) · opportunities*.js (Centro de oportunidades) · live.js · views/ (admin)
public/   landing.html/css/js (inicio) · index.html (app, en /app) · academia/ (IMPULZ CRECE) · opportunities.js/css · app.js · style.css · theme.js (paletas y accesibilidad) · logo*.svg · favicon.svg
data/     app.db (base SQLite) y backups/
scripts/  backup.js
```

## Ejecutar en local
1. Instalar Node.js 22.13 o superior.
2. `npm install`
3. Copiar `.env.example` a `.env` y cambiar `SESSION_SECRET`, `ADMIN_USER`, `ADMIN_PASS`.
4. `npm start`
5. Landing: http://localhost:3000 - Aplicación (crear cuenta / entrar): http://localhost:3000/app - Admin: http://localhost:3000/admin
6. Otros dispositivos en la misma red: `http://<IP-de-la-laptop>:3000` (permitir el puerto 3000 en el firewall).

Funciona sin Internet: no usa CDN ni recursos externos (anime.js y Lenis se sirven desde `node_modules`).

## Animaciones (public/fx.js)
Efecto resorte al llegar arriba/abajo (sin barra de progreso de lectura), entrada escalonada de tarjetas, gráficos que se dibujan, ripple en botones, avisos con rebote y monedas al registrar una venta. Con `npm install` se instala anime.js (`animejs`) y el servidor lo entrega en `/vendor/anime.js`; sin él, fx.js usa animaciones nativas del navegador. Incluye scroll suave con inercia para la rueda del mouse. Todo respeta "Reducir animaciones" en Apariencia.

## Guía de Mi negocio (public/tour.js)
Tour de 7 pasos (Panel, Ventas, Gastos, Inventario, Costos y precios). Se abre solo la primera vez que cada cuenta entra y se repite con el botón "Guía" de la barra superior. Atajos: ← → para moverse, Esc para salir.

## Datos de la versión anterior
Si tenías datos guardados en el navegador (versión sin cuentas), al entrar a Mi negocio aparece un aviso para importarlos a tu cuenta.

## Respaldo y recuperación
- Respaldar: `npm run backup` o el botón del panel admin (crea una copia en `data/backups/`).
- Recuperar: detener el servidor, copiar el respaldo sobre `data/app.db`, iniciar de nuevo.

## Gráficos: periodos y Excel
- Barra de **Periodo** en el Panel y en cada sección: 7 días, 30 días, 3/6/12 meses, Todo o rango Personalizado, y agrupación Automática/Días/Semanas/Meses. Se recuerda en el navegador. Inventario y "Costo vs. precio" son fotos actuales y no dependen del periodo.
- **Excel (.xlsx)**: botón "⬇ Excel" en cada gráfico (tabla + gráfico nativo de Excel) y "Exportar todo a Excel" (resumen, todos los gráficos y detalle de ventas, gastos y movimientos del periodo). Historial tiene también "Exportar Excel". Lo genera `public/xlsx.js` en el navegador, sin librerías.

## Criterios de diseño aplicados (consejos de UX)
- **60-30-10**: 60% fondo (agua animada), 30% vidrio (tonos del mismo fondo), 10% color de marca (dorado) solo en lo que se toca (botones, enlaces, pestaña activa, día elegido). Íconos y etiquetas son neutros.
- **Animación**: botones bajan a escala .97 al presionar, las entradas parten de .97 (no de 0), el cambio de tema apaga las transiciones un instante (`html.theme-switch`), el panel de módulos entra en la dirección del movimiento y el formulario de entrada se sacude si hay un error.
- **Menos "plantilla"**: sin tarjetas de tres íconos, sin íconos decorativos, sin pulso en el botón; las listas de problemas, pasos y pilares son abiertas (con líneas), y el vidrio queda para las superficies principales.


## Generador de descripciones con imagen (para Railway)
- En Railway, abre el servicio de IMPULZ y entra a **Variables**.
- Agrega `GEMINI_API_KEY` con una clave de Google AI Studio. Puedes crearla en https://aistudio.google.com/apikey.
- Agrega `GEMINI_MODEL=gemini-2.5-flash` (opcional; es el valor predeterminado).
- El boton **Generar descripcion con IA** acepta una imagen JPG, PNG o WEBP (maximo 3 MB) y caracteristicas opcionales.
- La foto publicada se guarda como dato en SQLite para que no dependa del disco efimero de Railway. Para un despliegue real con muchas imagenes, conviene migrar a almacenamiento de objetos.
- No se necesita instalar Ollama en los dispositivos de los participantes. La generacion se hace mediante la API de Gemini desde el servidor.
- Si no configuras `GEMINI_API_KEY`, la publicacion normal sigue disponible, pero el generador con IA mostrara un aviso de configuracion.


## Academia integrada (IMPULZ CRECE)

La Academia ahora se abre desde el menú principal de IMPULZ, dentro del módulo **Academia**. Su navegación interna se presenta como una barra horizontal y su interfaz usa superficies Liquid Glass coherentes con el resto de la aplicación. El acceso desde el selector de módulos también abre `/app#academia`. La ruta `/academia` redirige al módulo integrado; `/academia/?embed=1` se reserva para el iframe interno.

## Perfiles de acceso: emprendedor y comprador

En `/acceso` se puede elegir el tipo de cuenta:
- **Soy emprendedor:** conserva el acceso a Mercado, gestión del negocio, Academia, oportunidades y publicación de productos.
- **Busco productos:** crea una cuenta de comprador y entra directamente al Mercado. Su navegación muestra únicamente Mercado y Cerrar sesión; puede buscar productos y contactar a vendedores. Las rutas y APIs exclusivas de emprendedor también están protegidas en el servidor.

El tipo de cuenta queda guardado en la base de datos (`users.account_type`). Las cuentas existentes se migran automáticamente como `entrepreneur` para conservar su funcionamiento. Al iniciar sesión se debe seleccionar el mismo perfil con el que se creó la cuenta.
