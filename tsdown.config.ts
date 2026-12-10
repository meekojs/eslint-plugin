import { defineConfig } from 'tsdown'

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
})
