import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaDir = path.join(here, '..', 'schemas');

const schemas = {
	game: 'game.schema.json',
	card: 'card.schema.json',
	set: 'set.schema.json',
};

function loadSchema(name) {
	const filename = schemas[name];
	if (!filename) {
		throw new Error(`Unknown schema requested: ${name}`);
	}
	const fullPath = path.join(schemaDir, filename);
	return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function typeMatches(value, expected) {
	if (expected === 'array') return Array.isArray(value);
	if (expected === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
	return typeof value === expected;
}

function validateWithSchema(value, schema, pointer = '#') {
	const errors = [];
	const loc = pointer;

	if (schema.type) {
		if (!typeMatches(value, schema.type)) {
			errors.push(`${loc}: expected ${schema.type}, got ${Array.isArray(value) ? 'array' : typeof value}`);
			return errors;
		}
	}

	if (schema.enum && !schema.enum.includes(value)) {
		errors.push(`${loc}: expected one of ${schema.enum.join(', ')}, got ${value}`);
	}

	if (schema.type === 'object') {
		const props = schema.properties || {};
		const req = schema.required || [];
		for (const key of req) {
			if (!(key in value)) {
				errors.push(`${loc}/${key}: missing required property`);
			}
		}
		for (const [key, val] of Object.entries(value)) {
			if (props[key]) {
				errors.push(...validateWithSchema(val, props[key], `${loc}/${key}`));
			} else if (schema.additionalProperties === false) {
				errors.push(`${loc}/${key}: additional properties are not allowed`);
			}
		}
	}

	if (schema.type === 'array') {
		if (schema.minItems !== undefined && value.length < schema.minItems) {
			errors.push(`${loc}: expected at least ${schema.minItems} items, got ${value.length}`);
		}
		if (schema.items) {
			value.forEach((item, idx) => {
				errors.push(...validateWithSchema(item, schema.items, `${loc}/${idx}`));
			});
		}
	}

	return errors;
}

export function validateFile(filePath, kind = 'set') {
	const schema = loadSchema(kind);
	const raw = fs.readFileSync(filePath, 'utf8');
	let data;
	try {
		data = JSON.parse(raw);
	} catch (err) {
		return { ok: false, errors: [`Failed to parse JSON: ${err.message}`] };
	}
	const errors = validateWithSchema(data, schema);
	return { ok: errors.length === 0, errors };
}

export function loadJson(filePath) {
	const raw = fs.readFileSync(filePath, 'utf8');
	return JSON.parse(raw);
}
