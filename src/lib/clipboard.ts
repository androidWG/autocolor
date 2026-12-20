/** Uppercase `#hex` used everywhere hex values are copied. */
export function clipboardHex(colour: string): string {
	const bare = colour.trim().replace(/^#/, '').toUpperCase();
	return `#${bare}`;
}

function legacyCopy(text: string, doc: Document): boolean {
	try {
		const area = doc.createElement('textarea');
		area.value = text;
		area.setAttribute('readonly', '');
		area.style.position = 'fixed';
		area.style.opacity = '0';
		doc.body.appendChild(area);
		area.select();
		const copied = doc.execCommand('copy');
		area.remove();
		return copied;
	} catch {
		return false;
	}
}

export type ClipboardOutcome = 'copied' | 'copy_failed' | 'copy_unavailable';

interface ClipboardLike {
	clipboard?: { writeText?: (text: string) => Promise<void> };
}

interface ClipboardDeps {
	navigator?: ClipboardLike;
	document?: Document;
}

/**
 * Copy text with the Clipboard API, falling back to the legacy
 * `document.execCommand('copy')` path when the async API is missing or fails.
 */
export async function copyToClipboard(
	text: string,
	deps: ClipboardDeps = {}
): Promise<ClipboardOutcome> {
	const nav = deps.navigator ?? (typeof navigator === 'undefined' ? undefined : navigator);
	const doc = deps.document ?? (typeof document === 'undefined' ? undefined : document);

	if (nav?.clipboard?.writeText) {
		try {
			await nav.clipboard.writeText(text);
			return 'copied';
		} catch {
			return doc && legacyCopy(text, doc) ? 'copied' : 'copy_failed';
		}
	}
	if (!doc) return 'copy_unavailable';
	return legacyCopy(text, doc) ? 'copied' : 'copy_unavailable';
}
