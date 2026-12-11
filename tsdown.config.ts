import { readFileSync } from 'node:fs'
import { defineConfig } from 'tsdown'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

// Builds the package of the working directory: one ESM module per source module, with its declarations.
// The `typescript` dependency of this package is TypeScript 6 (`npm:@typescript/typescript6`), whose JavaScript
// API tsdown uses to emit the declarations.
export default defineConfig({
	cwd: process.cwd(),
	entry: ['src/**/*.ts'],
	unbundle: true,
	format: 'esm',
	target: 'es2022',
	fixedExtension: false,
	dts: true,
	sourcemap: true,
	deps: { neverBundle: true },
	// Plugin and parser `meta.version` follow the published version (`src/version.ts`).
	define: { __PACKAGE_VERSION__: JSON.stringify(version) },
})
