import { expect, it } from 'vitest';
import { hexToHsv } from '#lib/color/color';
import {
	channelTrackStops,
	channelTrackStopsFromChannels,
	displayPickerChannels,
	hexToPickerChannels,
	padHandlePosition,
	padSvFromKey,
	padSvFromPoint,
	pickerChannels,
	pickerChannelsToHex,
	pickerHueHex
} from '#lib/color/picker';

it('gives hex a hue-only visible channel while preserving saturation and value', () => {
	const channels = pickerChannels('hex');
	expect(channels).toEqual([
		{ id: 'h', labelKey: 'slider_hue', min: 0, max: 360, step: 1, signed: false }
	]);
	const base = hexToPickerChannels('2274a5', 'hex');
	const hsv = hexToHsv('2274a5');
	expect(base.h).toBeCloseTo(hsv.h, 9);
	expect(base.s).toBeCloseTo(hsv.s, 9);
	expect(base.v).toBeCloseTo(hsv.v, 9);
	expect(displayPickerChannels('hex', base)).toEqual({ h: 202 });
	expect(pickerChannelsToHex('hex', base)).toBe('2274a5');
	const recoloured = pickerChannelsToHex('hex', { ...base, h: 120 });
	expect(recoloured).toBe('22a522');
});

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

it('samples non-hue channel tracks at 11 stops including the true midpoint', () => {
	const stops = channelTrackStops('2274a5', 'hsl', 'l');
	expect(stops).toHaveLength(11);
	expect(stops[0]).toBe('#000000');
	expect(stops[10]).toBe('#ffffff');
	const base = hexToPickerChannels('2274a5', 'hsl');
	expect(stops[5]).toBe(`#${pickerChannelsToHex('hsl', { ...base, l: 50 })}`);
	expect(stops[5]).toBe('#2c95d3');
	expect(stops[5]).not.toBe('#808080');

	const gray = channelTrackStops('808080', 'hsl', 'l');
	expect(gray).toHaveLength(11);
	expect(gray[5]).toBe('#808080');
	expect(gray.every((stop) => stop[1] === stop[3] && stop[3] === stop[5])).toBe(true);

	const working = channelTrackStopsFromChannels('hsl', { ...base, l: 50 }, 'l');
	expect(working).toEqual(stops);
});

it('keeps hue tracks as a fixed 13-stop full-spectrum rainbow independent of current channels', () => {
	const stops = channelTrackStops('2274a5', 'hsb', 'h');
	expect(stops).toHaveLength(13);
	expect(stops).toEqual([
		'#ff0000',
		'#ff8000',
		'#ffff00',
		'#80ff00',
		'#00ff00',
		'#00ff80',
		'#00ffff',
		'#0080ff',
		'#0000ff',
		'#8000ff',
		'#ff00ff',
		'#ff0080',
		'#ff0000'
	]);
	expect(channelTrackStops('000000', 'hsb', 'h')).toEqual(stops);
	expect(channelTrackStops('808080', 'hsl', 'h')).toEqual(stops);
	expect(channelTrackStops('2274a5', 'hex', 'h')).toEqual(stops);
});

it('samples RGB, CMYK and LAB endpoints and midpoints with precision and gamut mapping', () => {
	const rgb = channelTrackStops('2274a5', 'rgb', 'r');
	expect(rgb).toHaveLength(11);
	expect(rgb[0]).toBe('#0074a5');
	expect(rgb[1]).toBe('#1a74a5');
	expect(rgb[5]).toBe('#8074a5');
	expect(rgb[10]).toBe('#ff74a5');

	const cmyk = channelTrackStops('2274a5', 'cmyk', 'c');
	expect(cmyk).toHaveLength(11);
	expect(cmyk[0]).toBe('#a574a5');
	expect(cmyk[5]).toBe('#5374a5');
	expect(cmyk[10]).toBe('#0074a5');

	const labL = channelTrackStops('2274a5', 'lab', 'labL');
	expect(labL).toHaveLength(11);
	expect(labL[0]).toBe('#000000');
	expect(labL[5]).toBe('#317eb0');
	expect(labL[10]).toBe('#ffffff');

	const labA = channelTrackStops('2274a5', 'lab', 'labA');
	expect(labA).toHaveLength(11);
	expect(labA[0]).toBe('#007d7b');
	expect(labA[10]).toBe('#d40093');
});

it('returns no stops for unknown channels or hidden channels', () => {
	expect(channelTrackStops('2274a5', 'hex', 's')).toEqual([]);
	expect(channelTrackStops('2274a5', 'rgb', 'h')).toEqual([]);
});
