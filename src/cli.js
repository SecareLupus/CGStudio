#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSetFile } from './render.js';
import { validateFile } from './validate.js';

const args = process.argv.slice(2);

function usage() {
	console.log(`ccgset <command> [options]

Commands:
  validate <set.json>        Validate a set file against the prototype schema.
  render <set.json> --out F  Render a simple HTML preview to file.

Examples:
  ccgset validate samples/generic-tcg/set.sample.json
  ccgset render samples/generic-tcg/set.sample.json --out dist/sample.html
`);
}

function parseOptions(rest) {
	const opts = { positional: [] };
	for (let i = 0; i < rest.length; i++) {
		const arg = rest[i];
		if (arg === '--out' || arg === '-o') {
			opts.out = rest[++i];
		} else {
			opts.positional.push(arg);
		}
	}
	return opts;
}

function run() {
	if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
		usage();
		return;
	}

	const [cmd, ...rest] = args;
	const opts = parseOptions(rest);

	if (cmd === 'validate') {
		const [filePath] = opts.positional;
		if (!filePath) {
			console.error('Missing set file path.\n');
			usage();
			process.exit(1);
		}
		const result = validateFile(filePath, 'set');
		if (result.ok) {
			console.log(`OK: ${filePath} is valid.`);
		} else {
			console.error(`Validation failed for ${filePath}:`);
			result.errors.forEach(err => console.error(`  - ${err}`));
			process.exitCode = 1;
		}
		return;
	}

	if (cmd === 'render') {
		const [filePath] = opts.positional;
		if (!filePath) {
			console.error('Missing set file path.\n');
			usage();
			process.exit(1);
		}
		const outPath = opts.out
			? path.resolve(opts.out)
			: path.resolve('dist', `${path.parse(filePath).name}.html`);
		renderSetFile(filePath, outPath);
		console.log(`Rendered to ${outPath}`);
		return;
	}

	console.error(`Unknown command: ${cmd}\n`);
	usage();
	process.exit(1);
}

run();
