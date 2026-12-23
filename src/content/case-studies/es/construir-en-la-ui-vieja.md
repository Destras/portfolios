---
title: Por qué construí una feature en una UI que iba a desaparecer
listSummary: Cómo elegí dónde construir una feature en plena migración de UI.
summary: Necesitábamos implementar una feature entera cuanto antes, pero nuestra UI estaba por desaparecer. Producto creía que en un mes, el equipo de migración por lo menos en cuatro. Decidí construir en la UI vieja, aunque después hubiera que migrar todo. La beta salió al mes y medio y la UI nueva abrió sus puertas recién a los 6 meses. El costo fue un mes de migraciones sin features.
metaDescription: Cómo decidí construir una feature en una UI que iba a desaparecer, qué opciones comparé, qué resultado tuvo y qué haría distinto hoy.
publishedAt: 2026-12-22
---

## Contexto

La empresa estaba migrando todos los módulos a un nuevo monolito, con código reescrito, arquitectura propia y otra forma de trabajar. Durante un tiempo convivieron dos interfaces: la "UI Vieja", donde aún vivían los clientes, y la "UI Nueva", que aún estaba en construcción.

En medio de esa migración nos tocó desarrollar Configs, una funcionalidad para manejar configuraciones de LLMs.

## Problema

Necesitábamos Configs para cerrar una brecha con la competencia, pero no sabíamos en qué UI construirla.

Si elegíamos la vieja y los usuarios se mudaban antes de que termináramos, nadie iba a poder utilizar la feature hasta que migráramos. Si elegíamos la nueva y se atrasaba, íbamos a tener una feature sin usuarios. Y la fecha de release de la nueva UI no dependía de nosotros.

## El diagnóstico

La pregunta era quién iba a estar primero, si Configs o la nueva UI con los clientes migrados. Al reunir contexto descubrí que no había una respuesta compartida. Producto creía que iba a estar en un mes y el equipo de la migración por lo menos en cuatro.

Armé las opciones, con sus pros y sus contras, y lo publiqué en un thread esperando más opiniones. Al no tener una respuesta clara escalé con mi manager, que también era el director, y confió en mi opinión técnica. Entre el primer análisis y ese momento pasaron 3 días.

## Las opciones

| | UI vieja y migrar después | UI nueva |
|---|---|---|
| **Llegada a los clientes** | Al terminar el desarrollo | Cuando otro equipo habilitara la UI |
| **Costo** | Construir y después migrar | Construir una sola vez |
| **Riesgo técnico** | Bajo: repo y herramientas conocidos | Alto: plataforma incompleta |
| **Qué podía salir mal** | Que los clientes se mudaran antes de que termináramos | Que la UI se atrasara y la feature quedara sin usuarios |

## La solución

La primera versión de Configs incluyó:
- Una entidad nueva para definir configuraciones de LLMs, que los clientes reciben a través de un SDK
- Pavimentamos una arquitectura nueva para aplicar cambios a entidades desde la UI
- La posibilidad de aplicar cambios entre environments con un solo click, en vez de hacerlos a mano

Después llegó una migración: 5 pantallas y 8 modales, con su lógica de negocio y sus requerimientos en menos de un mes.

## El resultado

La beta de Configs salió al mes y medio. La UI nueva tardó seis meses en abrir la suya y dos más en recibir a todos los clientes. Configs estuvo disponible unos cuatro meses y medio antes de que existiera la alternativa.

No tengo datos de uso, así que puedo afirmar que llegamos antes, pero no cuánto valor generó. Tampoco aprovechamos bien ese tiempo para aprender: a mí me llegaron solo comentarios positivos, y nunca leí el feedback que había recibido Producto.

## Límites y aprendizajes

**Encontrar al verdadero dueño.** A los tres meses aparecieron herramientas para inyectar la UI nueva en la vieja, algo que quizás habría cambiado mi decisión. Yo había consultado a quienes implementaban la UI nueva en nuestro módulo, pero no a los arquitectos de UI, los dueños de la migración. No sé si ya las tenían planeadas, porque nunca se lo pregunté. Hoy sería mi primera conversación.

**Comparar el costo de equivocarse.** Me concentré en qué estimación era más creíble. Hoy también preguntaría qué error sale más caro. Equivocarme con la UI vieja nos costaba trabajo a nosotros; equivocarme con la nueva dejaba a los clientes esperando.

**Definir cómo medir antes de lanzar.** Salir rápido sirve más si después podés saber qué pasó. Hoy acordaría de antemano qué dato de uso mirar y cómo me va a llegar el feedback.

**No subestimar una migración.** Me sorprendió cuánto trabajo requiere dejarla lista para producción: entender todos los casos de uso y probar que nada se haya roto.
