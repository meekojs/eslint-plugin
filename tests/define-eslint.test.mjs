import { Linter } from 'eslint'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import plugin, { defineEslint } from '../dist/index.js'
import parser from '../dist/parser.js'
import { typeScriptRuleSchemaHash } from '../dist/typescript-rules.generated.js'
import { generatedTypes, schemaHash } from '../scripts/generate-rule-types.mjs'

const messages = (source, filename, config = defineEslint()) => new Linter().verify(source, config, { filename })

test('defineEslint enables JS, syntax-only TS and Meeko defaults with separate scopes', () => {
	assert.ok(messages('const unused = 1;', 'app.js').some((message) => message.ruleId === 'unused-imports/no-unused-vars'))
	assert.ok(messages('const unused: number = 1;', 'app.ts').some((message) => message.ruleId === 'unused-imports/no-unused-vars'))
	const offConfig = defineEslint({ unusedImports: false })
	assert.ok(messages('const unused = 1;', 'app.js', offConfig).some((message) => message.ruleId === 'no-unused-vars'))
	assert.ok(messages('const unused: number = 1;', 'app.ts', offConfig).some((message) => message.ruleId === '@typescript-eslint/no-unused-vars'))
	assert.ok(messages('<template><button>Save</button></template>', 'App.meeko').some((message) => message.ruleId === 'meeko/button-has-type' && message.severity === 2))
	assert.ok(messages('<script lang="ts">debugger;</script><template></template>', 'App.meeko').some((message) => message.ruleId === 'no-debugger'))
	assert.deepEqual(messages('<script lang="ts">const title = "Hi";</script><template>{title}</template>', 'App.meeko'), [])
})

test('plugin and parser report the published package version, which ESLint uses to invalidate its cache', async () => {
	const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
	assert.deepEqual([plugin.meta.version, parser.meta.version], [version, version])
})

test('prefer-ui-components is off for consumers until a project turns it on, because using UI is a choice', () => {
	const source = '<template><table></table></template>'
	const rule = 'meeko/prefer-ui-components'
	assert.ok(!messages(source, 'App.meeko').some((message) => message.ruleId === rule))
	assert.ok(messages(source, 'App.meeko', defineEslint({ rules: { [rule]: 'error' } })).some((message) => message.ruleId === rule))
})

test('ui-color-tokens is opt-in and reads TypeScript files and Meeko components', () => {
	const rule = 'meeko/ui-color-tokens'
	const on = defineEslint({ rules: { [rule]: 'error' } })
	assert.deepEqual(messages("export const a = 'text-text'", 'theme.ts'), [])
	assert.deepEqual(messages('<template><p class="text-text">a</p></template>', 'App.meeko'), [])
	assert.ok(messages("export const a = 'text-text'", 'theme.ts', on).some((message) => message.ruleId === rule))
	assert.ok(messages('<template><p class="text-text">a</p></template>', 'App.meeko', on).some((message) => message.ruleId === rule))
	assert.ok(messages("export const a = 'text-text'", 'theme.ts', defineEslint({ meeko: false, rules: { [rule]: 'error' } })).some((message) => message.ruleId === rule))
})

test('rule namespaces are applied only to languages with registered plugins', () => {
	const config = defineEslint({ rules: { '@typescript-eslint/no-explicit-any': 'off', 'meeko/button-has-type': 'error', 'no-debugger': 'off' } })
	assert.deepEqual(messages('debugger;', 'app.js', config), [])
	assert.deepEqual(messages('const value: any = 1; export {value};', 'app.ts', config), [])
	assert.equal(messages('<template><button>Save</button></template>', 'App.meeko', config)[0].severity, 2)
	assert.deepEqual(messages('<script lang="ts">debugger;</script><template></template>', 'App.meeko', config), [])
})

