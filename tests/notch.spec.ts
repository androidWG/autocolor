import { describe, expect, it } from 'vitest';
import {
	SPLIT_NOTCH_DEPTH,
	SPLIT_NOTCH_MOUTH_RADIUS,
	SPLIT_NOTCH_TIP_RADIUS,
	SPLIT_NOTCH_WIDTH,
	SPLIT_OUTER_NOTCH_BOTTOM_RADIUS,
	SPLIT_OUTER_NOTCH_DEPTH,
	SPLIT_OUTER_NOTCH_SHOULDER_RADIUS,
	SPLIT_OUTER_NOTCH_WIDTH,
	SPLIT_ROUND_NOTCH_RADIUS,
	SPLIT_SWATCH_GAP,
	SPLIT_SWATCH_RADIUS,
	splitSwatchPath,
	swatchPath
} from '#lib/ui/notch';

const SPLIT_SIZE = { width: 250, height: 383 } as const;

type SplitPathOptions = Omit<Parameters<typeof splitSwatchPath>[0], 'side'>;

const splitPath = (side: 'top' | 'bottom', extra: Partial<SplitPathOptions> = {}) =>
	splitSwatchPath({ ...SPLIT_SIZE, side, ...extra });

const expectFinitePath = (path: string) => {
	expect(path).not.toMatch(/NaN|undefined|Infinity/);
};

describe('swatchPath', () => {
	it('matches the Figma contrast notch silhouette', () => {
		const path = swatchPath({
			width: 275.2,
			height: 946,
			topRadius: 18,
			bottomRadius: 24,
			notchWidth: 95,
			notchDepth: 44,
			notchRadius: 18
		});

		expect(path).toContain(
			'M 18 0 H 72.1 C 82.041 0 90.1 8.059 90.1 18 V 26 C 90.1 35.941 98.159 44 108.1 44 H 167.1 C 177.041 44 185.1 35.941 185.1 26 V 18 C 185.1 8.059 193.159 0 203.1 0'
		);
		expect(path).toContain('H 257.2 C 267.141 0 275.2 8.059 275.2 18 V 922');
	});

	it('collapses cleanly when depth is zero or width is tiny', () => {
		const closed = swatchPath({ width: 280, height: 620, notchWidth: 95, notchDepth: 0 });
		expect(closed).not.toContain('V 26');
		expect(closed).not.toContain('NaN');

		const tiny = swatchPath({
			width: 280,
			height: 620,
			notchWidth: 4,
			notchDepth: 44,
			notchRadius: 18
		});
		expect(tiny).not.toContain('NaN');
		expect(tiny).toContain('M 24 0');
	});
});

