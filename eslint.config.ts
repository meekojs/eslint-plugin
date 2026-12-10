import globals from 'globals'

// The build of this very package (`pnpm build`), as the monorepo did: the rules lint their own sources.
import { defineEslint } from './dist/index.js'

export default defineEslint(
	{
		unusedImports: true,
		rules: {
			'meeko/order-macros': 'error',
			'meeko/padding-line-between-macros': 'error',
			'meeko/order-sections': 'error',
			'meeko/prefer-static-bindings': 'error',
			'meeko/attributes-order': 'error',
			'meeko/html-self-closing': 'error',
			'meeko/button-has-type': 'error',
			'perfectionist/sort-imports': 'error',
			'perfectionist/sort-named-imports': 'error',
			'@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
		},
		ignores: ['dist/**', 'node_modules/**', '.claude/**', '.codex/**', '.worktrees/**', '.serena/**', '.pnpm-store/**', '**/*.generated.ts', 'tests/fixtures/**'],
	},
	{
		// Stale eslint-disable comments fail, so every exception stays justified.
		name: 'meeko-eslint-plugin/defaults',
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		rules: {
			'unused-imports/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', ignoreRestSiblings: true }],
			'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
			'no-control-regex': 'off',
		},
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
		// The rules tests create synthetic component contexts inside node:test callbacks.
		name: 'meeko-eslint-plugin/tests',
		files: ['tests/**'],
		rules: { 'meeko/rules-of-composables': 'off' },
	},
	{
		// typescript-eslint only registers its plugin for these files, so its rules cannot go above.
		name: 'meeko-eslint-plugin/typescript',
		files: ['**/*.{ts,tsx,mts,cts}'],
		rules: { '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'always' }] },
	},
	{
		// Only JavaScript files need runtime globals: typescript-eslint turns `no-undef` off for TypeScript.
		name: 'meeko-eslint-plugin/node',
		files: ['**/*.{cjs,mjs}', 'scripts/**', 'tests/**'],
		languageOptions: { globals: { ...globals.node } },
	},
)
