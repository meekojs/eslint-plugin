import { ESLintUtils } from '@typescript-eslint/utils'

import { template, visit } from '../template'

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)({
	create(context) {
		return {
			'Program:exit'() {
				const body = template(context)
				if (!body) return
				visit(body, (node) => {
					if (!node.tagName || node.componentName || node.tagName.includes('-')) return
					const attribute = node.attrs?.find((entry) => entry.name === 'autofocus')
					if (!attribute) return
					context.report({
						loc: { end: context.sourceCode.getLocFromIndex(attribute.end), start: context.sourceCode.getLocFromIndex(attribute.start) },
						messageId: 'unexpected',
						suggest: [{ fix: (fixer) => fixer.removeRange([attribute.start, attribute.end]), messageId: 'remove' }],
					})
				})
			},
		}
	},
	defaultOptions: [],
	meta: {
		docs: { description: 'Evita autofocus en elementos HTML, que puede mover el foco sin intervención del usuario.' },
		hasSuggestions: true,
		messages: { remove: 'Quitar autofocus.', unexpected: 'Evita autofocus en este elemento HTML.' },
		schema: [],
		type: 'suggestion',
	},
	name: 'no-autofocus',
})
