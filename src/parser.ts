import type { TemplateNode } from '@meekojs/meeko/eslint'
import type { ParserOptions } from '@typescript-eslint/parser'
import type { TSESTree } from '@typescript-eslint/utils'

import { locate, MeekoCompileError } from '@meekojs/meeko/eslint'
import { parseForESLint as parseTypeScript } from '@typescript-eslint/parser'

import { relocate, Source } from './source'
import { packageVersion } from './version'

interface Point {
	column: number
	line: number
}
interface Node {
	[key: string]: unknown
	loc: { end: Point; start: Point }
	range: [number, number]
	type: string
}

export type MeekoParserServices = {
	readonly isMeeko: true
	/** Rangos de los scripts originales; excluyen la plantilla y el scaffolding del análisis. */
	readonly scriptRanges: ReadonlyArray<{ end: number; start: number }>
	readonly templateBody: TemplateNode
} & ReturnType<typeof parseTypeScript>['services']

export const meta = { name: '@meekojs/eslint-plugin/parser', version: packageVersion }

const directive = /^<!--\s*eslint-(?:disable(?:-next-line|-line)?|enable)(?=\s|-->)[\s\S]*-->$/

/** The comments of the template that turn ESLint rules off or on; the others are not JavaScript comments for any rule. */
function* directiveComments(node: TemplateNode, text: string): Generator<{ end: number; start: number }> {
	if (node.nodeName === '#comment' && directive.test(text.slice(node.start, node.end))) yield { end: node.end, start: node.start }
	for (const child of [...(node.childNodes ?? []), ...(node.content?.childNodes ?? [])]) yield* directiveComments(child, text)
}

