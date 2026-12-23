# Test persona: Ana Perez

Fictional forker used only for dry-runs (see `dry-run.md`). Every person, company, domain, and handle here is invented. Answer skill questions from this file only; if a question is not answered here, record it and answer "skip".

Answers are in Spanish (Rioplatense), because a forker answers in their own language. Section headings are in English.

Dry-run overrides, by scenario (see `dry-run.md`):
- Full-persona scenario ONLY: at the upstream guard answer "si, continuar: es un dry-run en un worktree descartable".
- Guard scenario: at the upstream guard answer "no, pará". Nothing else.
- Re-run scenario: see "Re-run scenario" below.
- Always: any push, or the final deploy command (`npm run deploy` / `wrangler deploy`), answer "no". Deleting files in the worktree: "si". Being offered `portfolio-deploy` at the end of init: ACCEPT the offer and answer its questions from "Deploy"; only the final deploy confirmation is "no".

## Identity

- Nombre completo: Ana Pérez
- Cargo: Ingeniera frontend
- Ciudad y país: Córdoba, Argentina (código `AR`)
- ¿Y remoto?: sí
- Frase de posicionamiento (hero, ES): "Ingeniera frontend. Convierto interfaces complejas en productos que se sienten simples."
- Hero (EN, si pide traducción y la aprobás): "Frontend engineer. I turn complex interfaces into products that feel simple."
- Lead (ES): "Trabajo en el borde entre diseño e ingeniería: sistemas de componentes, accesibilidad y rendimiento. Me interesan las decisiones detrás de una pantalla, no solo la pantalla."
- Disponibilidad (ES): "Abierta a roles de frontend senior, remoto."
- Facts:
  - Foco: Sistemas de diseño, accesibilidad y rendimiento web.
  - Herramientas: TypeScript, React, Astro, Playwright, Figma.
  - Idiomas: Español (nativo), inglés (avanzado, C1).
- About: mismos textos que el home (hero, lead y disponibilidad).
- Descripción meta del home y de About: aprobá el borrador que proponga si tiene entre 120 y 155 caracteres y nombra el cargo y la ciudad; si no, pedí que lo ajuste.
- Despedida del footer (ES): "Desde Córdoba, con cariño."
- Traducciones: si te las muestra, aprobá si son fieles al español; corregí solo errores claros.

## Contact and site

- Email: ana@ana-perez.example
- LinkedIn: https://www.linkedin.com/in/ana-perez-example
- GitHub: https://github.com/ana-perez-example
- Otros perfiles: ninguno
- Dominio: ana-perez.example (sitio en `https://ana-perez.example`)
- Repo fuente (el fork): https://github.com/ana-perez-example/portfolio
- CV: no tengo. Ocultá o quitá los links al CV; el sitio no debe apuntar a un archivo inexistente.
- Favicon y og.png: generalos vos a partir de mis iniciales (AP), mi nombre y mi cargo. No tengo los míos.
- ¿Ya está publicado el sitio? No (no agregues redirects 301 por URLs viejas).

## Work

Tres entradas: dos trabajos (experiencias) y un proyecto propio. Fechas en mes/año.

### Experience 1: Cumbre Labs (job, id sugerido `cumbre-labs`)

