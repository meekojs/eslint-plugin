# meeko/ui-spacing-var

> Es para `@meekojs/ui` 4 y anteriores: la 5.0 no usa Tailwind y define `--spacing` en el navegador, así que `var(--spacing)` es correcto y `--ui-space-*` no existe. Al actualizar, quítala de la configuración.

Avisa de `var(--spacing)` en las clases y los estilos de una aplicación que usa [`@meekojs/ui`](../../../ui/README.md). El tema de UI declara `--spacing` con `@theme inline reference` (`packages/ui/src/app/styles/theme.css`): sirve para que `p-4` o `gap-1.5` se escriban sobre la rejilla de `--ui-space-*`, pero no emite la variable. Una clase arbitraria como `[--x:calc(var(--spacing)*12)]` compila, pasa las pruebas de SSR y se pinta sin valor, y el fallo sólo se ve en el navegador.

La regla lee, en archivos `.ts`, `.js` y `.meeko`, los literales de texto y las plantillas de texto, y en las plantillas `.meeko` cada atributo completo (`class`, `bind:class`, `bind:ui`, `style`…). Reconoce `var(--spacing)` y `var(--spacing, respaldo)`; no lee comentarios ni el bloque `<style>` de un componente.

Incorrecto:

```ts
export const section = '[--gap:calc(var(--spacing)*12)] p-[var(--spacing)]'
```

Correcto: usa el token de la rejilla, que sí existe.

```ts
export const section = '[--gap:var(--ui-space-12)] p-[var(--ui-space-1)]'
```

`--ui-space-1` es 0,25 rem, el valor de `--spacing`. Para un múltiplo, usa el paso de `--ui-space-*` que corresponda (`0`, `0-5`, `1`, `1-5`, `2`, `3`, `4`, `5`, `6`, `8`, `10`, `12`, `16`, `20`, `24`; `calc(var(--spacing)*12)` es `var(--ui-space-12)`) o `calc(var(--ui-space-1) * n)` si no hay paso. Las utilidades (`p-4`, `gap-1.5`, `mt-12`) ya leen esos tokens y no hace falta tocarlas.

No tiene autofix, porque cambiar la variable cambia lo que se pinta (hoy no pinta nada) y a veces conviene otro paso. Ofrece una suggestion que sustituye `--spacing` por `--ui-space-1`.

## Dónde se activa

La regla es **optativa**: no está en la configuración recomendada ni en lo que activa `defineEslint` por defecto. `--spacing` es una variable normal de Tailwind: una aplicación que no usa `@meekojs/ui` la define con su `@theme` y `var(--spacing)` funciona. Sólo falla donde el tema de UI la deja como referencia, así que se activa sobre el código de UI y de las aplicaciones que lo usan, igual que [`ui-color-tokens`](ui-color-tokens.md). Se aplica a todos los lenguajes habilitados, porque las recetas de UI viven en `.ts`:

```ts
import { defineEslint } from '@meekojs/eslint-plugin'

export default defineEslint(
	{},
	{
		files: ['src/**/*.{ts,meeko}'],
		rules: { 'meeko/ui-spacing-var': 'error' },
	},
)
```

No tiene opciones. En el código, `// eslint-disable-next-line meeko/ui-spacing-var` funciona en `.ts`; los comentarios de una plantilla `.meeko` no admiten directivas.
