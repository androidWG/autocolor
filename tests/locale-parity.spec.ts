import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LOCALES = ['en', 'pt', 'fr'] as const;
type Locale = (typeof LOCALES)[number];

function readMessages(locale: Locale): Record<string, string> {
	const raw = JSON.parse(
		readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')
	) as Record<string, unknown>;
	return Object.fromEntries(Object.entries(raw).filter(([key]) => key !== '$schema')) as Record<
		string,
		string
	>;
}

const messages = Object.fromEntries(
	LOCALES.map((locale) => [locale, readMessages(locale)])
) as Record<Locale, Record<string, string>>;

function placeholders(message: string): string[] {
	return [...message.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]).sort();
}

describe('locale message parity', () => {
	it('has identical message key sets across locales', () => {
		const expected = Object.keys(messages.en).sort();
		for (const locale of LOCALES.slice(1)) {
			expect(Object.keys(messages[locale]).sort(), locale).toEqual(expected);
		}
	});

	it('uses identical placeholder name sets for every message key', () => {
		for (const key of Object.keys(messages.en).sort()) {
			const expected = placeholders(messages.en[key]);
			for (const locale of LOCALES.slice(1)) {
				expect(placeholders(messages[locale][key]), `${locale}.${key}`).toEqual(expected);
			}
		}
	});
});
