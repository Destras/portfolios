---
title: Por qué construí una feature en una UI que iba a desaparecer
listSummary: Cómo elegí dónde construir una feature en plena migración de UI.
summary: Necesitabamos implementar una feature entera cuanto antes, pero neustra UI estaba por desaparecer. Producto creaia que en un mes, el equipo de migracion por lo menos en cuatro. Decidi construir en la UI vieja , aunque despues hubiera que migrar todo. La beta salio al mes y medio y la UI nueva abrio sus puertas recien a los 6 meses. El costo fue un mes de migraciones sin features.
metaDescription: Cómo decidí construir una feature en una UI que iba a desaparecer, qué opciones comparé, qué resultado tuvo y qué haría distinto hoy.
publishedAt: 2026-12-22
---

## Contexto

La empresa estaba migrando todos los modulos a un nuevo monolito, con codigo re escrito, arquitectura propia otra forma de trabajar. Durante un tiempo convivieron dos interfaces: La "UI Vieja" donde aun vivian los clientes y la "UI Nueva" que aun estaba en cosntruccion. 

En medio de esa migracion nos toco desarrollar Configs, una funcionalidad para manejar configuraciones de LLMs

## Problema

Necesitabamos Configs para cerrar una brecha competitiva con la competencia, pero no sabiamos en que UI construirla. 

Si elegiamos la vieja y los usuarios se mudaban antes de que terminaramos, nadie iba a poder utilizar la feature hasta que migremos. Si elegiamos la nueva y se atrazaba ibamos a tener una feature sin usuarios. Y la fecha de release de la nueva UI no dependia de nosotros

## El diagnostico

La pregunta era quien iba a estar primero, si configs o la nueva UI con los clientes migrados. Al reunir contexto descubri que no habia una respesuta compartida. Producto creia que iba a estar en un mes y el equipo de la migracion por lo menos en cuatro.

Arme las opciones, con sus pros y sus contras y lo publique en un thread esperando mas opiniones. Al no tener una repesuta clara escale con mi manager, que tambien era el director, y confio en ni opinion tecnica. Entre el primer analisis y ese momento pasaron 3 dias.

## Las opciones

| | UI vieja y migrar después | UI nueva |
|---|---|---|
| **Llegada a los clientes** | Al terminar el desarrollo | Cuando otro equipo habilitara la UI |
| **Costo** | Construir y después migrar | Construir una sola vez |
| **Riesgo técnico** | Bajo: repo y herramientas conocidos | Alto: plataforma incompleta |
| **Qué podía salir mal** | Que los clientes se mudaran antes de que termináramos | Que la UI se atrasara y la feature quedara sin usuarios |

## La solucion

La primera version de Configs incluyo:
- Una entidad neuva para definir configuraciones de LLMs, que los clientes reciben a travez de un SDK
- Pavimentamos una arquitectura nueva para aplicar cambios a entidades desde la UI
- La posibilidad de aplicar cambios entre environments con un solo click, en vez de hacerlos a mano

Despues llego una migracion: 5 pantallas y 8 modales, con su logica de negocio y sus requerimientos en menos de un mes

## El resultado

La beta de Configs salió al mes y medio. La UI nueva tardó seis meses en abrir la suya y dos más en recibir a todos los clientes. Configs estuvo disponible unos cuatro meses y medio antes de que existiera la alternativa.

No tengo datos de uso, así que puedo afirmar que llegamos antes, pero no cuánto valor generó. Tampoco aprovechamos bien ese tiempo para aprender: a mí me llegaron solo comentarios positivos, y nunca leí el feedback que había recibido Producto.

## Límites y aprendizajes

**Encontrar al verdadero dueño.** A los tres meses aparecieron herramientas para inyectar la UI nueva en la vieja, algo que quizás habría cambiado mi decisión. Yo había consultado a quienes implementaban la UI nueva en nuestro módulo, pero no a los arquitectos de UI, los dueños de la migración. No sé si ya las tenían planeadas, porque nunca se lo pregunté. Hoy sería mi primera conversación.

**Comparar el costo de equivocarse.** Me concentré en qué estimación era más creíble. Hoy también preguntaría qué error sale más caro. Equivocarme con la UI vieja nos costaba trabajo a nosotros; equivocarme con la nueva dejaba a los clientes esperando.

**Definir cómo medir antes de lanzar.** Salir rápido sirve más si después podés saber qué pasó. Hoy acordaría de antemano qué dato de uso mirar y cómo me va a llegar el feedback.

**No subestimar una migración.** Me sorprendió cuánto trabajo requiere dejarla lista para producción: entender todos los casos de uso y probar que nada se haya roto.
