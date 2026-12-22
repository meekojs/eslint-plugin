import { Linter, RuleTester } from 'eslint'
import assert from 'node:assert/strict'
import test from 'node:test'

import plugin, { defineEslint } from '../dist/index.js'
import parser from '../dist/parser.js'

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })
const meeko = { parser }
const dynamic = (token, extra = {}) => ({ data: { token }, messageId: 'dynamic', ...extra })

tester.run('no-dynamic-class', plugin.rules['no-dynamic-class'], {
	invalid: [
		{
			code: 'export const theme = defineTheme({ base: `bg-${tone}-500 text-sm` })',
			errors: [dynamic('bg-${tone}-500', { column: 46, endColumn: 53, endLine: 1, line: 1 })],
		},
		{
			code: 'export const theme = defineTheme({ base: `${state}:bg-ui-surface`, other: { x: `w-[${width}px] ${pad}-4 a${b}${c}d` } })',
			errors: [dynamic('${state}:bg-ui-surface'), dynamic('w-[${width}px]'), dynamic('${pad}-4'), dynamic('a${b}${c}d')],
		},
		{
			code: 'export const theme = defineTheme({ base: `bg-${ tone }` })',
			errors: [dynamic('bg-${tone}', { column: 46, endColumn: 55 })],
		},
		{
			code: 'export const theme = defineTheme({ variants: { color: { x: { base: cond ? `bg-${a}` : `fg-${b}` } } } })',
			errors: [dynamic('bg-${a}'), dynamic('fg-${b}')],
		},
		{
			code: 'const tone = (name) => cva(`${name}:flex`)',
			errors: [dynamic('${name}:flex')],
			options: [{ functions: ['cva'] }],
		},
		{
			code: '<template><p bind:class="`bg-${tone}-500 flex`">a</p></template>',
			errors: [dynamic('bg-${tone}-500', { column: 30, endColumn: 37, line: 1 })],
			languageOptions: meeko,
		},
		{
			code: "<template><UIButton bind:ui=\"{ base: active ? `${state}:bg-ui-surface` : '' }\" bind:inputClass='[`w-${size}`]' /></template>",
			errors: [dynamic('${state}:bg-ui-surface'), dynamic('w-${size}')],
			languageOptions: meeko,
		},
		{
			code: '<script lang="ts">const theme = defineTheme({ base: `p-${n}` })</script><template><p>a</p></template>',
			errors: [dynamic('p-${n}')],
			languageOptions: meeko,
		},
	],
	valid: [
		{ code: 'export const theme = defineTheme({ base: `${a} ${b} text-sm`, tones: { primary: `${tone} bg-tone-9` } })', name: 'an interpolation that is a whole class is fine' },
		{ code: 'export const theme = defineTheme({ base: `flex ${open ? "block" : "hidden"} ${classes.base}` })', name: 'the choice of whole classes is the recommended form' },
		{ code: 'export const theme = defineTheme({ base: `\n\t${a}\n\t${b}\n` })', name: 'a line break separates classes too' },
		{ code: 'export const theme = defineTheme({ base: tones[tone] })' },
		{ code: 'export const id = `item-${index}`; export const message = `Cannot find ${name}`', name: 'strings outside of a recipe are not classes' },
		{ code: 'export const theme = defineTheme({ base: html`bg-${tone}-500` })', name: 'a tagged template has its own meaning' },
		{ code: 'export const theme = defineTheme({ base: `tone-${hue}` })', name: 'a pattern allows a class that a safelist generates', options: [{ allowPatterns: ['^tone-\\$\\{hue\\}$'] }] },
		{ code: 'export const theme = defineTheme({ base: `bg-${tone}` })', name: 'functions replaces the default list', options: [{ functions: ['cva'] }] },
		{ code: '<template><p class="bg-primary-9" bind:class="`${a} ${b}`">a</p></template>', languageOptions: meeko },
		{ code: '<template><p bind:class="active ? \'bg-ui-accent\' : \'bg-ui-control\'" bind:title="`n-${n}`">a</p></template>', languageOptions: meeko, name: 'only class bindings are read' },
	],
})

test('no-dynamic-class warns by default in recipes and components, in defineEslint and in recommended', () => {
	const recipe = 'export const theme = defineTheme({ base: `bg-${tone}-500` })'
	const component = '<template><p bind:class="`bg-${tone}-500`">a</p></template>'
	for (const config of [defineEslint(), plugin.configs.recommended]) {
		for (const [source, filename] of [
			[recipe, 'theme.ts'],
			[component, 'App.meeko'],
		]) {
			const found = new Linter().verify(source, config, { filename }).filter((message) => message.ruleId === 'meeko/no-dynamic-class')
			assert.deepEqual(
				found.map((message) => message.severity),
				[1],
				filename,
			)
		}
	}
})
