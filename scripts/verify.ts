/*
 * Run one verification profile against the current checkout.
 *
 *   pnpm verify -- --profile code|ui|hosting [--prior] [--base redesign]
 *
 * Logs and a JSON evidence manifest are written under /tmp/opencode/verify/.
 * The manifest records the HEAD, Git tree, base, worktree state, profile,
 * commands and outcomes. It is evidence, not a merge authorization: merge
 * policy belongs to `roadmap-control`.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const logRoot = '/tmp/opencode/verify';
const profiles = {
	code: ['check', 'lint', 'test'],
	ui: ['check', 'lint', 'test', 'build', 'e2e:root', 'e2e:base-smoke'],
	hosting: ['check', 'lint', 'test', 'build', 'e2e:root', 'e2e:base-full']
} as const;
type Profile = keyof typeof profiles;

interface Gate {
	name: string;
	command: string;
	env: string;
	ok: boolean;
	exitCode: number | null;
	durationMs: number;
	log: string;
}

function usage(): never {
	console.error('Usage: pnpm verify -- --profile code|ui|hosting [--prior] [--base <ref>]');
	process.exit(2);
}

function parseArguments(argv: string[]) {
	let profile: Profile = 'ui';
	let prior = false;
	let base = 'redesign';
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === '--') continue;
		if (arg === '--help' || arg === '-h') {
			console.log('Usage: pnpm verify -- --profile code|ui|hosting [--prior] [--base <ref>]');
			process.exit(0);
		}
		if (arg === '--prior') {
			prior = true;
		} else if (arg === '--profile' || arg === '--base') {
			const value = argv[index + 1];
			if (!value) usage();
			index += 1;
			if (arg === '--base') base = value;
			else if (value in profiles) profile = value as Profile;
			else usage();
		} else if (arg.startsWith('--profile=')) {
			const value = arg.slice('--profile='.length);
			if (!(value in profiles)) usage();
			profile = value as Profile;
		} else if (arg.startsWith('--base=')) {
			base = arg.slice('--base='.length);
		} else usage();
	}
	return { profile, prior, base };
}

function git(args: string[]): string | null {
	const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
	return result.status === 0 ? result.stdout.trim() : null;
}

async function freePort(): Promise<number> {
	return new Promise((resolvePort, reject) => {
		const server = createServer();
		server.once('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const address = server.address();
			if (!address || typeof address === 'string') {
				server.close();
				reject(new Error('could not allocate a local port'));
				return;
			}
			const { port } = address;
			server.close((error) => (error ? reject(error) : resolvePort(port)));
		});
	});
}

function baseEnvironment(): NodeJS.ProcessEnv {
	const env = { ...process.env };
	delete env.BASE_PATH;
	delete env.E2E_PORT;
	return env;
}

function logCommand(logPath: string, text: string): void {
	appendFileSync(logPath, text, 'utf8');
}

interface Stage {
	label: string;
	args: string[];
	env: NodeJS.ProcessEnv;
}

function runStage(stage: Stage, logPath: string): { ok: boolean; exitCode: number | null } {
	logCommand(
		logPath,
		`\n== ${stage.label} ==\n$ ${stage.env.BASE_PATH ? `BASE_PATH=${stage.env.BASE_PATH} ` : ''}pnpm ${stage.args.join(' ')}\n`
	);
	const fd = openSync(logPath, 'a');
	const result = spawnSync('pnpm', stage.args, {
		cwd: root,
		env: stage.env,
		stdio: ['ignore', fd, fd]
	});
	closeSync(fd);
	const exitCode = result.status ?? 1;
	logCommand(logPath, `\n[exit ${exitCode}]\n`);
	return { ok: exitCode === 0, exitCode };
}

function printFailureTail(logPath: string): void {
	const tail = spawnSync('tail', ['-n', '35', logPath], { encoding: 'utf8' });
	if (tail.status === 0 && tail.stdout.trim()) console.error(tail.stdout.trimEnd());
}

async function main(): Promise<number> {
	const options = parseArguments(process.argv.slice(2));
	const stamp = new Date().toISOString().replace(/[:.]/g, '-');
	const head = git(['rev-parse', 'HEAD']);
	const tree = git(['rev-parse', 'HEAD^{tree}']);
	const status = git(['status', '--porcelain=v1']) ?? '';
	const baseSHA = git(['rev-parse', '--verify', `${options.base}^{commit}`]);
	const logDirectory = join(logRoot, `${stamp}-${options.profile}-${process.pid}`);
	mkdirSync(logDirectory, { recursive: true });
	const logPath = join(logDirectory, 'verify.log');
	const manifestPath = join(logDirectory, 'manifest.json');
	writeFileSync(
		logPath,
		`autocolor verification\nProfile: ${options.profile}\nHEAD: ${head}\nTree: ${tree}\nBase (${options.base}): ${baseSHA}\nWorktree clean: ${status.length === 0}\n`,
		'utf8'
	);

	const gateNames = options.prior
		? [
				...profiles[options.profile].slice(0, 3),
				'check:prior',
				...profiles[options.profile].slice(3)
			]
		: [...profiles[options.profile]];
	const gates: Gate[] = [];
	let failedCode = 0;
	const commandLabel = (name: string) => {
		if (name === 'e2e:root') return 'pnpm exec playwright test';
		if (name === 'e2e:base-smoke')
			return 'BASE_PATH=/autocolor build + playwright e2e/base-path.spec.ts';
		if (name === 'e2e:base-full') return 'BASE_PATH=/autocolor build + playwright test';
		return `pnpm ${name}`;
	};

	for (const name of gateNames) {
		const started = Date.now();
		let ok = true;
		let exitCode: number | null = 0;
		let envLabel = 'default (BASE_PATH unset)';
		const stages: Stage[] = [];
		const env = baseEnvironment();
		if (
			name === 'check' ||
			name === 'lint' ||
			name === 'test' ||
			name === 'build' ||
			name === 'check:prior'
		) {
			stages.push({ label: name, args: [name], env });
		} else if (name === 'e2e:root') {
			const port = await freePort();
			const e2eEnv = { ...env, E2E_PORT: String(port) };
			envLabel = `default build; E2E_PORT=${port}`;
			stages.push({
				label: 'Playwright root suite',
				args: ['exec', 'playwright', 'test'],
				env: e2eEnv
			});
		} else {
			const port = await freePort();
			const baseEnv = { ...env, BASE_PATH: '/autocolor' };
			const e2eEnv = { ...baseEnv, E2E_PORT: String(port) };
			envLabel = `BASE_PATH=/autocolor build; E2E_PORT=${port}`;
			const buildStage: Stage = { label: 'subpath build', args: ['build'], env: baseEnv };
			const testArgs =
				name === 'e2e:base-smoke'
					? ['exec', 'playwright', 'test', 'e2e/base-path.spec.ts']
					: ['exec', 'playwright', 'test'];
			stages.push(buildStage, { label: `Playwright ${name}`, args: testArgs, env: e2eEnv });
		}
		for (const stage of stages) {
			const result = runStage(stage, logPath);
			if (!result.ok) {
				ok = false;
				exitCode = result.exitCode;
				break;
			}
		}
		const durationMs = Date.now() - started;
		gates.push({
			name,
			command: commandLabel(name),
			env: envLabel,
			ok,
			exitCode,
			durationMs,
			log: logPath
		});
		const seconds = (durationMs / 1000).toFixed(1);
		console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (${seconds}s)`);
		if (!ok) {
			printFailureTail(logPath);
			failedCode = exitCode || 1;
			break;
		}
	}

	const manifest = {
		schema: 1,
		startedAt: new Date().toISOString(),
		profile: options.profile,
		prior: options.prior,
		head,
		tree,
		baseRef: options.base,
		baseSHA,
		worktreeClean: status.length === 0,
		dirtyPaths: status ? status.split('\n').filter(Boolean) : [],
		environment: {
			node: process.version,
			platform: process.platform,
			arch: process.arch,
			basePath: '/autocolor'
		},
		ok: failedCode === 0,
		gates,
		log: logPath
	};
	writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
	console.log(`Evidence: ${manifestPath}`);
	console.log(`Log: ${logPath}`);
	return failedCode;
}

main()
	.then((code) => {
		process.exitCode = code;
	})
	.catch((error: unknown) => {
		console.error(error);
		process.exitCode = 1;
	});