test('options disable independent language presets and reject invalid namespace combinations', () => {
	const meekoOnly = defineEslint({ javascript: false, typescript: false, unusedImports: false, rules: { '@typescript-eslint/no-unused-vars': 'error' } })
	assert.deepEqual(messages('<template><p>Hi</p></template>', 'App.meeko', meekoOnly), [])
	const jsOnly = defineEslint({ typescript: false, meeko: false })
	assert.ok(messages('const unused = 1;', 'app.js', jsOnly).some((message) => message.ruleId === 'unused-imports/no-unused-vars'))
	assert.throws(() => defineEslint({ javascript: false, typescript: false, meeko: false }), /at least one/)
	assert.throws(() => defineEslint({ meeko: false, rules: { 'meeko/button-has-type': 'off' } }), /requires meeko/)
	assert.throws(() => defineEslint({ typescript: false, meeko: false, rules: { '@typescript-eslint/no-unused-vars': 'off' } }), /requires typescript or meeko/)
	assert.throws(() => defineEslint({ javascript: 'yes' }), /boolean/)
	assert.throws(() => defineEslint({ ignores: 'dist' }), /array of strings/)
	assert.throws(() => defineEslint({ rules: { 'meeko/unknown': 'error' } }), /unknown rule/)
	assert.throws(() => defineEslint({ rules: { 'other/rule': 'error' } }), /additional plugins in an override/)
	assert.throws(() => defineEslint({ rules: { '@typescript-eslint/no-floating-promises': 'error' } }), /requires type information/)
	assert.doesNotThrow(() => defineEslint({ rules: { '@typescript-eslint/no-floating-promises': 'off' } }))
	assert.doesNotThrow(() => defineEslint({ rules: { '@typescript-eslint/no-floating-promises': [0] } }))
})

test('default and additional ignores are global, and trailing overrides win', () => {
	const config = defineEslint({ ignores: ['**/custom/**'], rules: { 'no-debugger': 'error' } }, { files: ['**/*.js'], rules: { 'no-debugger': 'off' } })
	for (const path of ['node_modules/a.js', 'dist/a.js', '.meeko/a.js', 'custom/a.js']) {
		assert.ok(messages('debugger;', path, config).every((message) => message.ruleId === null))
	}
	assert.deepEqual(messages('debugger;', 'app.js', config), [])
	assert.ok(Array.isArray(config))
	assert.equal(config.at(-1).rules['no-debugger'], 'off')
})

test('generated TypeScript rule options match the pinned public schemas', async () => {
	assert.equal(typeScriptRuleSchemaHash, schemaHash)
	assert.equal(await readFile(new URL('../src/typescript-rules.generated.ts', import.meta.url), 'utf8'), generatedTypes())
})

test('consumer type checks known rule options and rejects typos and invalid tuples', () => {
	const tsc = fileURLToPath(new URL('../bin/tsc6', import.meta.resolve('typescript')))
	execFileSync(process.execPath, [tsc, '--ignoreConfig', '--noEmit', '--strict', '--skipLibCheck', '--module', 'nodenext', '--target', 'es2022', fileURLToPath(new URL('./types/consumer.ts', import.meta.url))], { stdio: 'pipe' })
})

test('component style rules are errors by default, scoped to Meeko files, and can be turned off', () => {
	const source = '<script lang="ts">defineEmits<{save: []}>(); defineProps<{title: string}>();</script><template><p bind:title="\'Hello\'"></p></template>'
	const styleRules = ['meeko/html-self-closing', 'meeko/order-macros', 'meeko/padding-line-between-macros', 'meeko/prefer-static-bindings']
	const reported = (config) =>
		[
			...new Set(
				messages(source, 'App.meeko', config)
					.filter(({ severity }) => severity === 2)
					.map(({ ruleId }) => ruleId),
			),
		].sort()
	assert.deepEqual(reported(defineEslint()), styleRules)
	assert.deepEqual(reported(defineEslint({ rules: Object.fromEntries(styleRules.map((name) => [name, 'off'])) })), [])
	const fixed = new Linter().verifyAndFix(source, defineEslint(), { filename: 'App.meeko' })
	assert.deepEqual(fixed.messages, [])
	assert.match(fixed.output, /defineProps<\{title: string\}>\(\);\s*defineEmits/)
	assert.match(fixed.output, /<p title="Hello" \/>/)
	assert.deepEqual(messages('export const value = 1;', 'app.ts'), [])
	assert.deepEqual(messages('export const value = 1;', 'app.js'), [])
	assert.throws(() => defineEslint({ meeko: false, rules: { 'meeko/order-macros': 'error' } }), /requires meeko/)
})

test('type imports are separate, prefer-const allows a read before the assignment and stale disables fail', () => {
	const fixed = new Linter().verifyAndFix("import { URL } from 'node:url'\nexport const value: URL | undefined = undefined\n", defineEslint(), { filename: 'app.ts' })
	assert.match(fixed.output, /^import type \{ URL \} from 'node:url'/)
	assert.deepEqual(messages('let child\nconst stop = () => child?.kill()\nchild = start()\nexport { stop }\n', 'app.ts'), [])
	assert.ok(messages('let value = 1\nexport { value }\n', 'app.ts').some(({ ruleId }) => ruleId === 'prefer-const'))
	const stale = messages('// eslint-disable-next-line no-debugger\nexport const value = 1\n', 'app.ts')
	assert.deepEqual(
		stale.map(({ ruleId, severity }) => [ruleId, severity]),
		[[null, 2]],
	)
})

