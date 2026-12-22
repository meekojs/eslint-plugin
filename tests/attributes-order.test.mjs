import { compile } from '@meekojs/meeko/compiler'
import { Linter, RuleTester } from 'eslint'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { format } from 'prettier'
import ts from 'typescript'

import plugin, { defineEslint } from '../dist/index.js'
import parser from '../dist/parser.js'

// By path: Prettier resolves a plugin name from the working directory, not from this file, so the
// published `@meekojs/prettier-plugin` (devDependency) is resolved here.
const meekoPrettierPlugin = fileURLToPath(import.meta.resolve('@meekojs/prettier-plugin'))

const rule = plugin.rules['attributes-order']
const tester = new RuleTester({ languageOptions: { parser } })
const wrap = (attrs, tag = 'div') => `<template><${tag} ${attrs}></${tag}></template>`
const error = [{ messageId: 'order' }]
/** The error of an order that only a suggestion fixes, because it moves `names`. */
const suggested = (names, output) => [{ messageId: 'order', suggestions: [{ data: { names }, messageId: 'reorder', output }] }]
const effectFreeExpressions = ['title', 'title.value', 'state.value?.title', "state.value['title']", 'items[index.value]', "'text'", '1', 'null', 'open.value ? title : other', 'a ?? b ?? c', 'a && b || c', '!open.value', 'typeof title', 'count.value + 1', '`${a.value} ${b}`', 'title as string', 'title!', "['a', title.value]", "{ id: title, 'aria-label': other, [key]: 1, ...rest }", '() => save()', '(event) => emit(event)', 'function () { save() }', '(a, b)']
const effectfulExpressions = ['read()', 'state.read()', 'state?.read()', 'read?.()', 'new Reader()', 'delete state.title', 'count.value++', '--count.value', 'count.value = 1', 'count.value += 1', 'await load', 'tag`text`', "import('./a')", '[...items]', 'open ? read() : other', 'a ?? read()', '!read()', 'void read()', '`${read()}`', 'items[read()]', 'read().value', '{ id: read() }', '{ [read()]: 1 }', '{ ...read() }', '(a, read())', '(() => read())()', 'read() as string', 'read()!', 'class {}']

