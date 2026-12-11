// Help copy — Spanish (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Análisis profundo entrega la página actual a una «receta» y guarda el resultado como tarjeta. Una receta es solo un prompt escrito: «resume esto», «qué busca realmente el autor», «enumera todos los números del texto».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Arriba los botones de receta, debajo los resultados anteriores. Con la ventana estrecha la barra se mueve abajo.')}

      <h3>Cómo lanzar un análisis</h3>
      <ol>
        <li>Abre la página que quieres mirar en el navegador: cllama lee la <strong>pestaña activa</strong>.</li>
        <li>Haz clic en el icono de estrella de la barra de navegación para abrir «Análisis profundo».</li>
        <li>Pulsa una receta arriba y espera a que el resultado aparezca debajo.</li>
      </ol>
      <p>Esos botones salen de «Recetas de análisis». Pulsa arriba a la izquierda en las tres rayas: el menú tiene «Recetas de análisis» y «Anclaje de contenido», y desde ahí creas recetas y editas prompts. Guarda, vuelve a la vista de análisis y los botones ya están actualizados. Si solo quieres un párrafo, selecciona ese texto, clic derecho → <strong>Deep Insight</strong> → elige una receta; lo que se envía es la selección.</p>

      <h3>Recetas de análisis</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Una receta es un botón. A la derecha de cada tarjeta están editar, compartir y eliminar.')}
      <ul>
        <li>«Añadir» pide un nombre y un prompt. «Importar» acepta un enlace de una página de compartir del sitio.</li>
        <li>Las recetas incluidas se pueden editar pero no compartir. Los nombres tienen un límite de longitud: unas 50 letras.</li>
        <li>Un prompt puede usar <code>\${doc.title}</code>, <code>\${doc.url}</code> y <code>\${doc.content}</code>. Si no pones las variables, se añaden el título y el texto de la página.</li>
        <li>Si la receta está vinculada a un modelo de imagen, el prompt es una instrucción de dibujo y el resultado es una tarjeta con imagen.</li>
      </ul>

      <h3>Cuando la página es un desastre</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Una regla significa «para esta URL, toma solo esta parte».')}
      <p>Hay páginas que cuentan la navegación, la publicidad, las recomendaciones y los comentarios como artículo, y el modelo lee lo que venga con ello. Dale a esa URL un selector CSS en «Anclaje de contenido» y desde entonces solo se envía lo que coincide con el selector. El selector lo sacas de las herramientas de desarrollo del navegador: clic derecho en el elemento → Copiar → Copiar selector.</p>


      <h3>Parámetros de análisis</h3>
      ${figure('settings-params', 'Insight parameters page', 'Solo afecta al análisis profundo; el modelo elegido en el chat no llega aquí.')}
      <p>Elige la fuente de datos en «IA de Insight», ajusta temperatura, top_p y si el modelo puede pensar, y guarda. Dejarlo vacío significa el proveedor predeterminado.</p>

      <h3>Cuánto duran los resultados</h3>
      <p>Hasta 1000 tarjetas; a partir de ahí se descartan las más antiguas automáticamente.</p>
      <p>En una ventana ancha estas tres páginas (Recetas de análisis, Anclas de contenido y Parámetros del análisis) están en la barra de navegación, justo debajo del icono de Ajustes: la barra muestra solo las páginas de la vista actual y cada una se abre con un clic. En ventanas estrechas siguen detrás de ☰.</p>
    `
  },

  chat: {
    html: `
      <p>El chat de cllama es más que una caja de texto. Puedes crear tus propios escenarios: un escenario reúne unos personajes, un prompt y una vinculación de modelo. Con personajes en un escenario puedes chatear en modo comparación («Compare») o en mesa redonda («Roundtable»). Un escenario también puede aprender «notas» reflexionando sobre su propia conversación, y puedes añadir Skills y herramientas MCP para que el modelo lea páginas y llame a servicios externos.</p>

      <h3>Escenarios</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Una tarjeta es un escenario. Arriba a la derecha: compartir, editar y eliminar.')}
      <ul>
        <li><strong>Dónde cambiar</strong>: el título de la barra superior del chat es el desplegable de escenarios; ábrelo y elige otro. El último elemento, «Gestión de Escenarios», abre esta página dentro de la vista de chat.</li>
        <li><strong>Dónde gestionarlos</strong>: la página Escenarios dentro de la vista de chat: el atajo de la barra bajo Ajustes o «Gestión de Escenarios» en el menú del título.</li>
        <li><strong>Cómo definirlos</strong>: «Añadir» crea uno. El lápiz de la tarjeta edita nombre, prompt, personajes, modo de discusión, modelo vinculado y la pista de ejemplo. «Duplicar» añade una copia del mismo contenido con otro modo.</li>
        <li><strong>Tres modos</strong>: un solo personaje; comparación (cada personaje responde al mismo mensaje sin ver a los demás); mesa redonda (un modelo juez elige quién habla, uno por turno). La mesa redonda necesita un «Modelo juez por defecto» en Ajustes → Proveedores de API, y debe ser un modelo de decisión.</li>
        <li><strong>Personajes</strong>: un nombre más un prompt, cada uno con modelo opcional. En el chat se les llama con <kbd>@</kbd>: un personaje nombrado solo responde a los mensajes dirigidos a él.</li>
        <li><strong>Pista de ejemplo</strong>: la línea que aparece en una conversación vacía. Se edita aquí.</li>
      </ul>

      <h3>Conversaciones</h3>
      <ul>
        <li>Pulsa arriba a la izquierda en las tres rayas para abrir la lista: agrupada por escenario, un clic cambia, el lápiz renombra, la papelera borra una fila. La papelera junto al nombre de un grupo borra todas las conversaciones de ese escenario.</li>
        <li>«Nuevo chat» en la barra de herramientas empieza una conversación nueva y deja la anterior en la lista. «Eliminar este chat» borra la actual; no es solo vaciar los mensajes.</li>
        <li>Las conversaciones se nombran por su hora de creación.</li>
      </ul>

      <h3>Símbolos que puedes escribir</h3>
      <table class="help-table">
        <thead><tr><th>Escribes</th><th>Qué hace</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>Al principio de la caja abre la lista de Skills: arriba «Seleccionar Skill automáticamente» y «Sin Skill». Flechas para moverte, <kbd>Enter</kbd> o <kbd>Tab</kbd> para elegir, <kbd>Esc</kbd> para cerrar.</td></tr>
          <tr><td><kbd>/nombre texto</kbd></td><td>Envía un mensaje con ese Skill fijado. <kbd>/nombre</kbd> a secas solo lo selecciona (si el Skill tiene mensaje inicial, se rellena en la caja).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Hace que la IA repase esta conversación y extraiga reglas que merezca la pena recordar. Debe haber un escenario seleccionado y al menos una pregunta con respuesta.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Dirigirse a un personaje en un escenario con varios: escribe @ al principio y elige.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Enviar. <kbd>Shift</kbd>+<kbd>Enter</kbd> o <kbd>Ctrl</kbd>+<kbd>Enter</kbd> inserta un salto de línea.</td></tr>
        </tbody>
      </table>

      <h3>Iconos de la barra de herramientas</h3>
      <table class="help-table">
        <thead><tr><th>Icono</th><th>Al pulsarlo</th></tr></thead>
        <tbody>
          <tr><td>Nuevo chat</td><td>Empieza una conversación nueva; la anterior se queda en la lista.</td></tr>
          <tr><td>Papelera (en un grupo de escenario)</td><td>Borra <strong>esta conversación</strong> y salta a la que quede.</td></tr>
          <tr><td>Lupa</td><td>Buscar, también <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. El ámbito puede ser esta conversación, este escenario o todos.</td></tr>
          <tr><td>Estrella</td><td>Favoritos. Se guarda una instantánea de la respuesta, así que borrar la conversación no la pierde.</td></tr>
          <tr><td>Descarga</td><td>Exporta toda la conversación en HTML o PDF (el PDF pasa por el diálogo de impresión del navegador).</td></tr>
          <tr><td>Clip</td><td>Adjuntar archivos. El modelo necesita «multimodal»; los modelos de imagen solo aceptan imágenes.</td></tr>
          <tr><td>Pez</td><td>Modo sin memoria: este mensaje no lleva historial. Se recuerda por escenario.</td></tr>
          <tr><td>Deslizadores</td><td>Cambio rápido de modelo, temperatura y de si el modelo puede pensar.</td></tr>
          <tr><td>Flechas arriba/abajo</td><td>Contraer o expandir todas las respuestas largas.</td></tr>
          <tr><td>i en un círculo</td><td>La página principal y el código fuente de la extensión.</td></tr>
        </tbody>
      </table>

      <h3>Botones sobre una respuesta</h3>
      <p>Al pasar el ratón por una respuesta del asistente aparecen cuatro iconos a la derecha de su encabezado: <strong>copiar</strong>, <strong>guardar en favoritos</strong> (estrella rellena = guardada), <strong>descargar</strong> (solo esta respuesta: sin título ni pie) y <strong>eliminar</strong>. Debajo de cada respuesta va el consumo de tokens; un valor con <code>≈</code> es una estimación tomada mientras la respuesta se transmitía.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Una fila por Skill: descripción y herramientas permitidas bajo el nombre.')}
      <ul>
        <li>Un Skill es un prompt fijo más una lista blanca de herramientas. Escribe <kbd>/</kbd> al principio de la caja para elegir uno; la elección aparece en la cápsula sobre la caja, y el icono de varita encima abre esta página.</li>
        <li>«Seleccionar Skill automáticamente» deja que el modelo decida si usar uno; «Sin Skill» no inyecta nada. La elección vale solo para esta conversación: otra conserva la suya.</li>
        <li>Botones de la página: el icono de descarga importa un Skill del sitio, ＋ crea uno, el lápiz edita, la papelera elimina (un Skill incluido borrado no vuelve solo). «Máximo de rondas de herramientas por respuesta» limita cuántas rondas puede usar una respuesta: 6 por defecto, 20 como máximo.</li>
      </ul>

      <h3>Servidores MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Las herramientas se registran como mcp_*; el modelo solo puede llamarlas si un Skill las permite.')}
      <ul>
        <li>«Agregar servidor» pide un nombre y una dirección Streamable HTTP. Los servidores que solo hablan stdio necesitan antes un proxy HTTP. «Import MCP from website» acepta una configuración que alguien haya compartido.</li>
        <li>El icono de enchufe de una fila prueba la conexión y lista las herramientas, sus parámetros y sus vistas interactivas. Compartir, lápiz y papelera a su lado publican en el sitio, editan y eliminan.</li>
        <li>Una herramienta MCP solo se puede usar si un Skill la permite. Lo más simple es marcar «Usar también como Skill» en el servidor: cllama expone entonces un Skill con todas sus herramientas, que eliges con <kbd>/</kbd>.</li>
        <li>Las herramientas que escriben datos o llaman a servicios externos preguntan antes: permitir una vez, permitir siempre en esta conversación o rechazar. Sin respuesta en cinco minutos cuenta como rechazo.</li>
        <li>«Mostrar vistas interactivas al reabrir un chat» decide si las vistas de conversaciones antiguas cargan solas. «Depurar aplicaciones interactivas» añade al pie de la tarjeta la consola y el registro de handshake de la vista; «Abrir el depurador de MCP Apps» es otra página donde puedes pegar el HTML de una vista y ejecutarlo por separado.</li>
      </ul>

      <h3>Historial de ejecución</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Cada llamada a una herramienta deja un registro; los fallos van en rojo.')}
      <ul>
        <li>Tres desplegables filtran por origen, estado y Skill; la caja de búsqueda de la derecha encuentra nombres de herramientas, argumentos y errores.</li>
        <li>«Copy all» copia lo filtrado en el orden de la pantalla. «Clear history» borra todo. «Copy» en una fila copia solo esa.</li>
        <li>El texto pequeño bajo una respuesta es solo el aviso de ese turno; para ver el recorrido completo ven aquí.</li>
      </ul>

      <h3>Generar y editar imágenes</h3>
      <ul>
        <li>Primero configura un modelo de imagen: Ajustes → Proveedores de API → añadir proveedor, tipo OpenRouter, tipo de modelo «Generación de imágenes», pega la clave API y elige un modelo de imagen.</li>
        <li>Selecciona ese proveedor en el chat y describe lo que quieres; no hace falta ningún comando.</li>
        <li>Para retocar: cada imagen generada tiene <strong>una casilla arriba a la izquierda</strong> que significa «usa esta como entrada de la próxima ronda»; la más reciente ya viene marcada. Luego escribe «pon el fondo de noche» y envía: la imagen va con la petición.</li>
        <li>También puedes adjuntar tu propia imagen de referencia con el clip. Tras un turno correcto las casillas se vacían y tras uno fallido se mantienen, para reintentar sin costo.</li>
        <li>El vídeo aún no está implementado; al enviar lo dice en vez de caer en silencio al texto.</li>
      </ul>

      <h3>Notas aprendidas</h3>
      <ol>
        <li>Pulsa el botón de reflexión de la barra de herramientas o escribe <kbd>/evolve</kbd>.</li>
        <li>La IA enumera unas reglas que merece la pena guardar, o dice que esta vez no hay nada.</li>
        <li>Marca las que quieras y pulsa «Importar»; solo entonces se guardan.</li>
        <li>Pertenecen al escenario actual y se inyectan como material de referencia en cada turno, nunca se ejecutan como instrucciones. Puedes leerlas, borrarlas o desactivar la inyección cuando quieras.</li>
      </ol>
      <p>En una ventana ancha, el icono de lista bajo el icono de Ajustes abre directamente esta lista de sesiones; en ventanas estrechas sigue detrás de ☰. Escenarios, Skills, MCP y el historial de ejecución están en el mismo grupo.</p>
    `
  },

  settings: {
    html: `
      <h3>Proveedores de API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Un tipo de proveedor puede tener varias entradas; la estrella decide cuál es la predeterminada.')}
      <p>Pulsa ＋ para añadir una: elige el tipo de proveedor, rellena la dirección y la clave, marca capacidades, escoge el tipo de modelo. El diálogo también puede traer la lista de modelos; en los modelos de imagen puedes fijar ahí el tamaño predeterminado.</p>
      <p>La estrella de una tarjeta la hace predeterminada (entonces lleva la etiqueta Default), el lápiz edita, la papelera elimina. «Multimodal» controla los adjuntos, «admite llamadas a herramientas» decide si se envía una lista de herramientas en la petición; Anthropic siempre usa herramientas nativas, ahí no hay nada que marcar. El «Modelo juez por defecto» del pie de la página lo usan los escenarios de mesa redonda y debe ser un modelo de decisión.</p>

      <h3>Cuenta</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'El token solo se envía al sitio.')}
      <p>Pega el token generado en tu página de cuenta del sitio y guarda. «Probar» comprueba si aún vale; «Borrar» lo elimina. «Ver información de la cuenta» abre tu página de cuenta en el sitio.</p>

      <h3>Copia de seguridad</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Marca las categorías que quieres empaquetar; a la derecha aparece un tamaño aproximado de cada una.')}
      <p>Marca categorías y luego «Back up locally» descarga un JSON, o «Back up now» lo sube a la nube (antes hay que tener un token de cuenta). Abajo de la página se ve cuánto ocupan los datos locales.</p>

      <h3>Restauración</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importar sobrescribe los datos de las categorías correspondientes.')}
      <p>Elige un archivo para importar, o restaura desde la nube. Si te arrepientes, «Undo last restore» vuelve al estado justo anterior.</p>

      <h3>Otros</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Ambas cosas afectan solo a la barra de navegación de la interfaz unificada.')}
      <p>La barra va a la derecha por defecto y se puede mover a la izquierda. «Mostrar los nombres bajo los iconos» mantiene las etiquetas visibles; por defecto la barra son solo iconos y los nombres aparecen al pasar el ratón. Con la ventana estrecha la barra va abajo y el ajuste de posición no hace nada.</p>

      <p class="doc-foot">Skills, MCP, escenarios e historial de ejecución están en «Chat»; recetas de análisis y anclaje de contenido, en «Análisis».</p>
    `
  }
};