test('JavaScript that runs in Node sees its globals, and browser JavaScript does not', () => {
	const source = 'process.exit(Buffer.byteLength(""))\n'
	for (const filename of ['scripts/build.js', 'tests/app.js', 'tool.mjs', 'eslint.config.js']) assert.deepEqual(messages(source, filename), [], filename)
	assert.deepEqual(messages('module.exports = require("x")(__dirname, __filename)\n', 'tool.cjs'), [])
	assert.deepEqual(
		messages('console.log(__dirname)\n', 'tool.mjs').map(({ ruleId }) => ruleId),
		['no-undef'],
	)
	assert.deepEqual(
		messages(source, 'public/app.js').map(({ ruleId }) => ruleId),
		['no-undef', 'no-undef'],
	)
})

test('rules-of-composables does not apply to server handlers and tests', () => {
	const source = 'import { useDb } from "./db"\nexport function handler() { return useDb() }\n'
	assert.ok(messages(source, 'app/composables/handler.ts').some(({ ruleId }) => ruleId === 'meeko/rules-of-composables'))
	for (const filename of ['server/api/users.ts', 'tests/db.test.ts', 'server/routes/list.js']) assert.deepEqual(messages(source, filename), [], filename)
})

test('type import fixes compose with import sorting and removal in both scripts', () => {
	const source = `<script server lang="ts">import { URL } from 'node:url'; export const base: URL | undefined = undefined;</script>
<script lang="ts">import { URL } from 'node:url'; const url: URL | undefined = undefined;</script><template>{url}</template>`
	const config = defineEslint({
		perfectionist: true,
		unusedImports: true,
		rules: {
			'@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports', prefer: 'type-imports' }],
		},
	})
	const linter = new Linter()
	const fixed = linter.verifyAndFix(source, config, { filename: 'App.meeko' })
	assert.deepEqual(fixed.messages, [])
	assert.equal((fixed.output.match(/import type/g) ?? []).length, 2)
	assert.match(fixed.output, /<\/script>\s*<script lang="ts">/)
	assert.equal(linter.verifyAndFix(fixed.output, config, { filename: 'App.meeko' }).fixed, false)
})

test('type import fixes never merge same-source imports across server and component scripts', () => {
	const config = defineEslint({
		perfectionist: true,
		unusedImports: true,
		rules: {
			'@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports', prefer: 'type-imports' }],
		},
	})
	const server = `<script server lang="ts">import type { URL } from 'node:url'; export const base: URL | undefined = undefined;</script>`
	const client = `<script lang="ts">import { URL, URLSearchParams } from 'node:url'; const url: URL | undefined = undefined; const query = new URLSearchParams();</script>`
	for (const [first, second] of [
		[server, client],
		[client, server],
	]) {
		const linter = new Linter()
		const fixed = linter.verifyAndFix(first + second + '<template>{url}{query}</template>', config, { filename: 'App.meeko' })
		assert.deepEqual(fixed.messages, [])
		const scripts = [...fixed.output.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
		assert.equal(scripts.length, 2)
		for (const script of scripts) assert.equal((script[1].match(/import type\s*\{\s*URL\s*\}/g) ?? []).length, 1)
		assert.equal(linter.verifyAndFix(fixed.output, config, { filename: 'App.meeko' }).fixed, false)
	}
})

test('type import consistency preserves template component values and generic type references', () => {
	const config = defineEslint({
		perfectionist: true,
		unusedImports: true,
		rules: {
			'@typescript-eslint/consistent-type-imports': 'error',
		},
	})
	const source = `<script lang="ts" generic="T extends User">import Card from './Card.meeko'; import { User } from './types'; const props = defineProps<{ user: T }>();</script><template><Card bind:user="props.user" /></template>`
	const linter = new Linter()
	const fixed = linter.verifyAndFix(source, config, { filename: 'App.meeko' })
	assert.deepEqual(fixed.messages, [])
	assert.match(fixed.output, /import Card from/)
	assert.match(fixed.output, /import type\s*\{\s*User\s*\}/)
	assert.equal(linter.verifyAndFix(fixed.output, config, { filename: 'App.meeko' }).fixed, false)
})
