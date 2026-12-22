import type { TemplateNode } from '@meekojs/meeko/eslint'

import { isSelfClosableElement } from '@meekojs/meeko/eslint'
import { ESLintUtils } from '@typescript-eslint/utils'

import { template, visit } from '../template'

/** Forma de cierre exigida para una categoría de elementos. */
export type SelfClosingMode = 'always' | 'any' | 'never'

/** Opciones de `meeko/html-self-closing`. */
export interface HtmlSelfClosingOptions {
	/** Etiquetas de componente (`<AppButton>`), `<component is>`, `<render>` y `<snippet>`. */
	component?: SelfClosingMode
	/** Elementos HTML: `normal` (`<div>`, `<my-element>`) y `void` (`<input>`, `<br>`). */
	html?: { normal?: SelfClosingMode; void?: SelfClosingMode }
	/** Trata como vacío el contenido formado sólo por saltos de línea y sangría. Por defecto, `false`. */
	ignoreWhitespace?: boolean
	/** Elementos MathML, `<math>` incluido. */
	math?: SelfClosingMode
	/** Elementos SVG, `<svg>` incluido. */
	svg?: SelfClosingMode
}

type Category = 'component' | 'math' | 'normal' | 'svg' | 'void'

const svgNamespace = 'http://www.w3.org/2000/svg'
const mathNamespace = 'http://www.w3.org/1998/Math/MathML'
// The parser's void elements: they never have content or an end tag.
const voidElements = new Set(['area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img', 'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const meekoTags = new Set(['component', 'render', 'snippet'])
const mode = { enum: ['always', 'never', 'any'], type: 'string' as const }

function category(node: TemplateNode): Category | undefined {
	const tag = node.tagName
	if (!tag) return undefined
	if (node.componentName || meekoTags.has(tag)) return 'component'
	if (node.namespaceURI === svgNamespace) return 'svg'
	if (node.namespaceURI === mathNamespace) return 'math'
	if (voidElements.has(tag)) return 'void'
	// `<template>`, `<script>`, `<style>` and unknown elements cannot close themselves.
	return isSelfClosableElement(tag) ? 'normal' : undefined
}

/** Only line breaks and their indentation: whitespace with at least one line break. */
const layoutWhitespace = /^[\t\f ]*(?:\r\n?|\n)[\t\n\f\r ]*$/

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)({
	create(context, [options]) {
		const modes: Record<Category, SelfClosingMode> = {
			component: options.component ?? 'always',
			math: options.math ?? 'always',
			normal: options.html?.normal ?? 'always',
			svg: options.svg ?? 'always',
			void: options.html?.void ?? 'always',
		}
		const empty = (node: TemplateNode): boolean => {
			const children = [...(node.childNodes ?? []), ...(node.content?.childNodes ?? [])]
			// A text node is rendered: whitespace counts unless the option says otherwise.
			return children.every((child) => options.ignoreWhitespace && child.nodeName === '#text' && layoutWhitespace.test(child.value ?? ''))
		}
		return {
			'Program:exit'() {
				const body = template(context)
				if (!body) return
				const text = context.sourceCode.text
				visit(body, (node) => {
					const kind = category(node)
					const location = node.sourceCodeLocation
					if (!kind || !location?.startTag || modes[kind] === 'any') return
					const base = node.start - location.startOffset
					const start = base + location.startTag.startOffset
					const close = base + location.startTag.endOffset - 1
					if (text[close] !== '>') return
					const name = /^<([^\s/>]+)/.exec(text.slice(start, start + 256))?.[1]
					if (!name) return
					// An unquoted value keeps its `/`: `<input value=a/>` is not self-closing.
					const lastAttribute = node.attrs?.at(-1)
					const selfClosing = text[close - 1] === '/' && (lastAttribute?.end ?? 0) < close
					const loc = { end: context.sourceCode.getLocFromIndex(close + 1), start: context.sourceCode.getLocFromIndex(start) }
					if (modes[kind] === 'always' && !selfClosing) {
						const endTag = location.endTag
						// An element without its end tag (`<li>` closed by the next one) is left alone.
						if (kind !== 'void' && (!endTag || !empty(node))) return
						const replacement = /\s/.test(text[close - 1] ?? '') ? '/>' : ' />'
						const end = kind === 'void' ? close + 1 : base + endTag!.endOffset
						context.report({ data: { name }, fix: (fixer) => fixer.replaceTextRange([close, end], replacement), loc, messageId: 'always' })
					} else if (modes[kind] === 'never' && selfClosing) {
						// `/` alone on its line keeps the layout of one attribute per line.
						let from = close - 1
						const lineStart = text.lastIndexOf('\n', from - 1)
						if (text.slice(lineStart + 1, from).trim()) while (from > start && /[\t ]/.test(text[from - 1]!)) from--
						const replacement = kind === 'void' ? '>' : `></${name}>`
						context.report({ data: { name, replacement: kind === 'void' ? `<${name}>` : `<${name}></${name}>` }, fix: (fixer) => fixer.replaceTextRange([from, close + 1], replacement), loc, messageId: 'never' })
					}
				})
			},
		}
	},
	defaultOptions: [{}] as [HtmlSelfClosingOptions],
	meta: {
		docs: { description: 'Exige o prohíbe cerrar con /> los elementos y componentes sin contenido de la plantilla.' },
		fixable: 'code',
		messages: {
			always: 'Cierra <{{name}}> con /> porque no tiene contenido.',
			never: 'No cierres <{{name}}> con />; escribe {{replacement}}.',
		},
		schema: [
			{
				additionalProperties: false,
				properties: {
					component: mode,
					html: { additionalProperties: false, properties: { normal: mode, void: mode }, type: 'object' },
					ignoreWhitespace: { type: 'boolean' },
					math: mode,
					svg: mode,
				},
				type: 'object',
			},
		],
		type: 'layout',
	},
	name: 'html-self-closing',
})
