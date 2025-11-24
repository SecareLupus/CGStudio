import fs from 'node:fs';
import path from 'node:path';
import { loadJson } from './validate.js';

function escapeHTML(str) {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function renderCard(card) {
	const fields = card.fields || {};
	const cost = fields.cost ? `<div class="card-cost">${escapeHTML(fields.cost)}</div>` : '';
	const typeLine = fields.type ? `<div class="card-type">${escapeHTML(fields.type)}</div>` : '';
	const rules = fields.rules ? `<div class="card-rules">${escapeHTML(fields.rules)}</div>` : '';
	const stats = fields.stats ? `<div class="card-stats">${escapeHTML(fields.stats)}</div>` : '';

	return `
<article class="card">
  <header class="card-header">
    <div class="card-name">${escapeHTML(card.name || 'Untitled')}</div>
    ${cost}
  </header>
  ${typeLine}
  <div class="card-body">
    ${rules}
  </div>
  ${stats ? `<footer class="card-footer">${stats}</footer>` : ''}
</article>`;
}

export function renderSetToHtml(setData, options = {}) {
	const { title = 'Card Set Preview' } = options;
	const cards = Array.isArray(setData.cards) ? setData.cards : [];
	const renderedCards = cards.map(renderCard).join('\n');

	const css = `
* { box-sizing: border-box; }
body { font-family: "Inter", "Segoe UI", sans-serif; background: radial-gradient(circle at 20% 20%, #1f2933, #0f1115 50%); color: #e9edf2; margin: 0; padding: 2rem; }
h1 { margin: 0 0 1rem 0; letter-spacing: 0.02em; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; }
.card { background: linear-gradient(145deg, #1b2430, #121820); border: 1px solid #334155; border-radius: 12px; padding: 0.75rem 0.9rem; box-shadow: 0 10px 30px rgba(0,0,0,0.35); min-height: 180px; display: flex; flex-direction: column; }
.card-header { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; }
.card-name { font-weight: 700; font-size: 1.05rem; color: #f5f7fb; }
.card-cost { font-variant-numeric: tabular-nums; color: #a5b4fc; font-weight: 600; }
.card-type { color: #cbd5e1; margin: 0.2rem 0 0.4rem 0; font-size: 0.95rem; letter-spacing: 0.01em; }
.card-body { flex: 1; color: #dbeafe; line-height: 1.4; white-space: pre-line; }
.card-footer { margin-top: 0.6rem; padding-top: 0.4rem; border-top: 1px solid #334155; font-weight: 700; color: #f5d0c5; }
  `;

	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHTML(title)}</title>
  <style>${css}</style>
</head>
<body>
  <h1>${escapeHTML(setData.name || 'Card Set')}</h1>
  <section class="grid">
    ${renderedCards}
  </section>
</body>
</html>`;
}

export function renderSetFile(setPath, outPath) {
	const set = loadJson(setPath);
	const html = renderSetToHtml(set, { title: set.name || 'Card Set Preview' });
	fs.mkdirSync(path.dirname(outPath), { recursive: true });
	fs.writeFileSync(outPath, html, 'utf8');
	return outPath;
}
