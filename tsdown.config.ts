import type { Rolldown } from 'tsdown'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'tsdown'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

/** Root folder of the npm package a bundled module belongs to. */
const packageRoot = /^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+/

/** The licenses of the bundled packages ask to keep their notice with every copy. */
function thirdPartyLicenses(): Rolldown.Plugin {
	return {
		generateBundle(_options, bundle) {
			const modules = Object.values(bundle).flatMap((output) => (output.type === 'chunk' ? output.moduleIds : []))
			const roots = new Set(modules.flatMap((id) => packageRoot.exec(id.replace(/^\0/, ''))?.[0] ?? []).filter((root) => existsSync(join(root, 'package.json'))))
			const notices = new Map<string, string>()
			for (const root of roots) {
				const { license, name, version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<string, string>
				const file = readdirSync(root).find((entry) => /^licen[cs]e/i.test(entry))
				notices.set(`${name} ${version}`, `## ${name} ${version} (${license})\n\n${file ? readFileSync(join(root, file), 'utf8').trim() : 'The package does not include a license file.'}\n`)
			}
			const source = `# Third-party licenses\n\nPackages bundled in this folder.\n\n${[...notices.keys()]
				.sort()
				.map((key) => notices.get(key))
				.join('\n')}`
			this.emitFile({ fileName: 'THIRD_PARTY_LICENSES.md', source, type: 'asset' })
		},
		name: 'third-party-licenses',
	}
}

const unusedImportsModule = /[\\/]eslint-plugin-unused-imports[\\/]dist[\\/]index\.m?js$/
const typescriptRequire = 'require2("@typescript-eslint/eslint-plugin")'

/**
 * `eslint-plugin-unused-imports` looks for typescript-eslint with `require` when it loads. A project does not have it,
 * because it is bundled, and the plugin would silently use the rule of ESLint, which reports the parameter names of types.
 */
function bundledUnusedVarsRule(): Rolldown.Plugin {
	return {
		name: 'bundled-unused-vars-rule',
		transform: {
			filter: { id: unusedImportsModule },
			handler(code) {
				if (!code.includes(typescriptRequire)) throw new Error(`eslint-plugin-unused-imports no longer calls ${typescriptRequire}: check how it finds the rule of typescript-eslint.`)
				return `import typescriptPlugin from '@typescript-eslint/eslint-plugin'\n${code.replace(typescriptRequire, 'typescriptPlugin')}`
			},
		},
	}
}

// Builds the package of the working directory: one ESM entry per source module, with its declarations.
// The `typescript` dependency of this package is TypeScript 6 (`npm:@typescript/typescript6`), whose JavaScript
// API tsdown uses to emit the declarations.
export default defineConfig({
	cwd: process.cwd(),
	entry: ['src/**/*.ts'],
	format: 'esm',
	platform: 'node',
	target: 'es2022',
	fixedExtension: false,
	dts: true,
	// The output is not minified, and most of the maps would describe bundled packages.
	sourcemap: false,
	// `dependencies` and `peerDependencies` stay external; what `src/` uses from `devDependencies` is bundled. typescript-eslint
	// must be bundled: npm and Bun hoist `ts-api-utils` next to the TypeScript of the project, and TypeScript 7 has no JavaScript API.
	deps: {
		// Optional native parsers of typescript-eslint, which the plugin does not use.
		neverBundle: [/^@typescript\/native(?:\/|$)/, /^tsrs(?:\/|$)/],
		onlyBundle: false,
	},
	plugins: [bundledUnusedVarsRule(), thirdPartyLicenses()],
	// Plugin and parser `meta.version` follow the published version (`src/version.ts`).
	define: { __PACKAGE_VERSION__: JSON.stringify(version) },
})