tester.run('attributes-order', rule, {
	invalid: [
		{ code: wrap('class="c" if="visible"'), errors: error, output: wrap('if="visible" class="c"') },
		{ code: wrap('class="c" else-if="visible"'), errors: error, output: wrap('else-if="visible" class="c"') },
		{ code: wrap('class="c" else'), errors: error, output: wrap('else class="c"') },
		{ code: '<template><!-- keep --><Card bind:title="title" id="a" /></template>', errors: error, output: '<template><!-- keep --><Card id="a" bind:title="title" /></template>' },
		{ code: wrap('bind:title="title" class="c" id="a"'), errors: error, output: wrap('class="c" id="a" bind:title="title"') },
		{ code: wrap('bind:title="title" class="c" id="a"', 'Card'), errors: error, output: wrap('class="c" id="a" bind:title="title"', 'Card') },
		{ code: wrap('class="c" is="Card"', 'component'), errors: error, output: wrap('is="Card" class="c"', 'component') },
		{ code: wrap('class="c" if:when="visible"'), errors: error, output: wrap('if:when="visible" class="c"') },
		{ code: wrap('each:of="items" each:as="item" bind:title="item.title" id="t" ref:element class="c" on:click="save"'), errors: error, output: wrap('ref:element each:of="items" each:as="item" id="t" class="c" bind:title="item.title" on:click="save"') },
		{ code: wrap('model="value" title="t"'), errors: error, output: wrap('title="t" model="value"') },
		{ code: wrap('model:value="value" title="t"', 'Card'), errors: error, output: wrap('title="t" model:value="value"', 'Card') },
		{ code: wrap('on:click="save" class="c"'), errors: error, output: wrap('class="c" on:click="save"') },
		{ code: wrap('on:update:modelValue="save" bind:modelValue="title"', 'AppInput'), errors: error, output: wrap('bind:modelValue="title" on:update:modelValue="save"', 'AppInput') },
		{ code: wrap('html="content" class="c"'), errors: error, output: wrap('class="c" html="content"') },
		{ code: wrap('params="item" name="row"', 'snippet'), errors: error, output: wrap('name="row" params="item"', 'snippet') },
		{ code: wrap('args="item" snippet="row"', 'render'), errors: error, output: wrap('snippet="row" args="item"', 'render') },
		{ code: wrap('each:key="item.id" each:index="index" each:as="item" each:of="items"'), errors: error, output: wrap('each:of="items" each:as="item" each:index="index" each:key="item.id"') },
		{ code: wrap('on:save="save" bind:title="getTitle()"', 'Card'), errors: suggested('bind:title', wrap('bind:title="getTitle()" on:save="save"', 'Card')), output: null },
		// `load:lazy` evaluates nothing: the order is fixed, also past a call.
		{ code: wrap('on:close="read()" load:lazy', 'Dialog'), errors: error, output: wrap('load:lazy on:close="read()"', 'Dialog') },
		{ code: wrap('on:close="read()" load:lazy="idle"', 'Dialog'), errors: error, output: wrap('load:lazy="idle" on:close="read()"', 'Dialog') },
		{ code: wrap('bind:z="readZ()" bind:a="readA()"'), errors: suggested('bind:z, bind:a', wrap('bind:a="readA()" bind:z="readZ()"')), options: [{ alphabetical: true }], output: null },
		{ code: wrap('bind="attrs" title="t" id="a"'), errors: error, output: wrap('title="t" id="a" bind="attrs"') },
		{ code: wrap('bind="attrs" bind:title="title"'), errors: error, output: wrap('bind:title="title" bind="attrs"') },
		{ code: wrap('bind="attrs" class="c"'), errors: error, output: wrap('class="c" bind="attrs"') },
		{ code: wrap('bind="attrs" style="color: red" bind:class="classes.value"'), errors: error, output: wrap('style="color: red" bind:class="classes.value" bind="attrs"') },
		// The report that had no way out: the spread between bindings of a <component is>.
		{
			code: `<template>
	<component
		is="to ? 'MeekoLink' : 'a'"
		class="relative flex"
		bind="rest"
		bind:to="to"
		bind:href="href"
		bind:type="type"
		on:click="onClick"
	></component>
</template>`,
			errors: [{ data: { name: 'bind:to', previous: 'bind' }, messageId: 'order' }],
			output: `<template>
	<component
		is="to ? 'MeekoLink' : 'a'"
		class="relative flex"
		bind:to="to"
		bind:href="href"
		bind:type="type"
		bind="rest"
		on:click="onClick"
	></component>
</template>`,
		},
		// As it was reported: `bind:is` is an ordinary binding for the rule, and MEEK030 for the compiler.
		{
			code: wrap('bind:is="tag" class="relative" bind="rest" bind:to="to" on:click="onClick"', 'component'),
			errors: [{ data: { name: 'class', previous: 'bind:is' }, messageId: 'order' }],
			output: wrap('class="relative" bind:is="tag" bind:to="to" bind="rest" on:click="onClick"', 'component'),
		},
		...effectFreeExpressions.map((expression) => ({ code: wrap(`bind="rest" bind:title="${expression}"`), errors: error, output: wrap(`bind:title="${expression}" bind="rest"`) })),
		...effectfulExpressions.map((expression) => ({ code: wrap(`bind="rest" bind:title="${expression}"`), errors: suggested('bind:title', wrap(`bind:title="${expression}" bind="rest"`)), output: null })),
		// Only the expressions that swap count: this call stays first.
		{ code: wrap('bind:title="read()" bind="rest" bind:to="to"'), errors: error, output: wrap('bind:title="read()" bind:to="to" bind="rest"') },
		{ code: wrap('bind:title="read()" id="a"'), errors: error, output: wrap('id="a" bind:title="read()"') },
		// A spread with effects: it counts when it swaps, and a class written before it moves it as well.
		{ code: wrap('bind="read()" class="c"'), errors: error, output: wrap('class="c" bind="read()"') },
		{ code: wrap('bind="read()" bind:title="title"'), errors: suggested('bind', wrap('bind:title="title" bind="read()"')), output: null },
		{ code: wrap('bind:title="read()" class="c" bind="rest"'), errors: suggested('bind:title', wrap('class="c" bind:title="read()" bind="rest"')), output: null },
		{ code: wrap('bind:z="z" bind:class="read()" bind="rest"', 'Card'), errors: suggested('bind:class', wrap('bind:class="read()" bind:z="z" bind="rest"', 'Card')), options: [{ alphabetical: true }], output: null },
		// A control clamps its value to the current max: on an update, the written order of both effects decides.
		{ code: wrap('bind:value="value.value" bind:max="max.value"', 'input'), errors: suggested('bind:value, bind:max', wrap('bind:max="max.value" bind:value="value.value"', 'input')), options: [{ alphabetical: true }], output: null },
		{ code: wrap('bind:value="value.value" bind:max="max.value"', 'Card'), errors: error, options: [{ alphabetical: true }], output: wrap('bind:max="max.value" bind:value="value.value"', 'Card') },
		{ code: wrap('bind="rest" bind:value="value.value"', 'input'), errors: error, output: wrap('bind:value="value.value" bind="rest"', 'input') },
		// On a custom element `html` is literal text, which the parser leaves alone and the rule cannot analyze.
		{ code: wrap('html="not an expression" bind:title="title"', 'x-card'), errors: suggested('html', wrap('bind:title="title" html="not an expression"', 'x-card')), output: null },
		// The written order decides the value: neither a fix nor a suggestion.
		{ code: wrap('bind="rest" class="c" bind:class="classes"'), errors: error, output: null },
		{ code: wrap('bind="read()" id="a" bind:id="other"'), errors: error, output: null },
		{ code: wrap('bind:id="other" class="c" id="a"'), errors: error, output: null },
		{ code: wrap('bind:class="classes" class="c" id="a"'), errors: error, output: null },
		{ code: wrap('title="z" alt="a"'), errors: error, options: [{ alphabetical: true }], output: wrap('alt="a" title="z"') },
		{ code: wrap('bind:alt="alt" title="z"'), errors: error, options: [{ alphabetical: true }], output: wrap('title="z" bind:alt="alt"') },
		{ code: wrap('id="a" bind:title="title" class="c"'), errors: error, options: [{ order: ['bindings'] }], output: wrap('bind:title="title" id="a" class="c"') },
		{ code: wrap('bind:title="title"\r\n\t title="a\nb"\r\n\t id="\u{1f600}"'), errors: error, output: null },
		{ code: wrap('bind:alt="alt"\r\n\t title="a\nb"\r\n\t id="\u{1f600}"'), errors: error, output: wrap('title="a\nb"\r\n\t id="\u{1f600}"\r\n\t bind:alt="alt"') },
	],
	valid: [
		wrap('id="a" title="b" class="c" on:click="save"'),
		wrap('ref:card each:of="items" each:as="item" each:index="index" each:key="item.id" if:when="visible" is="Card" id="a" class="c" model="value" bind:title="title" bind="attrs" on:save="save" html="content"', 'component'),
		wrap('id="a" bind:modelValue="title" on:update:modelValue="save"', 'AppInput'),
		wrap('name="row" params="item"', 'snippet'),
		wrap('snippet="row" args="item"', 'render'),
		wrap('alt="a" bind:title="title"'),
		{ code: wrap('bind:class="classes" class="c" id="a"'), options: [{ order: ['bindings', 'attributes'] }] },
		{ code: wrap('each:of="items" each:as="item" each:index="index" each:key="item.id"'), options: [{ alphabetical: true }] },
	],
})

