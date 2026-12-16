---
paths:
  - "src/**/*.astro"
  - "src/**/*.tsx"
  - "src/**/*.jsx"
---

# Rule: no object or array literals in props or attributes

Never build an object or an array **inside** a prop or an attribute in the template. Build it before, assign it to a named `const`, and pass the variable.

**Why:** a literal in the markup hides a decision (which attributes, which values) inside the HTML. A named variable is easier to read and can later be moved to a function and tested on its own.

## What breaks the rule

Any object literal `{ … }` or array literal `[ … ]` in the expression of a prop or attribute, of a component or a native HTML element, **even when nested inside a call or a conditional**:

```astro
<!-- ❌ conditional spread of an object literal -->
<a href={item.href} {...(item.track ? { 'data-track': 'project_click', 'data-project': item.track.project } : {})}>

<!-- ❌ object literal as a prop -->
<SectionTitle link={{ href: localizedPath('projects', locale), label: t.home.work.allLink }} />

<!-- ❌ array literal as a prop -->
<DataTable headers={[c.table.layer, c.table.tech, c.table.why]} />

<!-- ❌ object literal nested in a call -->
<Layout title={detailTitle({ name: title, role: data.role[locale] })} />
```

## The fix

Declare a `const` with a name that says what it is, in the frontmatter. When the value depends on the item of a `.map()`, declare it at the top of the map callback, before the `return`.

```astro
---
const headers = [c.table.layer, c.table.tech, c.table.why];
const allWorkLink = { href: localizedPath('projects', locale), label: t.home.work.allLink };
---
<DataTable headers={headers} />
<SectionTitle link={allWorkLink} />

{items.map((item) => {
	const trackInfo = item.track ? { 'data-track': 'project_click', 'data-project': item.track.project } : {};
	return <a href={item.href} {...trackInfo}>…</a>;
})}
```

An inline literal takes its type from the prop it's passed to; a `const` doesn't. If the prop expects a tuple or literal types (e.g. `headers: readonly [string, string, string]`), add `as const`: `const headers = [a, b, c] as const;`. Run `npm run check` after the move.

## Allowed (not covered by this rule)

- `class:list={[…]}`: Astro's own idiom for class names, exempt in every form (strings, identifiers, `{ 'cls': bool }`, ternaries).
- Spreading a variable: `{...rest}`, `{...attrs}`, `{...link.data}`. That's the target pattern.
- Expressions without object or array literals: identifiers, member access, primitive literals, ternaries, `??`, function calls with no literal arguments, and template literals (including `style={`…`}`).

## Before finishing

Search the files you touched for `={{`, `={[`, `{...(` and any `{` or `[` opening inside a prop's expression (outside `class:list`). Move each one to a named `const`.
