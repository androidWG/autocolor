/*
 * CLI: rebuild src/lib/data/prior.json from the private training corpus.
 *
 *   node scripts/build-prior.ts          # write the artifact
 *   node scripts/build-prior.ts --check  # fail if the committed file is stale
 *
 * The corpus is not committed: place it at data-local/cassette.json or set
 * CASSETTE_PATH. `--check` skips when no corpus is available so contributors
 * without the local data can still validate the rest of the project. The
 * trainer itself (./prior/train.ts) stays pure; this file owns the
 * Node-specific hashing and file I/O.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import { corpusPath, hasCorpus, loadCorpus } from './prior/corpus.ts';
import { trainPrior } from './prior/train.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(here, '../src/lib/data/prior.json');

/** Canonical JSON of the raw rows, used as the stable hash input. */
function canonicalRows(rows: string[][]): string {
	return JSON.stringify(rows);
}

function sha256(text: string): string {
	return createHash('sha256').update(text).digest('hex');
}

function serialize(prior: ReturnType<typeof trainPrior>): string {
	return JSON.stringify(prior);
}

function main(): void {
	const check = process.argv.includes('--check');
	if (check && !hasCorpus()) {
		console.warn(
			`prior check skipped: training corpus not found at ${corpusPath()} (set CASSETTE_PATH)`
		);
		return;
	}

	const corpus = loadCorpus();
	const prior = trainPrior(corpus);
	prior.source.sha256 = sha256(canonicalRows(corpus));
	const serialized = serialize(prior);
	const bytes = Buffer.byteLength(serialized, 'utf8');

	if (check) {
		let committed: string;
		try {
			committed = readFileSync(outputPath, 'utf8');
		} catch {
			console.error(`stale prior: ${outputPath} is missing; run \`pnpm prior\``);
			process.exit(1);
		}
		if (committed.trim() !== serialized.trim()) {
			console.error(
				`stale prior: ${outputPath} does not match the trainer; run \`pnpm prior\` and commit the result`
			);
			process.exit(1);
		}
		console.log(`prior is up to date (${bytes} bytes)`);
		return;
	}

	writeFileSync(outputPath, serialized + '\n', 'utf8');
	console.log(`wrote ${outputPath} (${bytes} bytes)`);
	console.log(
		`rows=${prior.source.rows} unique=${prior.source.unique} recipes5=${prior.structure.recipes5.length}`
	);
}

main();
