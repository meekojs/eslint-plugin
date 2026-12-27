# Repository Guidelines

## Estructura

Repositorio de un solo paquete, `@meekojs/eslint-plugin` (reglas y parser de ESLint para componentes `.meeko`), que antes vivía en el monorepo de Meeko. Sin workspace: un único `bun.lock`.

- `src/`: parser, `defineEslint`, plugin y reglas (`src/rules/`). El análisis de `.meeko` viene de `@meekojs/meeko/eslint`.
- `docs/rules/`: una página por regla. `tests/`: pruebas `node:test` (`*.test.mjs`) y `tests/fixtures/`.
- `scripts/generate-rule-types.mjs` genera `src/typescript-rules.generated.ts` (ignorado por git).

## Comandos

Requiere Bun 1.5.0 y Node.js 24+: Bun instala, construye y ejecuta las pruebas; ESLint, Prettier y `tsc6` usan Node.js.

- `bun install`, `bun run build` (tsdown, `dist/`), `bun run check` (tipos con `tsc6`), `bun run lint`, `bun run format:check`. Con `run`: `bun build` y `bun test` son órdenes propias de Bun, no los scripts.
- `bun run test` construye y ejecuta `tests/*.test.mjs`; `bun run test:unit`, sin construir. Una sola prueba: `bun test tests/<archivo>.test.mjs --timeout 240000` (sin él, Bun corta cada prueba a los 5 s). Se escriben con `node:test` y también pasan con `node --test`, que es como las ejecuta el job `core-main`.
- `node scripts/check-install.mjs` instala el paquete con npm y Bun junto a TypeScript 7 y ejecuta ESLint (usa la red y reconstruye `dist/`: no lo lances a la vez que las pruebas).
- El lint usa el `dist/` de este mismo paquete: construye antes de `bun run lint`.

## Estilo

TypeScript con identificadores en inglés y JSDoc público en español. Prettier: tabuladores, comillas simples, sin punto y coma y un atributo por línea en plantillas. Los imports relativos en `src/` no llevan `.js`. No edites `dist/` ni archivos `*.generated.ts`.

## Dependencias

Versiones fijas o rangos en `package.json` (sin catálogo). `typescript-eslint`, Perfectionist y `unused-imports` son devDependencies a propósito: se empaquetan en `dist/` para que no carguen el TypeScript del proyecto. Lo que quede en `dependencies` no se empaqueta. `@meekojs/meeko` es peer (`>=1.17 <3`) y devDependency para las pruebas. Al cambiar la API de parseo del núcleo, coordina la versión mínima del peer.

Los avisos de Dependabot no leen `bun.lock`: `audit.yml` ejecuta cada día `bun audit` y falla con una vulnerabilidad alta o crítica.

## Pruebas

Añade una regresión por comportamiento. Ejecuta sólo las pruebas afectadas por el cambio.

## Commits

Conventional Commits en español e imperativo (`fix(rules): corrige el orden de atributos`). Un commit por tarea. Cada tarea termina con su PR fusionada en `main`: sube la rama, abre la PR sin pedir permiso y fusiónala tú con un merge cuando no tenga conflictos y todos los checks estén en verde sobre su último commit. Deja abierta la que sea de otra persona o Diego haya pedido revisar. No crees etiquetas de publicación sin autorización de Diego.

Las reglas del repositorio exigen en `main` el check `Verificar` (si cambias su nombre en `ci.yml`, cámbialo también en la regla) y sólo dejan crear etiquetas `v*` a un administrador.
