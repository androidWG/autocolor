import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, type PickerColorFormat } from '#lib/color/color';
import { hexToPickerChannels } from '#lib/color/picker';
import { createPickerSession, formatPickerSessionColor } from '#lib/color/picker-session';

const FORMATS: PickerColorFormat[] = ['hex', 'hsb', 'hsl', 'rgb', 'cmyk', 'lab'];
const n = (value: number | undefined) => (typeof value === 'number' ? value : Number.NaN);

describe('picker session — format values and copy', () => {
	it('creates all six formats without changing the initial colour', () => {
		for (const format of FORMATS) {
			const session = createPickerSession('2274a5', format);
			expect(session.values.format).toBe(format);
			expect(session.hex).toBe('2274a5');
			expect(session.externalRevision).toBe(0);
		}
	});

	it('seeds deterministic defaults for external black, white and grey', () => {
		expect(createPickerSession('000000', 'hsb').values.display).toEqual({ h: 0, s: 0, v: 0 });
		expect(createPickerSession('ffffff', 'hsb').values.display).toEqual({
			h: 0,
			s: 0,
			v: 100
		});
		expect(createPickerSession('808080', 'hsl').values.display).toEqual({
			h: 0,
			s: 0,
			l: 50
		});
		expect(createPickerSession('000000', 'cmyk').values.display).toEqual({
			c: 0,
			m: 0,
			y: 0,
			k: 100
		});
		const whiteLab = createPickerSession('ffffff', 'lab');
		expect(whiteLab.values.display).toEqual({ labL: 100, labA: 0, labB: 0 });
		expect(whiteLab.values.channels.labL).toBeGreaterThan(99.99);
	});

	it('formats copy strings from visible integer values and emitted sRGB', () => {
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'hex'))).toBe('#2274A5');
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'rgb'))).toBe(
			'RGB(34, 116, 165)'
		);
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'hsb'))).toBe(
			'HSB(202, 79%, 65%)'
		);
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'hsl'))).toBe(
			'HSL(202, 66%, 39%)'
		);
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'cmyk'))).toBe(
			'CMYK(79%, 30%, 0%, 35%)'
		);
		expect(formatPickerSessionColor(createPickerSession('2274a5', 'lab'))).toBe(
			'LAB(46, -11, -34)'
		);
		expect(formatPickerSessionColor(createPickerSession('ffffff', 'lab'))).toBe('LAB(100, 0, 0)');
	});

	it('copies CMYK working channels even when K makes the colour black', () => {
		const black = createPickerSession('000000', 'cmyk');
		const redCyan = black.transition({ type: 'channel', id: 'c', value: 25 });
		expect(redCyan.hex).toBe('000000');
		expect(formatPickerSessionColor(redCyan)).toBe('CMYK(25%, 0%, 0%, 100%)');
		expect(formatPickerSessionColor({ ...redCyan, format: 'hex' })).toBe('#000000');
		expect(formatPickerSessionColor({ ...redCyan, format: 'rgb' })).toBe('RGB(0, 0, 0)');
	});
});

