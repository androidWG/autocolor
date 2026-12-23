/*
 * Loads the private training corpus used by the offline prior tools.
 *
 * The corpus is intentionally not committed. Put a JSON array of palette rows
 * at data-local/cassette.json (gitignored), or point CASSETTE_PATH at one.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Default location for the private corpus, relative to the repository root. */
export const DEFAULT_CORPUS_PATH = resolve(root, 'data-local/cassette.json');

/** Resolve the configured corpus path against the current working directory. */
export function corpusPath(): string {
	const configured = process.env.CASSETTE_PATH;
	return configured ? resolve(process.cwd(), configured) : DEFAULT_CORPUS_PATH;
}

export function hasCorpus(): boolean {
	return existsSync(corpusPath());
}

/**
 * Read and validate the local corpus. Throws a clear error when it is missing
 * or does not look like an array of string rows.
 */
export function loadCorpus(): string[][] {
	const path = corpusPath();
	if (!existsSync(path)) {
		throw new Error(
			`training corpus not found at ${path}; set CASSETTE_PATH to a local JSON file of palette rows`
		);
	}

	const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
	if (
		!Array.isArray(parsed) ||
		!parsed.every((row) => Array.isArray(row) && row.every((value) => typeof value === 'string'))
	) {
		throw new Error(`training corpus at ${path} must be a JSON array of string rows`);
	}

	return parsed;
}
