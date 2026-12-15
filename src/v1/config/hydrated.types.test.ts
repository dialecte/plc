import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'

const CONFIG_FOLDER = fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '')
const PACKAGE_ROOT = fileURLToPath(new URL('../../..', import.meta.url)).replace(/\/$/, '')

/** The local module every case types a verb against: a read, and a write that calls it by name. */
const LOCAL_MODULES_TEXT = `import type { Config } from './dialecte.config'
import type * as Core from '@dialecte/core'

export const LOCAL_MODULES = {
	sibling: {
		query: {
			ping: async (query: Core.Query<Config>): Promise<'pong'> => {
				await query.getRoot()
				return 'pong'
			},
		},
		transaction: {
			mark: async (tx: Core.Transaction<Config>): Promise<'marked'> => {
				await tx.getRoot()
				return 'marked'
			},
		},
	},
	other: {
		query: {
			pong: async (query: Core.Query<Config>): Promise<'ping'> => {
				await query.getRoot()
				return 'ping'
			},
		},
	},
} satisfies Core.ExtensionModules
`

/** One source text per case, laid in the config folder under the file name: an unmet `expectTypeOf` or an unused `@ts-expect-error` is a diagnostic. */
const CASE_TEXTS: Record<string, string> = {
	'hydrated.types.case-modules.ts': LOCAL_MODULES_TEXT,
	'hydrated.types.case-1.ts': `import { expectTypeOf } from 'vitest'

import { LOCAL_MODULES } from './hydrated.types.case-modules'

import type { Plc } from './hydrated.types'

/** A local read verb typed by the package's ExtendedQuery: the core verbs and the sibling module are typed. */
export async function localQueryVerb(query: Plc.ExtendedQuery<typeof LOCAL_MODULES>) {
	const root = await query.getRoot()
	expectTypeOf(root.tagName).toBeString()
	expectTypeOf(await query.sibling.ping()).toEqualTypeOf<'pong'>()
}
`,
	'hydrated.types.case-2.ts': `import { expectTypeOf } from 'vitest'

import { LOCAL_MODULES } from './hydrated.types.case-modules'

import type { Plc } from './hydrated.types'

/** A local write verb typed by the package's ExtendedTransaction: the query and the transaction groups are typed. */
export async function localTransactionVerb(tx: Plc.ExtendedTransaction<typeof LOCAL_MODULES>) {
	const root = await tx.getRoot()
	expectTypeOf(root.tagName).toBeString()
	expectTypeOf(await tx.sibling.ping()).toEqualTypeOf<'pong'>()
	expectTypeOf(await tx.sibling.mark()).toEqualTypeOf<'marked'>()
}
`,
	'hydrated.types.case-3.ts': `import { expectTypeOf } from 'vitest'

import { LOCAL_MODULES } from './hydrated.types.case-modules'

import type { Plc } from './hydrated.types'

declare const handed: Plc.Document

/** The Document an app was handed takes local modules with no cast, chained too; the result is typed, not any. */
export async function extendsWithoutCast() {
	const { sibling } = LOCAL_MODULES
	const extended: Plc.ExtendedDocument<{ sibling: typeof sibling }> = handed.extend({ sibling })
	expectTypeOf(await extended.query.sibling.ping()).toEqualTypeOf<'pong'>()
	const { other } = LOCAL_MODULES
	const chained: Plc.ExtendedDocument<{ sibling: typeof sibling; other: typeof other }> = handed
		.extend({ sibling })
		.extend({ other })
	expectTypeOf(await chained.query.other.pong()).toEqualTypeOf<'ping'>()
	expectTypeOf(await chained.query.sibling.ping()).toEqualTypeOf<'pong'>()
}

/** A Project of the package types its modules: a document opened from it carries them, typed, not any. */
declare const project: Plc.Project<typeof LOCAL_MODULES>

export async function projectCarriesModules() {
	const opened = project.openDocument('document-id')
	expectTypeOf(await opened.query.sibling.ping()).toEqualTypeOf<'pong'>()
	expectTypeOf(await opened.query.other.pong()).toEqualTypeOf<'ping'>()
}
`,
	'hydrated.types.case-4.ts': `import { LOCAL_MODULES } from './hydrated.types.case-modules'

import type { Plc } from './hydrated.types'

/** A wrong argument, or a group no module declares, is a type error on a verb typed by the alias. */
export async function wrongUse(query: Plc.ExtendedQuery<typeof LOCAL_MODULES>) {
	// @ts-expect-error ping takes no argument
	await query.sibling.ping(1)
	// @ts-expect-error no module is keyed unknownGroup
	await query.unknownGroup.ping()
}
`,
}

/** The program of the case files, built at the first case that needs it and read by every case of the file. */
let program: ts.Program | undefined

function compileCases(): ts.Program {
	if (program) return program
	const config = ts.readConfigFile(`${PACKAGE_ROOT}/tsconfig.vitest.json`, ts.sys.readFile)
	const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, PACKAGE_ROOT)
	const options = { ...parsed.options, noEmit: true, composite: false, incremental: false }
	const host = ts.createCompilerHost(options)
	function caseText(path: string) {
		return Object.entries(CASE_TEXTS).find(([file]) => `${CONFIG_FOLDER}/${file}` === path)?.[1]
	}
	const { fileExists, readFile, getSourceFile } = host
	host.fileExists = (path) => caseText(path) !== undefined || fileExists(path)
	host.readFile = (path) => caseText(path) ?? readFile(path)
	host.getSourceFile = function sourceOf(path, languageVersion, onError) {
		const text = caseText(path)
		return text === undefined
			? getSourceFile(path, languageVersion, onError)
			: ts.createSourceFile(path, text, languageVersion)
	}
	program = ts.createProgram({
		rootNames: Object.keys(CASE_TEXTS).map((file) => `${CONFIG_FOLDER}/${file}`),
		options,
		host,
	})
	return program
}

afterAll(function releaseProgram() {
	program = undefined
})

/** The diagnostics of one case file, one readable `file:line TScode message` string each. */
function diagnosticsOf(params: { file: string }): string[] {
	const source = compileCases().getSourceFile(`${CONFIG_FOLDER}/${params.file}`)
	if (!source) return [`${params.file}: not part of the program`]
	return [
		...compileCases().getSyntacticDiagnostics(source),
		...compileCases().getSemanticDiagnostics(source),
	].map(function describeDiagnostic(diagnostic) {
		const line = diagnostic.file
			? diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1
			: 0
		const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')
		return `${params.file}:${line} TS${diagnostic.code} ${message}`
	})
}

describe('the hydrated types of the package', () => {
	const COMPILE_TIMEOUT_MS = 60_000

	type TestCase = { file: string }
	const testCases: Record<string, TestCase> = {
		"a local query verb typed with the package's ExtendedQuery -> core verbs and a sibling local module are typed":
			{ file: 'hydrated.types.case-1.ts' },
		"a local transaction verb typed with the package's ExtendedTransaction -> the query and transaction groups of every module are typed":
			{ file: 'hydrated.types.case-2.ts' },
		"doc.extend of local modules -> assignable to the package's ExtendedDocument with no cast, and a Project of the package accepts the same modules":
			{ file: 'hydrated.types.case-3.ts' },
		'a wrong argument or an unknown group on a local verb -> a type error': {
			file: 'hydrated.types.case-4.ts',
		},
	}

	it.each(Object.entries(testCases))(
		'%s',
		(_name, testCase) => {
			expect(diagnosticsOf({ file: testCase.file })).toEqual([])
		},
		COMPILE_TIMEOUT_MS,
	)
})
