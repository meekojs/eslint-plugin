import { RuleTester } from 'eslint'

import plugin from '../dist/index.js'
import parser from '../dist/parser.js'

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })
const removed = (token, replacement) => ({ data: { replacement, token }, messageId: 'removed' })
const meeko = { parser }

tester.run('ui-color-tokens', plugin.rules['ui-color-tokens'], {
	invalid: [
		{
			code: "export const a = 'text-text border-border border-border-strong border-control-border bg-control'",
			errors: [
				removed('text-text', '`text-ui-foreground`'),
				removed('border-border', '`border-ui-border`'),
				removed('border-border-strong', '`border-ui-border-strong`'),
				removed('border-control-border', '`border-ui-border-strong`'),
				removed('bg-control', '`bg-ui-control`'),
			],
			output: "export const a = 'text-ui-foreground border-ui-border border-ui-border-strong border-ui-border-strong bg-ui-control'",
		},
		{
			code: "export const a = 'hover:bg-primary-soft not-disabled:hover:text-primary-text [&_svg]:border-primary-border bg-primary-soft-hover/50 !text-text -mx-1 data-[x=1]:text-text'",
			errors: 6,
			output: "export const a = 'hover:bg-ui-accent-soft not-disabled:hover:text-ui-accent-text [&_svg]:border-ui-accent-border bg-ui-accent-soft-hover/50 !text-ui-foreground -mx-1 data-[x=1]:text-ui-foreground'",
		},
		{
			code: "export const a = 'bg-surface bg-surface-raised bg-bg bg-bg-subtle outline-ring border-ring text-text-soft hover:bg-control-hover active:bg-control-active text-selection'",
			errors: [
				removed('bg-surface', 'bg-ui-surface (una clase de superficie (`ui-surface-neutral`…) más `bg-ui-surface`)'),
				removed('bg-surface-raised', 'bg-ui-surface (`ui-surface-raised` más `bg-ui-surface`)'),
				removed('bg-bg', 'bg-ui-surface (una clase de superficie (`ui-surface-neutral`…) más `bg-ui-surface`)'),
				removed('bg-bg-subtle', 'bg-ui-panel (`ui-panel` o una clase de superficie)'),
				removed('outline-ring', 'outline-ui-focus (`focusRing`/`focusRingInset` de `theme/base/focus.ts` o `border-ui-focus`)'),
				removed('border-ring', 'border-ui-focus (`focusRing`/`focusRingInset` de `theme/base/focus.ts` o `border-ui-focus`)'),
				removed('text-text-soft', 'text-ui-muted (`ui-muted` en texto, `ui-subtle` en iconos y decoración, `ui-placeholder` en placeholders)'),
				removed('hover:bg-control-hover', 'bg-ui-control-hover (`ui-control-hover` en campos y controles, `ui-hover` en filas y opciones)'),
				removed('active:bg-control-active', 'bg-ui-control-active (`ui-control-active` en campos y controles, `ui-active` en filas y opciones)'),
				removed('text-selection', 'text-ui-selected (`ui-selected` para filas; el resaltado de texto usa `::selection`)'),
			],
			output: null,
		},
		{
			code: 'export const a = ["divide-border", `ring-ring ${x} text-text`, { \'border-t-border\': open }]',
			errors: [{ messageId: 'removed' }, { messageId: 'removed' }, { messageId: 'removed' }, { messageId: 'removed' }],
			output: 'export const a = ["divide-ui-border", `ring-ring ${x} text-ui-foreground`, { \'border-t-ui-border\': open }]',
		},
		{
			code: "export const a = 'bg-primary-9 text-danger-11 border-success-7 hover:bg-info-10/50 bg-red-5 text-tomato-12 bg-warning-3'",
			errors: [
				{ data: { color: 'primary', replacement: '`bg-tone-9`', token: 'bg-primary-9' }, messageId: 'palette' },
				{ data: { color: 'danger', replacement: '`text-tone-11`', token: 'text-danger-11' }, messageId: 'palette' },
				{ data: { color: 'success', replacement: '`border-tone-7`', token: 'border-success-7' }, messageId: 'palette' },
				{ data: { color: 'info', replacement: '`bg-tone-10`', token: 'hover:bg-info-10/50' }, messageId: 'palette' },
				{ data: { color: 'red', replacement: '`bg-tone-5`', token: 'bg-red-5' }, messageId: 'palette' },
				{ data: { color: 'tomato', replacement: '`text-tone-12`', token: 'text-tomato-12' }, messageId: 'palette' },
				{ data: { color: 'warning', replacement: '`bg-tone-3`', token: 'bg-warning-3' }, messageId: 'palette' },
			],
			output: null,
		},
		{
			code: "export const a = 'bg-indigo-a3 hover:text-teal-a12/50 bg-primary-a1'",
			errors: [
				{ data: { color: 'indigo', replacement: '`bg-tone-3` (el paso sólido; para transparencia, `bg-tone-9/20` con la opacidad que necesites)', token: 'bg-indigo-a3' }, messageId: 'palette' },
				{ data: { color: 'teal', replacement: '`text-tone-12` (el paso sólido; para transparencia, `text-tone-9/20` con la opacidad que necesites)', token: 'hover:text-teal-a12/50' }, messageId: 'palette' },
				{ data: { color: 'primary', replacement: '`bg-tone-1` (el paso sólido; para transparencia, `bg-tone-9/20` con la opacidad que necesites)', token: 'bg-primary-a1' }, messageId: 'palette' },
			],
			output: null,
		},
		{
			code: "export const a = 'bg-[#fff] text-[rgb(0_0_0)] border-[color:#0af] bg-[oklch(0.5_0.1_20)]/50 bg-white text-black/80 hover:bg-red-500 text-slate-950'",
			errors: Array.from({ length: 8 }, () => ({ messageId: 'literal' })),
			output: null,
		},
		{
			code: "export const a = 'bg-primary-9 bg-white text-text'",
			errors: [{ data: { token: 'bg-white' }, messageId: 'literal' }],
			options: [{ checks: ['literal'] }],
			output: null,
		},
		{
			code: "export const a = 'bg-primary-9 text-text'",
			errors: [{ messageId: 'palette' }],
			options: [{ allow: ['text-text'] }],
			output: null,
		},
		{
			code: "export const a = 'bg-green-5 bg-green-500/10'",
			errors: [{ data: { token: 'bg-green-500/10' }, messageId: 'literal' }],
			options: [{ allowPatterns: ['^bg-green-5$'] }],
			output: null,
		},
		{
			code: 'export const a = `a ${b} text-text c`',
			errors: [{ messageId: 'removed' }],
			output: 'export const a = `a ${b} text-ui-foreground c`',
		},
		{
			code: '<template><p class="text-text hover:bg-primary-9 bg-[#fff]">a</p></template>',
			errors: [{ column: 21, endColumn: 30, line: 1, messageId: 'removed' }, { messageId: 'palette' }, { messageId: 'literal' }],
			languageOptions: meeko,
			output: '<template><p class="text-ui-foreground hover:bg-primary-9 bg-[#fff]">a</p></template>',
		},
		{
			code: '<template><UICard bind:class="open ? \'border-border\' : `bg-primary-3 ${x}`" inputClass="text-white" /></template>',
			errors: [{ messageId: 'removed' }, { messageId: 'palette' }, { messageId: 'literal' }],
			languageOptions: meeko,
			output: '<template><UICard bind:class="open ? \'border-ui-border\' : `bg-primary-3 ${x}`" inputClass="text-white" /></template>',
		},
		{
			code: "export const a = 'peer-text-text text-text'",
			errors: [{ column: 34, endColumn: 43, messageId: 'removed' }],
			name: 'the fix goes on the token itself, not on the same text inside an earlier class',
			output: "export const a = 'peer-text-text text-ui-foreground'",
		},
		{
			code: "export const a = 'x\\'y-text-text text-text border-border'",
			errors: [{ column: 34, endColumn: 43, messageId: 'removed' }, { messageId: 'removed' }],
			name: 'an escape in another class does not move the fix',
			output: "export const a = 'x\\'y-text-text text-ui-foreground border-ui-border'",
		},
		{
			code: '<template><p class="group-text-text text-text">a</p></template>',
			errors: [{ column: 37, messageId: 'removed' }],
			languageOptions: meeko,
			output: '<template><p class="group-text-text text-ui-foreground">a</p></template>',
		},
		{
			code: '<template><UICard bind:ui="{ base: \'text-text\', header: `bg-primary-3 ${x}` }" ui="border-border" /></template>',
			errors: [{ messageId: 'removed' }, { messageId: 'palette' }, { messageId: 'removed' }],
			languageOptions: meeko,
			name: 'the classes of the slots of a component (ui) are read too',
			output: '<template><UICard bind:ui="{ base: \'text-ui-foreground\', header: `bg-primary-3 ${x}` }" ui="border-ui-border" /></template>',
		},
		{
			code: '<script lang="ts">const base = "text-text"</script><template><p class="bg-white">a</p></template>',
			errors: [{ messageId: 'removed' }, { messageId: 'literal' }],
			languageOptions: meeko,
			output: '<script lang="ts">const base = "text-ui-foreground"</script><template><p class="bg-white">a</p></template>',
		},
	],
	valid: [
		{ code: "export const base = 'bg-ui-surface text-ui-foreground border-ui-border not-disabled:hover:bg-ui-hover'" },
		{ code: "export const tone = 'ui-tone-danger bg-tone-9 text-tone-contrast hover:bg-tone-10/50'" },
		{ code: "export const sizes = 'text-sm border-2 border-t bg-transparent text-current border-surface-contrast bg-primary text-text-sm'" },
		{ code: "export const arbitrary = 'bg-[length:10px] bg-[url(/a.png)] text-[1rem] border-[3px] bg-(color:--ui-surface)'" },
		{ code: "import 'bg-surface'; export const value = 'text'" },
		{ code: 'export const partial = `bg-${tone}-9 ${tone}-9 text-${x}`', name: 'a fragment next to an interpolation is not a class' },
		{ code: "export const prose = 'The surface of the border has text'" },
		{ code: "export const raw = 'bg-primary-9 bg-surface text-white'", name: 'every check can be turned off', options: [{ checks: [] }] },
		{ code: "export const raw = 'bg-primary-9 bg-surface text-white bg-red-500'", options: [{ allow: ['bg-surface'], checks: ['removed'] }] },
		{ code: "export const code = 'bg-primary-9 hover:bg-primary-9/50 text-white'", name: 'allow matches the utility without variants or opacity', options: [{ allow: ['bg-primary-9', 'text-white'] }] },
		{ code: "export const diff = 'bg-green-500/10 text-red-400'", options: [{ allowPatterns: ['^(?:[\\w-]+:)*(?:bg|text)-(?:green|red)-\\d+(?:/\\d+)?$'] }] },
		{ code: "export const variant = '[&_.text-text]:underline group-[.border-border]:flex'", name: 'a class inside an arbitrary variant is a selector, not a utility' },
		{ code: '<template><p class="text-ui-foreground bg-ui-surface" bind:class="active ? \'bg-ui-accent\' : \'\'">a</p></template>', languageOptions: meeko },
		{ code: '<template><p title="bg-surface text-white">a</p></template>', languageOptions: meeko, name: 'only class attributes are read' },
	],
})
