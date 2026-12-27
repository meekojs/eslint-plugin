import { Linter } from 'eslint'
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test, { after } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

// In this repository `dist/` still finds the devDependencies, which a project does not have. This copy only reaches
// what npm installs with the package, so a bundled module that looks for anything else behaves as it does there.
const root = fileURLToPath(new URL('..', import.meta.url))
const project = await mkdtemp(join(tmpdir(), 'meeko-eslint-published-'))
after(() => rm(project, { force: true, recursive: true }))

const installed = join(project, 'node_modules/@meekojs/eslint-plugin')
await cp(join(root, 'dist'), join(installed, 'dist'), { recursive: true })
await cp(join(root, 'package.json'), join(installed, 'package.json'))
const { dependencies, peerDependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
for (const name of Object.keys({ ...dependencies, ...peerDependencies })) {
	const link = join(project, 'node_modules', name)
	await mkdir(dirname(link), { recursive: true })
	await symlink(join(root, 'node_modules', name), link, 'junction')
}
const { defineEslint } = await import(pathToFileURL(join(installed, 'dist/index.js')).href)

for (const [name, source] of Object.entries({
	'a function type': 'export type Send = (uri: string) => Promise<void>',
	'an abstract method': 'export abstract class Source {\n\tabstract read(uri: string): string\n}',
	'an interface method': 'export interface Source {\n\tread(uri: string): string\n}',
	'an overload': 'export function read(uri: string): string\nexport function read(uri: unknown): unknown {\n\treturn uri\n}',
}))
	test(`the parameter names of ${name} are not unused variables`, () => {
		assert.deepEqual(new Linter().verify(source, defineEslint(), { filename: 'app.ts' }), [])
	})
