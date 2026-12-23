/*
 * Node module-resolution hooks for the offline scripts.
 *
 * The training and evaluation CLIs run the TypeScript sources directly under
 * Node's type-stripping. The application sources import their neighbours with
 * extensionless specifiers ("./color", "./stats"), which the bundler resolves
 * but raw Node does not. This hook appends ".ts" to those relative specifiers
 * so `node --import ./scripts/loader.mjs scripts/build-prior.ts` works without
 * duplicating any runtime logic into scripts/.
 *
 * Registered through registerHooks() (Node >= 22.15); no other behaviour is
 * changed, and bare or node: specifiers pass straight through.
 */

import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
			try {
				return nextResolve(specifier + '.ts', context);
			} catch {
				// Fall through to the default resolution below.
			}
		}
		return nextResolve(specifier, context);
	},
	load(url, context, nextLoad) {
		// Load JSON without requiring `with { type: 'json' }`, so the runtime
		// modules (e.g. src/lib/generate/auto/prior.ts) run unmodified under Node.
		if (url.endsWith('.json')) {
			const source = readFileSync(fileURLToPath(url), 'utf8');
			return { format: 'json', source, shortCircuit: true };
		}
		return nextLoad(url, context);
	}
});
