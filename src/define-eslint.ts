import type { Linter } from 'eslint'
import type { ESLintRules } from 'eslint/rules'

import js from '@eslint/js'
import typescript from '@typescript-eslint/eslint-plugin'
import perfectionist from 'eslint-plugin-perfectionist'
import unusedImports from 'eslint-plugin-unused-imports'

import type { PerfectionistRules, UnusedImportsRules } from './optional-rules'
import type { AttributeGroup } from './rules/attributes-order'
import type { HtmlSelfClosingOptions } from './rules/html-self-closing'
import type { NoDynamicClassOptions } from './rules/no-dynamic-class'
import type { NoUnknownThemeColorOptions } from './rules/no-unknown-theme-color'
import type { MacroName } from './rules/order-macros'
import type { SectionName } from './rules/order-sections'
import type { UiColorTokensOptions } from './rules/ui-color-tokens'
import type { TypeScriptRules } from './typescript-rules.generated'

import { commonjsFiles, commonjsGlobals, nodeFiles, nodeGlobals } from './node-globals'
import plugin from './plugin'
import { unusedVarsOptions } from './unused-vars'

/** Keep literal core rule keys and their official options; discard RulesRecord's open index. */
type CoreRules = { [Name in keyof ESLintRules as string extends Name ? never : Name]: ESLintRules[Name] }

/** Known core, TypeScript-ESLint and Meeko rules, with their options and no catch-all key. */
export type DefineEslintRules = Partial<
	CoreRules &
		PerfectionistRules &
		TypeScriptRules &
		UnusedImportsRules & {
			'meeko/attributes-order': Linter.RuleEntry<[{ alphabetical?: boolean; order?: AttributeGroup[] }]>
			'meeko/button-has-type': Linter.RuleEntry<[]>
			'meeko/html-self-closing': Linter.RuleEntry<[HtmlSelfClosingOptions]>
			'meeko/no-autofocus': Linter.RuleEntry<[]>
			'meeko/no-dynamic-class': Linter.RuleEntry<[NoDynamicClassOptions]>
			'meeko/no-signal-literal': Linter.RuleEntry<[]>
			'meeko/no-unknown-theme-color': Linter.RuleEntry<[NoUnknownThemeColorOptions]>
			'meeko/order-macros': Linter.RuleEntry<[{ order?: MacroName[] }]>
			'meeko/order-sections': Linter.RuleEntry<[{ order?: SectionName[] }]>
			'meeko/padding-line-between-macros': Linter.RuleEntry<[]>
			'meeko/prefer-static-bindings': Linter.RuleEntry<[]>
			'meeko/prefer-ui-components': Linter.RuleEntry<[{ allow?: Array<'button' | 'dialog' | 'input' | 'select' | 'table' | 'textarea'> }]>
			'meeko/rules-of-composables': Linter.RuleEntry<[]>
			'meeko/ui-color-tokens': Linter.RuleEntry<[UiColorTokensOptions]>
			'meeko/ui-spacing-var': Linter.RuleEntry<[]>
		}
>

export interface DefineEslintOptions {
	/** Additional global ignore patterns; defaults already exclude generated Meeko/build folders. */
	ignores?: string[]
	/** Lint .js, .mjs and .cjs with ESLint recommended. Default true. */
	javascript?: boolean
	/** Lint .meeko scripts and templates with their own parser. Default true. */
	meeko?: boolean
	/**
	 * Decide qué ordena Perfectionist, siempre en orden natural ascendente y con nivel `error`. En objetos, interfaces
	 * y tipos de objeto, `id` va primero.
	 *
	 * - Sin la opción, lo que se puede ordenar sin cambiar lo que hace el código: imports y exports con sus
	 *   atributos, interfaces, tipos de objeto, uniones, intersecciones, `extends`/`implements` y objetos. No ordena
	 *   los objetos que se pasan directamente a una función `defineX` (`defineApiRoute`, `defineRpc`…), porque
	 *   TypeScript infiere sus genéricos en el orden de las claves.
	 * - `true` activa además el resto del conjunto `recommended-natural` (arrays, `Set`, `Map`, enums, `switch`,
	 *   declaraciones, etc.), salvo `sort-classes` y `sort-modules`, cuyo `--fix` rompe código que funcionaba. Estas
	 *   reordenan valores: `--fix` puede cambiar el comportamiento del código, así que revisa el diff.
	 * - `false` no registra Perfectionist, y declarar en `rules` una de sus reglas produce un error.
	 *
	 * Cualquier regla se cambia o se apaga en `rules`, y las que no activa se encienden ahí con el mismo orden natural.
	 *
	 * @example
	 * ```ts
	 * export default defineEslint({ rules: { 'perfectionist/sort-objects': 'off', 'perfectionist/sort-enums': 'error' } })
	 * ```
	 */
	perfectionist?: boolean
	/** Rules apply only to enabled languages that own the respective rule namespace. */
	rules?: DefineEslintRules
	/** Lint .ts, .tsx, .mts and .cts with syntax-only TypeScript recommended. Default true. */
	typescript?: boolean
	/**
	 * Borra con `--fix` los imports sin usar y avisa una sola vez del resto de variables sin usar, salvo las que
	 * empiezan por `_`. Por defecto `true`; con `false` avisan, con las mismas excepciones, `no-unused-vars` y
	 * `@typescript-eslint/no-unused-vars`, que no borran nada.
	 */
	unusedImports?: boolean
}

