import type { Dictionary } from './types';

export const es: Dictionary = {
	site: {
		skipLink: 'Saltar al contenido',
		navLabel: 'Principal',
		langLabel: 'Idioma',
		appearance: { label: 'Apariencia', theme: 'Tema', mode: 'Modo', day: 'Día', night: 'Noche' },
		nav: {
			about: 'About',
			projects: 'Proyectos',
			writing: 'Escritos',
		},
		footer: {
			cv: 'CV',
			now: 'Now',
			uses: 'Uses',
			colophon: 'Colofón',
			changelog: 'Changelog',
			styleguide: 'Styleguide',
			newTab: ' (se abre en otra pestaña)',
			updated: 'Actualizado en noviembre 2026',
			signoff: 'Desde Rosario con amor.',
			carbon: { ratingLabel: 'Calificación de carbono', before: 'g de', after: 'por visita' },
		},
	},
	pages: {},
	projects: {
		meta: {
			title: 'Proyectos',
			description: 'Proyectos y experiencia de Juan Ignacio Werkalec, ingeniero full-stack senior: una plataforma clínica freelance y roles en Harness, Split.io y MangooDev.',
		},
		title: 'Proyectos',
		projectsHeading: 'Proyectos freelance',
		experienceHeading: 'Experiencia',
	},
	writing: {
		meta: {
			title: 'Escritos',
			description: 'Casos de estudio y notas de Juan Ignacio Werkalec sobre decisiones técnicas, trade-offs y lo que aprendí en el camino.',
		},
		title: 'Escritos',
		caseStudiesHeading: 'Casos de estudio',
		notesHeading: 'Notas',
		aiTranslatedNotice: 'Esta página fue traducida del inglés por una IA y todavía no la revisé. Pronto va a estar la versión revisada.',
		tldrHeading: 'TL;DR',
		back: '← Escritos',
	},
	notFound: {
		meta: { title: '404' },
		title: 'Esta página no existe.',
		pathPrefix: 'No encontré',
		intro: 'Puede que el link esté roto o que la página se haya movido. Desde acá podés seguir por alguna de estas:',
		home: 'Inicio',
	},
	workDetail: {
		back: '← Proyectos',
		facts: {
			role: 'Rol',
			duration: 'Duración',
			stack: 'Stack',
			status: 'Estado',
			stakeholders: 'Stakeholders',
		},
	},
	home: {
		meta: {
			title: 'Senior Full-Stack Engineer, UI-first',
			description: 'Ingeniero full-stack senior, foco en UI, en Rosario y remoto. Llevo features ambiguas de la idea a producción con TypeScript, React y Next.js.',
		},
		title: 'Ingeniero full-stack senior, foco en UI. Llevo features ambiguas de la idea a producción.',
		lead: [
			'Ayudo a equipos a transformar ideas ambiguas y complejas en experiencias de usuario limpias, rápidas y confiables.',
			'Mi foco está en la arquitectura del frontend, la performance y en cerrar esos huecos de producto que separan una UI más de una memorable.',
		],
		availability: 'Abierto a roles senior frontend / full-stack — remoto.',
		writing: {
			heading: 'Escritos destacados',
			allLink: 'Todos los escritos',
		},
		work: {
			heading: 'Trabajo destacado',
			allLink: 'Todos los proyectos',
		},
	},
	about: {
		meta: {
			title: 'About',
			description: 'Quién soy y en qué trabajo: Juan Ignacio Werkalec, ingeniero full-stack senior con foco en UI, en Rosario y remoto. Experiencia, herramientas y contacto.',
		},
		eyebrow: 'Rosario, y remoto',
		title: 'Me gusta el tramo entre "tenemos una idea" y "está funcionando": ordenar lo que está desparramado hasta que haya un plan en el que se pueda confiar.',
		lead: ["Hace seis años que desarrollo software, donde la mayoría de mi carrera fue puliendo experiencias de usuario como UI engineer en sistemas donde la fiabilidad, mantenibilidad y confianza del cliente importaban. Me importa crear interfaces que parecen sencillas por fuera, incluso cuando los sistemas detrás de ellas no lo son.",
			"Recientemente me he encontrado trabajando en la intersección entre producto y desarrollo. Cerrando huecos de producto, asegurándome que la experiencia del usuario esté a la altura del producto."
		],
		howIWork: {
			heading: 'Cómo trabajo',
			body: [
				'Hoy la construcción no es el cuello de botella, con una única oración podemos crear una feature en la mañana y shipearla en la tarde. Por eso hoy más que nunca es importante entender dónde estamos parados y a dónde queremos llegar.',
				'Antes de escribir código defino qué significa "hecho" y qué queda afuera, y busco las incógnitas que nos pueden frenar. Después la IA implementa buena parte, y yo valido que lo entregado sea lo que habíamos acordado.',
			],
		},
		values: {
			heading: 'Qué valoro',
			items: [
				{ title: 'Equipo', body: 'Los mejores equipos en los que estuve me hicieron mejor ingeniero. Valoro los equipos en los que podemos crecer juntos.' },
				{ title: 'Consistencia', body: 'Con IA, cada feature puede ser construida en una mañana, cada una siendo un poquito diferente. La consistencia es lo que separa un buen producto de uno genial.' },
				{ title: 'Iteraciones', body: 'La primera versión nunca es la mejor. Hoy en día es muy fácil crear valor, así que pongo una primera versión real frente al cliente y mejoro con cada ronda.' },
			],
		},
		factsHeading: 'Ficha técnica',
		facts: [
			{ label: 'Foco', value: 'Aplicaciones web, design systems, productos de punta a punta' },
			{ label: 'Herramientas', value: 'TypeScript, React, Next.js, Node.js, GraphQL, Supabase' },
			{ label: 'Testing', value: 'Jest, Playwright, Sentry' },
			{ label: 'AI workflow', value: 'Claude Code, skills, subagents, MCP y más' },
			{ label: 'Idiomas', value: 'Español (nativo), Inglés (avanzado)' },
		],
		closing: 'Busco equipos a los que les importe tanto cómo se sienten las cosas como si funcionan. Si el tuyo es así, me gustaría conocerte.',
		actions: {
			email: 'Escribime',
			cv: 'Ver CV',
		},
	},
	uses: {
		meta: {
			title: 'Uses',
			description: 'Uso IA todos los días. La IA acelera; el criterio sigue siendo mío.',
		},
		title: 'Uses',
		lead: 'Uso IA todos los días. La IA acelera; el criterio sigue siendo mío.',
		table: {
			caption: 'Herramientas que uso',
			cat: 'Categoría',
			item: 'Ítem',
			note: 'Comentario',
		},
		rows: [
			{ cat: 'Editor', item: 'VS Code', note: 'Lo de siempre: rápido, extensible, sin sorpresas.' },
			{ cat: 'Terminal', item: 'iTerm2 + Oh My Zsh', note: 'Atajos y autocompletado para no escribir dos veces lo mismo.' },
			{ cat: 'IA', item: 'Claude Code y Claude Desktop', note: 'Specs primero, tests después; el agente escribe, yo reviso.' },
			{ cat: 'IA', item: 'Superpowers y mattpocock-skills', note: 'Skills de agentes para planificar, testear y revisar.' },
			{ cat: 'Hardware', item: 'MacBook Pro 2021, M1, 64 GB', note: 'Todo abierto a la vez, sin cerrar nada.' },
			{ cat: 'Apps', item: 'Obsidian', note: 'Mi vault: lo que aprendo y decido queda escrito.' },
		],
	},
	now: {
		meta: {
			title: 'Now',
			description: 'En qué estoy ahora: un billing service en Go, muay thai y charlas sobre problemas que la tecnología puede alivianar.',
		},
		title: 'Now',
		updated: { label: 'Actualizado el', date: '25 de noviembre de 2026', place: 'Rosario' },
		work: {
			heading: 'Trabajo',
			body: 'Freelance. Con ganas de sumarme a un equipo para hacer crecer un producto.',
		},
		building: {
			heading: 'Construyendo',
			items: [
				{
					name: 'Billing service',
					text: 'un microservicio que envía recordatorios de pago, genera links de pago y lleva el estado de las cuotas de cada cliente.',
				},
			],
		},
		learning: {
			heading: 'Aprendiendo',
			items: [{ name: 'Go', text: 'lo aprendo construyendo el billing service.' }],
		},
		offline: {
			heading: 'Fuera del trabajo',
			items: [
				{ text: 'Entreno muay thai: templa el cuerpo y la cabeza.' },
				{ text: 'Le cocino al amor de mi vida.' },
				{ text: 'Paseo a mi perro.' },
			],
		},
		films: {
			heading: 'Últimas películas',
			items: [
				{
					label: 'Asesinato en el Expreso de Oriente',
					href: 'https://es.wikipedia.org/wiki/Murder_on_the_Orient_Express_(pel%C3%ADcula_de_2017)',
				},
				{ label: 'Muerte en el Nilo', href: 'https://es.wikipedia.org/wiki/Muerte_en_el_Nilo_(pel%C3%ADcula_de_2022)' },
				{ label: 'Cacería en Venecia', href: 'https://es.wikipedia.org/wiki/A_Haunting_in_Venice' },
			],
		},
		openTo: {
			heading: 'Abierto a',
			body: 'Charlar sobre problemas donde la tecnología pueda alivianar el peso.',
		},
		closing: { before: 'Esta es una ', link: 'página /now', after: ': lo que tengo en foco en este momento.' },
	},
	colophon: {
		meta: {
			title: 'Colofón',
			description: 'Cómo está hecho este sitio, capa por capa, y por qué elegí cada pieza.',
		},
		title: 'Colofón',
		lead: 'Cómo está hecho este sitio, capa por capa, y por qué elegí cada pieza.',
		table: {
			caption: 'Cómo está hecho este sitio',
			layer: 'Capa',
			tech: 'Tecnología',
			why: 'Por qué',
		},
		rows: [
			{ layer: 'Framework', tech: 'Astro', why: 'Genera HTML estático y no manda JavaScript que la página no necesita.' },
			{ layer: 'Tipos', tech: 'TypeScript', why: 'Si falta una traducción, el chequeo falla antes de publicar.' },
			{ layer: 'Idiomas', tech: 'i18n de Astro', why: 'Un solo archivo por página y un mapa de rutas para ES y EN.' },
			{ layer: 'Estilos', tech: 'CSS con tokens', why: 'Sin frameworks: cada color y cada medida sale de un token, con dos temas y modo noche.' },
			{ layer: 'Tipografía', tech: 'Atkinson Hyperlegible Next y Commit Mono', why: 'Una para leer cómodo y otra como acento técnico. Las dos se sirven desde este sitio.' },
			{ layer: 'Diseño', tech: 'Claude Design', why: 'Los wireframes y la primera versión visual. Las decisiones finales las tomé yo.' },
			{ layer: 'Implementación', tech: 'Claude Code', why: 'Escribe el código desde specs y planes; yo decido y reviso cada sección.' },
			{ layer: 'Deploy', tech: 'Cloudflare Workers', why: 'Archivos estáticos servidos desde el edge; un Worker mínimo solo elige el idioma en /.' },
			{
				layer: 'Analítica',
				tech: 'PostHog',
				why: 'Cuenta visitas y graba sesiones para ver qué funciona. Sin cookies ni perfiles; carga después de la página y pasa por este dominio.',
			},
		],
		styleguide: { before: '¿Cómo se ve cada pieza? Está en la ', link: 'guía de estilos', after: '.' },
		source: { before: 'El código está en ', link: 'GitHub', after: '.' },
	},
	changelog: {
		meta: {
			title: 'Changelog',
			description: 'La evolución de este portfolio, versión por versión: qué cambió, cuándo y por qué. Solo los cambios que vale la pena leer.',
		},
		title: 'Changelog',
		lead: 'Cómo fue cambiando este sitio, versión por versión.',
	},
	styleguide: {
		meta: {
			title: 'Styleguide',
			description: 'Los tokens y estilos base de juaniw.com.',
		},
		intro:
			'Los tokens y los estilos base de este sitio: colores, tipografía, espaciado y los elementos de HTML sin clases. Todo lo que se ve acá usa el tema y el modo activos. El modo sigue al de tu sistema hasta que elijas uno en el selector del header.',
		color: {
			heading: 'Color',
			lead: 'El acento es solo para lo que se puede tocar. Si lo sacás, la página se entiende igual.',
			contrastHeading: 'Contraste (WCAG 2.2 AA)',
			pair: 'Par',
			minimum: 'Mínimo',
			light: 'Claro',
			dark: 'Oscuro',
		},
		colorUse: {
			'--color-bg': 'Fondo de la página',
			'--color-surface': 'Superficies (hover de filas, más adelante)',
			'--color-border': 'Líneas del header, footer, ficha y tablas',
			'--color-text': 'Texto principal',
			'--color-text-muted': 'Fechas, roles, metadatos, footer, separadores',
			'--color-accent': 'Links, ítem actual del nav, CTA. Solo lo que se puede tocar',
			'--color-accent-hover': 'Hover de todo lo que usa el acento',
			'--color-focus': 'Anillo de foco (igual al acento)',
			'--color-selection': 'Fondo del texto seleccionado (acento al 30 %)',
			'--color-on-selection': 'Texto seleccionado',
		},
		typography: {
			heading: 'Tipografía',
			lead: 'Atkinson Hyperlegible Next para leer; Commit Mono como acento técnico.',
			weightSample: 'Me gusta crear cosas.',
			arrowSample: 'Ver proyectos',
			scaleHeading: 'Escala',
			scaleSample: 'Tomo features ambiguas con mínimo hand holding.',
			leadingHeading: 'Interlineado y tracking',
		},
		textSizeUse: {
			'--text-2xs': 'Etiquetas en mayúsculas',
			'--text-xs': 'Mono: fechas, metadatos, ficha',
			'--text-sm': 'Footer, valores de la ficha',
			'--text-nav': 'Header',
			'--text-base': 'Filas, tablas',
			'--text-md': 'Texto de lectura',
			'--text-lg': 'h1 de las páginas internas',
			'--text-xl': 'h1 del inicio y de About',
			'--text-display': 'Marca del 404',
		},
		spacing: {
			heading: 'Espaciado',
			lead: 'Escala de 4 px. Los últimos tokens son fluidos: crecen con el ancho de la pantalla.',
		},
		elements: {
			heading: 'Elementos',
			lead: 'HTML sin clases, con los estilos base. El h1 es el título de esta página: hay uno solo por página. Probá seleccionar texto y recorrer los links con Tab.',
			sectionTitle: 'Título de sección (h2)',
			caseTitle: 'Configs y AI Configs (h3)',
			problemLabel: 'Problema:',
			problemBody:
				'los clientes no podían cambiar la configuración de sus agentes de IA en tiempo real sin hacer un nuevo deploy. Los links van',
			linkText: 'siempre subrayados',
			linkAfter: 'y cambian de tono con el hover.',
			listItems: ['Las listas no llevan viñetas.', 'Cada componente decide su propio espaciado.'],
			tableCaption: 'Herramientas que uso',
			tableCategory: 'Categoría',
			tableItem: 'Ítem',
		},
		shape: {
			heading: 'Forma y layout',
			focusLabel: 'Foco',
			focusCaption: 'Anillo de foco, siempre visible',
		},
		layoutUse: {
			'--measure': 'Ancho de la columna de lectura (esta página)',
			'--header-height': 'Alto mínimo del header en desktop',
			'--tap-min': 'Área táctil mínima',
			'--row-date-col': 'Columna de fecha de la experiencia',
			'--fact-label-col': 'Etiqueta de la ficha en mobile',
			'--table-cat-col': 'Primera columna de las tablas',
			'--table-item-col': 'Segunda columna de las tablas',
			'--border-width': 'Todas las líneas',
			'--focus-width': 'Grosor del anillo de foco',
			'--focus-offset': 'Separación del anillo',
			'--underline-offset': 'Separación de los subrayados',
			'--dot-size': 'Punto del ítem actual del nav',
		},
	},
};
