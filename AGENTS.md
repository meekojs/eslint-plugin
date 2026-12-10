# Repository Guidelines

## Estructura

Repositorio de un solo paquete, `@meekojs/eslint` (reglas y parser de ESLint para componentes `.meeko`). Sustituye a `@meekojs/eslint-plugin`, que vivía en el monorepo de Meeko. Sin workspace: un único `pnpm-lock.yaml`.

- `src/`: parser, `defineEslint`, plugin y reglas (`src/rules/`). El análisis de `.meeko` viene de `@meekojs/meeko/eslint`.
- `docs/rules/`: una página por regla. `tests/`: pruebas `node:test` (`*.test.mjs`) y `tests/fixtures/`.
- `scripts/generate-rule-types.mjs` genera `src/typescript-rules.generated.ts` (ignorado por git).

## Comandos

Requiere Node.js 24+ y pnpm 12.14.0.

- `pnpm install`, `pnpm build` (tsdown, `dist/`), `pnpm check` (tipos con `tsc6`), `pnpm lint`, `pnpm format:check`.
- `pnpm test` construye y ejecuta `node --test tests/*.test.mjs`; una sola prueba: `node --test tests/<archivo>.test.mjs` (necesita `dist/`).
- El lint usa el `dist/` de este mismo paquete: construye antes de `pnpm lint`.

## Estilo

TypeScript con identificadores en inglés y JSDoc público en español. Prettier: tabuladores, comillas simples, sin punto y coma y un atributo por línea en plantillas. Los imports relativos en `src/` no llevan `.js`. No edites `dist/` ni archivos `*.generated.ts`.

## Dependencias

Versiones fijas o rangos en `package.json` (sin catálogo). `@meekojs/meeko` es peer (`>=1.16 <2`) y devDependency para las pruebas. Al cambiar la API de parseo del núcleo, coordina la versión mínima del peer.

## Pruebas

Añade una regresión por comportamiento. Ejecuta sólo las pruebas afectadas por el cambio.

## Commits

Conventional Commits en español e imperativo (`fix(rules): corrige el orden de atributos`). Un commit por tarea. Trabaja en local: no hagas `git push`, ni abras PR, ni dispares CI hasta que se pida.
