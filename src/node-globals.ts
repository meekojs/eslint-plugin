import type { Linter } from 'eslint'

/**
 * Names that Node.js defines on top of the language, for the JavaScript that runs in Node: scripts, tests and config
 * files. TypeScript and .meeko need none, because `no-undef` is off there and the compiler resolves every name.
 */
const names = [
	'AbortController',
	'AbortSignal',
	'Blob',
	'BroadcastChannel',
	'Buffer',
	'clearImmediate',
	'clearInterval',
	'clearTimeout',
	'console',
	'crypto',
	'CustomEvent',
	'DOMException',
	'Event',
	'EventTarget',
	'fetch',
	'File',
	'FormData',
	'global',
	'Headers',
	'MessageChannel',
	'navigator',
	'performance',
	'process',
	'queueMicrotask',
	'ReadableStream',
	'Request',
	'Response',
	'setImmediate',
	'setInterval',
	'setTimeout',
	'structuredClone',
	'TextDecoder',
	'TextEncoder',
	'TransformStream',
	'URL',
	'URLSearchParams',
	'WebSocket',
	'WritableStream',
	'atob',
	'btoa',
] as const

export const nodeGlobals: Linter.Globals = Object.fromEntries(names.map((name) => [name, 'readonly']))

/** What ESLint leaves out of the CommonJS names: `require`, `module` and `exports` are already known in a .cjs file. */
export const commonjsGlobals: Linter.Globals = { __dirname: 'readonly', __filename: 'readonly' }

export const commonjsFiles = ['**/*.cjs']

/** JavaScript that runs in Node rather than in the browser. */
export const nodeFiles = ['**/*.{cjs,mjs}', '**/{scripts,tests}/**/*.js', '**/*.config.js']
