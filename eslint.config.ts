// The build of this very package (`pnpm build`), as the monorepo did: the rules lint their own sources.
import { defineEslint } from './dist/index.js'

export default defineEslint(
	{
		rules: {
			// Sanitizers and parsers match control characters on purpose.
			'no-control-regex': 'off',
		},
		ignores: ['.claude/**', '.codex/**', '.worktrees/**', '.serena/**', '.pnpm-store/**', 'tests/fixtures/**'],
	},
	{
		name: 'meeko-eslint-plugin/source-imports',
		files: ['src/**/*.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['./*.js', './**/*.js', '../*.js', '../**/*.js'],
							message: 'Use extensionless relative imports in TypeScript source; the build adds ESM extensions.',
						},
					],
				},
			],
		},
	},
	{
		// typescript-eslint only registers its plugin for these files, so its rules cannot go above.
		name: 'meeko-eslint-plugin/typescript',
		files: ['**/*.{ts,tsx,mts,cts}'],
		rules: { '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'always' }] },
	},
)
