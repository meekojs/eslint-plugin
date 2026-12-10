import type { TemplateAttribute } from '@meekojs/meeko/eslint'
import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import { parseForESLint } from '@typescript-eslint/parser'

import { template, visit } from './template'

/** The bound attributes whose expression is a list of classes: `bind:class`, `bind:inputClass`… and `bind:ui`, the classes of the slots of a component. */
const classBinding = /^bind:(?:[\w-]*[cC]lass|ui)$/u

/**
 * Parse the expression of every class binding of the template. `base` is the offset in the file that the ranges of
 * the expression's nodes are relative to, so `source.slice(base + node.range[0], base + node.range[1])` is the node
 * as it was written. Bindings that cannot be located in the file (an entity changes the length of the value) or do
 * not parse are skipped.
 */
export function forEachClassBinding(context: TSESLint.RuleContext<string, readonly unknown[]>, callback: (expression: TSESTree.Node[], base: number, attribute: TemplateAttribute) => void): void {
	const body = template(context)
	if (!body) return
	const source = context.sourceCode.text
	visit(body, (node) => {
		for (const attribute of node.attrs ?? []) {
			if (!classBinding.test(attribute.name) || !attribute.value) continue
			const attributeText = source.slice(attribute.start, attribute.end)
			const equals = attributeText.indexOf('=')
			if (equals < 0) continue
			const valueStart = attribute.start + equals + 1 + (/^["']/u.test(attributeText.slice(equals + 1)) ? 1 : 0)
			if (source.slice(valueStart, valueStart + attribute.value.length) !== attribute.value) continue
			let expression: TSESTree.Node[]
			try {
				// The parentheses make an object literal an expression: the offsets of the parsed text are one more than the file's.
				expression = parseForESLint(`(${attribute.value})`, { range: true }).ast.body
			} catch {
				continue
			}
			callback(expression, valueStart - 1, attribute)
		}
	})
}

/** Visit `node` and every node under it, in source order. */
export function walkNodes(node: unknown, callback: (node: TSESTree.Node) => void): void {
	if (!node || typeof node !== 'object') return
	if (Array.isArray(node)) {
		for (const child of node) walkNodes(child, callback)
		return
	}
	if (typeof (node as { type?: unknown }).type === 'string') callback(node as TSESTree.Node)
	for (const [key, child] of Object.entries(node)) if (key !== 'parent' && key !== 'loc' && key !== 'range') walkNodes(child, callback)
}
