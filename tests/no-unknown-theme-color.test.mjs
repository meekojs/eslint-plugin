import { Linter, RuleTester } from 'eslint'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import plugin, { defineEslint } from '../dist/index.js'
import parser from '../dist/parser.js'

const fixture = (name) => fileURLToPath(new URL(`./fixtures/ui-theme/${name}`, import.meta.url))
const theme = { themeFiles: [fixture('theme.css')] }
const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })
const meeko = { parser }
const unknown = (token, name) => ({ data: { name, token }, messageId: 'unknown' })
const replace = (token, name, replacement) => ({ data: { name, replacement, token }, messageId: 'replace' })
const tone = (status, utility) => `añade \`ui-tone-${status}\` al elemento y usa \`${utility}\``

tester.run('no-unknown-theme-color', plugin.rules['no-unknown-theme-color'], {
	invalid: [
		{
			code: "export const a = 'text-ui-success bg-ui-success border-ui-danger text-ui-warning'",
			errors: [
				replace('text-ui-success', 'ui-success', tone('success', 'text-tone-11')),
				replace('bg-ui-success', 'ui-success', tone('success', 'bg-tone-9')),
				replace('border-ui-danger', 'ui-danger', tone('danger', 'border-tone-7')),
				replace('text-ui-warning', 'ui-warning', tone('warning', 'text-tone-11')),
			],
			options: [theme],
		},
		{
			code: "export const a = 'text-ui-text bg-ui-bg bg-ui-background text-ui-text-muted text-ui-foreground-subtle ring-ui-ring'",
			errors: [
				replace('text-ui-text', 'ui-text', 'usa `text-ui-foreground`'),
				replace('bg-ui-bg', 'ui-bg', 'usa `bg-ui-surface`'),
				replace('bg-ui-background', 'ui-background', 'usa `bg-ui-surface`'),
				replace('text-ui-text-muted', 'ui-text-muted', 'usa `text-ui-muted`'),
				replace('text-ui-foreground-subtle', 'ui-foreground-subtle', 'usa `text-ui-subtle`'),
				replace('ring-ui-ring', 'ui-ring', 'usa `ring-ui-focus`'),
			],
			options: [theme],
		},
		{
			code: "export const a = 'hover:text-ui-success/50 dark:!text-ui-success data-[x=1]:bg-ui-danger-soft text-ui-info-text bg-ui-success-4 text-ui-error'",
			errors: [
				replace('hover:text-ui-success/50', 'ui-success', tone('success', 'text-tone-11')),
				replace('dark:!text-ui-success', 'ui-success', tone('success', 'text-tone-11')),
				replace('data-[x=1]:bg-ui-danger-soft', 'ui-danger-soft', tone('danger', 'bg-tone-3')),
				replace('text-ui-info-text', 'ui-info-text', tone('info', 'text-tone-11')),
				replace('bg-ui-success-4', 'ui-success-4', tone('success', 'bg-tone-4')),
				replace('text-ui-error', 'ui-error', tone('danger', 'text-tone-11')),
			],
			options: [theme],
		},
		{
			code: "export const a = 'text-success-text bg-danger-soft border-warning-border hover:bg-info-hover text-success-foreground'",
			errors: [
				replace('text-success-text', 'success-text', tone('success', 'text-tone-11')),
				replace('bg-danger-soft', 'danger-soft', tone('danger', 'bg-tone-3')),
				replace('border-warning-border', 'warning-border', tone('warning', 'border-tone-7')),
				replace('hover:bg-info-hover', 'info-hover', tone('info', 'bg-tone-10')),
				replace('text-success-foreground', 'success-foreground', tone('success', 'text-tone-contrast')),
			],
			options: [theme],
		},
		{
			code: "export const a = 'bg-tone-success text-tone-13 border-tone-x bg-ui-surface-neutral'",
			errors: [
				replace('bg-tone-success', 'tone-success', tone('success', 'bg-tone-9')),
				unknown('text-tone-13', 'tone-13'),
				unknown('border-tone-x', 'tone-x'),
				replace('bg-ui-surface-neutral', 'ui-surface-neutral', 'añade la clase `ui-surface-neutral` al elemento y usa `bg-ui-surface`'),
			],
			options: [theme],
		},
		{
			code: "export const a = 'bg-ui-nope text-ui-success-weird'",
			errors: [unknown('bg-ui-nope', 'ui-nope'), unknown('text-ui-success-weird', 'ui-success-weird')],
			name: 'a name with no known fix is reported without a suggestion',
			options: [theme],
		},
		{ code: "export const a = 'bg-ui-brand'", errors: [unknown('bg-ui-brand', 'ui-brand')], name: 'a color of the application is unknown until its @theme is given', options: [theme] },
		{
			code: 'export const a = ["border-ui-danger", `ring-ui-danger ${x} text-ui-success`, { \'divide-ui-danger\': open }]',
			errors: [{ column: 20, endColumn: 36, messageId: 'replace' }, { messageId: 'replace' }, { messageId: 'replace' }, { messageId: 'replace' }],
			name: 'strings, template literals and object keys of any recipe',
			options: [theme],
		},
		{
			code: "export const a = 'text-ui-foreground text-ui-success'",
			errors: [{ column: 38, endColumn: 53, line: 1, messageId: 'replace' }],
			name: 'the report goes on the token',
			options: [theme],
		},
		{
			code: '<template><p class="text-ui-foreground text-ui-success">a</p></template>',
			errors: [{ column: 40, endColumn: 55, line: 1, messageId: 'replace' }],
			languageOptions: meeko,
			options: [theme],
		},
		{
			code: '<template><UICard bind:class="open ? \'border-ui-danger\' : `bg-ui-success ${x}`" inputClass="text-ui-warning" bind:ui="{ base: \'text-ui-info\' }" /></template>',
			errors: [{ messageId: 'replace' }, { messageId: 'replace' }, { messageId: 'replace' }, { messageId: 'replace' }],
			languageOptions: meeko,
			name: 'class, bind:class, inputClass and the ui slots',
			options: [theme],
		},
	],
	valid: [
		{ code: "export const a = 'text-ui-foreground bg-ui-surface border-ui-border-strong bg-ui-accent-3 bg-ui-chart-4 ring-ui-focus'", options: [theme] },
		{ code: "export const a = 'text-tone-11 bg-tone-9 bg-tone-a3 text-tone-contrast hover:bg-tone-10'", options: [theme] },
		{ code: "export const a = 'hover:bg-ui-hover dark:text-ui-muted bg-ui-accent/50 data-[x=1]:text-tone-9 not-disabled:hover:!text-ui-foreground -mx-1'", name: 'variants, opacity and `!` do not hide a real color', options: [theme] },
		{ code: "export const a = 'text-success bg-danger-9 text-info-11 text-warning-contrast border-success-7/50'", name: 'the status colors of the theme', options: [theme] },
		{ code: "export const a = 'ui-tone-success ui-surface-neutral ui-panel text-sm text-red-500 bg-white border-2 text-center text-ui top-ui-bar'", name: 'classes that are not colors of the theme are not read', options: [theme] },
		{ code: "export const a = 'bg-(--ui-surface) text-[var(--ui-ghost)] [&_.text-ui-success]:flex group-[.bg-ui-ghost]:flex'", name: 'arbitrary values and variants are selectors, not utilities', options: [theme] },
		{ code: 'export const a = `bg-ui-${name} text-${x}-ghost ${y} text-ui-foreground`', name: 'a fragment next to an interpolation is not a class', options: [theme] },
		{ code: "import 'text-ui-ghost'; export const a = 1", options: [theme] },
		{ code: 'export const html = \'<p class="text-ui-ghost">Hi</p> text-ui-ghost, bg-ui-ghost.\'', name: 'markup and prose that mention a class are not a class list', options: [theme] },
		{ code: "export const a = 'bg-ui-brand'", name: 'a color of the application @theme', options: [{ themeFiles: [fixture('theme.css'), fixture('project.css')] }] },
		{ code: "export const a = 'bg-ui-brand'", name: 'colors adds names by hand', options: [{ ...theme, colors: ['ui-brand'] }] },
		{ code: "export const a = 'text-ui-success'", name: 'without a theme to compare with (no @meekojs/ui, no themeFiles) there is nothing to say' },
		{ code: '<template><p class="text-ui-foreground bg-ui-surface" bind:class="active ? \'bg-ui-accent\' : \'\'" bind:ui="{ base: \'text-tone-11\' }">a</p></template>', languageOptions: meeko, options: [theme] },
		{ code: '<template><p title="text-ui-success">a</p></template>', languageOptions: meeko, name: 'only class attributes are read', options: [theme] },
	],
})