describe('picker session — drafts and precision', () => {
	it('retains high-precision channel values and rounds only display values', () => {
		const session = createPickerSession('2274a5', 'hsl');
		expect(n(session.values.channels.l)).toBeCloseTo(39.0196078431, 9);
		expect(session.values.display.l).toBe(39);

		const next = session.transition({ type: 'channel', id: 'l', value: 50 });
		expect(next.values.channels.l).toBe(50);
		expect(n(next.values.channels.s)).toBeCloseTo(65.8291457, 6);
		expect(next.values.display.h).toBe(202);
		expect(next.values.display.s).toBe(66);
		expect(next.hex).not.toBe(session.hex);
	});

	it('changes only the edited CMYK channel without shifting the others', () => {
		let session = createPickerSession('ff8000', 'cmyk');
		session = session.transition({ type: 'channel', id: 'm', value: 60 });
		expect(session.values.channels.m).toBe(60);
		session = session.transition({ type: 'channel', id: 'c', value: 60 });
		expect(session.values.channels).toEqual({ c: 60, m: 60, y: 100, k: 0 });
		expect(session.hex).toBe('666600');

		const orange = createPickerSession('e68c00', 'cmyk');
		const magenta = orange.transition({ type: 'channel', id: 'm', value: 60 });
		expect(n(magenta.values.channels.c)).toBeCloseTo(n(orange.values.channels.c), 9);
		expect(magenta.values.channels.m).toBe(60);
		expect(n(magenta.values.channels.y)).toBeCloseTo(n(orange.values.channels.y), 9);
		expect(n(magenta.values.channels.k)).toBeCloseTo(n(orange.values.channels.k), 9);
	});

	it('keeps CMY usable at K=100 and restores them when K is reduced', () => {
		const black = createPickerSession('000000', 'cmyk');
		const red = black.transition({ type: 'channel', id: 'c', value: 25 });
		expect(red.hex).toBe('000000');
		expect(red.values.channels).toEqual({ c: 25, m: 0, y: 0, k: 100 });
		expect(red.values.display).toEqual({ c: 25, m: 0, y: 0, k: 100 });

		const y = red.transition({ type: 'channel', id: 'y', value: 80 });
		expect(y.hex).toBe('000000');
		expect(y.values.channels).toEqual({ c: 25, m: 0, y: 80, k: 100 });

		const k50 = y.transition({ type: 'channel', id: 'k', value: 50 });
		expect(k50.values.channels).toEqual({ c: 25, m: 0, y: 80, k: 50 });
		expect(k50.hex).not.toBe('000000');
	});
});

