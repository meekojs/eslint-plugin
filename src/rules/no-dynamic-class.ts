import type { TSESTree } from '@typescript-eslint/utils'

import { ESLintUtils } from '@typescript-eslint/utils'

import { forEachClassBinding, walkNodes } from '../class-bindings'

export interface NoDynamicClassOptions {
	/** Funciones cuyos argumentos son recetas de clases; por defecto, `defineTheme`. */
	functions?: string[]
	/** Expresiones regulares, escritas como texto, que se prueban contra la clase tal como se escribió (`tone-${hue}`). */
	allowPatterns?: string[]
}

type MessageId = 'dynamic'

interface DynamicToken {
	/** The class as written, with every interpolation as `${…}`. */
	text: string
	/** Indexes in `expressions` of the first and the last interpolation of the class. */
	first: number
	last: number
}

/**
 * The classes of a template literal that are built by interpolation: a token (text between spaces) that has a fixed
 * part and an interpolation. `${a} ${b}` are two whole classes and fine; `bg-${tone}-500` is not.
 */
function dynamicTokens(quasis: readonly TSESTree.TemplateElement[], expressions: readonly TSESTree.Expression[], sourceOf: (expression: TSESTree.Expression) => string): DynamicToken[] {
	const found: DynamicToken[] = []
	let current: (Partial<DynamicToken> & { text: string; fixed: boolean }) | undefined
	const close = () => {
		if (current?.fixed && current.first !== undefined && current.last !== undefined) found.push(current as DynamicToken)
		current = undefined
	}
	quasis.forEach((quasi, index) => {
		for (const piece of (quasi.value.cooked ?? quasi.value.raw).split(/(\s+)/u)) {
			if (!piece) continue
			if (/^\s+$/u.test(piece)) close()
			else {
				current ??= { text: '', fixed: false }
				current.text += piece
				current.fixed = true
			}
		}
		const expression = expressions[index]
		if (!expression) return
		current ??= { text: '', fixed: false }
		current.text += `\${${sourceOf(expression)}}`
		current.first ??= index
		current.last = index
	})
	close()
	return found
}

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/meeko/tree/main/packages/eslint-plugin/docs/rules/${name}.md`)<[NoDynamicClassOptions], MessageId>({
	name: 'no-dynamic-class',
	meta: {
		type: 'problem',
		docs: { description: 'Avisa de las clases de Tailwind construidas por interpolación, que Tailwind no ve y no genera.' },
		schema: [
			{
				type: 'object',
				properties: {
					functions: { type: 'array', items: { type: 'string' }, uniqueItems: true },
					allowPatterns: { type: 'array', items: { type: 'string' }, uniqueItems: true },
				},
				additionalProperties: false,
			},
		],
		messages: {
			dynamic: '`{{token}}` construye una clase por interpolación: Tailwind lee el código fuente sin ejecutarlo, así que no genera su CSS y la clase llega al HTML sin estilo. Escribe cada clase completa y elige entre ellas, por ejemplo con un mapa (`{ primary: "bg-primary-9", … }[tone]`).',
		},
	},
	defaultOptions: [{}],
	create(context, [{ functions = ['defineTheme'], allowPatterns = [] }]) {
		const recipes = new Set(functions)
		const expressions = allowPatterns.map((pattern) => new RegExp(pattern, 'u'))
		const source = context.sourceCode.text

		/** `base` is the offset in the file that the ranges of `template` are relative to. */
		function check(template: TSESTree.TemplateLiteral, base: number) {
			const sourceOf = (expression: TSESTree.Expression) => source.slice(base + expression.range[0], base + expression.range[1])
			for (const { text, first, last } of dynamicTokens(template.quasis, template.expressions, sourceOf)) {
				if (expressions.some((expression) => expression.test(text))) continue
				// From the `${` of the first interpolation to the `}` of the last one: a template element spans its delimiters.
				context.report({
					loc: { start: context.sourceCode.getLocFromIndex(base + template.quasis[first]!.range[1] - 2), end: context.sourceCode.getLocFromIndex(base + template.quasis[last + 1]!.range[0] + 1) },
					messageId: 'dynamic',
					data: { token: text },
				})
			}
		}

		/** Whether the node is part of the arguments of a call to one of the recipe functions. */
		function inRecipe(node: TSESTree.Node): boolean {
			for (let parent = node.parent; parent; parent = parent.parent) {
				if (parent.type === 'CallExpression' && parent.callee.type === 'Identifier' && recipes.has(parent.callee.name)) return true
			}
			return false
		}

		return {
			TemplateLiteral(node) {
				if (node.parent?.type !== 'TaggedTemplateExpression' && inRecipe(node)) check(node, 0)
			},
			'Program:exit'() {
				forEachClassBinding(context, (expression, base) => {
					walkNodes(expression, (node) => {
						if (node.type === 'TemplateLiteral') check(node, base)
					})
				})
			},
		}
	},
})
