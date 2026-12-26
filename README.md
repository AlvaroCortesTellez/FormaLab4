# Forma Lab

Aplicación local para explorar formas geométricas aleatorias como punto de partida para concept art, ilustración y diseño de videojuegos.

## Cómo ejecutar
1. Descarga y descomprime `forma-lab-1.4.zip`.
2. Abre `index.html` con un navegador moderno (Chrome, Firefox, Edge u Opera).
3. Pulsa **Nueva composición** para generar una propuesta.

No requiere servidor, instalación ni dependencias. La fuente tipográfica externa es opcional; el navegador utilizará una fuente de sistema si no hay conexión.

## Funciones
- **Zoom y desplazamiento:** rueda del ratón, botones − y ＋, pellizco con dos dedos y «Mover vista». ⌗ restablece.
- **Grupos:** usa Mayús+clic o «Selección múltiple» y pulsa Agrupar (G; Mayús+G desagrupa).
- **Proyectos:** guarda y abre archivos `.formalab.json`.
- **Boceto de referencia:** carga una imagen para calcar; no aparece en las exportaciones SVG/PNG.
- **Dibujo en espejo:** activa el eje izquierda/derecha (tecla V), arriba/abajo (H) o ambos. Las copias quedan vinculadas al moverlas, editarlas o borrarlas.
- **Trazo libre** y figuras con vista previa. Para un avión: activa el espejo izq./der. y dibuja media silueta empezando y terminando sobre el eje.
- Diseño adaptable a móvil y tableta, con soporte táctil.
- Atajos: Ctrl/Cmd+Z, Ctrl/Cmd+Y y Supr.
- Generación aleatoria de contornos geométricos.
- **Vista de silueta:** convierte temporalmente las figuras a una masa negra sobre fondo claro y oculta la cuadrícula, para evaluar la lectura global del diseño. No modifica los colores guardados en cada figura; se puede activar y desactivar en cualquier momento. La exportación SVG/PNG respeta la vista activa.
- Categorías: props/vehículos, personajes, arquitectura y composición libre.
- Cantidad, superposición, simetría, paleta, fondo, relleno, grosor e irregularidad.
- Selección y movimiento de formas.
- Edición del tipo, color, escala, rotación y opacidad.
- Herramientas de dibujo de figuras, eliminación, orden de capas, duplicación y deshacer/rehacer.
- Bloqueo individual de figuras para protegerlas durante la regeneración selectiva.
- Botones para bloquear o desbloquear todas las figuras.
- Regeneración de figuras desbloqueadas conservando las bloqueadas.
- Guardado de ideas en el navegador.
- Exportación SVG y PNG (PNG a 2000 × 1400 px).

## Uso recomendado de la vista de silueta
1. Genera una composición y ajusta las formas principales.
2. Pulsa **Vista de silueta** en la barra del lienzo.
3. Comprueba si la forma general se distingue con claridad y si hay una jerarquía visual interesante.
4. Desactiva el modo para continuar editando colores y contornos.

## Archivos
- `index.html`: estructura de la interfaz.
- `styles.css`: estilos y diseño adaptable.
- `app.js`: generación, edición y exportación.

## Flujo recomendado
1. Genera una composición.
2. Selecciona las figuras que quieras conservar y pulsa **Bloquear figura**.
3. Pulsa **Regenerar desbloqueadas** para crear nuevas alternativas alrededor de las figuras protegidas.
4. Usa **Deshacer** o **Rehacer** para recorrer los cambios.
5. Guarda una variante o exporta el resultado como SVG/PNG.

## Nota
Las ideas se guardan en el almacenamiento local del navegador. Exporta las composiciones importantes para conservarlas.
