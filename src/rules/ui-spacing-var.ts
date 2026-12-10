import { ESLintUtils } from '@typescript-eslint/utils'

import { template, visit } from '../template'

type MessageId = 'unset' | 'replace'

/** `var(--spacing)` and `var(--spacing, fallback)`. */
const spacingVariable = /var\(\s*--spacing\s*[),]/gu
const spacingName = '--spacing'

/** The token that stands for the unit of the grid of UI (`--spacing` of Tailwind: 0.25rem). */
const unitToken = '--ui-space-1'

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/meeko/tree/main/packages/eslint-plugin/docs/rules/${name}.md`)<[], MessageId>({
	name: 'ui-spacing-var',
	meta: {
		type: 'problem',
		docs: { description: 'Avisa de var(--spacing) en las clases de @meekojs/ui, donde la variable no existe en el navegador.' },
		hasSuggestions: true,
		schema: [],
		messages: {
			unset: '`var(--spacing)` no está definida en el navegador: el tema de UI declara `--spacing` sólo como referencia (`@theme inline reference`), así que la clase compila y no pinta lo que dice. Usa `var(--ui-space-1)` (0,25 rem) o el paso de `--ui-space-*` que necesites (`var(--ui-space-12)` en vez de `calc(var(--spacing) * 12)`).',
			replace: 'Usar `var({{token}})`.',
		},
	},
	defaultOptions: [],
	create(context) {
		const source = context.sourceCode.text
		// The expressions of a template are also nodes of the AST, so a string in a binding is read twice.
		const seen = new Set<number>()

		/** Report every `var(--spacing` in `source.slice(start, end)`. */
		function check(start: number, end: number) {
			for (const match of source.slice(start, end).matchAll(spacingVariable)) {
				const matchStart = start + match.index
				if (seen.has(matchStart)) continue
				seen.add(matchStart)
				const nameStart = matchStart + match[0].indexOf(spacingName)
				context.report({
					loc: { start: context.sourceCode.getLocFromIndex(matchStart), end: context.sourceCode.getLocFromIndex(matchStart + match[0].length) },
					messageId: 'unset',
					suggest: [{ messageId: 'replace', data: { token: unitToken }, fix: (fixer) => fixer.replaceTextRange([nameStart, nameStart + spacingName.length], unitToken) }],
				})
			}
		}

		return {
			Literal(node) {
				if (typeof node.value === 'string' && node.parent?.type !== 'ImportDeclaration') check(node.range[0], node.range[1])
			},
			TemplateElement(node) {
				check(node.range[0], node.range[1])
			},
			'Program:exit'() {
				const body = template(context)
				if (!body) return
				visit(body, (node) => {
					for (const attribute of node.attrs ?? []) check(attribute.start, attribute.end)
				})
			},
		}
	},
})
