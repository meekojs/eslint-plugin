import type { ESLint, Linter } from 'eslint'

import typescript from '@typescript-eslint/eslint-plugin'
import * as typescriptParser from '@typescript-eslint/parser'

import { macroNames } from './macros'
import parser from './parser'
import attributesOrder from './rules/attributes-order'
import buttonHasType from './rules/button-has-type'
import htmlSelfClosing from './rules/html-self-closing'
import noAutofocus from './rules/no-autofocus'
import noDynamicClass from './rules/no-dynamic-class'
import noSignalLiteral from './rules/no-signal-literal'
import noUnknownThemeColor from './rules/no-unknown-theme-color'
import orderMacros from './rules/order-macros'
import orderSections from './rules/order-sections'
import paddingLineBetweenMacros from './rules/padding-line-between-macros'
import preferStaticBindings from './rules/prefer-static-bindings'
import preferUiComponents from './rules/prefer-ui-components'
import rulesOfComposables from './rules/rules-of-composables'
import uiColorTokens from './rules/ui-color-tokens'
import uiSpacingVar from './rules/ui-spacing-var'
import scriptTypeImports from './script-type-imports'
import { unusedVarsOptions } from './unused-vars'
import { packageVersion } from './version'

const componentTypeScript = {
	...typescript,
	rules: { ...typescript.rules, 'consistent-type-imports': scriptTypeImports },
}

const plugin: ESLint.Plugin & { configs: Record<string, Linter.Config[]> } = {
	configs: {},
	meta: { name: '@meekojs/eslint-plugin', version: packageVersion },
	// utils 8 retains ESLint 9 context types while supporting ESLint 10 at runtime.
	rules: {
		'attributes-order': attributesOrder,
		'button-has-type': buttonHasType,
		'html-self-closing': htmlSelfClosing,
		'no-autofocus': noAutofocus,
		'no-dynamic-class': noDynamicClass,
		'no-signal-literal': noSignalLiteral,
		'no-unknown-theme-color': noUnknownThemeColor,
		'order-macros': orderMacros,
		'order-sections': orderSections,
		'padding-line-between-macros': paddingLineBetweenMacros,
		'prefer-static-bindings': preferStaticBindings,
		'prefer-ui-components': preferUiComponents,
		'rules-of-composables': rulesOfComposables,
		'ui-color-tokens': uiColorTokens,
		'ui-spacing-var': uiSpacingVar,
	} as unknown as ESLint.Plugin['rules'],
}

plugin.configs.base = [
	{
		files: ['**/*.meeko'],
		languageOptions: {
			globals: Object.fromEntries(
				[
					...macroNames,
					'MeekoLink',
					'MeekoOutlet',
					'MeekoAwait',
					'MeekoTeleport',
					'MeekoThemeToggle',
					'MeekoPopover',
					'MeekoSelect',
				].map((name) => [name, 'readonly' as const]),
			),
			// TypeScript-ESLint's AST is extended with scope-only template wrappers.
			parser: parser as unknown as Linter.Parser,
			parserOptions: { project: false, projectService: false },
		},
		name: 'meeko/base',
		plugins: { meeko: plugin },
	},
]

plugin.configs.composables = [
	{
		files: ['**/*.{js,mjs,cjs,ts,tsx,mts,cts,meeko}'],
		name: 'meeko/composables',
		plugins: { meeko: plugin },
		rules: { 'meeko/no-signal-literal': 'warn', 'meeko/rules-of-composables': 'error' },
	},
	{
		files: ['**/*.{ts,tsx,mts,cts}'],
		languageOptions: { parser: typescriptParser as unknown as Linter.Parser, parserOptions: { project: false, projectService: false } },
		name: 'meeko/composables-typescript',
	},
]

plugin.configs.classes = [
	{
		files: ['**/*.{js,mjs,cjs,ts,tsx,mts,cts,meeko}'],
		name: 'meeko/classes',
		plugins: { meeko: plugin },
		rules: { 'meeko/no-dynamic-class': 'warn', 'meeko/no-unknown-theme-color': 'warn' },
	},
]

plugin.configs.recommended = [
	...plugin.configs.base,
	...plugin.configs.composables,
	...plugin.configs.classes,
	{
		files: ['**/*.meeko'],
		name: 'meeko/recommended',
		plugins: { '@typescript-eslint': componentTypeScript as unknown as ESLint.Plugin },
		rules: {
			'@typescript-eslint/no-unused-vars': ['error', unusedVarsOptions],
			// Every component is written the same way: these rules only move code, and `--fix` resolves them.
			'meeko/attributes-order': 'error',
			'meeko/button-has-type': 'error',
			'meeko/html-self-closing': 'error',
			'meeko/no-autofocus': 'warn',
			'meeko/order-macros': 'error',
			'meeko/order-sections': 'error',
			'meeko/padding-line-between-macros': 'error',
			'meeko/prefer-static-bindings': 'error',
			'no-undef': 'off',
			'no-unused-vars': 'off',
		},
	},
]

export default plugin
export { parser }
