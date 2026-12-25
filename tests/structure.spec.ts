import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const srcLib = join(root, 'src/lib');

function filesIn(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? filesIn(path) : [path];
	});
}

function moduleScripts(file: string, source: string): string[] {
	if (!file.endsWith('.svelte')) return [source];
	return [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/g)].map((match) => match[1]);
}

interface ModuleScan {
	specifiers: string[];
	identifiers: Set<string>;
}

function scanModule(file: string, source: string): ModuleScan {
	const specifiers: string[] = [];
	const identifiers = new Set<string>();
	const addSpecifier = (node: ts.Node | undefined) => {
		if (!node) return;
		if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
			specifiers.push(node.text);
		}
	};
	for (const script of moduleScripts(file, source)) {
		const ast = ts.createSourceFile(file, script, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
		const visit = (node: ts.Node) => {
			if (ts.isIdentifier(node)) identifiers.add(node.text);
			if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
				addSpecifier(node.moduleSpecifier);
			} else if (ts.isImportEqualsDeclaration(node)) {
				if (ts.isExternalModuleReference(node.moduleReference)) {
					addSpecifier(node.moduleReference.expression);
				}
			} else if (ts.isCallExpression(node)) {
				if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
					addSpecifier(node.arguments[0]);
				} else if (ts.isIdentifier(node.expression) && node.expression.text === 'require') {
					addSpecifier(node.arguments[0]);
				}
			} else if (ts.isImportTypeNode(node)) {
				if (ts.isLiteralTypeNode(node.argument)) addSpecifier(node.argument.literal);
			}
			ts.forEachChild(node, visit);
		};
		visit(ast);
	}
	return { specifiers, identifiers };
}

function resolveSpecifier(file: string, specifier: string): string {
	if (specifier.startsWith('#lib/')) return resolve(srcLib, specifier.slice('#lib/'.length));
	if (specifier.startsWith('.')) return resolve(dirname(file), specifier);
	return resolve(root, specifier);
}

function isCorpusTarget(file: string, specifier: string): boolean {
	const resolved = resolveSpecifier(file, specifier);
	const resolvedRelative = relative(root, resolved);
	const top = resolvedRelative.split(sep)[0];
	if (top === 'scripts' || top === 'data-local') return true;
	return /cassette|CASSETTE_PATH/i.test(specifier) || /cassette/i.test(resolvedRelative);
}

const runtimeFiles = [
	...filesIn(srcLib).filter((file) => !relative(root, file).split(sep).includes('paraglide')),
	...filesIn(join(root, 'src/routes'))
].filter((file) => /\.(ts|js|svelte)$/.test(file));

describe('module structure', () => {
	it('keeps every module in a concern folder with no files at the src/lib root', () => {
		for (const entry of readdirSync(srcLib)) {
			expect(statSync(join(srcLib, entry)).isDirectory(), entry).toBe(true);
		}
	});

	it('scans every import form while ignoring comments and string literals', () => {
		const file = join(srcLib, 'synthetic.ts');
		const source = [
			"// import '../../scripts/prior/corpus';",
			"const note = 'data-local/cassette.json uses CASSETTE_PATH';",
			"import '../../scripts/side-effect';",
			"export * from '../../scripts/re-export';",
			"const dynamic = import('../../scripts/dynamic');",
			"const required = require('../../scripts/require');",
			"type Imported = import('../../scripts/type').Shape;"
		].join('\n');
		const { specifiers, identifiers } = scanModule(file, source);
		expect(specifiers).toEqual([
			'../../scripts/side-effect',
			'../../scripts/re-export',
			'../../scripts/dynamic',
			'../../scripts/require',
			'../../scripts/type'
		]);
		expect(specifiers.every((specifier) => isCorpusTarget(file, specifier))).toBe(true);
		expect(identifiers.has('CASSETTE_PATH')).toBe(false);
	});

	it('never imports the local training corpus into runtime modules', () => {
		for (const file of runtimeFiles) {
			const { specifiers, identifiers } = scanModule(file, readFileSync(file, 'utf8'));
			const relativePath = relative(root, file);
			for (const specifier of specifiers) {
				expect(isCorpusTarget(file, specifier), `${relativePath} imports ${specifier}`).toBe(false);
			}
			expect(identifiers.has('CASSETTE_PATH'), `${relativePath} references CASSETTE_PATH`).toBe(
				false
			);
		}

		const prior = join(srcLib, 'generate/auto/prior.ts');
		const priorImports = scanModule(prior, readFileSync(prior, 'utf8')).specifiers;
		const bundledPrior = join(srcLib, 'data/prior.json');
		expect(
			priorImports.some((specifier) => resolveSpecifier(prior, specifier) === bundledPrior),
			'src/lib/generate/auto/prior.ts imports the bundled prior artifact'
		).toBe(true);
	});
});
