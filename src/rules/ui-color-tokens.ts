import { ESLintUtils } from '@typescript-eslint/utils'

import { classTokenListener, parseColorClass } from '../class-tokens'

export type UiColorCheck = 'literal' | 'palette' | 'removed'

export interface UiColorTokensOptions {
	/** Clases (o utilidades sin variantes ni opacidad) que no se avisan. */
	allow?: string[]
	/** Expresiones regulares, escritas como texto, que se prueban contra la clase completa. */
	allowPatterns?: string[]
	/** Qué comprobaciones se aplican; por defecto, las tres. */
	checks?: UiColorCheck[]
}

type MessageId = 'literal' | 'palette' | 'removed'

interface Removed {
	fix: boolean
	note?: string
	/** Nombre en el sistema contextual; las notas explican la elección cuando no hay una sola. */
	to: string
}

/** Nombres de color de `theme.css` que el sistema contextual sustituyó, y su equivalente. */
const removed: Readonly<Record<string, Removed>> = {
	bg: { fix: false, note: 'una clase de superficie (`ui-surface-neutral`…) más `bg-ui-surface`', to: 'ui-surface' },
	'bg-subtle': { fix: false, note: '`ui-panel` o una clase de superficie', to: 'ui-panel' },
	border: { fix: true, to: 'ui-border' },
	'border-strong': { fix: true, to: 'ui-border-strong' },
	control: { fix: true, to: 'ui-control' },
	'control-active': { fix: false, note: '`ui-control-active` en campos y controles, `ui-active` en filas y opciones', to: 'ui-control-active' },
	'control-border': { fix: true, to: 'ui-border-strong' },
	'control-hover': { fix: false, note: '`ui-control-hover` en campos y controles, `ui-hover` en filas y opciones', to: 'ui-control-hover' },
	'primary-border': { fix: true, to: 'ui-accent-border' },
	'primary-soft': { fix: true, to: 'ui-accent-soft' },
	'primary-soft-hover': { fix: true, to: 'ui-accent-soft-hover' },
	'primary-text': { fix: true, to: 'ui-accent-text' },
	ring: { fix: false, note: '`focusRing`/`focusRingInset` de `theme/base/focus.ts` o `border-ui-focus`', to: 'ui-focus' },
	selection: { fix: false, note: '`ui-selected` para filas; el resaltado de texto usa `::selection`', to: 'ui-selected' },
	surface: { fix: false, note: 'una clase de superficie (`ui-surface-neutral`…) más `bg-ui-surface`', to: 'ui-surface' },
	'surface-raised': { fix: false, note: '`ui-surface-raised` más `bg-ui-surface`', to: 'ui-surface' },
	text: { fix: true, to: 'ui-foreground' },
	'text-soft': { fix: false, note: '`ui-muted` en texto, `ui-subtle` en iconos y decoración, `ui-placeholder` en placeholders', to: 'ui-muted' },
}

const semanticColors = ['primary', 'secondary', 'neutral', 'success', 'info', 'warning', 'danger', 'surface']
const radixHues = ['amber', 'blue', 'bronze', 'brown', 'crimson', 'cyan', 'gold', 'grass', 'gray', 'green', 'indigo', 'iris', 'jade', 'lime', 'mauve', 'mint', 'olive', 'orange', 'pink', 'plum', 'purple', 'red', 'ruby', 'sage', 'sand', 'sky', 'slate', 'teal', 'tomato', 'violet', 'yellow']
const tailwindHues = ['amber', 'blue', 'cyan', 'emerald', 'fuchsia', 'gray', 'green', 'indigo', 'lime', 'mauve', 'mist', 'neutral', 'olive', 'orange', 'pink', 'purple', 'red', 'rose', 'sky', 'slate', 'stone', 'taupe', 'teal', 'violet', 'yellow', 'zinc']

