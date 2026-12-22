import * as typescriptParser from '@typescript-eslint/parser'
import { Linter, RuleTester } from 'eslint'
import assert from 'node:assert/strict'
import test from 'node:test'

import plugin, { defineEslint } from '../dist/index.js'

const rule = plugin.rules['no-signal-literal']
const tester = new RuleTester({ languageOptions: { parser: typescriptParser } })
const literal = (code, type = 'Signal<string>') => ({ code, errors: [{ data: { type }, messageId: 'literal' }] })

tester.run('no-signal-literal', rule, {
	invalid: [
		literal('function useParam(): Signal<string> { return { get value() { return read() }, set value(next) { write(next) } } }'),
		literal('const useParam = (): Signal<string> => ({ get value() { return read() }, set value(next) { write(next) } })'),
		literal('const state: Signal<string> = { value: "a" }'),
		literal('const state = { get value() { return "a" } } as Signal<string>'),
		literal('const state = { value: "a" } satisfies Signal<string>'),
		literal('function useParam(): ReadonlySignal<string> { return { get value() { return read() } } }', 'ReadonlySignal<string>'),
		literal('function useParam(): Meeko.Signal<string> { return { value: "a" } }', 'Meeko.Signal<string>'),
	],
	valid: [
		'function useParam(): Signal<string> { return lensSignal(() => read(), (next) => write(next)) }',
		'const state: Signal<number> = signal(0)',
		'const options: Options = { get value() { return 1 } }',
		'function useBox(): Box { return { value: 1 } }',
		'function useParam(): Signal<string> { return { ...base } as Signal<string> }',
		'function useParam() { return { get value() { return 1 } } }',
		'const params: Signal<string> = lensSignal(() => value, () => {}); const other = { value: 1 }',
		'function useParam(): Signal<string> { const handlers = { value: 1 }; return lensSignal(() => handlers.value, () => {}) }',
	],
})

test('no-signal-literal warns by default in defineEslint and in recommended', () => {
	const source = 'export function useParam(): Signal<string> { return { value: "a" } }'
	for (const config of [defineEslint(), plugin.configs.recommended]) {
		const found = new Linter().verify(source, config, { filename: 'use-param.ts' }).filter((message) => message.ruleId === 'meeko/no-signal-literal')
		assert.deepEqual(
			found.map((message) => message.severity),
			[1],
		)
	}
})
