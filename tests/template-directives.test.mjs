import { Linter } from 'eslint'
import assert from 'node:assert/strict'
import test from 'node:test'

import plugin from '../dist/index.js'
import parser from '../dist/parser.js'

const config = [
	{
		files: ['**/*.meeko'],
		languageOptions: { parser },
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		plugins: { meeko: plugin },
		rules: { 'meeko/button-has-type': 'error', 'meeko/no-autofocus': 'error' },
	},
]
const file = (template) => `<script lang="ts">\nconst id = 1\n</script>\n<template>\n${template}\n</template>\n`
const lint = (template) => new Linter().verify(file(template), config, 'a.meeko').map(({ ruleId, line, message }) => `${line} ${ruleId ?? message}`)

const cases = [
	['a directive for the next line', '<!-- eslint-disable-next-line meeko/no-autofocus -->\n<input autofocus />', []],
	['a description after --', '<!-- eslint-disable-next-line meeko/no-autofocus -- it only mounts when opened -->\n<input autofocus />', []],
	['only the next line', '<!-- eslint-disable-next-line meeko/no-autofocus -->\n<input autofocus />\n<input autofocus />', ['7 meeko/no-autofocus']],
	['only the named rule', '<!-- eslint-disable-next-line meeko/no-autofocus -->\n<button autofocus></button>', ['6 meeko/button-has-type']],
	['a range inside a component', '<UIDrawer>\n<!-- eslint-disable meeko/no-autofocus -->\n<input\n\tautofocus\n/>\n<!-- eslint-enable meeko/no-autofocus -->\n<input autofocus />\n</UIDrawer>', ['11 meeko/no-autofocus']],
	['an unused directive', '<!-- eslint-disable-next-line meeko/no-autofocus -->\n<input />', ["5 Unused eslint-disable directive (no problems were reported from 'meeko/no-autofocus')."]],
	['a comment that only mentions it', '<!-- see eslint-disable-next-line -->\n<input autofocus />', ['6 meeko/no-autofocus']],
]

for (const [name, template, problems] of cases) {
	test(`ESLint directives in the comments of the template: ${name}`, () => {
		assert.deepEqual(lint(template), problems)
	})
}

test('the fix of an unused directive removes the whole HTML comment, or only the rule that is not needed', () => {
	const fix = (template) => new Linter().verifyAndFix(file(template), config, 'a.meeko').output
	assert.equal(fix('<p>a</p><!-- eslint-disable-line meeko/no-autofocus -->'), file('<p>a</p> '))
	assert.equal(fix('<!-- eslint-disable-next-line meeko/no-autofocus, meeko/button-has-type -->\n<input autofocus />'), file('<!-- eslint-disable-next-line meeko/no-autofocus -->\n<input autofocus />'))
})