const javascriptFiles = ['**/*.{js,mjs,cjs}']
const typeScriptFiles = ['**/*.{ts,tsx,mts,cts}']
const meekoFiles = ['**/*.meeko']
/** Folders whose code runs outside a component setup. */
const serverFolders = ['server', 'tests']
/** Rules that read every enabled language, not only the components. */
const sharedRuleNames = new Set(['meeko/no-dynamic-class', 'meeko/no-signal-literal', 'meeko/no-unknown-theme-color', 'meeko/rules-of-composables', 'meeko/ui-color-tokens', 'meeko/ui-spacing-var'])
const defaults = ['**/node_modules/**', '**/dist/**', '**/.meeko/**', '**/*.d.meeko.ts', '**/*.generated.ts']

/**
 * Their fix moves code across an evaluation order the rule cannot see: sort-modules gives a ReferenceError when a
 * static initializer reaches a later class through a function, and sort-classes gives NaN when a field reads another
 * one through a method. Either one can be enabled by hand, and then inherits the natural order from the settings.
 */
const unsafeNaturalRules = new Set(['perfectionist/sort-classes', 'perfectionist/sort-modules'])

const natural = { order: 'asc', type: 'natural' } as const
/** `id` first, then the natural order. */
const idFirst = { ...natural, customGroups: [{ elementNamePattern: '^id$', groupName: 'id' }], groups: ['id', 'unknown'] }

/**
 * What is sorted without the option: rules that only move names and types, never values whose order the code
 * reads. An object passed straight to a `defineX` call keeps its order, because TypeScript infers the generics of
 * `defineApiRoute`, `defineRpc` and the like in key order (`handler` after `locals` and the schemas).
 */
function safeSortRules(): Linter.RulesRecord {
	return {
		'perfectionist/sort-export-attributes': ['error', natural],
		'perfectionist/sort-exports': ['error', natural],
		'perfectionist/sort-heritage-clauses': ['error', natural],
		'perfectionist/sort-import-attributes': ['error', natural],
		'perfectionist/sort-imports': ['error', { ...natural, sortSideEffects: false, useExperimentalDependencyDetection: false }],
		'perfectionist/sort-interfaces': ['error', idFirst],
		'perfectionist/sort-intersection-types': ['error', natural],
		'perfectionist/sort-named-exports': ['error', natural],
		'perfectionist/sort-named-imports': ['error', natural],
		'perfectionist/sort-object-types': ['error', idFirst],
		'perfectionist/sort-objects': ['error', { type: 'unsorted', useConfigurationIf: { callingFunctionNamePattern: '^define[A-Z]' } }, idFirst],
		'perfectionist/sort-union-types': ['error', natural],
	}
}

/** The published natural preset, so that a new Perfectionist rule arrives with its version, plus the safe options. */
function naturalSortRules(): Linter.RulesRecord {
	const rules: Linter.RulesRecord = {}
	for (const [name, entry] of Object.entries(perfectionist.configs['recommended-natural'].rules ?? {})) {
		if (!unsafeNaturalRules.has(name)) rules[name] = Array.isArray(entry) ? ['error', ...entry.slice(1)] : 'error'
	}
	return { ...rules, ...safeSortRules() }
}

