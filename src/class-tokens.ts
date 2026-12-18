import type { TemplateAttribute } from '@meekojs/meeko/eslint'
import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

import { forEachClassBinding, walkNodes } from './class-bindings'
import { template, visit } from './template'

type Position = TSESTree.Position
type Location = { start: Position; end: Position }

/** Un token de clase encontrado en un literal, una plantilla de texto o un atributo de clase. */
export interface ClassToken {
	token: string
	/** Dónde se avisa: el token mismo o, si no se puede localizar, el literal o atributo que lo contiene. */
	loc: Location
	/** Posición del token en el archivo, o `undefined` si no se puede localizar (una entidad cambia la longitud). */
	start: number | undefined
}

// `ring` and `border` are also colors of their own utilities; the longest prefixes go first.
const colorUtility = /^(border-[xytrblse]|ring-offset|inset-shadow|inset-ring|placeholder|decoration|outline|divide|border|stroke|shadow|accent|caret|fill|from|ring|text|via|bg|to)-(.+)$/u

/** Split at `separator` outside of brackets and parentheses, like Tailwind does for variants and opacity. */
export function splitTop(value: string, separator: string): string[] {
	const parts: string[] = []
	let depth = 0
	let start = 0
	for (let index = 0; index < value.length; index++) {
		const char = value[index]
		if (char === '[' || char === '(') depth++
		else if (char === ']' || char === ')') depth = Math.max(0, depth - 1)
		else if (char === separator && depth === 0) {
			parts.push(value.slice(start, index))
			start = index + 1
		}
	}
	parts.push(value.slice(start))
	return parts
}

export interface ColorClass {
	/** La utilidad sin `!`, `-` ni opacidad: `bg-primary-9`. */
	core: string
	/** La utilidad sin variantes. */
	utility: string
	/** El prefijo de la utilidad de color: `bg`, `border-t`, `ring-offset`… */
	prefix: string
	/** El color que nombra: `primary-9`. */
	name: string
}

/** Lee una clase como utilidad de color (`hover:bg-primary-9/50` es `bg` con `primary-9`), o `undefined` si no lo es. */
export function parseColorClass(token: string): ColorClass | undefined {
	const utility = splitTop(token, ':').at(-1) ?? ''
	const core = splitTop(utility.replace(/^!/u, '').replace(/!$/u, '').replace(/^-/u, ''), '/')[0] ?? ''
	const match = colorUtility.exec(core)
	if (!match) return undefined
	return { core, utility, prefix: match[1] ?? '', name: match[2] ?? '' }
}

/**
 * Llama a `callback` con cada clase de lo que puede ser una lista de clases: los literales de texto, las partes fijas
 * de las plantillas de texto, `class`, `bind:class`, cualquier atributo que termine en `class`/`Class` y `ui`/`bind:ui`
 * de una plantilla `.meeko`. Una clase pegada a una interpolación (`bg-${x}-9`) es sólo un fragmento y no se lee.
 * Devuelve el listener de la regla.
 */
export function classTokenListener(context: TSESLint.RuleContext<string, readonly unknown[]>, callback: (entry: ClassToken) => void): Pick<TSESLint.RuleListener, 'Literal' | 'TemplateElement' | 'Program:exit'> {
	const source = context.sourceCode.text
	const seen = new Set<number>()
	const attributeLocation = (attribute: TemplateAttribute) => ({ start: context.sourceCode.getLocFromIndex(attribute.start), end: context.sourceCode.getLocFromIndex(attribute.end) })

	/** Check the class tokens of `text`; `raw` is how it was written and sits at `offset` in the file. */
	function check(text: string, raw: string, offset: number, fallback: Location, partial: { start: boolean; end: boolean }) {
		const tokens = [...text.matchAll(/\S+/gu)]
		// Where each token is written: at its own offset when the source is the text as it is; otherwise the token in
		// the same position of `raw`, when an escape elsewhere leaves it the same. Searching for the text could land
		// inside an earlier class (`peer-text-text text-text`).
		const written = raw === text ? tokens : [...raw.matchAll(/\S+/gu)]
		tokens.forEach((entry, position) => {
			const token = entry[0]
			// A token that touches an interpolation is only a fragment of the class.
			if ((position === 0 && partial.start && entry.index === 0) || (position === tokens.length - 1 && partial.end && entry.index + token.length === text.length)) return
			const same = written.length === tokens.length && written[position]?.[0] === token ? written[position] : undefined
			const start = same ? offset + same.index : undefined
			if (start !== undefined) {
				if (seen.has(start)) return
				seen.add(start)
			}
			const loc = start === undefined ? fallback : { start: context.sourceCode.getLocFromIndex(start), end: context.sourceCode.getLocFromIndex(start + token.length) }
			callback({ token, loc, start })
		})
	}

	function checkString(node: TSESTree.Literal | TSESTree.TemplateElement) {
		const parent = node.parent
		if (parent?.type === 'ImportDeclaration' || parent?.type === 'ExportAllDeclaration' || parent?.type === 'ExportNamedDeclaration') return
		if (node.type === 'Literal') {
			if (typeof node.value !== 'string') return
			check(node.value, source.slice(node.range[0] + 1, node.range[1] - 1), node.range[0] + 1, node.loc, { start: false, end: false })
			return
		}
		const quasis = (parent as TSESTree.TemplateLiteral | undefined)?.quasis ?? []
		const index = quasis.indexOf(node)
		check(node.value.cooked ?? node.value.raw, node.value.raw, node.range[0] + 1, node.loc, { start: index > 0, end: index < quasis.length - 1 })
	}

	/** Check the strings of a class expression: `base` is where it starts in the file. */
	function checkExpression(expression: TSESTree.Node[], base: number, fallback: Location) {
		walkNodes(expression, (node) => {
			if (node.type === 'Literal' && typeof node.value === 'string') {
				const [start, end] = node.range
				check(node.value, source.slice(base + start + 1, base + end - 1), base + start + 1, fallback, { start: false, end: false })
			} else if (node.type === 'TemplateLiteral') {
				const quasis = node.quasis
				quasis.forEach((quasi, index) => check(quasi.value.cooked ?? quasi.value.raw, quasi.value.raw, base + quasi.range[0] + 1, fallback, { start: index > 0, end: index < quasis.length - 1 }))
			}
		})
	}

	/** The static `class`, `inputClass`… and `ui` attributes: their value is the list of classes. */
	function checkStaticAttribute(attribute: TemplateAttribute) {
		if (!/^(?:[\w-]*[cC]lass|ui)$/u.test(attribute.name) || !attribute.value) return
		const attributeText = source.slice(attribute.start, attribute.end)
		const equals = attributeText.indexOf('=')
		if (equals < 0) return
		const valueStart = attribute.start + equals + 1 + (/^["']/u.test(attributeText.slice(equals + 1)) ? 1 : 0)
		// An entity or a line ending changes the length of the value: then it cannot be located, and the report goes on the attribute.
		const located = source.slice(valueStart, valueStart + attribute.value.length) === attribute.value
		check(attribute.value, located ? attribute.value : '', located ? valueStart : 0, attributeLocation(attribute), { start: false, end: false })
	}

	return {
		Literal: checkString,
		TemplateElement: checkString,
		'Program:exit'() {
			const body = template(context)
			if (body) visit(body, (node) => node.attrs?.forEach(checkStaticAttribute))
			forEachClassBinding(context, (expression, base, attribute) => checkExpression(expression, base, attributeLocation(attribute)))
		},
	}
}