const config = (options) => [{ files: ['**/*.ts'], plugins: { meeko: plugin }, rules: { 'meeko/no-unknown-theme-color': ['error', ...options] } }]

test('the theme of the installed @meekojs/ui is the source of the colors, so a new color needs no change in the rule', () => {
	const cwd = mkdtempSync(join(tmpdir(), 'meeko-ui-theme-'))
	try {
		const ui = join(cwd, 'node_modules', '@meekojs', 'ui')
		mkdirSync(join(ui, 'src/app/styles'), { recursive: true })
		writeFileSync(join(ui, 'package.json'), JSON.stringify({ exports: { './package.json': './package.json' }, name: '@meekojs/ui', version: '0.0.0' }))
		writeFileSync(join(ui, 'src/app/styles/theme.css'), '@theme inline reference { --color-ui-foreground: red; --color-ui-glow: red; --color-tone-9: red; }')
		const lint = (source, options = []) => new Linter({ cwd }).verify(source, config(options), { filename: join(cwd, 'theme.ts') }).map((message) => message.message)
		assert.deepEqual(lint("export const a = 'text-ui-foreground bg-ui-glow bg-tone-9'"), [])
		assert.equal(lint("export const a = 'text-ui-success'").length, 1)
		assert.deepEqual(lint("export const a = 'bg-ui-brand'", [{ colors: ['ui-brand'] }]), [])
	} finally {
		rmSync(cwd, { force: true, recursive: true })
	}
})

