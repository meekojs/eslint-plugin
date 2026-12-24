import { ESLintUtils } from '@typescript-eslint/utils'

import { classTokenListener, parseColorClass } from '../class-tokens'
import { themeColors } from '../theme-colors'

export interface NoUnknownThemeColorOptions {
	/** Nombres de color que existen aunque ninguna hoja los declare (`ui-brand` es `--color-ui-brand`). */
	colors?: string[]
	/** Hojas CSS con el `@theme` del proyecto (relativas a la raíz del lint), además del tema de `@meekojs/ui`. */
	themeFiles?: string[]
}

type MessageId = 'replace' | 'unknown'

const statusColors = 'success|info|warning|danger'
/** `ui-success`, `tone-danger-soft`: un tono de estado escrito como si fuera un color del contexto o de un tono. */
const statusAsToken = new RegExp(`^(?:ui|tone)-(${statusColors}|primary|secondary|error|destructive)(?:-(.+))?$`, 'u')
/** `success-text`, `danger-soft`: un color de estado con un sufijo que el tema no declara. */
const statusWithSuffix = new RegExp(`^(${statusColors})-(.+)$`, 'u')

/** Los pasos de `tone-N` que el tema da a cada sufijo que se suele inventar. */
const suffixStep: Readonly<Record<string, number>> = { border: 7, hover: 10, soft: 3, text: 11 }
const textPrefixes = new Set(['text', 'decoration', 'placeholder'])
const linePrefixes = /^(?:border|outline|ring|divide|stroke)/u

/** Los nombres que se escriben por analogía con otros sistemas y el color del contexto que quieren decir. */
const renamed: Readonly<Record<string, string>> = {
	background: 'ui-surface',
	bg: 'ui-surface',
	foreground: 'ui-foreground',
	'foreground-muted': 'ui-muted',
	'foreground-subtle': 'ui-subtle',
	'muted-foreground': 'ui-muted',
	ring: 'ui-focus',
	text: 'ui-foreground',
	'text-muted': 'ui-muted',
	'text-soft': 'ui-muted',
	'text-subtle': 'ui-subtle',
}

const statusAliases: Readonly<Record<string, string>> = { destructive: 'danger', error: 'danger' }

/** El paso de `tone-N` con el que una utilidad pinta un tono de estado: textos con el texto, líneas con el borde y el resto con el sólido. */
function defaultStep(prefix: string): number {
	if (textPrefixes.has(prefix)) return 11
	return linePrefixes.test(prefix) ? 7 : 9
}

/** La forma correcta de pintar un tono de estado: la clase del tono y la utilidad con su paso. */
function toneFix(status: string, prefix: string, suffix: string | undefined): string | undefined {
	const color = statusAliases[status] ?? status
	let utility: string
	if (suffix === undefined) utility = `${prefix}-tone-${defaultStep(prefix)}`
	else if (suffix === 'foreground' || suffix === 'contrast') utility = `${prefix}-tone-contrast`
	else if (/^(?:[1-9]|1[0-2])$/u.test(suffix)) utility = `${prefix}-tone-${suffix}`
	else if (Object.hasOwn(suffixStep, suffix)) utility = `${prefix}-tone-${suffixStep[suffix]}`
	else return undefined
	return `añade \`ui-tone-${color}\` al elemento y usa \`${utility}\``
}

/** Qué escribir en lugar del color `name` que el tema no declara, o `undefined` si no hay una sustitución clara. */
function suggest(prefix: string, name: string): string | undefined {
	const status = statusAsToken.exec(name) ?? statusWithSuffix.exec(name)
	if (status) return toneFix(status[1]!, prefix, status[2])
	if (name.startsWith('ui-')) {
		const rest = name.slice(3)
		if (Object.hasOwn(renamed, rest)) return `usa \`${prefix}-${renamed[rest]}\``
		const surface = /^surface-.+$/u.exec(rest)
		if (surface) return `añade la clase \`ui-${rest}\` al elemento y usa \`${prefix}-ui-surface\``
	}
	return undefined
}

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)<[NoUnknownThemeColorOptions], MessageId>({
	create(context, [{ colors, themeFiles }]) {
		const known = themeColors(context.cwd, themeFiles, colors)
		if (!known) return {}
		// A status color is only checked when the theme declares it: another theme may not have `success`.
		const statuses = new Set(statusColors.split('|').filter((status) => known.has(status)))
		return classTokenListener(context, ({ loc, token }) => {
			const parsed = parseColorClass(token)
			if (!parsed) return
			const { name, prefix } = parsed
			// Prose and markup that contain a class (`class="text-ui-muted">Hi`) are not a class list: a color name is only letters, digits and hyphens.
			if (!/^[a-z\d-]+$/u.test(name)) return
			const status = statusWithSuffix.exec(name)
			const isThemeColor = name.startsWith('ui-') || name.startsWith('tone-') || (status !== null && statuses.has(status[1]!))
			if (!isThemeColor || known.has(name)) return
			const replacement = suggest(prefix, name)
			context.report(replacement ? { data: { name, replacement, token }, loc, messageId: 'replace' } : { data: { name, token }, loc, messageId: 'unknown' })
		})
	},
	defaultOptions: [{}],
	meta: {
		docs: { description: 'Avisa de las clases de color `ui-*`, `tone-*` o de estado que el tema no declara y Tailwind no genera.' },
		messages: {
			replace: '`{{token}}` no existe en el tema (no hay `--color-{{name}}`), así que Tailwind no genera nada y el elemento queda sin color: {{replacement}}.',
			unknown: '`{{token}}` no existe en el tema (no hay `--color-{{name}}`), así que Tailwind no genera nada y el elemento queda sin color.',
		},
		schema: [
			{
				additionalProperties: false,
				properties: {
					colors: { items: { type: 'string' }, type: 'array', uniqueItems: true },
					themeFiles: { items: { type: 'string' }, type: 'array', uniqueItems: true },
				},
				type: 'object',
			},
		],
		type: 'problem',
	},
	name: 'no-unknown-theme-color',
})
