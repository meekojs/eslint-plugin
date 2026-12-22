# ESLint para Meeko

`@meekojs/eslint-plugin` analiza componentes `.meeko` completos con ESLint 10 y Flat Config: scripts, `<script server>`, plantilla y expresiones. Incluye `defineEslint`, un helper tipado con las bases de JavaScript, TypeScript y Meeko, y reglas propias para los componentes.

## Instalación

```sh
pnpm add -D eslint jiti @meekojs/eslint-plugin
```

`jiti` permite que ESLint cargue `eslint.config.ts`. El plugin requiere Node.js 24 o superior y `@meekojs/meeko` `>=1.17 <3`.

## Ejemplo mínimo

```ts
// eslint.config.ts
import { defineEslint } from '@meekojs/eslint-plugin'

export default defineEslint()
```

```sh
pnpm exec eslint . --fix
```

## Qué activa por defecto

Sin opciones, `defineEslint()` deja todos los proyectos con el mismo formato. Casi todo se corrige con `--fix`:

- **Bases**: `eslint:recommended`, `typescript-eslint` `recommended` (sin información de tipos) y el parser de `.meeko`.
- **Componentes**, con nivel `error`: `order-sections`, `order-macros`, `padding-line-between-macros`, `attributes-order`, `html-self-closing`, `prefer-static-bindings` y `button-has-type`; `no-autofocus` con `warn`.
- **Imports**: borra los que no se usan (`unusedImports`), escribe `import type` aparte (`consistent-type-imports`) y los ordena.
- **Variables**: `prefer-const`, y las que no se usan dan error salvo si empiezan por `_`.
- **Comentarios `eslint-disable`** que ya no desactivan nada: dan error.
- **Node**: los `.mjs`, `.cjs`, `*.config.js` y el JavaScript de `scripts/` y `tests/` ven `process`, `Buffer` y el resto de variables globales de Node.
- **Composables**: `rules-of-composables` (`error`) y `no-signal-literal`, `no-dynamic-class` y `no-unknown-theme-color` (`warn`). `rules-of-composables` no se aplica en `server/` ni en `tests/`.

Cada regla se cambia o se apaga en `rules`: `defineEslint({ rules: { 'meeko/attributes-order': 'off' } })`.

## Ordenar con Perfectionist

| `perfectionist` | Qué ordena, en orden natural y con nivel `error`                                     |
| --------------- | ------------------------------------------------------------------------------------ |
| Sin la opción   | Imports, exports, objetos, interfaces, tipos de objeto, uniones e intersecciones.    |
| `true`          | Además, arrays, `Set`, `Map`, enums, `switch` y declaraciones; ni clases ni módulos. |
| `false`         | Nada.                                                                                |

En objetos, interfaces y tipos de objeto, `id` va primero y el resto en orden natural. Los objetos que se pasan directamente a una función `defineX` (`defineApiRoute`, `defineRpc`…) no se ordenan, porque TypeScript infiere sus genéricos según el orden de las claves.

Sin la opción no se reordena ningún valor cuyo orden lea el código. `--fix` con `true` sí puede cambiar el comportamiento: revisa el diff.

## Desactivar una regla en la plantilla

Los comentarios HTML admiten las directivas de ESLint:

```html
<!-- eslint-disable-next-line meeko/no-autofocus -- el panel sólo se monta al abrirse -->
<input autofocus />
```

`eslint-disable-next-line` cubre una sola línea, como en JavaScript. Si la etiqueta ocupa varias, rodéala con `<!-- eslint-disable regla -->` y `<!-- eslint-enable regla -->`.

## Documentación

`defineEslint()` activa `meeko/rules-of-composables` como error en JavaScript, TypeScript y `.meeko`: los `useX()` propios o del framework se llaman en el setup o en el cuerpo principal de otro composable. Para crear IDs dentro de handlers o funciones ordinarias, usa `createId()`.

- [Guía completa de ESLint](https://meekojs.com/docs/eslint): opciones, Perfectionist, reglas propias, parser y límites.
- [Guide in English](https://meekojs.com/en/docs/eslint).
- [Cambios del plugin](CHANGELOG.md).

## Licencia

MIT.