test('an installed @meekojs/ui without theme.css, as from 5.0, is no source of colors, and themeFiles still are', () => {
	const cwd = mkdtempSync(join(tmpdir(), 'meeko-ui-theme-'))
	try {
		const ui = join(cwd, 'node_modules', '@meekojs', 'ui')
		mkdirSync(ui, { recursive: true })
		writeFileSync(join(ui, 'package.json'), JSON.stringify({ exports: { './package.json': './package.json' }, name: '@meekojs/ui', version: '5.0.0' }))
		const lint = (options) => new Linter({ cwd }).verify("export const a = 'text-ui-success'", config(options), { filename: join(cwd, 'theme.ts') })
		assert.deepEqual(lint([]), [])
		assert.equal(lint([theme]).length, 1)
	} finally {
		rmSync(cwd, { force: true, recursive: true })
	}
})

test('a theme file that cannot be read fails loudly instead of silently turning the rule off', () => {
	const cwd = mkdtempSync(join(tmpdir(), 'meeko-ui-theme-'))
	try {
		assert.throws(() => new Linter({ cwd }).verify("export const a = 'text-ui-success'", config([{ themeFiles: ['missing.css'] }]), { filename: join(cwd, 'theme.ts') }), /missing\.css/)
	} finally {
		rmSync(cwd, { force: true, recursive: true })
	}
})

test('no-unknown-theme-color is a warning in the recommended config and in defineEslint, for TypeScript and components alike', () => {
	const rule = 'meeko/no-unknown-theme-color'
	const level = (entries) => entries.filter((entry) => entry.rules?.[rule]).map((entry) => entry.rules[rule])
	assert.deepEqual(level(plugin.configs.recommended), ['warn'])
	assert.deepEqual(level(defineEslint()), ['warn'])
	const source = "export const a = 'text-ui-success'"
	const withTheme = defineEslint({ rules: { [rule]: ['warn', theme] } })
	const found = (code, filename, config) => new Linter().verify(code, config, { filename }).filter((message) => message.ruleId === rule)
	assert.equal(found(source, 'theme.ts', withTheme).length, 1)
	assert.equal(found('<template><p class="text-ui-success">a</p></template>', 'App.meeko', withTheme).length, 1)
	assert.deepEqual(found(source, 'theme.ts', defineEslint()), [], 'without a theme to compare with it says nothing')
})