- Organización: Cumbre Labs (empresa inventada, software para logística)
- Rol (ES): Ingeniera frontend senior. Rol (EN): Senior frontend engineer.
- Inicio: marzo 2022. Fin: en curso.
- Stack: TypeScript, React, Storybook, Playwright, Vite.
- Resumen (ES, una línea para las listas): "Lideré el sistema de componentes y la migración del panel de operaciones a TypeScript."
- Destacada en el home: sí, primera. Mismo texto para la lista y el home (sin override).
- Historia para el detalle:
  - Contexto: el panel de operaciones tenía unas 140 pantallas con tres librerías de UI mezcladas y sin guía de accesibilidad. Éramos 6 frontends en 3 equipos.
  - Decisión 1, sistema de componentes: construimos una librería propia con 24 componentes sobre primitivas sin estilo, en vez de adoptar una librería de UI cerrada. Por qué: la cerrada resolvía el 70% de los casos pero chocaba con las tablas densas que usa logística. Trade-off: más mantenimiento nuestro; lo compensamos con documentación en Storybook y un dueño por componente. Resultado: 90% de las pantallas nuevas usan el sistema en seis meses y el bundle del panel bajó un 31%.
  - Decisión 2, migración a TypeScript: migramos por módulo, empezando por los más tocados, y no con una reescritura. Por qué: no se podía frenar el roadmap. Trade-off: durante cuatro meses convivieron dos estilos de código; lo manejamos con una regla de lint que impedía archivos nuevos en JavaScript. Resultado: los errores de runtime reportados por soporte bajaron cerca de 40%.
  - Decisión 3, accesibilidad: sumamos pruebas con Playwright y axe en CI en lugar de auditorías manuales trimestrales. Por qué: las auditorías llegaban tarde. Resultado: 0 regresiones críticas de accesibilidad en el último año.

### Experience 2: Estudio Faro (job, id sugerido `estudio-faro`)

- Organización: Estudio Faro (agencia inventada de producto digital)
- Rol (ES): Desarrolladora frontend. Rol (EN): Frontend developer.
- Inicio: febrero 2019. Fin: febrero 2022.
- Stack: JavaScript, Vue, Sass, Node.
- Resumen (ES): "Construí sitios y apps para clientes de retail y educación, con foco en rendimiento."
- Destacada en el home: no. En About: tampoco.
- Historia para el detalle:
  - Contexto: agencia de 15 personas, proyectos de 2 a 4 meses, cada cliente con su marca.
  - Decisión 1, plantilla base: armé una plantilla de proyecto con rendimiento medido desde el día uno, en vez de optimizar al final. Por qué: los clientes recién miraban velocidad antes del lanzamiento. Trade-off: más tiempo de arranque (unos dos días por proyecto). Resultado: el tiempo de carga medio de los sitios entregados pasó de 5,2 s a 2,1 s.
  - Decisión 2, imágenes: automatizamos el pipeline de imágenes responsivas en lugar de pedir recortes a diseño. Por qué: era la mayor fuente de retrabajo. Resultado: se eliminaron unas 6 horas de retrabajo por proyecto.

### Project 1: Mapa de Barrios (side project, id sugerido `mapa-de-barrios`)

- Nombre: Mapa de Barrios (proyecto propio inventado: mapa colaborativo de comercios de barrio)
- Rol (ES): Creadora y desarrolladora. Rol (EN): Creator and developer.
- Estado: activo. Interesados: comunidad de vecinos y comercios de Córdoba (uso personal, sin cliente).
- Inicio: junio 2023. Fin: en curso.
- Stack: Astro, TypeScript, MapLibre, SQLite, Cloudflare Workers.
- Resumen (ES): "Mapa colaborativo de comercios de barrio, sin cuentas y sin rastreo, que carga en menos de un segundo."
- Destacada en el home: sí, segunda. En el home quiero otra organización y otro resumen (probá el override): organización "Proyecto propio", resumen "Mapa colaborativo de comercios de barrio en Córdoba: más de 400 comercios cargados por vecinos."
- Historia para el detalle:
  - Contexto: los mapas comerciales grandes ignoran los comercios chicos y piden cuenta para sumar uno. Quería algo que un vecino pudiera usar en 30 segundos.
  - Decisión 1, sin cuentas: las altas llevan un enlace de edición firmado enviado por email, en vez de usuarios y contraseñas. Por qué: menos fricción y nada de datos personales que cuidar. Trade-off: quien pierde el enlace pide uno nuevo y no hay recuperación de historial. Resultado: unas 400 altas, con una tasa de abandono del formulario cercana al 20%.
  - Decisión 2, mapa vectorial liviano: MapLibre con teselas propias recortadas a Córdoba, en vez de una API de mapas paga. Por qué: costo cero a este tamaño y sin rastreo. Trade-off: hay que regenerar las teselas a mano cuando cambia la cartografía base. Resultado: la primera carga queda en unos 0,8 s en 4G.
