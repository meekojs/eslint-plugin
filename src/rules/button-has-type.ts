import { ESLintUtils } from '@typescript-eslint/utils'

import { template, visit } from '../template'

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)({
	create(context) {
		return {
			'Program:exit'() {
				const body = template(context)
				if (!body) return
				visit(body, (node) => {
					if (node.tagName !== 'button' || node.componentName || node.attrs?.some((attribute) => attribute.name === 'type' || attribute.name === 'bind:type')) return
					context.report({
						loc: context.sourceCode.getLocFromIndex(node.start + 1),
						messageId: 'missing',
						suggest: (['button', 'submit'] as const).map((type) => ({
							fix: (fixer) => fixer.insertTextAfterRange([node.start, node.start + 7], ` type="${type}"`),
							messageId: type,
						})),
					})
				})
			},
		}
	},
	defaultOptions: [],
	meta: {
		docs: { description: 'Exige un tipo explícito en los botones HTML para evitar envíos accidentales.' },
		hasSuggestions: true,
		messages: {
			button: 'Usar type="button" para una acción local.',
			missing: 'Indica type en este botón: button, submit o reset.',
			submit: 'Usar type="submit" para enviar el formulario.',
		},
		schema: [],
		type: 'problem',
	},
	name: 'button-has-type',
})
