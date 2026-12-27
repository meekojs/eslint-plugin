// Installs the packed plugin the way a project does, with npm and Bun and TypeScript 7 at the root, and runs ESLint there.
// Both hoist packages, unlike the isolated install of this repository: only a real install shows a dependency that loads the TypeScript of the project.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const installers = {
	bun: ['bun', ['install', '--ignore-scripts']],
	npm: ['npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund']],
}
const files = {
	'App.meeko': `<script lang="ts">\nimport unused from 'unused'\n\nconst label: string = 'Save'\n</script>\n\n<template>\n\t<button>{label}</button>\n</template>\n`,
	'app.ts': `import unused from 'unused'\n\nexport const total: number = 1\n\nexport type Send = (uri: string) => void\n`,
	'eslint.config.ts': `import { defineEslint } from '@meekojs/eslint-plugin'\n\nexport default defineEslint({ perfectionist: true })\n`,
}

async function checkInstall(name, tarball, versions, root) {
	const cwd = join(root, name)
	await mkdir(cwd)
	const manifest = { devDependencies: { ...versions, '@meekojs/eslint-plugin': `file:${tarball}`, typescript: '7.1.2' }, private: true, type: 'module' }
	await Promise.all(Object.entries({ ...files, 'package.json': JSON.stringify(manifest) }).map(([file, text]) => writeFile(join(cwd, file), text)))
	const [command, args] = installers[name]
	await run(command, args, { cwd })
	const typescript = JSON.parse(await readFile(join(cwd, 'node_modules/typescript/package.json'), 'utf8'))
	assert.equal(typescript.version, '7.1.2', `${name}: the project keeps its own TypeScript at the root`)

	// ESLint exits with 1 when it reports problems, and with 2 when it cannot load the configuration.
	const eslint = join(cwd, 'node_modules/eslint/bin/eslint.js')
	const result = await run(process.execPath, [eslint, '--format', 'json', 'app.ts', 'App.meeko'], { cwd }).catch((error) => error)
	assert.equal(result.code, 1, `${name}: ${result.stderr}`)
	const rules = Object.fromEntries(JSON.parse(result.stdout).map(({ filePath, messages }) => [filePath.slice(cwd.length + 1), messages.map(({ ruleId }) => ruleId).sort()]))
	assert.deepEqual(rules, { 'App.meeko': ['meeko/button-has-type', 'unused-imports/no-unused-imports'], 'app.ts': ['unused-imports/no-unused-imports'] }, name)
	console.log(`${name}: ESLint works next to TypeScript ${typescript.version}`)
}

const root = await mkdtemp(join(tmpdir(), 'meeko-eslint-install-'))
try {
	const { devDependencies } = JSON.parse(await readFile('package.json', 'utf8'))
	const versions = Object.fromEntries(['@meekojs/meeko', 'eslint', 'jiti'].map((name) => [name, devDependencies[name]]))
	let tarball = process.argv[2] && resolve(process.argv[2])
	if (!tarball) {
		tarball = join(root, 'plugin.tgz')
		await run('bun', ['pm', 'pack', '--filename', tarball])
	}
	await Promise.all(Object.keys(installers).map((name) => checkInstall(name, tarball, versions, root)))
} finally {
	await rm(root, { force: true, recursive: true })
}
