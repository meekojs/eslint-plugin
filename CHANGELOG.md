# Cambios de ESLint para Meeko

## Sin publicar

- `meeko/rules-of-composables` admite composables después de `await useAccess()`, un composable propio que devuelve el recurso de `useApi` o `useRpcQuery` y que Meeko 2.16 deja esperar ([meeko#1197](https://github.com/meekojs/meeko/issues/1197)).

## 2.0.4 — 2026-12-28

- ESLint vuelve a arrancar con `@meekojs/ui` 5.0, que no usa Tailwind y ya no trae `theme.css`: `meeko/no-unknown-theme-color` se caía con «no se puede leer el archivo de tema». Una hoja de `themeFiles` que no existe sigue siendo un error ([meeko#1107](https://github.com/meekojs/meeko/issues/1107)).
- `meeko/ui-color-tokens` y `meeko/ui-spacing-var` son para `@meekojs/ui` 4 y anteriores: su página lo dice.

## 2.0.3 — 2026-12-27

- Un `<script>` sin punto y coma que termina en un objeto entre paréntesis, como `const pair = (key: string) => ({ x: key })`, ya no da «Parsing error» ([#7](https://github.com/meekojs/eslint-plugin/issues/7)).

## 2.0.2 — 2026-12-27

- `unused-imports/no-unused-vars` deja de marcar los nombres de los parámetros en los tipos de función, los métodos abstractos o de interfaz y las sobrecargas. La 2.0.1 publicada usaba la regla básica de ESLint en vez de la de `typescript-eslint` ([meeko#955](https://github.com/meekojs/meeko/issues/955)).
- Con `unusedImports: false`, `no-unused-vars` y `@typescript-eslint/no-unused-vars` aceptan también los nombres que empiezan por `_` y las propiedades separadas con `...rest`, sin repetir las opciones en `rules`.
- `no-undef` conoce `__dirname` y `__filename` en los archivos `.cjs`.

## 2.0.1 — 2026-12-24

- ESLint vuelve a cargar en los proyectos con TypeScript 7 instalados con Bun o npm, que fallaban con `Cannot read properties of undefined (reading 'Intrinsic')`. `typescript-eslint`, Perfectionist y `unused-imports` van ahora dentro del paquete y usan siempre su TypeScript 6; sus licencias están en `dist/THIRD_PARTY_LICENSES.md` ([meeko#848](https://github.com/meekojs/meeko/issues/848)).
- `meeko/no-unknown-theme-color` y `meeko/ui-color-tokens` recomiendan `ui-tone-*`, el nombre de las clases de tono desde `@meekojs/ui` 3.0. Las utilidades (`bg-tone-9`) no cambian ([meeko#812](https://github.com/meekojs/meeko/issues/812)).
- `typescript-eslint` sube de 8.72.2 a 8.76.0. Trae `minimatch` 11, sin los avisos de seguridad de la 10 ([meeko#760](https://github.com/meekojs/meeko/issues/760)).

## 2.0.0 — 2026-12-22

### Los valores por defecto que repetían los proyectos

`defineEslint()` sin opciones trae lo que casi todos los proyectos activaban a mano, para que todos se formateen igual. El primer `eslint --fix` después de actualizar reordena mucho código: haz ese commit aparte. Véase [meekojs/eslint-plugin#8](https://github.com/meekojs/eslint-plugin/issues/8).

- **Reglas de componentes en `recommended` y `defineEslint`, con nivel `error`:** `order-sections`, `order-macros`, `padding-line-between-macros`, `attributes-order`, `html-self-closing` y `prefer-static-bindings`. `button-has-type` pasa de `warn` a `error`.
- **`unusedImports` vale `true` por defecto.** Ignora con `_` también el error de un `catch`, los elementos de un array desestructurado y las propiedades separadas con `...rest` (`ignoreRestSiblings`). Lo mismo vale para `@typescript-eslint/no-unused-vars` en `recommended`.
- **Perfectionist, sin la opción, con nivel `error`:** además de los imports, ordena exports, objetos, interfaces, tipos de objeto, uniones, intersecciones y `extends`/`implements`. En objetos, interfaces y tipos de objeto `id` va primero. No ordena los objetos que se pasan directamente a `defineX` (TypeScript infiere sus genéricos según el orden de las claves) ni los valores cuyo orden lee el código. `perfectionist: true` pasa también a `error`.
- **`@typescript-eslint/consistent-type-imports`** con `import type` aparte, en TypeScript y `.meeko`.
- **`prefer-const`** con `ignoreReadBeforeAssign`.
- **`reportUnusedDisableDirectives: 'error'`.**
- **Variables globales de Node** en `.mjs`, `.cjs`, `*.config.js` y el JavaScript de `scripts/` y `tests/`.
- **`rules-of-composables` no se aplica en `server/` ni en `tests/`**, donde los handlers y las pruebas llaman a helpers como `useDb()` fuera de un setup.

#### Migrar desde 1.x

1. Borra de tu `eslint.config.ts` lo que ya es por defecto: `javascript`, `typescript` y `meeko: true`, `perfectionist: true` si sólo lo usabas para ordenar objetos, `unusedImports: true`, las reglas de componentes de arriba, `consistent-type-imports`, `prefer-const`, `sort-imports`/`sort-named-imports`, `reportUnusedDisableDirectives`, `globals.node` para scripts y pruebas, `'no-undef': 'off'` y `rules-of-composables: 'off'` en `server/**` y `tests/**`.
2. Ejecuta `eslint --fix` y revisa el diff. Si el orden de un objeto importa (lo que se serializa o se recorre), apágalo con `// eslint-disable-next-line perfectionist/sort-objects -- motivo`.
3. Para volver a lo de 1.x en una regla, ponla en `rules` con su valor anterior: `'perfectionist/sort-objects': 'off'` o `unusedImports: false`.

### Otros cambios

- **Regla nueva `meeko/no-unknown-theme-color`, en `recommended` y en `defineEslint` con nivel `warn`.** Avisa de las clases de color `ui-*`, `tone-*` o de estado que el tema no declara (`text-ui-success`, `bg-ui-success`, `border-ui-danger`, `text-ui-text`, `text-success-text`): Tailwind no genera nada para ellas y el elemento queda sin color sin que `meeko check` ni la compilación lo digan. Lee `class`, `bind:class`, los atributos `*Class`, `ui` y las cadenas de `.ts`, con variantes, `!` y opacidad, y sugiere la forma correcta (`tone-success text-tone-11`). Compara con los `--color-*` del tema de la copia instalada de `@meekojs/ui`, sin lista propia, y con `themeFiles` y `colors` para los del proyecto; sin tema que comparar, no avisa. Véase [su documentación](docs/rules/no-unknown-theme-color.md) ([meeko#524](https://github.com/meekojs/meeko/issues/524)).
- **Los comentarios de la plantilla admiten `eslint-disable`, `eslint-enable`, `eslint-disable-next-line` y `eslint-disable-line`**, con su lista de reglas y una descripción tras `--`: `<!-- eslint-disable-next-line meeko/no-autofocus -- sólo se monta al abrirse -->`. Cuentan para `--report-unused-disable-directives`, también con `--fix` ([meeko#450](https://github.com/meekojs/meeko/issues/450)).
- **Corregido: `meeko/rules-of-composables` avisaba de `gl.useProgram()` de WebGL.** Un método `useX` sólo cuenta como composable si su objeto es un módulo importado entero o un nombre global ([meeko#328](https://github.com/meekojs/meeko/issues/328)).

## 1.18.0 — 2026-12-12

- Admite Meeko 2: `@meekojs/meeko` pasa a `>=1.17 <3`. Las reglas y sus opciones no cambian.
- **Regla nueva `meeko/no-dynamic-class`, en `recommended` y en `defineEslint` con nivel `warn`.** Avisa de las clases de Tailwind construidas por interpolación (`` `bg-${tone}-500` ``) en las recetas de `defineTheme` y en `bind:class`, `bind:ui` y `bind:*Class` de las plantillas `.meeko`: Tailwind no las ve y la clase llega al HTML sin estilo. Una interpolación que es una clase entera (`` `${a} ${b}` ``) es correcta. Admite `functions` y `allowPatterns`. Véase [su documentación](docs/rules/no-dynamic-class.md).
- **Regla nueva `meeko/ui-spacing-var`, optativa.** Avisa de `var(--spacing)` en cadenas y atributos de `.ts`, `.js` y `.meeko`: el tema de `@meekojs/ui` declara `--spacing` sólo como referencia, así que una clase como `[--x:calc(var(--spacing)*12)]` compila y no pinta. Ofrece una suggestion que usa `var(--ui-space-1)`. Véase [su documentación](docs/rules/ui-spacing-var.md).
- **Regla nueva `meeko/no-signal-literal`**, en `recommended` y en `defineEslint` con nivel `warn`. Avisa de un objeto literal con `value` anotado como `Signal<T>` o `ReadonlySignal<T>`, que el runtime no reconoce como señal. Véase [su documentación](docs/rules/no-signal-literal.md).
- `meeko/ui-color-tokens` avisa también de los pasos alfa de la paleta (`bg-indigo-a3`, `text-teal-a12`) y propone el paso sólido de `tone-*`, que no tiene escala alfa.
- CI: un job informativo prueba el plugin contra el núcleo de la rama principal de Meeko, empaquetado; no bloquea la integración.

## 1.17.1 — 2026-12-12

- El plugin y el parser declaran en `meta.version` la versión publicada del paquete en lugar de `0.1.0` fija, de modo que ESLint distingue en su caché una versión de otra.

## 1.17.0 — 2026-12-11

- **El paquete vive en su propio repositorio** ([meekojs/eslint-plugin](https://github.com/meekojs/eslint-plugin)), fuera del monorepo de Meeko. El nombre, el espacio de nombres de las reglas (`meeko/...`) y la API no cambian.
- Importa el análisis de `.meeko` de `@meekojs/meeko/eslint` (antes `@meekojs/meeko/parse`), por lo que exige `@meekojs/meeko` `>=1.17 <2`.

## 1.16.0 — 2026-12-10

- Publicación coordinada con `@meekojs/meeko` 1.16.0, sin cambios funcionales en este paquete. Última versión publicada desde el monorepo de Meeko.

## 1.15.0 — 2026-12-04

- **Regla nueva `meeko/ui-color-tokens`, optativa.** Avisa en recetas `.ts` y plantillas `.meeko` de los nombres de color retirados del sistema contextual de UI (con autofix cuando la correspondencia es única), de los pasos de paleta usados para pintar y de los colores literales. Admite `allow`, `allowPatterns` y `checks`. Véase [su documentación](docs/rules/ui-color-tokens.md).

## 1.14.0 — 2026-11-29

- `attributes-order` trata `load:lazy` (Meeko 1.14) como un atributo sin expresión: lo reordena con `--fix` en vez de dejarlo sólo como sugerencia.

## 1.13.0 — 2026-11-29

- Publicación coordinada con `@meekojs/meeko` 1.13.0, sin cambios funcionales en este paquete.

## 1.12.0 — 2026-11-28

- Publicación coordinada con `@meekojs/meeko` 1.12.0, sin cambios funcionales en este paquete.

## 1.11.0 — 2026-11-25

- Publicación coordinada con `@meekojs/ui` 1.11.0, sin cambios funcionales en este paquete.

## 1.10.2 — 2026-11-24

- Publicación coordinada con `@meekojs/ui` y `@meekojs/icon` 1.10.2, sin cambios funcionales en este paquete.

## 1.10.1 — 2026-11-23

- Publicación coordinada con `@meekojs/meeko` 1.10.1, sin cambios funcionales en este paquete.

## 1.10.0 — 2026-11-23

- `meeko/rules-of-composables` ya no marca los composables posteriores a un `await useApi()` o `await useRpcQuery()` de nivel superior en un `.meeko`, el patrón que documenta el framework para cargar varios datos y usar el resultado. Los `await` de navegador y los de un composable propio siguen contando como suspensión.
- El parser evalúa la lista de `each:of` antes de declarar `each:as`, como el código fuente: `no-useless-assignment` ya no marca como inútil una constante leída sólo por un `each:of` que aparece después de un `&&`, `||` o ternario de la plantilla.

## 1.9.0 — 2026-11-05

- Publicación coordinada con `@meekojs/meeko` 1.9.0, sin cambios funcionales en este paquete.

## 1.8.0 — 2026-11-04

- Añade la regla optativa `meeko/prefer-ui-components`: avisa de `<button>`, `<input>` (salvo `type="hidden"`), `<textarea>`, `<select>`, `<dialog>` y `<table>` escritos a mano donde hay un componente de `@meekojs/ui`, y dice cuál. No se activa en `recommended` ni en `defineEslint`, porque usar UI no es obligatorio. `allow` lista las etiquetas que un proyecto admite.

- `defineEslint` ordena con Perfectionist en orden natural ascendente, con autofix y nivel `warn`. Sin la opción, sólo los imports: `sort-imports` y `sort-named-imports`, que emitirán `error` desde 2.0. `perfectionist: true` añade el resto de `recommended-natural` (exports, objetos, interfaces, tipos, enums, `switch`, `Set`, `Map` y demás) en `.js`, `.ts` y el `<script>` de un `.meeko`, salvo `sort-classes` y `sort-modules`, cuyo `--fix` produce `ReferenceError` y `NaN` en código válido; se pueden activar en `rules` y heredan el orden natural. `perfectionist: false` no registra el plugin. Con `true`, `--fix` reordena también donde el orden se observa (`Object.keys`, `Map`, el orden de un `each:of`): la [guía](https://meekojs.com/docs/eslint#revisa-el-diff-de---fix) lista esos casos.

- Añade la regla optativa `meeko/attributes-order`, con `ref:` y `each:*` al principio, atributos planos separados de los `bind:` y eventos al final antes del contenido. Incluye grupos configurables y orden alfabético. No se activa en la configuración recomendada.
- `meeko/attributes-order` ya no deja avisos sin salida con `bind="objeto"`: el autofix ordena también con spread, `class` y `style` si las expresiones que cambian de orden no tienen efectos (identificadores, lecturas como `signal.value`, literales, ternarios, operadores o funciones sin ejecutar), porque el orden no decide qué clave gana. Si una de ellas puede tenerlos (una llamada, `new`, `delete`, una asignación), `--fix` no la toca y el aviso ofrece una sugerencia para aplicarla con Quick Fix. Siguen sin corregirse las colisiones de un nombre y su variante `bind:`.
- Añade la regla optativa `meeko/html-self-closing`, al estilo de `vue/html-self-closing`: cierra con `/>` los elementos y componentes sin ningún nodo hijo (`<div></div>` pasa a `<div />` y `<AppButton></AppButton>`, a `<AppButton />`). Admite `'always'`, `'never'` o `'any'` por categoría (`html.normal`, `html.void`, `component`, `svg` y `math`; por defecto, todo `'always'`) e `ignoreWhitespace` (por defecto `false`) para tratar como vacío el contenido de sólo saltos de línea y sangría, que en Meeko es texto que se pinta. El autofix conserva los atributos y su formato, es idempotente y converge con `attributes-order`, `prefer-static-bindings` y Prettier. No se activa en `recommended` ni en `defineEslint` en `1.x`, para no generar diffs en proyectos existentes.
