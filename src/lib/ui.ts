/**
 * Class-name helper and layout-only constants shared across components.
 * Material recipes live in src/lib/styles/materials.css.
 */

export type ClassValue = string | false | null | undefined | ClassValue[] | Record<string, boolean>;

export function cn(...values: ClassValue[]): string {
	const parts: string[] = [];
	for (const value of values) {
		if (!value) continue;
		if (typeof value === 'string') {
			parts.push(value);
		} else if (Array.isArray(value)) {
			const nested = cn(...value);
			if (nested) parts.push(nested);
		} else {
			for (const [key, enabled] of Object.entries(value)) {
				if (enabled) parts.push(key);
			}
		}
	}
	return parts.join(' ');
}

/** Shared narrow control column width for legacy app bars. */
export const legacyControlWidthClass = 'min-w-[62px]';