const config = {
	files: ['**/*.meeko'],
	languageOptions: { parser },
	plugins: { meeko: plugin },
	rules: { 'meeko/attributes-order': ['error', { alphabetical: true }], 'meeko/prefer-static-bindings': 'error' },
}
const orderConfig = { ...config, rules: { 'meeko/attributes-order': 'error' } }

test('fixes converge with static bindings and the Meeko Prettier plugin', async () => {
	const linter = new Linter()
	for (const input of [wrap('bind:alt="alt" class="c" bind:title="\'Save\'" id="a"'), wrap('style="color: red" title="a &amp; b" id="x"', 'Card'), wrap('bind="attrs" bind:alt="alt" class="c" id="a" on:click="save"')]) {
		const fixed = linter.verifyAndFix(input, config, { filename: 'Example.meeko' })
		assert.deepEqual(fixed.messages, [])
		const options = { filepath: 'Example.meeko', plugins: [meekoPrettierPlugin], singleAttributePerLine: true, useTabs: true }
		const formatted = await format(fixed.output, options)
		const again = linter.verifyAndFix(formatted, config, { filename: 'Example.meeko' })
		assert.equal(again.fixed, false)
		assert.deepEqual(again.messages, [])
		assert.equal(await format(again.output, options), formatted)
		assert.match(formatted, /\n\s+id=/)
	}
})

