# meeko/no-unknown-theme-color

Avisa de una clase de color del tema que el tema no declara. Tailwind sólo genera las utilidades de los `--color-*` que existen: `text-ui-success`, `bg-ui-success`, `text-ui-warning`, `border-ui-danger` o `text-ui-text` compilan, llegan al HTML y no pintan nada, y ni `meeko check` ni la compilación avisan. Es el fallo contrario a [`ui-color-tokens`](ui-color-tokens.md): aquel protege la política de color de `@meekojs/ui`, y éste sólo dice que el nombre no existe.

La regla lee las mismas clases que `ui-color-tokens`: los literales de texto y las partes fijas de las plantillas de texto de los archivos `.ts`, `.js` y `.meeko`, y en las plantillas `class`, `bind:class`, cualquier atributo que termine en `class`/`Class` (`inputClass`) y `ui`/`bind:ui`. Analiza la utilidad sin sus variantes (`hover:`, `dark:`, `[&_svg]:`), sin `!`, sin signo negativo y sin opacidad (`/50`), y sólo comprueba tres familias de nombres:

- `ui-*`: los colores del contexto (`text-ui-foreground`, `bg-ui-accent-3`).
- `tone-*`: los pasos del tono (`bg-tone-9`, `text-tone-contrast`, `bg-tone-a3`).
- Los colores de estado `success`, `info`, `warning` y `danger` con un sufijo que el tema no declara (`text-success-text`, `bg-danger-soft`). `text-success` o `bg-danger-9` existen y no se avisan.

Todo lo demás (`text-sm`, `bg-red-500`, `border-2`, `bg-white`, valores arbitrarios) queda fuera, así que no hay falsos positivos con las utilidades propias del proyecto ni de Tailwind. Un texto que contiene una clase entre marcas o signos de puntuación (`<p class="text-ui-muted">Hola`) no es una lista de clases y no se lee.

## De dónde salen los colores

De la hoja de tema de la copia de `@meekojs/ui` que el proyecto tiene instalada (`src/app/styles/theme.css`, resuelta desde la raíz del lint), no de una lista del plugin: un color nuevo de `@meekojs/ui` es válido en cuanto se actualiza el paquete. Si el proyecto declara colores propios en su `@theme`, indica su hoja en `themeFiles`. `@meekojs/ui` 5.0 dejó de usar Tailwind y no trae esa hoja, así que no aporta colores. Sin una versión anterior instalada y sin `themeFiles` no hay con qué comparar y la regla no avisa de nada.

## Qué escribir en su lugar

El mensaje nombra la forma correcta cuando la hay:

| Escrito                                                     | Mensaje                                                        |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| `text-ui-success`, `text-success-text`, `text-tone-success` | añade `ui-tone-success` al elemento y usa `text-tone-11`       |
| `bg-ui-success`, `bg-ui-danger-soft`                        | `ui-tone-success bg-tone-9`, `ui-tone-danger bg-tone-3`        |
| `border-ui-danger`                                          | `ui-tone-danger border-tone-7`                                 |
| `text-ui-text`, `bg-ui-bg`, `text-ui-text-muted`            | `text-ui-foreground`, `bg-ui-surface`, `text-ui-muted`         |
| `bg-ui-surface-neutral`                                     | la clase `ui-surface-neutral` en el elemento y `bg-ui-surface` |

Un estado se pinta con un tono: la clase `ui-tone-success` en el elemento (`tone-success` hasta `@meekojs/ui` 2.x) declara su escala y las utilidades `bg-tone-9`, `text-tone-11` o `border-tone-7` la leen, de modo que el color cambia con la superficie y con el tema oscuro. `ui-*` son los colores que declara la superficie más cercana, y no hay uno por estado. Los nombres que no tienen una sustitución clara se avisan sin sugerencia.

Incorrecto:

```html
<p class="text-ui-success">Guardado</p>
<UIBadge bind:class="ok ? 'bg-ui-success' : 'bg-ui-danger'" />
```

Correcto:

```html
<p class="ui-tone-success text-tone-11">Guardado</p>
<UIBadge bind:class="ok ? 'ui-tone-success bg-tone-9' : 'ui-tone-danger bg-tone-9'" />
```

No tiene autofix: la clase del tono va en el elemento, y su sitio depende de la plantilla.

## Dónde se activa

La regla está en `recommended` y en `defineEslint` con nivel `warn`, para `.js`, `.ts` y `.meeko`. Es segura por defecto: sólo habla cuando puede comparar con un tema, y una clase que el tema no declara no pinta en ningún caso. Para subirla a error:

```ts
export default defineEslint({ rules: { 'meeko/no-unknown-theme-color': 'error' } })
```

## Opciones

```ts
export default defineEslint({
	rules: {
		'meeko/no-unknown-theme-color': ['warn', { themeFiles: ['app/styles/theme.css'], colors: ['ui-brand'] }],
	},
})
```

- `themeFiles`: hojas CSS con el `@theme` del proyecto, relativas a la raíz del lint. Se suman a las de `@meekojs/ui`. Si una no se puede leer, la regla falla con su ruta en lugar de apagarse en silencio.
- `colors`: nombres de color que existen aunque ninguna hoja los declare (`ui-brand` es `--color-ui-brand`).

En un monorepo que contiene a `@meekojs/ui` sin instalarlo desde la raíz, apunta `themeFiles` a su `theme.css`.