describe('splitSwatchPath', () => {
	it('defines the Figma split gap and facing notch dimensions', () => {
		expect(SPLIT_SWATCH_GAP).toBe(8);
		expect(SPLIT_SWATCH_RADIUS).toBe(24);
		expect(SPLIT_NOTCH_WIDTH).toBe(49);
		expect(SPLIT_NOTCH_DEPTH).toBe(39);
		expect(SPLIT_NOTCH_MOUTH_RADIUS).toBe(18);
		expect(SPLIT_NOTCH_TIP_RADIUS).toBe(24.5);
		expect(SPLIT_OUTER_NOTCH_WIDTH).toBe(49);
		expect(SPLIT_OUTER_NOTCH_DEPTH).toBe(43);
		expect(SPLIT_OUTER_NOTCH_SHOULDER_RADIUS).toBe(18);
		expect(SPLIT_OUTER_NOTCH_BOTTOM_RADIUS).toBe(22);
	});

	it('matches the top-half Figma coordinates at 250×383', () => {
		expect(splitPath('top')).toBe(
			[
				'M 24 0',
				'H 226',
				'C 239.255 0 250 10.745 250 24',
				'V 359',
				'C 250 372.255 239.255 383 226 383',
				'H 167',
				'C 157.059 383 149 374.941 149 365',
				'V 368.5',
				'C 149 354.969 138.031 344 124.5 344',
				'C 110.969 344 100 354.969 100 368.5',
				'V 365',
				'C 100 374.941 91.941 383 82 383',
				'H 24',
				'C 10.745 383 0 372.255 0 359',
				'V 24',
				'C 0 10.745 10.745 0 24 0',
				'Z'
			].join(' ')
		);
	});

	it('matches the mirrored bottom-half Figma coordinates at 250×383', () => {
		expect(splitPath('bottom')).toBe(
			[
				'M 24 0',
				'H 82',
				'C 91.941 0 100 8.059 100 18',
				'V 14.5',
				'C 100 28.031 110.969 39 124.5 39',
				'C 138.031 39 149 28.031 149 14.5',
				'V 18',
				'C 149 8.059 157.059 0 167 0',
				'H 226',
				'C 239.255 0 250 10.745 250 24',
				'V 359',
				'C 250 372.255 239.255 383 226 383',
				'H 24',
				'C 10.745 383 0 372.255 0 359',
				'V 24',
				'C 0 10.745 10.745 0 24 0',
				'Z'
			].join(' ')
		);
	});

	it('matches the live Figma Hover Split top outer notch at 250×383', () => {
		const notch = { width: SPLIT_OUTER_NOTCH_WIDTH, depth: SPLIT_OUTER_NOTCH_DEPTH };
		const top = splitPath('top', { notch });
		expect(top).toContain(
			'M 24 0 H 82 C 91.941 0 100 8.059 100 18 V 21 C 100 33.15 109.85 43 122 43 H 127 C 139.15 43 149 33.15 149 21 V 18 C 149 8.059 157.059 0 167 0 H 226'
		);
		expect(top).toContain('C 157.059 383 149 374.941 149 365');

		const bottom = splitPath('bottom', { notch });
		expect(bottom).not.toContain('V 21');
		expect(bottom).toContain('M 24 0 H 82');

		const closed = splitPath('top', { notch: { ...notch, depth: 0 } });
		expect(closed).not.toContain('100 18 V 21');
		expect(closed).toContain('M 24 0 H 226');
	});

	it('sizes the picker-open round notch with ~16px clearance around the 46px close button', () => {
		expect(SPLIT_ROUND_NOTCH_RADIUS).toBe(39);
		expect(SPLIT_ROUND_NOTCH_RADIUS * 2).toBe(78);
		expect(SPLIT_ROUND_NOTCH_RADIUS - 46 / 2).toBe(16);
		expect(SPLIT_ROUND_NOTCH_RADIUS - SPLIT_SWATCH_GAP / 2).toBe(35);
	});

	it('cuts a rounded circular facing notch with tangent mouth fillets into both halves', () => {
		const top = splitPath('top', { facing: 'round' });
		const bottom = splitPath('bottom', { facing: 'round' });

		expect(top).not.toBe(splitPath('top'));
		expect(bottom).not.toBe(splitPath('bottom'));

		// 78px round opening (2 * 39) centred in the 8px gap, cut 35px into each half.
		expect(top).toContain('H 177.583');
		expect(top).toContain('125 348');
		expect(top).toContain('160.978 371.947');
		expect(top).toContain('89.022 371.947');
		expect(top).toContain('72.417 383');
		expect(bottom).toContain('H 72.417');
		expect(bottom).toContain('125 35');
		expect(bottom).toContain('160.978 11.053');
		expect(bottom).toContain('89.022 11.053');
		expect(bottom).toContain('177.583 0');

		const topNotch = top.slice(top.indexOf('H 177.583'), top.indexOf('H 24'));
		const bottomNotch = bottom.slice(bottom.indexOf('M 24 0'), bottom.indexOf('H 226'));
		for (const notch of [topNotch, bottomNotch]) {
			// Mouth fillets and the circular cut are smooth cubic curves, not sharp corners.
			expect(notch.match(/C /g)).toHaveLength(4);
			expect(notch).not.toMatch(/\b[VLQ]\b/);
		}
	});

	it('scales the round facing notch with the card width and half height', () => {
		const size = { width: 277, height: 469, facing: 'round' as const };
		const top = splitPath('top', size);
		const bottom = splitPath('bottom', size);
		expect(top).toContain('H 191.083');
		expect(top).toContain('138.5 434');
		expect(bottom).toContain('H 85.917');
		expect(bottom).toContain('138.5 35');
		expectFinitePath(top);
		expectFinitePath(bottom);
	});

	it('stays finite for degenerate tiny sizes', () => {
		for (const [width, height] of [
			[0, 0],
			[1, 1],
			[2, 3],
			[8, 8]
		]) {
			for (const side of ['top', 'bottom'] as const) {
				for (const facing of ['notch', 'round'] as const) {
					expectFinitePath(splitSwatchPath({ width, height, side, facing }));
				}
			}
		}
	});
});