test('comments between attributes and duplicate spellings remain parser diagnostics', () => {
	for (const input of [wrap('class="c" <!-- keep --> id="a"'), wrap('class="c" id="a" id="b"')]) {
		const fixed = new Linter().verifyAndFix(input, config, { filename: 'Example.meeko' })
		assert.equal(fixed.fixed, false)
		assert.equal(fixed.output, input)
		assert.equal(fixed.messages[0]?.fatal, true)
	}
})

test('the rule is an error in recommended and defineEslint, and can be turned off', () => {
	assert.equal(plugin.configs.recommended.find(({ name }) => name === 'meeko/recommended').rules['meeko/attributes-order'], 'error')
	const reported = (config) => new Linter().verify(wrap('bind:title="title" id="x"'), config, { filename: 'Example.meeko' }).filter((entry) => entry.ruleId === 'meeko/attributes-order')
	assert.deepEqual(
		reported(defineEslint()).map(({ severity }) => severity),
		[2],
	)
	assert.deepEqual(reported(defineEslint({ rules: { 'meeko/attributes-order': 'off' } })), [])
})

test('compiler evaluation order is preserved for binding expressions', () => {
	const script = '<script lang="ts">function readA() { return "a" }; function readZ() { return "z" }</script>'
	const linter = new Linter()
	const input = script + wrap('class="c" bind:title="readA()" bind:translate="readZ()" id="a"')
	const fixed = linter.verifyAndFix(input, config, { filename: 'Example.meeko' })
	assert.equal(fixed.fixed, true)
	assert.deepEqual(fixed.messages, [])
	const calls = (source) => [...compile(source, 'Example.meeko').code.matchAll(/read[AZ]\(\)/g)].map((entry) => entry[0])
	assert.deepEqual(calls(fixed.output), calls(input))
	const unsafe = script + wrap('bind:title="readZ()" bind:alt="readA()"')
	assert.equal(linter.verifyAndFix(unsafe, config, { filename: 'Example.meeko' }).fixed, false)
	const manuallyReordered = unsafe.replace('bind:title="readZ()" bind:alt="readA()"', 'bind:alt="readA()" bind:title="readZ()"')
	assert.notDeepEqual(calls(unsafe), calls(manuallyReordered))
})

