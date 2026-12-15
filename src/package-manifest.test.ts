import packageJson from '../package.json'

import { describe, expect, it } from 'vitest'

describe('the package manifest', () => {
	const groups: Record<string, unknown> = packageJson

	/** The range the manifest names for `@dialecte/core` in one dependency group, `undefined` when it names none. */
	function coreRangeIn(params: { group: string }): string | undefined {
		const dependencies = groups[params.group]
		if (typeof dependencies !== 'object' || dependencies === null) return undefined
		const range: unknown = Reflect.get(dependencies, '@dialecte/core')
		return typeof range === 'string' ? range : undefined
	}

	type TestCase = { read: () => unknown; expected: unknown }
	const testCases: Record<string, TestCase> = {
		'package.json -> core is a peer dependency at ^0.23.0 and a dev dependency at 0.23.0, not a plain dependency':
			{
				read: () => ({
					peer: coreRangeIn({ group: 'peerDependencies' }),
					dev: coreRangeIn({ group: 'devDependencies' }),
					plain: coreRangeIn({ group: 'dependencies' }),
				}),
				expected: { peer: '^0.23.0', dev: '0.23.0', plain: undefined },
			},
	}

	it.each(Object.entries(testCases))('%s', (_name, testCase) => {
		expect(testCase.read()).toEqual(testCase.expected)
	})
})
