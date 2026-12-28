# Guía de implementación: PostHog (la fuente principal de tracking)

> **PostHog es la herramienta principal** del tracking del portfolio. Responde casi todas las preguntas del handoff: de dónde viene la gente, a qué rutas entra, qué hace y si te contacta.
>
> **Complemento de:**
> - [portfolio-tracking-handoff.md](portfolio-tracking-handoff.md): *qué* medir y *por qué*. La **sección 6 (tracking plan)** es el contrato de eventos que implementa esta guía.
> - [cloudflare-implementation-guide.md](cloudflare-implementation-guide.md): lo que PostHog **no puede** ver (bots, seguridad, el CV abierto por fuera de la web) y el Worker que usa esta guía.
>
> **Alcance:** instalar PostHog en Astro, mandar los eventos a través de tu Worker de Cloudflare, capturar tráfico + eventos + Web Vitals + session replay, y consultarlo todo para medir el éxito.
> **Setup asumido:** juaniw.com en Cloudflare **Workers**, Astro estático (sin `@astrojs/cloudflare`).

---

## Qué datos captura esta guía (cobertura completa)

Cada pregunta del handoff y de dónde sale el dato:

| Pregunta | Dato | ¿Cómo lo obtiene PostHog? |
|---|---|---|
| ¿Cuánta gente entra? | Visitantes, sesiones, pageviews | `$pageview` (nuestro código) → pestaña **Web analytics** |
| ¿De dónde viene? | Referrer, canal, **UTMs** (incluidos los de los short links `/li`, `/gh`…) | Automático en cada `$pageview`; queda asociado a toda la sesión |
| ¿A qué rutas entra? | Páginas de entrada, páginas más vistas | `$pageview` → Web analytics → Paths / Entry paths |
| ¿Cuánto se queda? ¿Rebota? | Duración de sesión, bounce rate | `$pageview` + `$pageleave` |
| ¿Cuánto lee de verdad? | Tiempo activo, scroll, secciones | `engaged_time`, `scroll_depth`, `section_view` |
| ¿Qué proyectos le interesan? | Clicks en proyectos (detalle/demo/repo) | `project_click` |
| ¿Me contacta? | CV, mail, copiar mail, LinkedIn, formulario | `cv_click`, `email_click`, `email_copy`, `linkedin_click`, `contact_form_submit` |
| ¿Qué botón funciona? | Conversiones por ubicación | propiedad `location` |
| ¿Qué canal trae gente que convierte? | Conversión por canal de entrada | SQL B (Paso 6) |
| ¿Se abrió el portfolio desde una postulación? | Visitas por `utm_campaign` | SQL C (Paso 6) |
| ¿Desde qué dispositivo/país? | Device, browser, OS, país | Automático (por eso el proxy reenvía la IP) |
| ¿Carga rápido? | Web Vitals (LCP, INP, CLS) | `capture_performance` (Paso 3) |
| ¿Cómo navega una persona real? | Grabación de la visita | Session replay (Paso 7) |
| ¿Es humano o bot? | — | Solo humanos: filtros antes de enviar (prod, `notrack`, webdriver, interacción) |

**Lo que PostHog no ve y queda del lado de Cloudflare:**
- Bots, scanners y crawlers de IA → HTTP Traffic, Security, AI Crawl Control.
- Aperturas del CV fuera de tu web → Worker `/cv` + Analytics Engine.
- Contactos reales → planilla manual (handoff §2.3).

---

## Orden para implementar hoy

| Fase | Qué | Resultado |
|---|---|---|
| **1. Base (hoy)** | Paso 1 (proyecto), Paso 2 (proxy), página `/notrack`, Paso 3 (módulo), Paso 4.1–4.2 (conversiones), Paso 5 (verificar) | Tráfico, canales, UTMs y conversiones funcionando |
| **2. Engagement** | Paso 4.3–4.5 (proyectos, secciones, formulario) | Embudo completo |
| **3. Consumo** | Paso 6 (Action, insights, SQL, dashboard) y Paso 7 (replay) | Revisión mensual lista |
| **4. Cloudflare** | `/cv` con Analytics Engine, Bot Fight Mode, WAF (guía de Cloudflare) | Lo que PostHog no ve |

> **Prerrequisito:** la página `/notrack` (guía de Cloudflare, **Paso 5**). Copiala tal cual: guarda la flag que lee esta guía (`localStorage`) y la cookie que lee el Worker de `/cv`.

---

## Índice