/**
 * Create a standard Flat Config array. No config files are generated and no project is loaded.
 * The last overrides have the same precedence as normal ESLint configuration objects.
 */
export function defineEslint<const Rules extends DefineEslintRules = DefineEslintRules>(options: Omit<DefineEslintOptions, 'rules'> & { rules?: Record<Exclude<keyof Rules, keyof DefineEslintRules>, never> & Rules } = {}, ...overrides: Linter.Config[]): Linter.Config[] {
	if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('defineEslint options must be an object')
	for (const key of Object.keys(options)) if (!['javascript', 'typescript', 'meeko', 'perfectionist', 'unusedImports', 'ignores', 'rules'].includes(key)) throw new TypeError(`defineEslint: unknown option ${key}`)
	for (const key of ['javascript', 'typescript', 'meeko', 'perfectionist', 'unusedImports'] as const) if (options[key] !== undefined && typeof options[key] !== 'boolean') throw new TypeError(`defineEslint: ${key} must be a boolean`)
	const javascript = options.javascript ?? true
	const ts = options.typescript ?? true
	const meeko = options.meeko ?? true
	const sorting = options.perfectionist
	const removeUnused = options.unusedImports ?? true
	if (!javascript && !ts && !meeko) throw new TypeError('defineEslint: enable at least one language')
	if (options.ignores !== undefined && (!Array.isArray(options.ignores) || options.ignores.some((ignore) => typeof ignore !== 'string'))) throw new TypeError('defineEslint: ignores must be an array of strings')
	if (options.rules !== undefined && (!options.rules || typeof options.rules !== 'object' || Array.isArray(options.rules))) throw new TypeError('defineEslint: rules must be an object')
	const files = [...(javascript ? javascriptFiles : []), ...(ts ? typeScriptFiles : []), ...(meeko ? meekoFiles : [])]
	const typedFiles = [...(ts ? typeScriptFiles : []), ...(meeko ? meekoFiles : [])]
	const config: Linter.Config[] = [{ ignores: [...defaults, ...(options.ignores ?? [])], name: 'meeko/ignores' }]
	// TS recommended builds on eslint:recommended even when standalone JS linting is disabled.
	config.push({ files, name: 'meeko/javascript-recommended', rules: js.configs.recommended.rules })
	config.push({
		files,
		// A stale eslint-disable comment fails, so every exception stays justified.
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		name: 'meeko/defaults',
		// `let child` declared before the cleanup that reads it and assigned later: a const would throw in the TDZ.
		rules: { 'prefer-const': ['error', { ignoreReadBeforeAssign: true }] },
	})
	if (javascript) {
		config.push({ files: nodeFiles, languageOptions: { globals: nodeGlobals }, name: 'meeko/node' })
		config.push({ files: commonjsFiles, languageOptions: { globals: commonjsGlobals }, name: 'meeko/commonjs' })
	}
	if (ts) {
		// The public plugin types still describe legacy configs; flat/recommended is a documented
		// runtime export and contains only syntax-based rules, never projectService or a TS program.
		const recommended = typescript.configs['flat/recommended'] as unknown as Linter.Config[]
		config.push(...recommended.map((entry) => ({ ...entry, files: typeScriptFiles })))
	}
	if (meeko) config.push(...plugin.configs.recommended.filter((entry) => !entry.name?.startsWith('meeko/composables') && entry.name !== 'meeko/classes'))
	if (typedFiles.length) {
		config.push({
			files: typedFiles,
			name: 'meeko/type-imports',
			rules: { '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports', prefer: 'type-imports' }] },
		})
	}
	config.push({ files, name: 'meeko/composables', plugins: { meeko: plugin }, rules: { 'meeko/no-signal-literal': 'warn', 'meeko/rules-of-composables': 'error' } })
	// Server handlers and tests call request helpers (`useDb()`, `useRequestState(context)`) outside a component
	// setup: there is no setup there, so the rule has nothing to protect.
	config.push({ files: serverFolders.flatMap((folder) => files.map((pattern) => pattern.replace('**/', `**/${folder}/**/`))), name: 'meeko/composables-server', rules: { 'meeko/rules-of-composables': 'off' } })
	config.push(...plugin.configs.classes.map((entry) => ({ ...entry, files })))
	if (sorting !== false)
		config.push({
			files,
			name: 'meeko/perfectionist',
			plugins: { perfectionist },
			rules: sorting ? naturalSortRules() : safeSortRules(),
			// Shared defaults for every other perfectionist/* rule that the user enables in options.rules or an override.
			settings: { perfectionist: { order: 'asc', type: 'natural' } },
		})
	if (removeUnused)
		config.push({
			files,
			name: 'meeko/unused-imports',
			plugins: { 'unused-imports': unusedImports },
			rules: {
				'@typescript-eslint/no-unused-vars': 'off',
				'no-unused-vars': 'off',
				'unused-imports/no-unused-imports': 'error',
				'unused-imports/no-unused-vars': ['error', unusedVarsOptions],
			},
		})
	else {
		// The recommended configs enable these rules without options; the one of `.meeko` already has them.
		if (javascript) config.push({ files: javascriptFiles, name: 'meeko/unused-javascript', rules: { 'no-unused-vars': ['error', unusedVarsOptions] } })
		if (ts) config.push({ files: typeScriptFiles, name: 'meeko/unused-typescript', rules: { '@typescript-eslint/no-unused-vars': ['error', unusedVarsOptions] } })
	}
	const core: Linter.RulesRecord = {}
	const tsRules: Linter.RulesRecord = {}
	const meekoRules: Linter.RulesRecord = {}
	const sharedRules: Linter.RulesRecord = {}
	const optionalRules: Linter.RulesRecord = {}
	for (const [name, value] of Object.entries(options.rules ?? {})) {
		const level = Array.isArray(value) ? value[0] : value
		if (removeUnused && (name === 'no-unused-vars' || name === '@typescript-eslint/no-unused-vars') && level !== 'off' && level !== 0) {
			throw new TypeError(`defineEslint: ${name} conflicts with unusedImports; configure unused-imports/no-unused-vars instead`)
		}
		if (sharedRuleNames.has(name)) sharedRules[name] = value
		else if (name.startsWith('meeko/')) {
			if (!meeko) throw new TypeError(`defineEslint: ${name} requires meeko`)
			if (!Object.hasOwn(plugin.rules ?? {}, name.slice('meeko/'.length))) throw new TypeError(`defineEslint: unknown rule ${name}`)
			meekoRules[name] = value
		} else if (name.startsWith('@typescript-eslint/')) {
			if (!ts && !meeko) throw new TypeError(`defineEslint: ${name} requires typescript or meeko`)
			if (!Object.hasOwn(typescript.rules, name.slice('@typescript-eslint/'.length))) throw new TypeError(`defineEslint: unknown rule ${name}`)
			const severity = Array.isArray(value) ? value[0] : value
			if (severity !== 'off' && severity !== 0 && typescript.rules[name.slice('@typescript-eslint/'.length)].meta.docs?.requiresTypeChecking) {
				throw new TypeError(`defineEslint: ${name} requires type information; configure it in a TypeScript override with projectService instead of options.rules`)
			}
			tsRules[name] = value
		} else if (name.startsWith('perfectionist/')) {
			if (sorting === false) throw new TypeError(`defineEslint: ${name} requires perfectionist`)
			if (!Object.hasOwn(perfectionist.rules ?? {}, name.slice('perfectionist/'.length))) throw new TypeError(`defineEslint: unknown rule ${name}`)
			optionalRules[name] = value
		} else if (name.startsWith('unused-imports/')) {
			if (!removeUnused) throw new TypeError(`defineEslint: ${name} requires unusedImports`)
			if (!Object.hasOwn(unusedImports.rules ?? {}, name.slice('unused-imports/'.length))) throw new TypeError(`defineEslint: unknown rule ${name}`)
			optionalRules[name] = value
		} else if (name.includes('/')) {
			throw new TypeError(`defineEslint: unknown rule namespace ${name}; configure additional plugins in an override`)
		} else core[name] = value
	}
	if (Object.keys(core).length) config.push({ files, name: 'meeko/rules', rules: core })
	if (Object.keys(tsRules).length) config.push({ files: typedFiles, name: 'meeko/typescript-rules', rules: tsRules })
	if (Object.keys(meekoRules).length) config.push({ files: meekoFiles, name: 'meeko/template-rules', rules: meekoRules })
	if (Object.keys(sharedRules).length) config.push({ files, name: 'meeko/composable-rules', rules: sharedRules })
	if (Object.keys(optionalRules).length) config.push({ files, name: 'meeko/optional-rules', rules: optionalRules })
	return [...config, ...overrides]
}
