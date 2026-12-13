import { Linter, RuleTester } from 'eslint'
import assert from 'node:assert/strict'
import test from 'node:test'

import plugin, { defineEslint } from '../dist/index.js'
import parser from '../dist/parser.js'

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })
const meeko = { parser }
const replace = (output) => ({ messageId: 'replace', data: { token: '--ui-space-1' }, output })
const unset = (suggestionOutput, extra = {}) => ({ messageId: 'unset', suggestions: [replace(suggestionOutput)], ...extra })

tester.run('ui-spacing-var', plugin.rules['ui-spacing-var'], {
	valid: [
		{ code: "export const a = 'p-4 [--x:calc(var(--ui-space-1)*12)] gap-(--ui-space-3)'" },
		{ code: "export const a = 'p-4 gap-2 [--spacing-x:1rem]'", name: 'the spacing utilities and other variables are fine' },
		{ code: "// var(--spacing) is explained here\nexport const a = 'p-4'", name: 'a comment is not a class' },
		{ code: '<template><p class="p-4 [--x:var(--ui-space-12)]">a</p></template>', languageOptions: meeko },
	],
	invalid: [
		{
			code: "export const a = '[--x:calc(var(--spacing)*12)] p-4'",
			errors: [unset("export const a = '[--x:calc(var(--ui-space-1)*12)] p-4'", { line: 1, column: 29, endColumn: 43 })],
		},
		{
			code: 'export const a = `[--x:calc(var( --spacing , 0.25rem)*3)]`',
			errors: [unset('export const a = `[--x:calc(var( --ui-space-1 , 0.25rem)*3)]`')],
		},
		{
			code: "export const a = 'gap-[var(--spacing)] mt-[var(--spacing,1px)]'",
			errors: [unset("export const a = 'gap-[var(--ui-space-1)] mt-[var(--spacing,1px)]'"), unset("export const a = 'gap-[var(--spacing)] mt-[var(--ui-space-1,1px)]'")],
		},
		{
			code: '<template><p class="[--x:calc(var(--spacing)*12)]" bind:class="open ? \'p-[var(--spacing)]\' : \'\'">a</p></template>',
			languageOptions: meeko,
			errors: [
				unset('<template><p class="[--x:calc(var(--ui-space-1)*12)]" bind:class="open ? \'p-[var(--spacing)]\' : \'\'">a</p></template>', { line: 1, column: 31 }),
				unset('<template><p class="[--x:calc(var(--spacing)*12)]" bind:class="open ? \'p-[var(--ui-space-1)]\' : \'\'">a</p></template>'),
			],
		},
		{
			code: '<script lang="ts">export const a = "w-[calc(var(--spacing)*2)]"</script><template><p>a</p></template>',
			languageOptions: meeko,
			errors: [unset('<script lang="ts">export const a = "w-[calc(var(--ui-space-1)*2)]"</script><template><p>a</p></template>')],
		},
	],
})

test('ui-spacing-var is opt-in, because only the UI theme leaves --spacing undefined', () => {
	const source = "export const a = 'p-[var(--spacing)]'"
	const run = (config) => new Linter().verify(source, config, { filename: 'theme.ts' }).filter((message) => message.ruleId === 'meeko/ui-spacing-var')
	assert.deepEqual(run(defineEslint()), [])
	assert.deepEqual(run(plugin.configs.recommended), [])
	assert.equal(run(defineEslint({ rules: { 'meeko/ui-spacing-var': 'error' } })).length, 1)
})