- [Qué datos captura esta guía](#qué-datos-captura-esta-guía-cobertura-completa)
- [Orden para implementar hoy](#orden-para-implementar-hoy)
0. [El mapa completo](#0-el-mapa-completo)
1. [Conceptos que vas a necesitar](#1-conceptos-que-vas-a-necesitar)
2. [Decisiones de diseño](#2-decisiones-de-diseño)
3. [Paso 1: Crear y configurar el proyecto en PostHog](#paso-1-crear-y-configurar-el-proyecto-en-posthog)
4. [Paso 2: Proxy `/ingest` en tu Worker (anti-adblock)](#paso-2-proxy-ingest-en-tu-worker-anti-adblock)
5. [Paso 3: El módulo de analytics en Astro](#paso-3-el-módulo-de-analytics-en-astro)
6. [Paso 4: Marcar el HTML con `data-track`](#paso-4-marcar-el-html-con-data-track)
7. [Paso 5: Verificar que los eventos llegan](#paso-5-verificar-que-los-eventos-llegan)
8. [Paso 6: Consumir: Actions, Insights, SQL y Dashboard](#paso-6-consumir-actions-insights-sql-y-dashboard)
9. [Paso 7: Session replay](#paso-7-session-replay)
10. [La revisión mensual: juntar las 4 fuentes](#10-la-revisión-mensual-juntar-las-4-fuentes)
11. [Troubleshooting](#11-troubleshooting)
12. [Checklist](#12-checklist)

---

## 0. El mapa completo

Un evento pasa por 4 etapas. Esta guía cubre las 4.

```
 1. GENERAR                 2. ENVIAR                    3. ALMACENAR          4. CONSUMIR
 ─────────────              ──────────────               ─────────────         ─────────────
 Navegador del visitante    juaniw.com/ingest/*          PostHog               Vos
                            (tu Worker de Cloudflare)
 click en [data-track]  ─┐                                                     • Insights (gráficos)
 scroll 25/50/75/100    ─┤                                                     • Funnels (embudos)
 sección visible        ─┼─► track() ─► posthog-js ─►  proxy  ─►  us.i.posthog.com ─► • SQL
 tiempo activo          ─┤     │                                               • Dashboard mensual
 pageview               ─┘     │                                               • Session replay
                               └─ ¿prod? ¿no soy yo? ¿no es bot?
                                  si no → no se envía nada
```

**Por qué esta separación importa:** si cambiás de herramienta (por ejemplo PostHog → Umami), solo cambia la etapa 2/3. Tu HTML (`data-track`) y la lógica de cuándo disparar eventos quedan igual.

---

## 1. Conceptos que vas a necesitar

| Concepto | Qué es | En tu portfolio |
|---|---|---|
| **Evento** | Un hecho con nombre + propiedades + timestamp | `cv_click { location: "hero" }` |
| **Propiedad** | Dato de contexto del evento | `location`, `project`, `percent` |
| **Propiedades automáticas** | Las que PostHog agrega solo a cada evento | URL, path, referrer, navegador, dispositivo, país, **UTMs** |
| **Super property** | Propiedad que *vos* registrás una vez y se agrega a **todos** los eventos | `lang: "es"` |
| **`distinct_id`** | ID anónimo que PostHog le asigna al visitante | Lo genera solo; nunca le pasás datos personales |
| **Sesión (`$session_id`)** | Agrupa los eventos de una visita | Es la unidad de la North Star: "visitas con conversión ÷ visitas" |
| **Persistencia** | Dónde guarda PostHog el `distinct_id` y la sesión | Usamos `sessionStorage` (ver decisiones) |
| **Autocapture** | PostHog captura *todos* los clicks solo | Lo **apagamos**: preferimos pocos eventos con nombres claros |
| **Action** (PostHog) | Agrupar varios eventos bajo un nombre | "Conversión de contacto" = cv_click OR email_click OR … |
| **Insight** | Un gráfico/consulta guardado | "Tasa de conversión por canal" |
| **Funnel** | Insight de pasos secuenciales | pageview → scroll 50% → project_click → conversión |
| **Breakdown** | Separar una métrica por una propiedad | Conversiones *por* `utm_source` |
| **HogQL / SQL** | SQL sobre tus eventos en PostHog | Para las métricas que los gráficos no resuelven |
| **Proxy (reverse proxy)** | Mandar los eventos a tu propio dominio y que tu servidor los reenvíe | Evita que los adblockers bloqueen el tracking |

---

## 2. Decisiones de diseño

| Decisión | Elegido | Por qué |
|---|---|---|
| Herramienta | **PostHog** (plan gratuito) | Eventos + funnels + breakdown por UTM + SQL + session replay |
| Cómo se carga | `posthog-js` por **npm** + `import()` dinámico | Si el tracking está deshabilitado (dev, yo, bot), **ni se descarga** la librería |
| Autocapture | **Apagado** | Datos limpios, solo los eventos del tracking plan |
| Pageviews | **Manuales** (`$pageview` desde nuestro código) | Funciona igual con o sin View Transitions de Astro |
| Page leave | **Activado** (`$pageleave`) | Lo necesita la pestaña Web analytics de PostHog para calcular duración y rebote |
| Web Vitals | **Activados** | PostHog reemplaza a Cloudflare Web Analytics también para velocidad |
| Persistencia | **`sessionStorage`** | Sin cookies. La sesión vive mientras la pestaña está abierta (así funcionan los funnels entre páginas) y no rastrea al visitante entre días distintos. Para un portfolio es suficiente y más respetuoso |
| Personas | `person_profiles: 'identified_only'` | No identificamos a nadie, así que no se crean perfiles de persona (más barato y más privado) |
| Envío | **Proxy por tu Worker** (`juaniw.com/ingest`) | Muchos devs y recruiters de tech usan adblockers que bloquean `posthog.com`; con el proxy los requests van a tu propio dominio |
| Filtros antes de enviar | Hostname de prod + `notrack` + `navigator.webdriver` + gate de interacción | Calidad del dato (handoff sección 9) |
| Clicks que navegan | Envío con `sendBeacon` | Si no, el evento se pierde cuando el navegador cambia de página |

> **Sobre `sessionStorage`:** la contra es que la misma persona, si vuelve otro día, cuenta como visitante nuevo. Para tus métricas (que son *por visita*) no importa. Si algún día querés medir "visitantes que vuelven", cambiás a `localStorage` y evaluás si necesitás aviso de consentimiento (sobre todo para visitantes de la UE).

---

## Paso 1: Crear y configurar el proyecto en PostHog

1. Creá una cuenta en PostHog y un proyecto `juaniw.com`.
2. **Región:** elegí **US** o **EU** al crear la cuenta. Afecta a los hosts:

   | Región | Ingesta | Assets | UI |
   |---|---|---|---|
   | US | `us.i.posthog.com` | `us-assets.i.posthog.com` | `https://us.posthog.com` |
   | EU | `eu.i.posthog.com` | `eu-assets.i.posthog.com` | `https://eu.posthog.com` |

   El resto de la guía usa **US**. Si elegiste EU, reemplazá `us` por `eu` en todos lados.
3. **Project API key:** Settings → Project → copiá la key (`phc_...`). **Es pública**: va en el JS del sitio y está pensada para eso. No la confundas con una *personal API key*, que es secreta y no la vas a necesitar.
4. **Settings del proyecto:**
   - **Timezone:** la tuya (si no, los gráficos por día se corren).
   - **Authorized URLs / domains:** `https://juaniw.com` (para el toolbar y replay).
   - **Session replay:** activar *Record user sessions*. Verificá que **mask all inputs** esté activado.
   - **Autocapture:** desactivado (igual lo apagamos en código).
   - **Web vitals:** activar la captura de Web Vitals (en Settings, sección de Web analytics / autocapture; el nombre exacto puede variar según la versión).
   - **Filter out internal and test users:** agregá un filtro *Host* `is not` `localhost` como red de seguridad. El filtro principal es el del código.
5. Variables de entorno. Son **build-time**: Astro las incluye en el JS al hacer el build:

```bash
# .env
PUBLIC_POSTHOG_KEY=phc_xxxxxxxxxxxxxxxxxxxxxxxx
PUBLIC_POSTHOG_HOST=/ingest
PUBLIC_POSTHOG_UI_HOST=https://us.posthog.com
```

Cargá las mismas variables en Workers Builds (Settings → Build → Variables) o en tu CI.

---

## Paso 2: Proxy `/ingest` en tu Worker (anti-adblock)

**Qué hace:** el navegador manda los eventos a `juaniw.com/ingest/...`. Tu Worker los reenvía a PostHog. Para el adblocker es un request a tu propio dominio.

### 2.1 Agregar al Worker

> **¿Todavía no hiciste el Worker de `/cv`?** No hace falta para empezar con PostHog. Usá la **versión mínima** (2.1.b) y después, cuando implementes `/cv`, pasás a la versión completa (2.1.a).

**2.1.a Versión completa** (si ya tenés `worker/index.ts` con `/cv`, de la guía de Cloudflare): agregá la función y el `if` **antes** del fallback a assets:

```ts
// worker/index.ts
import { buildDataPoint, isOwner, serveCv } from '../src/lib/cv-tracking';

interface Env {
  CV_EVENTS: AnalyticsEngineDataset;
  ASSETS: Fetcher;
}

const PROXY_PREFIX = '/ingest';
const PH_API_HOST = 'us.i.posthog.com';
const PH_ASSET_HOST = 'us-assets.i.posthog.com';

async function proxyPostHog(request: Request, url: URL): Promise<Response> {
  const path = url.pathname.slice(PROXY_PREFIX.length) || '/';
  const upstreamHost = path.startsWith('/static/') ? PH_ASSET_HOST : PH_API_HOST;
  const upstream = new URL(`https://${upstreamHost}${path}${url.search}`);

  const headers = new Headers(request.headers);
  headers.delete('cookie'); // no reenviar cookies de tu dominio (ej. notrack) a terceros
  headers.set('host', upstreamHost);
  // Para que PostHog geolocalice por la IP del visitante y no por la de Cloudflare
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) headers.set('X-Forwarded-For', ip);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  return fetch(upstream.toString(), {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'follow',
  });
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === PROXY_PREFIX || url.pathname.startsWith(`${PROXY_PREFIX}/`)) {
      return proxyPostHog(request, url);
    }

    if (url.pathname === '/cv' && request.method === 'GET') {
      if (!isOwner(request)) env.CV_EVENTS.writeDataPoint(buildDataPoint(request));
      return serveCv(request, env.ASSETS);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
```

**2.1.b Versión mínima** (solo PostHog, sin `/cv` todavía):

```ts
// worker/index.ts
interface Env {
  ASSETS: Fetcher;
}

const PROXY_PREFIX = '/ingest';
const PH_API_HOST = 'us.i.posthog.com';
const PH_ASSET_HOST = 'us-assets.i.posthog.com';

// proxyPostHog(): idéntica a la de la versión completa (copiala de arriba)

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === PROXY_PREFIX || url.pathname.startsWith(`${PROXY_PREFIX}/`)) {
      return proxyPostHog(request, url);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
```

### 2.2 Configurar `wrangler.jsonc`

Agregá a tu configuración actual (sin borrar lo que ya tengas, como `routes` o `not_found_handling`):

```jsonc
// wrangler.jsonc
{
  "name": "mi-portfolio",            // ← el nombre actual de tu Worker
  "main": "worker/index.ts",         // ← NUEVO
  "compatibility_date": "2026-11-01",
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",             // ← NUEVO
    "run_worker_first": ["/ingest/*"] // ← NUEVO. Con /cv: ["/cv", "/ingest/*"]
  }
}
```

Probalo en local con `npm run build` y `npx wrangler dev`: el sitio tiene que funcionar igual que antes. El tipo `ExportedHandler` y los demás salen de `npx wrangler types`.

> **Tip:** algunas listas de adblock también bloquean rutas con nombres obvios como `/ingest` o `/analytics`. Si después ves que se bloquea, cambiale el nombre a algo neutro (por ejemplo `/r7x`) en `PROXY_PREFIX`, en `run_worker_first` y en `PUBLIC_POSTHOG_HOST`.

> **Costo:** cada evento es una invocación del Worker. Con el tráfico de un portfolio (algunos cientos o miles de eventos por mes) queda muy lejos del límite del plan gratuito, pero verificá los límites actuales.

### 2.3 CSP

Con el proxy, PostHog usa tu propio dominio, así que `connect-src 'self'` y `script-src 'self'` alcanzan. Si **no** usás proxy, agregá `https://us.i.posthog.com` y `https://us-assets.i.posthog.com` a `connect-src` y `script-src` en `public/_headers`.

---

## Paso 3: El módulo de analytics en Astro

### 3.1 Instalar

```bash
npm install posthog-js
```

### 3.2 Estructura de archivos

```
src/
├── lib/
│   └── analytics/
│       ├── config.ts      ← hosts, lista de conversiones, umbrales
│       ├── index.ts       ← init, track(), filtros (prod / notrack / bot)
│       └── autotrack.ts   ← clicks [data-track], scroll, secciones, tiempo, pageview
├── components/
│   └── Analytics.astro    ← arranca todo (se incluye 1 vez en el layout)
└── layouts/
    └── BaseLayout.astro   ← <Analytics /> + snippet de Cloudflare
```

> **Regla de oro:** **ningún otro archivo** importa `posthog-js`. Todo el sitio usa `track()` de `src/lib/analytics`. Si mañana cambiás de herramienta, solo tocás `index.ts`.

### 3.3 `config.ts`

```ts
// src/lib/analytics/config.ts
export const PROD_HOSTS = ['juaniw.com', 'www.juaniw.com'];

/** Eventos que cuentan para la North Star (handoff §2.2). cv_download es server-side, no está acá. */
export const CONVERSION_EVENTS = [
  'cv_click',
  'email_click',
  'email_copy',
  'linkedin_click',
  'contact_form_submit',
] as const;

/** Conversiones secundarias: se trackean pero no entran en la North Star. */
export const SECONDARY_CONVERSION_EVENTS = ['github_click'] as const;

export const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const;
```

### 3.4 `index.ts`: init, filtros y `track()`

```ts
// src/lib/analytics/index.ts
import type { PostHog } from 'posthog-js';
import { PROD_HOSTS } from './config';

export type EventProps = Record<string, string | number | boolean | null | undefined>;
type QueuedEvent = { name: string; props: EventProps; beacon: boolean };

let state: 'pending' | 'on' | 'off' = 'pending';
let ph: PostHog | null = null;
let queue: QueuedEvent[] = [];

/** ¿Hay que trackear esta visita? Producción, no soy yo, no es un navegador automatizado. */
export function isTrackingEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (!PROD_HOSTS.includes(location.hostname)) return false;
  if (navigator.webdriver) return false; // Puppeteer/Playwright/Selenium
  try {
    if (localStorage.getItem('notrack') === '1') return false; // página /notrack
  } catch {
    /* storage bloqueado: seguimos */
  }
  return true;
}

export async function initAnalytics(): Promise<void> {
  const key = import.meta.env.PUBLIC_POSTHOG_KEY;
  if (!isTrackingEnabled() || !key) {
    state = 'off';
    queue = [];
    return;
  }

  // Import dinámico: si el tracking está apagado, la librería ni se descarga
  const { default: posthog } = await import('posthog-js');

  posthog.init(key, {
    api_host: import.meta.env.PUBLIC_POSTHOG_HOST ?? '/ingest',
    ui_host: import.meta.env.PUBLIC_POSTHOG_UI_HOST ?? 'https://us.posthog.com',
    persistence: 'sessionStorage',
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: false, // los mandamos nosotros (autotrack.ts)
    capture_pageleave: true, // duración y rebote en la pestaña Web analytics
    capture_performance: { web_vitals: true }, // LCP, INP, CLS
    session_recording: { maskAllInputs: true },
  });

  // Super properties: se agregan a TODOS los eventos
  posthog.register({ lang: document.documentElement.lang || 'unknown' });

  ph = posthog;
  state = 'on';
  for (const e of queue) send(e);
  queue = [];
}

function send({ name, props, beacon }: QueuedEvent) {
  ph?.capture(name, props, beacon ? { transport: 'sendBeacon' } : undefined);
}

/**
 * Única forma de mandar un evento desde el sitio.
 * @param beacon true si el evento ocurre justo antes de salir de la página (clicks en links, cierre de pestaña)
 */
export function track(name: string, props: EventProps = {}, { beacon = false } = {}): void {
  const event = { name, props, beacon };
  if (state === 'on') send(event);
  else if (state === 'pending') queue.push(event); // llegó antes de que termine el init
  // state === 'off' → se descarta
}
```

> **Tipos de `import.meta.env`:** declarás `PUBLIC_POSTHOG_KEY`, `PUBLIC_POSTHOG_HOST` y `PUBLIC_POSTHOG_UI_HOST` en `src/env.d.ts` (interfaz `ImportMetaEnv`) para tener autocompletado.

### 3.5 `autotrack.ts`: clicks, pageview, scroll, secciones y tiempo

```ts
// src/lib/analytics/autotrack.ts
import { track } from './index';
import { SCROLL_THRESHOLDS } from './config';

// ───────────────────────── Interacción ─────────────────────────
// Los eventos de engagement solo se mandan después de una interacción real.
// Filtra bots que ejecutan JS pero no "usan" la página.
let interacted = false;
const onInteractCallbacks = new Set<() => void>();

function markInteraction() {
  if (interacted) return;
  interacted = true;
  onInteractCallbacks.forEach((cb) => cb());
}

// ───────────────────────── Clicks ─────────────────────────
const toSnake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

function onClick(e: MouseEvent) {
  const target = e.target as Element | null;

  // 1. Elementos marcados explícitamente: data-track="cv_click" data-location="hero" ...
  const el = target?.closest<HTMLElement>('[data-track]');
  if (el?.dataset.track) {
    const props: Record<string, string> = {};
    for (const [k, v] of Object.entries(el.dataset)) {
      if (k !== 'track' && v) props[toSnake(k)] = v; // data-project-slug → project_slug
    }
    track(el.dataset.track, props, { beacon: true });
    return;
  }

  // 2. Red de seguridad para links sin data-track
  const a = target?.closest<HTMLAnchorElement>('a[href]');
  if (!a) return;
  if (a.protocol === 'mailto:') {
    track('email_click', { location: 'untagged' }, { beacon: true });
  } else if (a.host && a.host !== location.host) {
    track('outbound_click', { domain: a.hostname }, { beacon: true });
  }
}

let globalsReady = false;
export function setupGlobalListeners(): void {
  if (globalsReady) return;
  globalsReady = true;
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const) {
    addEventListener(ev, markInteraction, { passive: true, capture: true });
  }
  document.addEventListener('click', onClick, { capture: true });
}

// ───────────────────────── Por página ─────────────────────────
let currentUrl: string | null = null;
let teardown: (() => void) | null = null;

export function teardownCurrentPage(): void {
  teardown?.();
  teardown = null;
  currentUrl = null;
}

export function setupPage(): void {
  if (currentUrl === location.href && teardown) return; // ya inicializada (evita doble pageview)
  teardownCurrentPage();
  currentUrl = location.href;

  track('$pageview');

  const cleanups: Array<() => void> = [];

  // ── Scroll depth: 25/50/75/100, una vez por página ──
  const sentDepths = new Set<number>();
  let ticking = false;
  const checkScroll = () => {
    ticking = false;
    if (!interacted) return;
    const doc = document.documentElement;
    const pct = ((window.scrollY + window.innerHeight) / doc.scrollHeight) * 100;
    for (const t of SCROLL_THRESHOLDS) {
      if (pct >= t - 1 && !sentDepths.has(t)) {
        sentDepths.add(t);
        track('scroll_depth', { percent: t });
      }
    }
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(checkScroll);
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onInteractCallbacks.add(checkScroll); // páginas cortas: 100% sin scrollear
  cleanups.push(() => {
    removeEventListener('scroll', onScroll);
    onInteractCallbacks.delete(checkScroll);
  });

  // ── Secciones vistas: <section data-section="projects"> ──
  // Cuenta cuando la sección cruza la franja central de la pantalla (funciona con secciones más altas que la pantalla)
  const seenSections = new Set<string>();
  const pendingSections = new Set<string>();
  const sendSection = (name: string) => {
    if (seenSections.has(name)) return;
    seenSections.add(name);
    track('section_view', { section: name });
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const name = (entry.target as HTMLElement).dataset.section;
        if (!name) continue;
        if (entry.isIntersecting) {
          if (interacted) sendSection(name);
          else pendingSections.add(name);
        } else {
          pendingSections.delete(name);
        }
      }
    },
    { rootMargin: '-40% 0px -40% 0px' },
  );
  document.querySelectorAll<HTMLElement>('[data-section]').forEach((s) => io.observe(s));
  const flushPendingSections = () => pendingSections.forEach(sendSection);
  onInteractCallbacks.add(flushPendingSections);
  cleanups.push(() => {
    io.disconnect();
    onInteractCallbacks.delete(flushPendingSections);
  });

  // ── Tiempo activo: solo cuenta con la pestaña visible ──
  // Se manda un evento por cada "tramo" visible (al ocultar la pestaña o al salir).
  // Para el total por visita se SUMAN los engaged_time de la sesión.
  let visibleSince: number | null = document.visibilityState === 'visible' ? performance.now() : null;
  const flushTime = () => {
    if (visibleSince === null) return;
    const seconds = Math.round((performance.now() - visibleSince) / 1000);
    visibleSince = null;
    if (interacted && seconds > 0) track('engaged_time', { seconds }, { beacon: true });
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flushTime();
    else visibleSince = performance.now();
  };
  document.addEventListener('visibilitychange', onVisibility);
  cleanups.push(() => {
    flushTime(); // navegación con View Transitions
    document.removeEventListener('visibilitychange', onVisibility);
  });

  teardown = () => cleanups.forEach((c) => c());
}
```

### 3.6 `Analytics.astro`: el arranque

```astro
---
// src/components/Analytics.astro
---
<script>
  import { initAnalytics, isTrackingEnabled } from '../lib/analytics';
  import { setupGlobalListeners, setupPage, teardownCurrentPage } from '../lib/analytics/autotrack';

  if (isTrackingEnabled()) {
    setupGlobalListeners();
    setupPage(); // página inicial

    // Solo si usás View Transitions (<ClientRouter />): la "página" cambia sin recargar
    document.addEventListener('astro:before-swap', teardownCurrentPage);
    document.addEventListener('astro:page-load', setupPage);

    initAnalytics(); // los eventos de arriba quedan en cola hasta que termine
  }
</script>
```

> **Por qué `<script>` sin `is:inline`:** Astro lo procesa como módulo (TypeScript, imports, bundle) y lo ejecuta **una sola vez**, incluso con View Transitions. Es lo que queremos para listeners globales. Si no usás `<ClientRouter />`, los eventos `astro:*` nunca se disparan y no pasa nada.

### 3.7 Incluirlo en el layout

```astro
---
// src/layouts/BaseLayout.astro
import Analytics from '../components/Analytics.astro';
---
<html lang="es">
  <head>...</head>
  <body>
    <slot />
    <Analytics />
  </body>
</html>
```

---

## Paso 4: Marcar el HTML con `data-track`

La regla es que **todo `data-*` del elemento (menos `data-track`) se convierte en propiedad del evento**, en snake_case: `data-location="hero"` → `location: "hero"`.

### 4.1 Conversiones

```astro
<!-- Hero -->
<a href="/cv" data-track="cv_click" data-location="hero" data-format="pdf">Ver CV</a>
<a href="mailto:hola@juaniw.com" data-track="email_click" data-location="hero">Escribime</a>

<!-- Navbar / footer: mismo evento, distinta location -->
<a href="/cv" data-track="cv_click" data-location="navbar" data-format="pdf">CV</a>
<a href="https://www.linkedin.com/in/..." data-track="linkedin_click" data-location="footer">LinkedIn</a>
<a href="https://github.com/..." data-track="github_click" data-location="footer">GitHub</a>
```

### 4.2 Copiar mail

El botón hace su propia lógica de copiado; el listener global se encarga del tracking solo:

```astro
<button type="button" data-track="email_copy" data-location="contact_section" data-copy="hola@juaniw.com">
  Copiar mail
</button>

<script>
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => navigator.clipboard.writeText(btn.dataset.copy!));
  });
</script>
```

> ⚠️ Ojo: con la regla de "todo `data-*` es propiedad", `data-copy` también viaja como `copy: "hola@juaniw.com"`. Es tu propio mail público, así que no es un problema de privacidad, pero si preferís evitarlo, excluí `copy` en `onClick` o usá otro mecanismo para el valor.

### 4.3 Proyectos

```astro
---
// src/components/ProjectCard.astro
const { slug, title, demoUrl, repoUrl } = Astro.props;
---
<article>
  <a href={`/projects/${slug}`} data-track="project_click" data-project={slug} data-target="detail">{title}</a>
  {demoUrl && <a href={demoUrl} data-track="project_click" data-project={slug} data-target="demo">Demo</a>}
  {repoUrl && <a href={repoUrl} data-track="project_click" data-project={slug} data-target="repo">Código</a>}
</article>
```

### 4.4 Secciones

```astro
<section id="about" data-section="about">…</section>
<section id="projects" data-section="projects">…</section>
<section id="experience" data-section="experience">…</section>
<section id="contact" data-section="contact">…</section>
```

### 4.5 Formulario de contacto (si lo tenés)

Se trackea **solo cuando el envío fue exitoso**, desde tu código:

```ts
import { track } from '../lib/analytics';

const res = await fetch('/api/contact', { method: 'POST', body: formData });
if (res.ok) track('contact_form_submit', { location: 'contact_section' });
```

> **Nunca** mandes el contenido del formulario (nombre, mail, mensaje) como propiedad.

### 4.6 Resumen del contrato (ver handoff §6)

| Evento | Dónde se genera | Propiedades |
|---|---|---|
| `$pageview` | `setupPage()` | automáticas + `lang` |
| `cv_click` | `data-track` | `location`, `format` |
| `email_click` | `data-track` (o fallback de `mailto:`) | `location` |
| `email_copy` | `data-track` | `location` |
| `linkedin_click` / `github_click` | `data-track` | `location` |
| `contact_form_submit` | `track()` manual | `location` |
| `project_click` | `data-track` | `project`, `target` |
| `section_view` | IntersectionObserver | `section` |
| `scroll_depth` | scroll | `percent` |
| `engaged_time` | visibilitychange | `seconds` (se suman por sesión) |
| `outbound_click` | fallback de links externos | `domain`, `label` |
| `guestbook_sign` | `guestbook:signed` DOM event from the form, only after a signature is saved | none |
| `guestbook_link_click` | `data-track` on a signer's website link | none |
| `guestbook_removal_click` | `data-track` on the "remove my signature" mail link | none |
| `cv_download` | **Worker `/cv`** (no PostHog) | ver guía de Cloudflare |

**Guestbook events.** None of the three carries anything a signer wrote: no name, note, country or website. Only the properties every event has go with them, such as the page's address, which can include the chosen filter (`?country=es`). The form and the list have the `ph-no-capture` class, so session replay leaves them out. Do not add `data-*` attributes to the tagged links: each one would be sent as a property.

---

## Paso 5: Verificar que los eventos llegan

1. Deployá.
2. Abrí `https://juaniw.com/?utm_source=test&utm_medium=manual` en una **ventana de incógnito** (ahí no aplica tu `notrack`).
3. DevTools → Network → filtrá `ingest`:
   - Tiene que haber requests a `juaniw.com/ingest/...` con status 200.
   - **No** debería haber requests a `posthog.com` directo.
4. PostHog → **Activity** (live events). En menos de un minuto tienen que aparecer:
   - `$pageview` con `utm_source = test`
   - al scrollear: `scroll_depth`, `section_view`
   - al hacer click en el CV: `cv_click` con `location`
   - al cambiar de pestaña: `engaged_time`
5. Revisá que el **país** del evento sea el tuyo (si dice US, o el país del datacenter de Cloudflare, el header `X-Forwarded-For` del proxy no está funcionando).
6. Abrí el sitio en tu navegador normal (con `notrack` activo): **no** tiene que aparecer nada nuevo en Activity, y en Network no tiene que haber requests a `/ingest`.
7. Abrí `localhost` y un preview `*.workers.dev`: tampoco tiene que llegar nada.

> Después, en todos los insights, filtrá `utm_source != test` o borrá esos eventos de prueba.

---

## Paso 6: Consumir: Actions, Insights, SQL y Dashboard

### 6.0 La pestaña Web analytics (tráfico, sin configurar nada)

PostHog → **Web analytics**. Con `$pageview` + `$pageleave` ya tenés, sin crear nada:

- Visitantes, pageviews, sesiones, duración de sesión, bounce rate
- **Channels** (orgánico, social, directo, referral…), **referring domains** y **UTM source / medium / campaign**
- **Paths** y **entry paths** (por dónde entran)
- Dispositivo, navegador, SO, país
- **Web vitals** (si los activaste)

Esto reemplaza a Cloudflare Web Analytics como vista de tráfico. Usá el filtro de fecha "últimos 30 días" y la comparación con el período anterior.

> Los insights de abajo son para lo que la pestaña Web analytics **no** responde: conversiones, embudos y conversión por canal.

### 6.1 Crear la Action "Conversión de contacto"

PostHog → **Data management** → **Actions** → **New action**:

- **Nombre:** `Conversión de contacto`
- **Match groups** (uno por evento, unidos con OR): `cv_click`, `email_click`, `email_copy`, `linkedin_click`, `contact_form_submit`

A partir de ahí, en cualquier insight usás "Conversión de contacto" como si fuera un único evento. Si mañana agregás una conversión nueva, la sumás a la Action y todos los gráficos se actualizan.

### 6.2 Insights (crear y guardar cada uno)

PostHog → **Product analytics** → **New insight**. Rango: **últimos 30 días**, con **compare to previous period** activado.

| # | Nombre | Tipo | Configuración | Pregunta que responde |
|---|---|---|---|---|
| 1 | ⭐ **Tasa de conversión** | Trends + **formula** | Serie A: `$pageview`, *Unique sessions*. Serie B: Action `Conversión de contacto`, *Unique sessions*. Fórmula: `B / A * 100`. Visualización: número | La North Star |
| 2 | **Conversión por canal** | Trends + formula | Igual que #1 + **breakdown** por *Session property → Entry UTM source* (o *Entry referring domain*). Tabla | ¿Qué canal trae gente que actúa? |
| 3 | **Conversiones por tipo** | Trends | Series: `cv_click`, `email_click`, `email_copy`, `linkedin_click`, `contact_form_submit` (Total count). Semanal | ¿Cómo prefieren contactarme? |
| 4 | **Embudo principal** | Funnel | Pasos: `$pageview` → `scroll_depth` (percent ≥ 50) → `project_click` → Action `Conversión de contacto`. Conversion window: 1 hora | ¿Dónde se cae la gente? |
| 5 | **Proyectos más clickeados** | Trends | `project_click`, breakdown `project`. Barras | ¿Cuál es mi mejor proyecto? |
| 6 | **Demo vs código** | Trends | `project_click`, breakdown `target` | ¿Miran demos o repos? |
| 7 | **CTA ganador** | Trends | Action `Conversión de contacto`, breakdown `location` | ¿Qué botón funciona: hero, navbar, footer? |
| 8 | **Secciones vistas** | Trends | `section_view`, *Unique sessions*, breakdown `section` | ¿Llegan a proyectos? ¿A contacto? |
| 9 | **Profundidad de scroll** | Trends | `scroll_depth`, *Unique sessions*, breakdown `percent` | ¿Hasta dónde bajan? |
| 10 | **Clicks externos inesperados** | Trends | `outbound_click`, breakdown `domain` (o `label` para ver qué link) | ¿Hacen click en algo que no esperaba? |

> Si en tu versión de PostHog el breakdown por "Entry UTM source" no aparece en Trends con fórmula, usá la consulta SQL de 6.3, que resuelve lo mismo.

### 6.3 Consultas SQL (las que los gráficos no resuelven bien)

PostHog → **SQL editor** (o New insight → SQL). Guardá cada una como insight.

**A. North Star + tasa de engagement + tiempo, en una tabla** (handoff §2.2 y §6.5):

```sql
SELECT
    count() AS visitas,
    countIf(engaged) AS visitas_comprometidas,
    round(visitas_comprometidas / visitas * 100, 1) AS engagement_pct,
    countIf(converted) AS visitas_con_conversion,
    round(visitas_con_conversion / visitas * 100, 1) AS conversion_pct,
    round(avg(secs), 0) AS tiempo_activo_promedio_s
FROM (
    SELECT
        $session_id AS sid,
        max(event IN ('cv_click', 'email_click', 'email_copy', 'linkedin_click', 'contact_form_submit')) AS converted,
        sumIf(toFloat(properties.seconds), event = 'engaged_time') AS secs,
        max(event = 'scroll_depth' AND toFloat(properties.percent) >= 50) AS scrolled,
        max(event = 'project_click') AS clicked_project,
        (secs >= 30 OR scrolled OR clicked_project OR converted) AS engaged
    FROM events
    WHERE timestamp > now() - INTERVAL 30 DAY
      AND $session_id IS NOT NULL AND $session_id != ''
    GROUP BY sid
    HAVING countIf(event = '$pageview') > 0
)
```

**B. Conversión por canal de entrada** (UTM si existe, si no el referrer):

```sql
SELECT
    canal,
    count() AS visitas,
    countIf(converted) AS con_conversion,
    round(con_conversion / visitas * 100, 1) AS conversion_pct
FROM (
    SELECT
        $session_id AS sid,
        argMin(
            coalesce(
                nullIf(toString(properties.utm_source), ''),
                nullIf(toString(properties.$referring_domain), '$direct'),
                '(direct)'
            ),
            timestamp
        ) AS canal,
        max(event IN ('cv_click', 'email_click', 'email_copy', 'linkedin_click', 'contact_form_submit')) AS converted
    FROM events
    WHERE timestamp > now() - INTERVAL 30 DAY
      AND $session_id IS NOT NULL AND $session_id != ''
    GROUP BY sid
)
WHERE canal != 'test'
GROUP BY canal
ORDER BY visitas DESC
```

> `argMin(x, timestamp)` = "el valor de `x` en el **primer** evento de la sesión". Es decir, el canal por el que **entró**.

**C. ¿Alguien de una empresa a la que me postulé abrió el portfolio?**

```sql
SELECT
    toString(properties.utm_campaign) AS campaign,
    count(DISTINCT $session_id) AS visitas,
    min(timestamp) AS primera,
    max(timestamp) AS ultima
FROM events
WHERE event = '$pageview'
  AND properties.utm_source = 'postulacion'
  AND timestamp > now() - INTERVAL 90 DAY
GROUP BY campaign
ORDER BY ultima DESC
```

Combinalo con el reporte de `/cv` de la guía de Cloudflare (que también tiene `utm_campaign`) para ver si además abrieron el CV.

### 6.4 Dashboard "Portfolio: revisión mensual"

PostHog → **Dashboards** → **New dashboard** → agregá, en este orden:

1. ⭐ Tasa de conversión (#1)
2. SQL A (North Star + engagement + tiempo)
3. SQL B / Conversión por canal (#2)
4. Embudo principal (#4)
5. Conversiones por tipo (#3)
6. CTA ganador (#7)
7. Proyectos más clickeados (#5)
8. Secciones vistas (#8) y profundidad de scroll (#9)
9. SQL C (postulaciones)

Filtro del dashboard: últimos 30 días. **Fijalo** (pin) en el sidebar.

### 6.5 Cómo leer los números con poco tráfico

- Un portfolio tiene pocas visitas: **un recruiter muy activo puede mover los porcentajes**. Mirá siempre el número absoluto al lado del %.
- Compará **mes contra mes**, no día contra día.
- Antes de concluir algo, mirá 3 a 5 replays (Paso 7) que respalden la hipótesis.
- Las reglas de decisión ("si X, hago Y") están en el handoff, §11.2.

---

## Paso 7: Session replay

**Qué es:** una reconstrucción de la visita: movimientos, scroll y clicks. No es un video de la pantalla: reconstruye el DOM, y los inputs se ven enmascarados.

**Cómo usarlo** (PostHog → **Session replay**), con filtros guardados:

| Filtro guardado | Configuración | Para qué |
|---|---|---|
| **Convirtieron** | Sesiones con Action `Conversión de contacto` | ¿Qué camino hicieron los que me contactaron? |
| **Se interesaron pero no convirtieron** | Con `project_click` **y sin** `Conversión de contacto`, duración > 30 s | ¿Qué les faltó? ¿Buscaron el contacto y no lo encontraron? |
| **Se fueron rápido** | Duración < 10 s | ¿Qué vieron primero? ¿Cargó mal? |
| **Mobile** | Device type = Mobile | ¿La experiencia mobile funciona? |

Mientras mirás, prestá atención a esto:
- **Clicks en cosas que no son clickeables** (en PostHog: "dead clicks"): la gente espera que algo sea un link.
- **Rage clicks:** varios clicks seguidos en el mismo lugar. Algo no responde.
- **Scroll de ida y vuelta:** están buscando algo (¿el contacto?).

Retención de grabaciones en el plan gratuito: limitada (verificá cuánto en tu plan). Si una grabación es reveladora, anotá lo que viste en el changelog de experimentos.

---

## 10. La revisión mensual: juntar las fuentes

La tabla del handoff (§11.1), con la fuente concreta de cada dato:

| Métrica | Fuente | Dónde exactamente |
|---|---|---|
| Visitas humanas | PostHog | **Web analytics** → Visitors / Sessions |
| Canales, páginas de entrada, países, dispositivos | PostHog | **Web analytics** → paneles de Channels, UTM, Paths, Devices, Geography |
| % bots (estimado) | Cloudflare | HTTP Traffic (todo) vs sesiones de PostHog (humanos) |
| Tasa de engagement | PostHog | SQL A → `engagement_pct` |
| ⭐ Tasa de conversión | PostHog | Insight #1 / SQL A → `conversion_pct` |
| Conversiones por tipo | PostHog | Insight #3 |
| Descargas de CV (sin bots) | Analytics Engine | `./scripts/cv-report.sh 30` |
| Top canales por conversión | PostHog | SQL B |
| Proyecto más clickeado | PostHog | Insight #5 |
| LCP p75 | PostHog | **Web analytics** → Web vitals (respaldo: Cloudflare Web Analytics) |
| Contactos reales | Planilla manual | Handoff §2.3 |

> **Cloudflare Web Analytics queda en modo automático, como respaldo.** Sirve para tener el historial previo a PostHog y para contrastar: si PostHog muestra mucho menos que Cloudflare, algo está roto (bloqueo, bug, filtros). No van a coincidir exactamente porque miden distinto (y Cloudflare incluye tus propias visitas). **No mezcles numeradores de una herramienta con denominadores de la otra.**

---

## 11. Troubleshooting

| Síntoma | Causa probable | Solución |
|---|---|---|
| No llega nada a PostHog | `PUBLIC_POSTHOG_KEY` no estaba en el **build**; hostname distinto de `PROD_HOSTS`; tenés `notrack` activo | Revisar las variables de Workers Builds; probar en incógnito; `console.log(isTrackingEnabled())` temporal |
| Requests a `/ingest` devuelven 404 o el HTML de tu sitio | Falta `"/ingest/*"` en `run_worker_first` | Agregarlo y redeployar |
| Requests a `/ingest` devuelven 401/403 | Host o región equivocados (US vs EU) | Verificar `PH_API_HOST` contra la región del proyecto |
| Todos los eventos dicen país US (o el del datacenter) | Falta `X-Forwarded-For` en el proxy | Revisar `proxyPostHog` |
| `$pageview` doble | `capture_pageview` quedó en `true`, o `setupPage` se llama dos veces sin el chequeo de URL | Revisar el init y `setupPage` |
| Clicks en links no aparecen | El navegador navega antes de enviar | Confirmar `{ beacon: true }` en `onClick` |
| Funnel con 0% en pasos entre páginas | Persistencia `memory` (se reinicia en cada carga) | Usar `sessionStorage` |
| `section_view` nunca aparece | Faltan los atributos `data-section`, o no hubo interacción | Agregar los atributos; scrollear o hacer click en la prueba |
| `scroll_depth` 100% nunca aparece en páginas largas | Footer con `margin` o elementos `fixed` que cambian el `scrollHeight` | El umbral tiene 1% de tolerancia; si falla, bajar el último umbral a 95 |
| Session replay vacío | Replay desactivado en el proyecto, o dominio no autorizado | Settings → Session replay + Authorized URLs |
| Adblock bloquea `/ingest` | La lista bloquea el nombre de la ruta | Renombrar el prefijo (Paso 2.2) |

---

## 12. Checklist

### PostHog
- [ ] Proyecto creado, región anotada (US/EU)
- [ ] Project API key en `PUBLIC_POSTHOG_KEY` (`.env` + Workers Builds/CI)
- [ ] `PUBLIC_POSTHOG_HOST=/ingest` y `PUBLIC_POSTHOG_UI_HOST`
- [ ] Timezone, Authorized URLs, Session replay con inputs enmascarados, autocapture off, Web vitals on
- [ ] Página `/notrack` (guía de Cloudflare, Paso 5) activada en mis navegadores

### Worker
- [ ] `proxyPostHog` en `worker/index.ts`, con hosts de tu región
- [ ] `run_worker_first: ["/cv", "/ingest/*"]`
- [ ] CSP actualizada si no usás proxy

### Astro
- [ ] `npm install posthog-js`
- [ ] `src/lib/analytics/config.ts`, `index.ts`, `autotrack.ts`
- [ ] `src/components/Analytics.astro` incluido en `BaseLayout`
- [ ] `data-track` + `data-location` en: CV (todas las ubicaciones), mail, copiar mail, LinkedIn, GitHub
- [ ] `data-track="project_click"` + `data-project` + `data-target` en cada proyecto
- [ ] `data-section` en cada sección
- [ ] `track('contact_form_submit')` si hay formulario
- [ ] Tipos de `import.meta.env` en `src/env.d.ts`

### Verificación
- [ ] En incógnito con `?utm_source=test`: los eventos llegan a Activity con UTM y país correctos
- [ ] Network: solo requests a `juaniw.com/ingest`, ninguno a `posthog.com`
- [ ] Pestaña **Web analytics** de PostHog muestra visitantes, canales, UTMs y paths
- [ ] Short links: entrar por `juaniw.com/li` (en incógnito) muestra `utm_source = linkedin` en el `$pageview`
- [ ] Con `notrack`, en localhost y en `*.workers.dev`: no llega nada

### Consumo
- [ ] Action "Conversión de contacto"
- [ ] Insights #1 a #10 guardados
- [ ] SQL A, B y C guardadas
- [ ] Dashboard "Portfolio: revisión mensual" fijado
- [ ] Filtros de session replay guardados
- [ ] Revisión mensual agendada en el calendario