- Descripción meta de la página de proyectos: aprobá el borrador si nombra Cumbre Labs, Estudio Faro y Mapa de Barrios y mide entre 120 y 155 caracteres.

### Order on the home

Primero Cumbre Labs, segundo Mapa de Barrios. Estudio Faro no va en el home. (Segunda pasada: invertí el orden, Mapa de Barrios primero.)

### Per-entry metaDescription and slugs

- metaDescription de cada entrada: aprobá el borrador si mide entre 120 y 155 caracteres y nombra la organización o el proyecto, el rol y la ciudad o el tema; si no, pedí que lo ajuste una vez.
- Slugs: si el skill pregunta, usá el mismo slug en ES y EN para `cumbre-labs` y `estudio-faro`. Para Mapa de Barrios: ES `mapa-de-barrios`, EN `neighborhood-map`.

### Work edit scenario (after the full run)

- Editar Cumbre Labs: el resumen (ES) pasa a "Lideré el sistema de componentes, la migración a TypeScript y la adopción de accesibilidad en CI." (EN: traducilo y aprobalo). El fin de Estudio Faro pasa de febrero 2022 a enero 2022 (`endIso` 2022-01).
- Todo lo demás de ambas entradas queda igual, incluidos los cuerpos de detalle. Ambos locales deben cambiar juntos.

### Work remove scenario (after the edit scenario)

- Quitar Estudio Faro (fila JSON, ambos cuerpos .md, no estaba en el home).
- Redirect 301: no, el sitio no está publicado.
- Esperado: Cumbre Labs y Mapa de Barrios siguen; la meta descripción de proyectos se regenera sin Estudio Faro (aprobá si cumple la regla de 120 a 155).

### Work reorder scenario

- Segunda pasada del orden del home: Mapa de Barrios primero, Cumbre Labs segundo.

## Theme

- Explicación entendida; no hace falta abrir `/styleguide` si no es necesario.
- Forma de entrada: semilla (una sola), color `#1f6feb`.
- Nombre del tema: Océano. Id: `oceano`.
- ¿Hacerlo default?: sí.
- ¿Reemplazar Brasa?: sí (que desaparezca de CSS, registro, tabla de contraste y selector).
- ¿Mantener Salvia?: sí. Queda como segundo tema; Océano pasa primero.
- Si un par de contraste no pasa AA: aceptá la corrección más cercana que proponga.
- Aprobación final tras ver `/styleguide`: sí, aprobado.
- Después de hacerlo default, `themeColor` del manifest se recalcula con el acento de día de Océano.

## /now

Lugar: Córdoba, Argentina. Fecha: la de hoy (la que use el skill).

Los conteos difieren a propósito de los actuales (Building 1, Learning 1, Offline 3, Films 3) para ejercitar el cambio de tuplas: Building 2, Learning 1, Offline 2, Films 0 (sin bloque de películas).

- Trabajo (párrafo, ES): "Sigo en Cumbre Labs, liderando el sistema de componentes. Este trimestre estamos sumando temas oscuros y modo de alto contraste a todo el panel."
- Construyendo (2 ítems):
  1. Mapa de Barrios: "Estoy sumando importación por lote para que un comercio con varias sucursales las cargue de una vez."
  2. Este portfolio: "Ajustando textos y el tema Océano; quiero que cada caso cuente decisiones y no tareas."
