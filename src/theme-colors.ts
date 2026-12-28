import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

/** Dónde declara `@meekojs/ui` sus colores de Tailwind, relativo a la raíz del paquete. Desde la 5.0 no usa Tailwind y no la tiene. */
const uiThemeFile = 'src/app/styles/theme.css'

const declaration = /--color-([\w-]+)\s*:/gu
const comment = /\/\*[\s\S]*?\*\//gu
const cache = new Map<string, { modified: number; names: string[] }>()

/** Los `--color-*` que declara una hoja, sin el prefijo: `--color-ui-surface` es `ui-surface`. Se relee sólo si cambia. */
function readColors(file: string): string[] {
	let modified: number
	try {
		modified = statSync(file).mtimeMs
	} catch (error) {
		throw new Error(`no se puede leer el archivo de tema \`${file}\`: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
	}
	const cached = cache.get(file)
	if (cached?.modified === modified) return cached.names
	const names = [...readFileSync(file, 'utf8').replace(comment, '').matchAll(declaration)].map((match) => match[1]!)
	cache.set(file, { modified, names })
	return names
}

/** La hoja de colores de la copia de `@meekojs/ui` que ve `cwd`, o `undefined` si no está instalada o su versión no trae la hoja. */
function installedUiTheme(cwd: string): string | undefined {
	try {
		const manifest = createRequire(join(cwd, 'package.json')).resolve('@meekojs/ui/package.json')
		const theme = join(dirname(manifest), uiThemeFile)
		return existsSync(theme) ? theme : undefined
	} catch {
		return undefined
	}
}

/**
 * Los colores del tema que ve el proyecto: los de la copia instalada de `@meekojs/ui`, los de `themeFiles` (relativos
 * a `cwd`, el `@theme` del propio proyecto) y los de `colors`. Es `undefined` si no hay ninguna fuente, y entonces
 * no hay con qué comparar.
 */
export function themeColors(cwd: string, themeFiles: readonly string[] = [], colors: readonly string[] = []): ReadonlySet<string> | undefined {
	const ui = installedUiTheme(cwd)
	const files = [...(ui ? [ui] : []), ...themeFiles.map((file) => resolve(cwd, file))]
	if (files.length === 0) return undefined
	return new Set([...files.flatMap(readColors), ...colors])
}
