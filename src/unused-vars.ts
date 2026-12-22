/**
 * Un `_` inicial marca una variable que se ignora a propósito: parámetros que exige una firma, elementos de una
 * desestructuración, el error de un `catch` o las propiedades que se separan con `...rest`.
 */
export const unusedVarsOptions = {
	args: 'after-used',
	argsIgnorePattern: '^_',
	caughtErrorsIgnorePattern: '^_',
	destructuredArrayIgnorePattern: '^_',
	ignoreRestSiblings: true,
	vars: 'all',
	varsIgnorePattern: '^_',
} as const