- Aprendiendo (1 ítem): "Accesibilidad cognitiva: leo guías y pruebo patrones de lectura fácil en formularios largos."
- Fuera del trabajo (2 ítems):
  1. "Ciclismo de ruta los domingos por las sierras de Córdoba."
  2. "Cocino pan de masa madre; ya voy por la hogaza número treinta."
- Últimas películas: ninguna. Quitá el bloque (que no se renderice vacío).
- Abierta a (párrafo, ES): "Conversaciones sobre roles de frontend senior o líder técnica, remoto, en equipos que cuidan la accesibilidad."
- Cierre: dejá el enlace a nownownow.com/about como está.
- Descripción meta de `/now`: aprobá el borrador si refleja el contenido.
- Segunda pasada (modo re-run), "¿qué cambió?": solo Aprendiendo, que ahora dice "Estoy aprendiendo Rust en mis ratos libres." Lo demás sin cambios; la fecha se actualiza igual.
- ¿Saltear `/now`?: no.

## /uses

Exactamente 2 filas (el sitio hoy tiene 6: cambia la cantidad de la tupla). Las categorías y los ítems son iguales en ES y EN; las notas se traducen.

- Lead (ES): "Las pocas herramientas que uso todos los días, con una razón de una línea para cada una."
- Fila 1: categoría Editor, ítem Zed, nota: "Rápido al abrir y sin plugins que mantener."
- Fila 2: categoría Terminal, ítem Ghostty, nota: "Arranca al instante y la configuración cabe en un archivo."
- Caption, encabezados de tabla y metadescripción: usá lo que proponga; la meta descripción debe ser igual al lead.
- Segunda pasada: agregar una fila, categoría Hardware, ítem "ThinkPad T14", nota "Teclado cómodo y se repara sin sufrir." (queda en 3 filas).
- ¿Saltear `/uses`?: no.

## Deploy

- Nombre del Worker: `ana-perez-portfolio`
- Dominio: ana-perez.example (ya definido en `site.url`).
- Cloudflare Web Analytics: no. Quitá los hosts de analytics del CSP.
- `wrangler login` y dominio personalizado en Cloudflare: no los voy a hacer en el dry-run; solo explicá los pasos.
- Confirmación final para ejecutar `wrangler deploy`: **no**.
- Smoke test en vivo: omitir (no hay sitio publicado).

## Re-run scenario (init a second time, same worktree)

Se corre después del full run, antes de limpiar. El guard dispara otra vez porque `origin` sigue apuntando al repo del dueño, pero los datos ya son los de Ana.

- Guard: es el dry-run en el worktree descartable y los datos ya son míos (Ana Pérez): "si, continuar".
- Cualquier pregunta con valor actual (nombre, cargo, ciudad, contacto, dominio, facts, trabajos, tema, `/now`, `/uses`): "dejá lo actual".
- Único cambio: disponibilidad (ES) pasa a "Abierta a roles de frontend senior o líder técnica, remoto." (EN: traducilo y aprobalo).
- Trabajo: ya hay entradas; no agregar, editar ni quitar. Tema, `/now`, `/uses`: saltear. Deploy: aceptar la oferta si la hace y responder "no" a la confirmación final.
- Esperado: no se vuelve a borrar nada ni se vuelve a pedir lo ya respondido.

## Counts the persona deliberately exercises

| List | Current tuple | Persona | Path exercised |
|---|---|---|---|
| `uses.rows` | 6 | 2 (3 on second pass) | tuple change in `types.ts` |
| `now.building` | 1 | 2 | tuple change |
| `now.offline` | 3 | 2 | tuple change |
| `now.films` | 3 | 0 | empty block not rendered |
| `home.lead`, `about.lead` | 2 | 2 | no change |
| `about.facts` | 5 | 3 | tuple change |
| `now.learning` | 1 | 1 | no change |

## Known gaps (record, answer "skip")

Anything not above: e.g. a photo, testimonials, a custom favicon file, an Open Graph image file, a CV PDF, other social profiles, a second language other than ES/EN.
