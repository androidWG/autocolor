import { describe, expect, it } from 'vitest';
import { swatchPath } from '#lib/ui/notch';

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
