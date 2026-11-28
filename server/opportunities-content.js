// CONTENIDO DEL CENTRO DE OPORTUNIDADES (Modulo 4). Se edita sin tocar el resto del codigo.
// Escrito para personas que nunca han hecho un tramite: palabras simples y cada palabra dificil se explica.
// o = dias desde hoy en que abre, c = dias desde hoy en que cierra (null = siempre abierta). Asi la demo siempre tiene fechas vivas.
// Cada requisito se escribe asi:  "icono Nombre | explicacion simple".
// IMPORTANTE: son datos de DEMOSTRACION. Antes de presentar, verifica cada uno en su pagina oficial y completa "verified" (AAAA-MM-DD).
const items = [
  // ---------- DINERO ----------
  { id: 'prestamo', tipo: 'dinero', cat: 'financiamiento', icon: '🏦', level: 'Medio', cost: 'Es un préstamo: se devuelve', o: -200, c: null, org: 'Mibanco (ejemplo)', url: 'https://www.mibanco.com.pe',
    title: 'Un préstamo pequeño para tu negocio', who: 'Para quien ya vende y necesita comprar más materiales',
    what: 'Un banco te presta una cantidad pequeña para comprar materiales o herramientas. Después lo devuelves en cuotas, con un pequeño interés.',
    gets: 'Dinero para comprar lo que tu negocio necesita',
    steps: ['Calcula cuánto necesitas y para qué lo usarás', 'Pregunta en el banco o en su página oficial qué piden', 'Lleva tus documentos y espera la respuesta', 'Si te lo dan, paga tus cuotas a tiempo'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad, el que tiene tu foto y tu número.', '🔢 Tu RUC o RUS | Es el número de tu negocio ante el Estado. Se saca gratis en la SUNAT.', '📅 Negocio que ya vende | Muchos bancos piden que tu negocio lleve algunos meses funcionando.', '💡 Saber cuánto necesitas | Anota en qué usarás el dinero y cuánto cuesta. Te ayuda a pedir lo justo.'] },
  { id: 'campo', tipo: 'dinero', cat: 'financiamiento', icon: '🌱', level: 'Medio', cost: 'Es un préstamo: se devuelve', o: -90, c: null, org: 'Agrobanco (ejemplo)', url: 'https://www.agrobanco.com.pe',
    title: 'Un préstamo para quienes trabajan el campo', who: 'Para agricultores y criadores pequeños',
    what: 'Un préstamo pensado para quien siembra o cría animales. Sirve para comprar semillas, abono o herramientas.',
    gets: 'Dinero para tu chacra o tu crianza',
    steps: ['Piensa qué necesitas comprar para tu cosecha', 'Averigua en la página oficial las condiciones', 'Reúne tus papeles y preséntalos', 'Si te aprueban, devuelves en la fecha acordada'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad.', '🌾 Tu chacra o terreno | Un papel que muestre que trabajas esa tierra o ese negocio del campo.', '📝 Tu plan de inversión | Una lista simple de qué comprarás con el dinero.'] },
  { id: 'concurso', tipo: 'dinero', cat: 'convocatoria', icon: '🏆', level: 'Avanzado', cost: 'Gratis, y el premio no se devuelve', o: -9, c: 12, org: 'PRODUCE (ejemplo)', url: 'https://www.gob.pe/produce',
    title: 'Concurso con premio para ideas de negocio', who: 'Para quien tiene una idea y quiere empezar',
    what: 'Presentas tu idea de negocio. Si ganas, recibes dinero o ayuda para empezar, y no tienes que devolverlo.',
    gets: 'Dinero o apoyo que no se devuelve',
    steps: ['Piensa tu idea: qué vendes, a quién y por qué es diferente', 'Entra a la página oficial y lee las reglas', 'Prepara tu resumen de una página', 'Envía todo antes de la fecha de cierre'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad.', '💡 Tu idea explicada | Cuenta en pocas palabras qué vendes y para quién.', '👥 Tu equipo | Los nombres de quienes trabajarán contigo.', '📄 Un plan de una página | Un resumen simple de cómo funcionará tu negocio.'] },
  // ---------- NEGOCIO ----------
  { id: 'ruc', tipo: 'negocio', cat: 'formalizacion', icon: '🔢', level: 'Fácil', cost: 'Gratis', o: -120, c: null, org: 'SUNAT', url: 'https://www.sunat.gob.pe',
    title: 'Dale un número a tu negocio (RUC)', who: 'Para quien vende y aún no tiene RUC',
    what: 'El RUC es el número de tu negocio. Con él puedes dar boletas, pedir apoyo del Estado y acceder a muchas oportunidades.',
    gets: 'Tu negocio reconocido por el Estado',
    steps: ['Entra a la página de la SUNAT', 'Elige sacar tu RUC como persona', 'Escoge el régimen más simple; el sistema te muestra las opciones', 'Guarda tu número y tu clave en un lugar seguro'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad.', '📍 Dónde está tu negocio | La dirección de tu casa o local.', '🛒 Qué vendes | Solo debes saber decir a qué se dedica tu negocio.', '📱 Tu celular o correo | Para recibir avisos y recuperar tu clave si la olvidas.'] },
  { id: 'mype', tipo: 'negocio', cat: 'formalizacion', icon: '✅', level: 'Fácil', cost: 'Gratis', o: -100, c: null, org: 'Ministerio de Trabajo (ejemplo)', url: 'https://www.gob.pe/mtpe',
    title: 'Registra tu negocio como MYPE', who: 'Para negocios pequeños que ya tienen RUC',
    what: 'MYPE quiere decir micro y pequeña empresa. Al registrarte, tu negocio entra a una lista oficial que le da beneficios.',
    gets: 'Beneficios para negocios pequeños',
    steps: ['Ten a la mano tu RUC y tu clave', 'Entra a la página oficial del trámite', 'Completa los datos de tu negocio', 'Guarda la constancia que te dan'],
    reqs: ['🔢 Tu RUC | El número de tu negocio. Si aún no lo tienes, mira la tarjeta de RUC.', '🔑 Tu clave SOL | Tu clave personal para hacer trámites en la SUNAT.', '👷 Datos de tus trabajadores | Solo si tienes personas que trabajan contigo.'] },
  { id: 'marca', tipo: 'negocio', cat: 'formalizacion', icon: '🏷️', level: 'Medio', cost: 'Tiene un pago pequeño', o: -100, c: null, org: 'INDECOPI', url: 'https://www.indecopi.gob.pe',
    title: 'Protege el nombre de tu negocio', who: 'Para quien quiere que nadie copie su nombre o su logo',
    what: 'Al registrar tu marca, solo tú puedes usar el nombre y el logo de tu negocio. Nadie más podrá copiarlos.',
    gets: 'Tu nombre y tu logo solo para ti',
    steps: ['Decide el nombre y el logo definitivos', 'Revisa que nadie use un nombre parecido', 'Haz el trámite en la página oficial', 'Paga la tasa y espera la respuesta'],
    reqs: ['🎨 Tu nombre y tu logo | Lo que quieres proteger.', '🔍 Revisar que no exista | Busca en la página oficial si ya hay una marca igual o parecida.', '💳 Pago de la tasa | Es un pago pequeño al Estado por el trámite.'] },
  // ---------- CLASES ----------
  { id: 'gestion', tipo: 'clases', cat: 'capacitacion', icon: '📚', level: 'Fácil', cost: 'Gratis', o: -60, c: null, org: 'Ministerio de Trabajo (ejemplo)', url: 'https://www.gob.pe/mtpe',
    title: 'Aprende a manejar tu negocio', who: 'Para quien quiere ordenar mejor sus cuentas y sus ventas',
    what: 'Clases gratis en línea sobre cómo llevar las cuentas, vender mejor y atender bien a tus clientes.',
    gets: 'Clases gratis, a tu ritmo',
    steps: ['Entra a la página oficial de cursos', 'Elige el curso que más te sirve', 'Mira las clases cuando tengas tiempo', 'Descarga tu constancia al terminar'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad.', '📶 Internet y celular | Con eso puedes ver las clases desde donde estés.'] },
  { id: 'redes', tipo: 'clases', cat: 'formacion', icon: '📱', level: 'Fácil', cost: 'Gratis', o: -2, c: 28, org: 'Plataforma de cursos (ejemplo)', url: 'https://www.gob.pe/produce',
    title: 'Aprende a vender por redes sociales', who: 'Para quien quiere que más gente conozca su producto',
    what: 'Un curso corto que enseña a sacar buenas fotos, publicar y responder a tus clientes por redes sociales.',
    gets: 'Más clientes sin gastar en publicidad',
    steps: ['Inscríbete en el curso', 'Mira una lección corta cada día', 'Practica con tu propio producto', 'Publica tus primeras fotos'],
    reqs: ['🛍️ Un producto para mostrar | Puede ser lo que ya vendes.', '📷 Un celular con cámara | Con cualquier celular puedes empezar.'] },
  { id: 'expertos', tipo: 'clases', cat: 'capacitacion', icon: '🛠️', level: 'Fácil', cost: 'Gratis', o: -50, c: null, org: 'ITP / CITE (ejemplo)', url: 'https://www.itp.gob.pe',
    title: 'Mejora tu producto con ayuda de expertos', who: 'Para quien quiere que su producto salga mejor y más bonito',
    what: 'Especialistas te ayudan a mejorar la calidad, el empaque y la forma de producir lo que vendes.',
    gets: 'Consejos de expertos para tu producto',
    steps: ['Piensa qué quieres mejorar de tu producto', 'Contacta al centro más cercano desde la página oficial', 'Lleva tu producto o una muestra', 'Aplica lo que te recomienden'],
    reqs: ['🛍️ Tu producto o una muestra | Para que los expertos lo vean y te aconsejen.', '🗣️ Saber qué quieres mejorar | El empaque, el sabor, el precio… lo que más te preocupe.'] },
  // ---------- DONDE VENDER ----------
  { id: 'whatsapp', tipo: 'venta', cat: 'apoyo', icon: '💬', level: 'Fácil', cost: 'Gratis', o: -300, c: null, org: 'WhatsApp Business (ejemplo)', url: 'https://business.whatsapp.com',
    title: 'Vende desde tu celular con WhatsApp Business', who: 'Para quien ya tiene WhatsApp y quiere vender más',
    what: 'Es una versión gratis de WhatsApp para negocios. Puedes mostrar tus productos con precio y responder rápido a tus clientes.',
    gets: 'Una vitrina de tu negocio en tu celular',
    steps: ['Instala la aplicación WhatsApp Business', 'Pon el nombre y la foto de tu negocio', 'Crea tu catálogo con fotos y precios', 'Comparte tu enlace con tus clientes'],
    reqs: ['📱 Un celular con internet | Con eso es suficiente para empezar.', '📷 Fotos de tus productos | Con buena luz se ven mejor.', '🏷️ Tus precios | Decide cuánto cobrarás por cada cosa.'] },
  { id: 'ferias', tipo: 'venta', cat: 'productores', icon: '🎪', level: 'Fácil', cost: 'Gratis', o: -10, c: 9, org: 'Tu municipalidad (ejemplo)', url: 'https://www.gob.pe',
    title: 'Vende en ferias y bazares de tu zona', who: 'Para quien quiere vender cara a cara a sus vecinos',
    what: 'Son espacios en tu distrito donde puedes poner tu puesto y vender directo a la gente. Los lugares suelen ser pocos.',
    gets: 'Un puesto para vender a los vecinos',
    steps: ['Pregunta en tu municipalidad por las próximas ferias', 'Pide que te apunten antes de que se llenen', 'Prepara tus productos y tu precio', 'Llega temprano el día de la feria'],
    reqs: ['🪪 Tu DNI | Tu documento de identidad.', '🛍️ Producto listo para vender | Que esté bien presentado y con precio.', '📝 Inscripción | En la municipalidad te dicen cómo apuntarte.'] },
  { id: 'estado', tipo: 'venta', cat: 'apoyo', icon: '🤝', level: 'Medio', cost: 'Gratis', o: -40, c: null, org: 'PRODUCE (ejemplo)', url: 'https://www.gob.pe/produce',
    title: 'Véndele al Estado', who: 'Para negocios que ya tienen RUC y pueden vender en cantidad',
    what: 'El Estado compra productos y servicios a negocios pequeños. Aquí aprendes cómo aparecer como proveedor.',
    gets: 'Un cliente grande y seguro',
    steps: ['Saca tu RUC si aún no lo tienes', 'Entra a la página oficial de compras públicas', 'Regístrate como proveedor', 'Mira qué compras puedes ofrecer'],
    reqs: ['🔢 Tu RUC | El número de tu negocio ante el Estado.', '🏷️ Un precio claro | Saber cuánto cobras por cada producto o servicio.', '🧾 Poder dar boleta o factura | Es el comprobante de que vendiste.'] }
];
// Opciones adicionales de orientación (fichas de demostración, no convocatorias activas confirmadas).
items.push(
 {id:'idea',tipo:'dinero',cat:'convocatoria',icon:'🚀',level:'Medio',cost:'Gratis',o:0,c:null,org:'Convocatoria de innovación (demo)',url:'#',title:'Prepara tu idea para un concurso',who:'Para ideas en etapa inicial',what:'Una guía interna para convertir una idea en una propuesta clara: problema, solución, clientes y costos.',gets:'Una propuesta ordenada para buscar convocatorias',steps:['Describe el problema que quieres resolver','Explica tu solución en pocas líneas','Calcula costos básicos sin inventar cifras','Practica una presentación breve'],reqs:['📝 Idea clara | Explica qué problema resuelve.','👥 Público | Define a quién ayudaría.','📊 Costos | Estima los materiales y gastos.']},
 {id:'presupuesto',tipo:'dinero',cat:'organizacion',icon:'🧮',level:'Fácil',cost:'Gratis',o:0,c:null,org:'Herramienta de IMPULZ (demo)',url:'#',title:'Ordena el presupuesto de tu negocio',who:'Para quienes quieren saber cuánto cuesta producir',what:'Una ficha de preparación para separar materiales, transporte, empaques y otros gastos antes de buscar apoyo.',gets:'Una lista de gastos ordenada',steps:['Anota los materiales','Agrega transporte y empaque','Calcula el costo por unidad','Guarda tu estimación y revísala'],reqs:['🧾 Lista de gastos | Anota lo que pagas.','🔢 Cantidades | Cuánto usas por producto.']},
 {id:'empaque',tipo:'negocio',cat:'mejora',icon:'📦',level:'Fácil',cost:'Gratis',o:0,c:null,org:'Guía de IMPULZ (demo)',url:'#',title:'Mejora el empaque de tu producto',who:'Para negocios que quieren presentar mejor lo que venden',what:'Ideas para elegir un empaque práctico, identificar el producto y pensar en seguridad y transporte.',gets:'Una lista de ideas de mejora',steps:['Observa qué se daña o pierde durante el transporte','Busca un empaque adecuado','Prueba una presentación sencilla','Anota cambios y costos'],reqs:['📦 Producto | Define qué debe proteger el empaque.','🧪 Prueba | Revisa cómo se transporta.']},
 {id:'mentor',tipo:'clases',cat:'capacitacion',icon:'🧑‍🏫',level:'Fácil',cost:'Gratis',o:0,c:null,org:'Mentoría (guía demo)',url:'#',title:'Busca orientación para tu negocio',who:'Para quien necesita aclarar dudas y planificar',what:'Prepara preguntas concretas para conversar con un mentor, docente o asesor de confianza.',gets:'Preguntas y objetivos claros',steps:['Escribe tres dudas','Define un objetivo para la conversación','Prepara ejemplos de tu negocio','Resume los consejos que recibas'],reqs:['❓ Preguntas | Anota lo que necesitas resolver.','🎯 Objetivo | Decide qué quieres mejorar.']},
 {id:'catalogo',tipo:'venta',cat:'digital',icon:'🖼️',level:'Fácil',cost:'Gratis',o:0,c:null,org:'Guía de IMPULZ (demo)',url:'#',title:'Arma un catálogo digital sencillo',who:'Para mostrar productos de forma ordenada',what:'Organiza fotos, nombres, precios y descripciones para tener una vitrina digital que puedas compartir.',gets:'Un catálogo listo para mostrar',steps:['Toma fotos claras','Escribe nombre y descripción','Anota precio y disponibilidad','Ordena las páginas o imágenes'],reqs:['📷 Fotos | Imágenes claras de tus productos.','🏷️ Precios | Información actualizada.']},
 {id:'cliente',tipo:'venta',cat:'organizacion',icon:'🗣️',level:'Fácil',cost:'Gratis',o:0,c:null,org:'Guía de IMPULZ (demo)',url:'#',title:'Aprende a conocer a tus clientes',who:'Para negocios que quieren mejorar sus productos',what:'Una guía para recoger opiniones respetuosas y descubrir qué productos o servicios interesan más.',gets:'Ideas basadas en opiniones',steps:['Haz preguntas breves','Escucha sin presionar','Agrupa las respuestas','Usa lo aprendido para mejorar'],reqs:['📝 Preguntas | Prepara preguntas sencillas.','👂 Opiniones | Anota comentarios sin datos personales.']}
);
items.forEach((o) => { o.desc = o.what; });
// Avisos para no caer en estafas (se muestran como tarjetas que se deslizan)
const alerts = [
  { icon: '💸', title: 'Te piden dinero para darte un premio', text: 'Los premios y apoyos del Estado nunca se cobran por adelantado. Si te piden pagar primero, es una estafa.' },
  { icon: '🔑', title: 'Te piden tu clave por mensaje', text: 'Tu clave SOL y tus contraseñas son solo tuyas. Ninguna institución te las pide por chat o por llamada.' },
  { icon: '🎯', title: 'Te prometen "100% garantizado"', text: 'Nadie puede asegurar que ganarás un concurso o que te darán un préstamo. Desconfía de esas promesas.' },
  { icon: '🌐', title: 'La página no termina en .gob.pe', text: 'Las páginas oficiales del Estado terminan en .gob.pe. Una copia con otro final puede ser falsa.' },
  { icon: '⏰', title: 'Te apuran: "solo por hoy"', text: 'Las estafas siempre tienen apuro. Una oportunidad real te da tiempo para leer y preguntar.' }
];
const about = {
  problem: 'Muchos emprendedores no saben que existen concursos, cursos gratis, créditos o trámites que podrían ayudarlos. La información está dispersa, es difícil de entender y a veces llegan tarde porque no vieron la fecha de cierre.',
  affects: ['Emprendedores y microempresas', 'Productores locales y familias rurales', 'Jóvenes con una idea de negocio'],
  ods: { num: 8, name: 'Trabajo decente y crecimiento económico', target: 'Meta 8.3: apoyar el emprendimiento y la formalización y el crecimiento de las micro y pequeñas empresas, incluido el acceso a servicios financieros.' },
  // Si el equipo decide usar el ODS 1: { num: 1, name: 'Fin de la pobreza', target: 'Meta 1.4: acceso a recursos económicos y servicios financieros para las personas, en especial las más vulnerables.' }
  how: ['Reúne en un solo lugar el apoyo que existe', 'Explica en palabras simples qué necesitas y cuándo cierra', 'Te lleva a la página oficial y te ayuda a no caer en estafas'],
  limits: ['IMPULZ no entrega préstamos ni beneficios', 'No hace trámites por ti', 'No garantiza que te acepten']
};
// Detector: situaciones para practicar como verificar una oportunidad. "answer" = posicion correcta; no se envia al navegador.
const game = [
  { text: 'Te escriben por WhatsApp: "Ganaste un fondo del Estado de S/ 20,000. Paga S/ 150 de trámite hoy para recibirlo".',
    options: ['Pago rápido para no perderlo', 'Lo ignoro y lo verifico en una página .gob.pe', 'Lo comparto con mis amigos'], answer: 1,
    why: 'Los fondos públicos no cobran por adelantado ni te escriben de la nada. Verifica siempre en el sitio oficial.' },
  { text: 'Una página con el logo del Estado, pero termina en ".com", te pide datos de tu tarjeta para "inscribirte".',
    options: ['Pongo mis datos, parece oficial', 'Reviso la dirección: las oficiales terminan en .gob.pe', 'Pido a un amigo que pruebe primero'], answer: 1,
    why: 'Copiar un logo es fácil. La dirección web es la mejor pista de que el sitio es oficial.' },
  { text: 'Una convocatoria real cerró ayer. Alguien dice: "Conozco a un funcionario, paga y te acepto igual".',
    options: ['Pago, es mi única opción', 'Rechazo: las postulaciones no se compran', 'Pago solo la mitad'], answer: 1,
    why: 'Pagar para entrar fuera de plazo es una estafa o una falta grave. Pasa a la siguiente oportunidad.' },
  { text: 'Un anuncio promete "100% de aprobación garantizada" para un concurso de emprendedores.',
    options: ['Perfecto, me inscribo sin leer', 'Desconfío: nadie puede garantizar un resultado', 'Lo guardo como primera opción'], answer: 1,
    why: 'Un concurso evalúa proyectos. Ninguna fuente seria promete aprobación.' },
  { text: 'Ves una convocatoria en gob.pe con requisitos, fechas y enlace de postulación. Cierra en 10 días.',
    options: ['La guardo y empiezo a reunir los requisitos hoy', 'La dejo para el último día', 'Pido que otra persona postule por mí sin revisar'], answer: 0,
    why: 'Fuente oficial + fechas claras = buena señal. Prepararte con tiempo te evita correr al final.' },
  { text: 'Un amigo dice que un programa regala "kits de negocio" si le pasas tu clave SOL y tu DNI por mensaje.',
    options: ['Se las doy, es mi amigo', 'No comparto mi clave SOL con nadie', 'Se las doy si dice que es urgente'], answer: 1,
    why: 'La clave SOL es personal. Ningún programa serio la pide por chat.' },
  { text: 'Ves una convocatoria en una publicación de redes sociales, sin enlace oficial ni fecha de cierre.',
    options: ['Postulo con mis datos de inmediato', 'La busco en la página de la institución antes de hacer nada', 'Pago la inscripción que piden'], answer: 1,
    why: 'Una convocatoria real también está en el sitio de la institución, con fechas y requisitos.' },
  { text: 'Una convocatoria pide un presupuesto estimado y aún no lo tienes. Faltan 12 días.',
    options: ['Lo preparo con tiempo y pregunto a la institución si dudo', 'Invento números para llegar', 'Desisto sin revisar'], answer: 0,
    why: 'Un presupuesto honesto y a tiempo vale más. Inventar cifras puede descalificarte.' },
  { text: 'Una oportunidad cierra en 2 días y otra en 25. De ambas tienes los requisitos a medias.',
    options: ['Avanzo primero la que cierra en 2 días', 'Dejo ambas para después', 'Solo hago la de 25 días'], answer: 0,
    why: 'Ordena por fecha de cierre: lo urgente primero, sin olvidar la otra.' },
  { text: 'Te llega un correo: "Tu postulación fue aceptada". Nunca postulaste a nada y trae un archivo adjunto.',
    options: ['Descargo el archivo para ver qué es', 'Lo borro y reviso mis postulaciones en la plataforma oficial', 'Respondo con mis datos para confirmar'], answer: 1,
    why: 'Si no postulaste, no puedes haber sido aceptado. Es un intento de engaño.' }
];
module.exports = { items, game, alerts, about };