const paletteStep = new RegExp(`^(${[...semanticColors, ...radixHues].join('|')})-(a?)(1[0-2]|[1-9])$`, 'u')
const tailwindStep = new RegExp(`^(${tailwindHues.join('|')})-(50|100|200|300|400|500|600|700|800|900|950)$`, 'u')
const literalColor = /^(?:white|black)$/u
const literalFunction = /^\[(?:color:)?(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\()/iu

interface Finding {
	/** The utility without `!`, `-` or opacity: `bg-primary-9`. */
	core: string
	data: Record<string, string>
	/** Replacement of `core` when the mapping is 1:1. */
	fix?: string
	messageId: MessageId
	/** The utility without variants. */
	utility: string
}

function analyze(token: string, checks: ReadonlySet<UiColorCheck>): Finding | undefined {
	const parsed = parseColorClass(token)
	if (!parsed) return undefined
	const { core, name, prefix, utility } = parsed
	const base = { core, utility }
	if (checks.has('removed') && Object.hasOwn(removed, name)) {
		const target = removed[name]!
		const replacement = `${prefix}-${target.to}`
		return { ...base, data: { replacement: target.note ? `${replacement} (${target.note})` : `\`${replacement}\``, token }, fix: target.fix ? replacement : undefined, messageId: 'removed' }
	}
	if (checks.has('palette')) {
		const step = paletteStep.exec(name)
		if (step) {
			// `tone-N` has no alpha steps: the solid step of the same number is the closest, and the opacity of the utility gives the transparency.
			const solid = `\`${prefix}-tone-${step[3]}\``
			const replacement = step[2] ? `${solid} (el paso sólido; para transparencia, \`${prefix}-tone-9/20\` con la opacidad que necesites)` : solid
			return { ...base, data: { color: step[1]!, replacement, token }, messageId: 'palette' }
		}
	}
	if (checks.has('literal') && (literalColor.test(name) || literalFunction.test(name) || tailwindStep.test(name))) return { ...base, data: { token }, messageId: 'literal' }
	return undefined
}

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)<[UiColorTokensOptions], MessageId>({
	create(context, [{ allow = [], allowPatterns = [], checks = ['removed', 'palette', 'literal'] as UiColorCheck[] }]) {
		const enabled = new Set<UiColorCheck>(checks)
		const expressions = allowPatterns.map((pattern) => new RegExp(pattern, 'u'))
		const isAllowed = (token: string, finding: Finding) => allow.includes(token) || allow.includes(finding.utility) || allow.includes(finding.core) || expressions.some((expression) => expression.test(token))

		return classTokenListener(context, ({ loc, start, token }) => {
			const finding = analyze(token, enabled)
			if (!finding || isAllowed(token, finding)) return
			const coreStart = start === undefined ? undefined : start + token.lastIndexOf(finding.core)
			const replacement = finding.fix
			context.report({
				data: finding.data,
				fix: replacement !== undefined && coreStart !== undefined ? (fixer) => fixer.replaceTextRange([coreStart, coreStart + finding.core.length], replacement) : null,
				loc,
				messageId: finding.messageId,
			})
		})
	},
	defaultOptions: [{}],
	meta: {
		docs: { description: 'Protege el sistema de color contextual de @meekojs/ui en las clases de recetas y plantillas.' },
		fixable: 'code',
		messages: {
			literal: '`{{token}}` es un color literal: usa un token del contexto (`ui-*`), un tono (`ui-tone-*`) o una variable `--ui-*`.',
			palette: '`{{token}}` pinta con un paso de la paleta: añade `ui-tone-{{color}}` al elemento y usa {{replacement}}, o los colores `ui-accent-*` del contexto.',
			removed: '`{{token}}` ya no existe en el sistema de color: usa {{replacement}}.',
		},
		schema: [
			{
				additionalProperties: false,
				properties: {
					allow: { items: { type: 'string' }, type: 'array', uniqueItems: true },
					allowPatterns: { items: { type: 'string' }, type: 'array', uniqueItems: true },
					checks: { items: { enum: ['removed', 'palette', 'literal'], type: 'string' }, type: 'array', uniqueItems: true },
				},
				type: 'object',
			},
		],
		type: 'suggestion',
	},
	name: 'ui-color-tokens',
})