describe('picker session — achromatic channels and format switches', () => {
	it('retains HSB hue and saturation through zero brightness and saturation', () => {
		let session = createPickerSession('ff0000', 'hsb');
		session = session.transition({ type: 'channel', id: 'v', value: 0 });
		expect(session.hex).toBe('000000');
		expect(session.values.channels).toEqual({ h: 0, s: 100, v: 0 });

		session = session.transition({ type: 'channel', id: 'v', value: 50 });
		expect(session.hex).toBe('800000');
		expect(session.values.channels).toEqual({ h: 0, s: 100, v: 50 });

		session = session.transition({ type: 'channel', id: 's', value: 0 });
		expect(session.hex).toBe('808080');
		expect(session.values.channels).toEqual({ h: 0, s: 0, v: 50 });
		session = session.transition({ type: 'channel', id: 's', value: 100 });
		expect(session.hex).toBe('800000');
	});

	it('retains HSL hue and saturation at lightness 0 and 100', () => {
		let session = createPickerSession('00ff00', 'hsl');
		session = session.transition({ type: 'channel', id: 'l', value: 0 });
		expect(session.hex).toBe('000000');
		expect(session.values.channels).toMatchObject({ h: 120, l: 0 });
		expect(n(session.values.channels.s)).toBeCloseTo(100, 9);

		session = session.transition({ type: 'channel', id: 'l', value: 50 });
		expect(session.hex).toBe('00ff00');

		session = session.transition({ type: 'channel', id: 'l', value: 100 });
		expect(session.hex).toBe('ffffff');
		expect(session.values.channels.h).toBe(120);
		expect(n(session.values.channels.s)).toBeCloseTo(100, 9);

		session = session.transition({ type: 'channel', id: 'l', value: 25 });
		expect(session.hex).toBe('008000');
	});

	it('keeps working hue while editing hue on achromatic colours', () => {
		let session = createPickerSession('000000', 'hsb');
		session = session.transition({ type: 'channel', id: 'h', value: 120 });
		expect(session.hex).toBe('000000');
		expect(session.values.channels.h).toBe(120);
		expect(session.values.channels.v).toBe(0);

		session = session.transition({ type: 'channel', id: 's', value: 100 });
		session = session.transition({ type: 'channel', id: 'v', value: 100 });
		expect(session.values.channels).toEqual({ h: 120, s: 100, v: 100 });
		expect(session.hex).toBe('00ff00');
	});

	it('edits only hue in hex format while preserving saturation and value', () => {
		let session = createPickerSession('2274a5', 'hex');
		const hsv = hexToHsv('2274a5');
		expect(session.values.display).toEqual({ h: 202 });
		expect(n(session.values.channels.h)).toBeCloseTo(hsv.h, 9);
		expect(n(session.values.channels.s)).toBeCloseTo(hsv.s, 9);
		expect(n(session.values.channels.v)).toBeCloseTo(hsv.v, 9);
		expect(formatPickerSessionColor(session)).toBe('#2274A5');

		session = session.transition({ type: 'channel', id: 'h', value: 120 });
		expect(session.hex).toBe('22a522');
		expect(session.values.display).toEqual({ h: 120 });
		expect(formatPickerSessionColor(session)).toBe('#22A522');
		expect(session.pendingEmits).toContain('22a522');
	});

	it('retains hex hue through achromatic pads and restores colour when saturation returns', () => {
		let session = createPickerSession('2274a5', 'hex');
		session = session.transition({ type: 'pad', s: 0, v: 50 });
		expect(session.hex).toBe('808080');
		expect(session.values.display).toEqual({ h: 202 });
		expect(n(session.values.channels.s)).toBe(0);
		expect(n(session.values.channels.v)).toBe(50);

		session = session.transition({ type: 'channel', id: 'h', value: 120 });
		expect(session.hex).toBe('808080');
		expect(session.values.display).toEqual({ h: 120 });

		session = session.transition({ type: 'pad', s: 100, v: 100 });
		expect(session.hex).toBe('00ff00');
		expect(session.values.display).toEqual({ h: 120 });
	});

	it('prunes stale hex drafts after other channel edits and switches hue into hex', () => {
		const hsb = createPickerSession('2274a5', 'hsb');
		const hueEdited = hsb.transition({ type: 'channel', id: 'h', value: 120 });
		const hex = hueEdited.transition({ type: 'format', format: 'hex' });
		expect(hex.hex).toBe(hueEdited.hex);
		expect(hex.values.display).toEqual({ h: 120 });

		const hexEdited = createPickerSession('2274a5', 'hex').transition({
			type: 'channel',
			id: 'h',
			value: 120
		});
		const rgb = hexEdited.transition({ type: 'format', format: 'rgb' });
		const redChanged = rgb.transition({ type: 'channel', id: 'r', value: 0 });
		const backToHex = redChanged.transition({ type: 'format', format: 'hex' });
		expect(backToHex.hex).toBe(redChanged.hex);
		expect(backToHex.values.channels).toEqual(hexToPickerChannels(redChanged.hex, 'hex'));
	});

	it('switches formats without emitting and carries retained hue through black/white', () => {
		let session = createPickerSession('ff8000', 'hsb');
		const hue = n(session.values.channels.h);
		session = session.transition({ type: 'channel', id: 'v', value: 0 });
		const pending = session.pendingEmits;
		const switched = session.transition({ type: 'format', format: 'hsl' });
		expect(switched.hex).toBe('000000');
		expect(switched.pendingEmits).toEqual(pending);
		expect(switched.values.format).toBe('hsl');
		expect(n(switched.values.channels.h)).toBeCloseTo(hue, 4);
		expect(switched.values.channels.l).toBe(0);
		expect(switched.externalRevision).toBe(0);

		const back = switched.transition({ type: 'format', format: 'hsb' });
		expect(back.hex).toBe('000000');
		expect(back.values.channels).toEqual({ h: hue, s: 100, v: 0 });
	});

	it('reuses cached drafts only while their converted hex matches the session hex', () => {
		let session = createPickerSession('ff0000', 'hsl');
		session = session.transition({ type: 'channel', id: 's', value: 50 });
		const editedHex = session.hex;
		const hslDraft = session.values.channels;

		const hsb = session.transition({ type: 'format', format: 'hsb' });
		expect(hsb.hex).toBe(editedHex);
		const rgb = hsb.transition({ type: 'format', format: 'rgb' });
		expect(rgb.hex).toBe(editedHex);
		const back = rgb.transition({ type: 'format', format: 'hsl' });
		expect(back.values.channels).toEqual(hslDraft);

		const changed = rgb.transition({ type: 'channel', id: 'r', value: 10 });
		const afterChange = changed.transition({ type: 'format', format: 'hsl' });
		expect(afterChange.hex).toBe(changed.hex);
		expect(afterChange.values.channels).toEqual(hexToPickerChannels(changed.hex, 'hsl'));
	});

	it('seeds HSB saturation from hex rather than copying HSB saturation into HSL', () => {
		const hsb = createPickerSession('2274a5', 'hsb');
		expect(n(hsb.values.channels.s)).toBeCloseTo(79.396, 2);
		const hsl = hsb.transition({ type: 'format', format: 'hsl' });
		expect(n(hsl.values.channels.s)).toBeCloseTo(65.829, 2);
		expect(n(hsb.values.channels.s)).not.toBeCloseTo(n(hsl.values.channels.s), 2);
	});
});