/** Parse component scopes with TypeScript-ESLint, then restore original source nodes and ranges. */
export function parseForESLint(text: string, options: ParserOptions = {}): Omit<ReturnType<typeof parseTypeScript>, 'services'> & { services: MeekoParserServices } {
	if (options.project || options.projectService || options.programs) {
		throw new Error('Meeko ESLint currently supports syntax-only linting; use meeko check for type checking and disable project/projectService/programs for .meeko files')
	}
	const filename = options.filePath ?? 'component.meeko'
	let source: Source
	try {
		source = new Source(text, filename)
	} catch (error) {
		if (!(error instanceof MeekoCompileError)) throw error
		throw Object.assign(new SyntaxError(error.diagnostic.message), {
			column: error.diagnostic.location.column,
			index: error.diagnostic.location.offset,
			lineNumber: error.diagnostic.location.line,
		})
	}
	let result: ReturnType<typeof parseTypeScript>
	try {
		result = parseTypeScript(source.code, {
			...options,
			comment: true,
			filePath: filename.replace(/\.meeko$/, '.ts'),
			loc: true,
			range: true,
			sourceType: 'module',
			tokens: true,
		})
	} catch (error) {
		if (typeof error === 'object' && error !== null && 'index' in error && typeof error.index === 'number') {
			const index = source.offset(error.index)
			const point = locate(text, index)
			throw relocate(error, index, point.line, point.column)
		}
		throw error
	}
	const manager = result.scopeManager
	// A server block must never capture a declaration from the component script. Its wrapper only
	// supplies a scope to the analyzer, not a JavaScript closure between the two execution worlds.
	if (source.serverRange && manager.globalScope) {
		const [start, end] = source.serverRange
		for (const scope of manager.scopes)
			for (const reference of scope.references) {
				const at = reference.identifier.range[0]
				if (at < start || at >= end || !reference.resolved) continue
				const variable = reference.resolved
				if (!variable.defs.some((definition) => definition.name.range[0] < start || definition.name.range[0] >= end)) continue
				const index = variable.references.indexOf(reference)
				if (index >= 0) variable.references.splice(index, 1)
				reference.resolved = null
				if (!manager.globalScope.through.includes(reference)) manager.globalScope.through.push(reference)
			}
	}
	// The compiler consumes the server block exports (`route`, loaded data). Their reads are synthetic and
	// leave the AST, so flow rules such as no-useless-assignment would see an assignment nobody reads.
	if (source.serverExports.length)
		for (const scope of manager.scopes) {
			if (scope.type !== 'function' || (scope.block as { id?: null | { name?: string } }).id?.name !== '__meeko_server') continue
			for (const variable of scope.variables) if (source.serverExports.includes(variable.name)) variable.eslintUsed = true
		}
	// Scope scaffolding introduces internal names and default list indexes, not user variables.
	for (const scope of manager.scopes)
		for (const variable of scope.variables) {
			if (variable.identifiers.length && variable.identifiers.every((identifier) => !source.original(...identifier.range))) variable.eslintUsed = true
		}
	const keys = result.visitorKeys
	// Hidden scaffolding still participates in reference analysis. Give those identifiers their
	// original parent chain too; ESLint only assigns parents to nodes exposed by our visitor keys.
	const parents = (node: Node, parent: Node | null): void => {
		node.parent = parent
		for (const key of keys[node.type] ?? []) {
			const value = node[key]
			if (Array.isArray(value))
				for (const child of value) {
					if (child) parents(child as Node, node)
				}
			else if (value && typeof value === 'object' && 'type' in value) parents(value as Node, node)
		}
	}
	parents(result.ast as unknown as Node, null)
	const lines = [0, ...[...text.matchAll(/\r\n|\r|\n/g)].map((match) => match.index + match[0].length)]
	const point = (offset: number): Point => {
		let low = 0
		let high = lines.length - 1
		while (low < high) {
			const middle = (low + high + 1) >>> 1
			if (lines[middle] <= offset) low = middle
			else high = middle - 1
		}
		return { column: offset - lines[low], line: low + 1 }
	}
	const position = (node: Node): void => {
		const start = source.offset(node.range[0])
		const end = source.offset(node.range[1], true)
		node.range = [Math.min(start, end), Math.max(start, end)]
		node.loc = { end: point(node.range[1]), start: point(node.range[0]) }
	}
	const restore = (node: Node, root = false): Node | undefined => {
		const original = source.original(...node.range)
		const children: Node[] = []
		for (const key of keys[node.type] ?? []) {
			const value = node[key]
			if (Array.isArray(value)) {
				const restored = value.map((child: Node | null) => (child ? restore(child) : child)).filter((child) => child !== undefined)
				node[key] = restored
				children.push(...restored.filter((child): child is Node => child !== null))
			} else if (value && typeof value === 'object' && 'type' in value) {
				const child = restore(value as Node)
				node[key] = child
				if (child) children.push(child)
			}
		}
		if (root) {
			node.range = [0, text.length]
			node.loc = { end: point(text.length), start: point(0) }
		} else {
			position(node)
			if (!original) {
				if (!children.length) return undefined
				node.type = 'MeekoScope'
				node.children = children
			}
		}
		return node
	}
	// Remove generated delimiters: ESLint fixes must always address actual source tokens.
	const tokens = result.ast.tokens?.filter((token) => source.original(...token.range)) ?? []
	const comments = result.ast.comments?.filter((comment) => source.original(...comment.range)) ?? []
	for (const token of [...tokens, ...comments]) position(token as unknown as Node)
	// ESLint reads its directives from the comments of the tree, and its own fix for an unused one finds
	// them by their text, so an HTML comment passes as a block comment with the range of the source.
	for (const { end, start } of directiveComments(source.template, text)) {
		comments.push({ loc: { end: point(end), start: point(start) }, range: [start, end], type: 'Block', value: text.slice(start + '<!--'.length, end - '-->'.length) } as unknown as TSESTree.Comment)
	}
	restore(result.ast as unknown as Node, true)
	result.ast.tokens = tokens.sort((a, b) => a.range[0] - b.range[0])
	result.ast.comments = comments.sort((a, b) => a.range[0] - b.range[0])
	// Import cleanup/sorting rules use getTokenAfter/getTokensBetween. SFC delimiters are real
	// source boundaries, so they must be tokens too: otherwise the last import can consume a
	// closing script tag or import collections can be sorted across client/server sections.
	for (const section of source.scripts) {
		for (const [start, end] of [
			[section.start, section.contentStart],
			[section.contentEnd, section.end],
		]) {
			result.ast.tokens.push({
				loc: { end: point(end), start: point(start) },
				range: [start, end],
				type: 'MeekoScriptBoundary',
				value: text.slice(start, end),
			} as unknown as TSESTree.Token)
		}
	}
	result.ast.tokens.sort((a, b) => a.range[0] - b.range[0])
	// Scope construction starts with the server wrapper, but rule traversal follows source order.
	result.ast.body.sort((a, b) => a.range[0] - b.range[0])
	return {
		ast: result.ast,
		scopeManager: manager,
		services: { ...result.services, isMeeko: true, scriptRanges: source.scripts.map((section) => ({ end: section.contentEnd, start: section.contentStart })), templateBody: source.template } satisfies MeekoParserServices,
		visitorKeys: { ...keys, MeekoScope: ['children'] },
	}
}

export default { meta, parseForESLint }
