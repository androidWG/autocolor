import { describe, expect, it } from 'vitest';
import { cn } from '#lib/ui/cn';

describe('cn class-name joiner', () => {
	it('joins truthy strings, arrays, and record maps', () => {
		expect(cn('a', false, null, undefined, 'b')).toBe('a b');
		expect(cn(['a', ['b', { c: true, d: false }]], { e: true, f: false })).toBe('a b c e');
		expect(cn()).toBe('');
	});
});