test('group fixes preserve compiled spread evaluation and converge', () => {
	const script = '<script lang="ts">function readA() { return "a" }; function readZ() { return {} }</script>'
	const linter = new Linter()
	const calls = (source) => [...compile(source, 'Example.meeko').code.matchAll(/read[AZ]\(\)/g)].map((entry) => entry[0])
	for (const attrs of ['bind:title="readA()" id="a" bind="readZ()"', 'bind="readZ()" id="a"', 'bind:title="readA()" class="c" id="a"']) {
		const input = script + wrap(attrs)
		const fixed = linter.verifyAndFix(input, config, { filename: 'Example.meeko' })
		assert.equal(fixed.fixed, true)
		assert.deepEqual(fixed.messages, [])
		assert.deepEqual(calls(fixed.output), calls(input))
		assert.equal(linter.verifyAndFix(fixed.output, config, { filename: 'Example.meeko' }).fixed, false)
	}
	// Moving class before a binding also moves its combined spread evaluation.
	const unsafe = script + wrap('bind:title="readA()" class="c" bind="readZ()"')
	const reordered = script + wrap('class="c" bind:title="readA()" bind="readZ()"')
	assert.notDeepEqual(calls(unsafe), calls(reordered))
	assert.equal(linter.verifyAndFix(unsafe, config, { filename: 'Example.meeko' }).fixed, false)
})

/** The attributes of the root element that `body` renders on the server, whatever their order. */
async function renderedAttributes(script, body) {
	const directory = await mkdtemp(join(tmpdir(), 'meeko-attributes-order-'))
	try {
		const code = compile(`${script}<template>${body}</template>`, join(directory, 'Example.meeko')).code.replaceAll(/from "(@meekojs\/meeko(?:\/internal)?)"/g, (_, name) => `from ${JSON.stringify(import.meta.resolve(name))}`)
		const file = join(directory, 'Example.mjs')
		await writeFile(file, ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext } }).outputText)
		const { renderToString } = await import(pathToFileURL(file).href)
		const opening = /^<\w+([^>]*)>/.exec(renderToString({}))[1]
		return [...opening.matchAll(/([\w:-]+)="([^"]*)"/g)]
			.map((entry) => `${entry[1]}=${entry[2]}`)
			.filter((entry) => !entry.startsWith('data-meeko'))
			.sort()
	} finally {
		await rm(directory, { force: true, recursive: true })
	}
}

test('fixing a spread renders the same attributes on the server', async () => {
	const script = '<script lang="ts">const rest = { id: "spread", title: "spread", class: "spread", style: "color: red", "data-only": "spread" }; const label = "own"; const classes = "bound"</script>'
	const linter = new Linter()
	for (const [body, expected] of [
		['<div bind="rest" id="own" bind:title="label"></div>', ['class=spread', 'data-only=spread', 'id=own', 'style=color: red', 'title=own']],
		['<div bind="rest" class="own" style="color: blue"></div>', ['class=own spread', 'data-only=spread', 'id=spread', 'style=color: red; color: blue', 'title=spread']],
		['<div bind="rest" bind:class="classes" bind:title="label"></div>', ['class=bound spread', 'data-only=spread', 'id=spread', 'style=color: red', 'title=own']],
		['<component is="\'section\'" bind="rest" class="own" bind:title="label"></component>', ['class=own spread', 'data-only=spread', 'id=spread', 'style=color: red', 'title=own']],
	]) {
		const fixed = linter.verifyAndFix(`${script}\n<template>${body}</template>`, orderConfig, { filename: 'Example.meeko' })
		assert.equal(fixed.fixed, true, body)
		assert.deepEqual(fixed.messages, [])
		const fixedBody = /<template>(.*)<\/template>/.exec(fixed.output)[1]
		assert.notEqual(fixedBody, body)
		assert.deepEqual(await renderedAttributes(script, body), expected)
		assert.deepEqual(await renderedAttributes(script, fixedBody), expected)
	}
})

test('a suggestion is offered for the editor and never applied by --fix', () => {
	const input = wrap('bind="rest" bind:title="read()"')
	const linter = new Linter()
	const [message] = linter.verify(input, orderConfig, { filename: 'Example.meeko' })
	assert.equal(message.fix, undefined)
	assert.match(message.suggestions[0].desc, /bind:title/)
	const fixed = linter.verifyAndFix(input, orderConfig, { filename: 'Example.meeko' })
	assert.equal(fixed.fixed, false)
	assert.equal(fixed.output, input)
})
