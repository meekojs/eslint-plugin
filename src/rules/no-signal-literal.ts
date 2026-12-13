import type { TSESTree } from '@typescript-eslint/utils'

import { ESLintUtils } from '@typescript-eslint/utils'

type MessageId = 'literal'

/** The signal types of `@meekojs/meeko`. */
const signalTypes = new Set(['ReadonlySignal', 'Signal'])

type FunctionNode = TSESTree.ArrowFunctionExpression | TSESTree.FunctionDeclaration | TSESTree.FunctionExpression

/** Whether the type is `Signal<…>` or `ReadonlySignal<…>`, also as `Meeko.Signal<…>`. */
function isSignalType(type: TSESTree.TypeNode | undefined): boolean {
	if (type?.type !== 'TSTypeReference') return false
	const name = type.typeName.type === 'Identifier' ? type.typeName.name : type.typeName.type === 'TSQualifiedName' ? type.typeName.right.name : undefined
	return name !== undefined && signalTypes.has(name)
}

/** Whether the object has a `value` property, the one a signal exposes: `get value()`, `set value(next)` or `value: …`. */
function hasValueProperty(node: TSESTree.ObjectExpression): boolean {
	return node.properties.some((property) => property.type === 'Property' && !property.computed && ((property.key.type === 'Identifier' && property.key.name === 'value') || (property.key.type === 'Literal' && property.key.value === 'value')))
}

export default ESLintUtils.RuleCreator((name) => `https://github.com/meekojs/eslint-plugin/tree/main/docs/rules/${name}.md`)<[], MessageId>({
	name: 'no-signal-literal',
	meta: {
		type: 'problem',
		docs: { description: 'Avisa de objetos literales anotados como Signal<T>, que el runtime de Meeko no reconoce como señal.' },
		schema: [],
		messages: {
			literal: 'Un objeto literal con `value` no es una señal de Meeko aunque el tipo `{{type}}` lo acepte por su forma: el runtime sólo reconoce las creadas por `signal()` o `lensSignal()`, y el fallo aparece al renderizar. Crea la señal con `lensSignal(() => leer, (siguiente) => escribir)`.',
		},
	},
	defaultOptions: [],
	create(context) {
		/** The signal type that the object is annotated with, if any: what it is assigned to, returned as, or cast to. */
		function annotation(node: TSESTree.ObjectExpression): string | undefined {
			let child: TSESTree.Node = node
			for (let parent: TSESTree.Node | undefined = node.parent; parent; child = parent, parent = parent.parent) {
				if (parent.type === 'TSAsExpression' || parent.type === 'TSSatisfiesExpression') {
					if (isSignalType(parent.typeAnnotation)) return typeName(parent.typeAnnotation)
					continue
				}
				if (parent.type === 'TSNonNullExpression') continue
				if (parent.type === 'VariableDeclarator' && parent.init === child) {
					const type = parent.id.typeAnnotation?.typeAnnotation
					return isSignalType(type) ? typeName(type) : undefined
				}
				if (parent.type === 'ReturnStatement') return returned(parent)
				if (parent.type === 'ArrowFunctionExpression' && parent.body === child) return returnType(parent)
				return undefined
			}
			return undefined
		}

		function typeName(type: TSESTree.TypeNode | undefined): string | undefined {
			return type ? context.sourceCode.getText(type) : undefined
		}

		function returnType(fn: FunctionNode): string | undefined {
			const type = fn.returnType?.typeAnnotation
			return isSignalType(type) ? typeName(type) : undefined
		}

		function returned(statement: TSESTree.ReturnStatement): string | undefined {
			let parent: TSESTree.Node | undefined = statement.parent
			while (parent && parent.type !== 'ArrowFunctionExpression' && parent.type !== 'FunctionDeclaration' && parent.type !== 'FunctionExpression') parent = parent.parent
			return parent ? returnType(parent) : undefined
		}

		return {
			ObjectExpression(node) {
				if (!hasValueProperty(node)) return
				const type = annotation(node)
				if (type) context.report({ node, messageId: 'literal', data: { type } })
			},
		}
	},
})
