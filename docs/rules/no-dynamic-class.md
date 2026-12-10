# meeko/no-dynamic-class

Avisa de las clases de Tailwind que se construyen por interpolación. Tailwind lee el código fuente como texto, sin ejecutarlo: sólo genera el CSS de las clases que aparecen completas. Con `` `bg-${tone}-500` `` el HTML recibe `bg-red-500`, pero el código sólo contiene `bg-` y `-500`, así que la clase existe y no pinta nada. Las pruebas que comparan nombres de clase pasan, y el fallo sólo se ve en el navegador.

La regla lee:

- las plantillas de texto dentro de los argumentos de `defineTheme(...)` en archivos `.ts`, `.js` y en el `<script>` de un `.meeko`, es decir, las recetas de un tema;
- las plantillas de texto de las expresiones `bind:class`, `bind:<algo>Class` (`bind:inputClass`) y `bind:ui` (las clases de los slots de un componente) en las plantillas `.meeko`.

Una clase es cada trozo de texto entre espacios o saltos de línea. Avisa cuando un trozo mezcla texto fijo e interpolación (`bg-${tone}-500`, `${state}:bg-ui-surface`, `w-[${width}px]`). Una interpolación que es una clase entera no se avisa: `` `${base} ${active ? 'ring-2' : ''} flex` `` es correcto, porque cada clase fija se escribe completa y lo que se interpola ya es un nombre de clase completo.

Incorrecto:

```ts
export const theme = defineTheme({
	base: `bg-${tone}-500 ${state}:bg-ui-surface`,
})
```

```html
<p bind:class="`w-${size}`">...</p>
```

Correcto: escribe cada clase completa y elige entre ellas con un mapa.

```ts
const tones = { primary: 'bg-primary-9', danger: 'bg-danger-9' } as const

export const theme = defineTheme({
	base: tones[tone],
})
```

```html
<p bind:class="{ 'w-4': size === 'sm', 'w-8': size === 'md' }">...</p>
```

No tiene autofix: la forma correcta depende de qué valores admite la interpolación.

## Dónde se activa

La regla está en `recommended` y en `defineEslint` con nivel `warn`, para `.js`, `.ts` y `.meeko`, porque el fallo es silencioso, la causa está lejos de donde se ve y el aviso no cuesta nada a quien no interpola clases. Se aplica a todos los lenguajes habilitados, como `rules-of-composables`, porque las recetas viven en `.ts`. Para subirla a error:

```ts
export default defineEslint({ rules: { 'meeko/no-dynamic-class': 'error' } })
```

## Opciones

```ts
export default defineEslint({
	rules: {
		'meeko/no-dynamic-class': ['warn', { functions: ['defineTheme', 'cva'], allowPatterns: ['^tone-\\$\\{hue\\}$'] }],
	},
})
```

- `functions`: nombres de las funciones cuyos argumentos son recetas de clases. Por defecto, `['defineTheme']`; si lo indicas, sustituye a la lista. Fuera de esas llamadas, en archivos `.ts`, la regla no lee nada: `` `item-${index}` `` o un mensaje de error son texto, no clases.
- `allowPatterns`: expresiones regulares (texto, sin barras) que se prueban contra la clase tal como está escrita, con cada interpolación como `${expresión}`. Úsalo cuando una clase construida sí se genera, por ejemplo porque una utilidad del tema la declara para cada valor (`@utility tone-*`) o porque está en una lista segura de Tailwind.

## Límites

- Sólo lee plantillas de texto. Una clase construida con `'bg-' + tone` o con `.join('')` no se avisa.
- Una plantilla guardada en una constante fuera de una llamada a `defineTheme` (o a una función de `functions`) no se lee en `.ts`: si es una receta, pásala por la función o añade la función a `functions`.
- Los comentarios de una plantilla `.meeko` no admiten directivas `eslint-disable`: para una excepción usa `allowPatterns` o una configuración por archivo.
