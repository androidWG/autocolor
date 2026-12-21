import { expect, it } from 'vitest';
import { padHandlePosition, padSvFromKey, padSvFromPoint, pickerHueHex } from '#lib/picker';

it('maps pointer coordinates to bounded saturation and inverted brightness', () => {
	const box = { left: 10, top: 20, width: 200, height: 100 };
	expect(padSvFromPoint({ x: 60, y: 40 }, box)).toEqual({ s: 25, v: 80 });
	expect(padSvFromPoint({ x: -10, y: 140 }, box)).toEqual({ s: 0, v: 0 });
	expect(padSvFromPoint({ x: 240, y: 0 }, box)).toEqual({ s: 100, v: 100 });
	expect(padHandlePosition({ s: 79, v: 65 })).toEqual({ left: '79%', top: '35%' });
	expect(pickerHueHex({ h: 120, s: 0, v: 0 })).toBe('#00ff00');
});

it('steps each pad axis independently and limits shifted steps', () => {
	const sv = { s: 95, v: 7 };
	expect(padSvFromKey(sv, 'ArrowLeft', false)).toEqual({ s: 94, v: 7 });
	expect(padSvFromKey(sv, 'ArrowRight', true)).toEqual({ s: 100, v: 7 });
	expect(padSvFromKey(sv, 'ArrowUp', true)).toEqual({ s: 95, v: 17 });
	expect(padSvFromKey(sv, 'ArrowDown', true)).toEqual({ s: 95, v: 0 });
	expect(padSvFromKey(sv, 'Tab', false)).toBeNull();
});