describe('picker session — pad and external sync', () => {
	it('routes pad edits through the shared HSV state and active draft', () => {
		let session = createPickerSession('ff0000', 'hsb');
		session = session.transition({ type: 'pad', s: 50, v: 50 });
		const expected = hsvToHex({ h: 0, s: 50, v: 50 });
		expect(session.hex).toBe(expected);
		expect(session.hsv).toEqual({ h: 0, s: 50, v: 50 });
		expect(session.values.channels).toEqual({ h: 0, s: 50, v: 50 });

		let hsl = createPickerSession('ff0000', 'hsl');
		hsl = hsl.transition({ type: 'pad', s: 0, v: 0 });
		expect(hsl.hex).toBe('000000');
		expect(hsl.hsv).toEqual({ h: 0, s: 0, v: 0 });
		expect(hsl.values.channels).toMatchObject({ h: 0, s: 100, l: 0 });
	});

	it('retains CMYK channels when padding to black and restores them from K', () => {
		let session = createPickerSession('ff0000', 'cmyk');
		const original = session.values.channels;
		session = session.transition({ type: 'pad', s: 0, v: 0 });
		expect(session.hex).toBe('000000');
		expect(session.values.channels).toEqual({ ...original, k: 100 });

		session = session.transition({ type: 'pad', s: 100, v: 100 });
		expect(session.hex).toBe('ff0000');
		expect(session.values.channels.k).toBe(0);
	});

	it('treats own parent echoes as idempotent and preserves focused drafts', () => {
		let session = createPickerSession('ff0000', 'hsl');
		session = session.transition({ type: 'channel', id: 'l', value: 25 });
		const emitted = session.hex;
		const revision = session.externalRevision;
		const draft = session.values.channels;
		const echoed = session.sync(emitted);
		expect(echoed.externalRevision).toBe(revision);
		expect(echoed.hex).toBe(emitted);
		expect(echoed.values.channels).toEqual(draft);
		expect(echoed.pendingEmits).toEqual([]);
	});

	it('ignores stale echoes from older local emissions', () => {
		const session = createPickerSession('ff0000', 'hsl');
		const older = session.transition({ type: 'channel', id: 'h', value: 60 });
		const newer = older.transition({ type: 'channel', id: 'l', value: 30 });
		expect(newer.hex).not.toBe(older.hex);
		const stale = newer.sync(older.hex);
		expect(stale.hex).toBe(newer.hex);
		expect(stale.externalRevision).toBe(0);
		expect(stale.values.channels.l).toBe(30);
		expect(stale.pendingEmits).toContain(newer.hex);
	});

	it('resets drafts and increments revision only for genuinely external changes', () => {
		let session = createPickerSession('ff0000', 'hsb');
		session = session.transition({ type: 'channel', id: 'v', value: 0 });
		expect(session.values.channels).toEqual({ h: 0, s: 100, v: 0 });
		const revision = session.externalRevision;
		const external = session.sync('00ff00');
		expect(external.externalRevision).toBe(revision + 1);
		expect(external.hex).toBe('00ff00');
		expect(external.pendingEmits).toEqual([]);
		expect(external.values.format).toBe('hsb');
		expect(external.values.channels.h).toBeCloseTo(120, 4);
		expect(external.values.channels.s).toBe(100);
		expect(external.values.channels.v).toBe(100);
	});

	it('accepts normalised hex edits and clears incompatible drafts', () => {
		let session = createPickerSession('ff0000', 'rgb');
		session = session.transition({ type: 'channel', id: 'g', value: 100 });
		session = session.transition({ type: 'hex', hex: '#0f0' });
		expect(session.hex).toBe('00ff00');
		expect(session.values.channels).toEqual({ r: 0, g: 255, b: 0 });
		expect(session.pendingEmits).toContain('00ff00');
	});
});
