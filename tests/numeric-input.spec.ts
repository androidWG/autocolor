import { expect, it } from 'vitest';
import { formatNumericInput, parseNumericInput } from '#lib/ui/numeric-input';

const signed = { min: -180, max: 180 };
const unsigned = { min: 0, max: 100 };

it.each(['', ' ', '-', '+4', '2.5', '1e2', 'a', '1 2', '--4', '3-'])('rejects %j', (raw) => {
	expect(parseNumericInput(raw, signed)).toBeNull();
});

it('only accepts minus in signed ranges and clamps valid integers', () => {
	expect(parseNumericInput('-1', unsigned)).toBeNull();
	expect(parseNumericInput(' 004 ', unsigned)).toBe(4);
	expect(parseNumericInput('101', unsigned)).toBe(100);
	expect(parseNumericInput('-200', signed)).toBe(-180);
	expect(parseNumericInput('-0', signed)).toBe(0);
	expect(formatNumericInput(45, true)).toBe('45');
	expect(formatNumericInput(-21, true)).toBe('-21');
	expect(formatNumericInput(202, false)).toBe('202');
});
