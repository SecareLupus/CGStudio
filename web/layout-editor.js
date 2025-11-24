const gameSelect = document.querySelector('#game-select');
const layoutSelect = document.querySelector('#layout-select');
const layoutListEl = document.querySelector('#layout-list');
const layoutTitleEl = document.querySelector('#layout-title');
const fieldEditorEl = document.querySelector('#field-editor');
const fileInputGame = document.querySelector('#file-input-game');
const layoutHtmlInput = document.querySelector('#layout-html');
const layoutCssInput = document.querySelector('#layout-css');
const layoutPreviewRender = document.querySelector('#layout-preview-render');
const loadSampleBtn = document.querySelector('#load-sample');
const downloadGameBtn = document.querySelector('#download-game');
const addLayoutBtn = document.querySelector('#add-layout');

const state = {
	games: [],
	currentGameId: null,
	currentLayoutId: null,
};

const layoutState = {
	activeFieldIds: [], // Which fields are visible in the mini-DOM
};

function escapeHTML(str) {
	return (str || '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function getCurrentGame() {
	return state.games.find(g => g.id === state.currentGameId) || null;
}

function getCurrentLayout() {
	const game = getCurrentGame();
	return game?.layouts?.find(l => l.id === state.currentLayoutId) || null;
}

function renderGameSelect() {
	gameSelect.innerHTML = state.games.map(g => `<option value="${g.id}">${escapeHTML(g.name)}</option>`).join('');
	if (state.currentGameId && state.games.some(g => g.id === state.currentGameId)) {
		gameSelect.value = state.currentGameId;
	} else if (state.games.length) {
		state.currentGameId = state.games[0].id;
		gameSelect.value = state.currentGameId;
	}
	renderLayoutSelect();
	renderLayoutList();
	renderLayoutEditor();
}

function renderLayoutSelect() {
	const game = getCurrentGame();
	const layouts = game?.layouts || [];
	layoutSelect.innerHTML = layouts.map(l => `<option value="${l.id}">${escapeHTML(l.name)}</option>`).join('');
	if (layouts.length === 0) {
		state.currentLayoutId = null;
		return;
	}
	if (state.currentLayoutId && layouts.some(l => l.id === state.currentLayoutId)) {
		layoutSelect.value = state.currentLayoutId;
	} else {
		state.currentLayoutId = layouts[0].id;
		layoutSelect.value = state.currentLayoutId;
	}
}

function renderLayoutList() {
	const game = getCurrentGame();
	const layouts = game?.layouts || [];
	layoutListEl.innerHTML = '';
	layouts.forEach(l => {
		const li = document.createElement('li');
		const btn = document.createElement('button');
		btn.className = l.id === state.currentLayoutId ? 'active' : '';
		btn.innerHTML = `<span class="title">${escapeHTML(l.name)}</span><span class="meta">${escapeHTML(l.id)}</span>`;
		btn.addEventListener('click', () => {
			state.currentLayoutId = l.id;
			renderLayoutSelect();
			renderLayoutList();
			renderLayoutEditor();
		});
		li.appendChild(btn);
		layoutListEl.appendChild(li);
	});
}

function renderLayoutEditor() {
	const layout = getCurrentLayout();
	fieldEditorEl.innerHTML = '';
	layoutHtmlInput.value = '';
	layoutCssInput.value = '';
	layoutPreviewRender.innerHTML = '';
	if (!layout) {
		layoutTitleEl.textContent = 'Select a layout';
		return;
	}
	layoutTitleEl.textContent = layout.name || 'Untitled layout';
	layoutState.activeFieldIds = layoutState.activeFieldIds.length ? layoutState.activeFieldIds : (layout.fields || []).map(f => f.id);

	const selector = document.createElement('div');
	selector.className = 'field field-full';
	selector.innerHTML = `<span>Visible fields</span>`;
	const table = document.createElement('table');
	table.className = 'field-table';
	table.innerHTML = `
<thead>
  <tr><th>Show</th><th>Label</th><th>Id</th><th>Kind</th></tr>
</thead>
<tbody></tbody>`;
	const tbody = table.querySelector('tbody');

	(layout.fields || []).forEach(f => {
		const row = document.createElement('tr');
		const visibleCell = document.createElement('td');
		const input = document.createElement('input');
		input.type = 'checkbox';
		input.checked = layoutState.activeFieldIds.includes(f.id);
		input.addEventListener('change', () => toggleFieldVisibility(f.id, input.checked));
		visibleCell.appendChild(input);
		const labelCell = document.createElement('td');
		labelCell.textContent = f.label || f.id;
		const idCell = document.createElement('td');
		idCell.textContent = f.id || '';
		const kindCell = document.createElement('td');
		kindCell.textContent = f.kind || '';
		row.appendChild(visibleCell);
		row.appendChild(labelCell);
		row.appendChild(idCell);
		row.appendChild(kindCell);
		tbody.appendChild(row);
	});

	selector.appendChild(table);
	fieldEditorEl.appendChild(selector);

	const preview = document.createElement('div');
	preview.className = 'layout-preview';
	preview.innerHTML = `<div class="eyebrow">Mini preview (drag positioning TBD)</div>`;
	const previewGrid = document.createElement('div');
	previewGrid.className = 'layout-preview-grid';

	(layout.fields || []).filter(f => layoutState.activeFieldIds.includes(f.id)).forEach(f => {
		const block = document.createElement('div');
		block.className = 'layout-preview-block';
		block.innerHTML = `<strong>${escapeHTML(f.label || f.id)}</strong><div class="preview-placeholder">${escapeHTML(f.kind || 'text')}</div>`;
		previewGrid.appendChild(block);
	});

	preview.appendChild(previewGrid);
	fieldEditorEl.appendChild(preview);

	layoutHtmlInput.value = layout.html || defaultHtml(layout);
	layoutCssInput.value = layout.css || defaultCss();
	renderLivePreview();
}

function toggleFieldVisibility(fieldId, isVisible) {
	if (isVisible) {
		if (!layoutState.activeFieldIds.includes(fieldId)) layoutState.activeFieldIds.push(fieldId);
	} else {
		layoutState.activeFieldIds = layoutState.activeFieldIds.filter(id => id !== fieldId);
	}
	renderLayoutEditor();
}

function addLayout() {
	const game = getCurrentGame();
	if (!game) return;
	game.layouts = game.layouts || [];
	const id = `layout-${Date.now()}`;
	game.layouts.push({ id, name: 'New Layout', fields: [] });
	state.currentLayoutId = id;
	layoutState.activeFieldIds = [];
	renderLayoutSelect();
	renderLayoutList();
	renderLayoutEditor();
}

function downloadGame() {
	const game = getCurrentGame();
	if (!game) return;
	const blob = new Blob([JSON.stringify(game, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `${game.id || 'game'}.json`;
	a.click();
	URL.revokeObjectURL(url);
}

function buildSampleData(layout) {
	const data = { name: 'Sample Card' };
	(layout.fields || []).forEach(f => {
		if (layoutState.activeFieldIds.includes(f.id)) {
			const sample = f.default !== undefined && f.default !== '' ? f.default : `Sample ${f.label || f.id}`;
			data[f.id] = sample;
		}
	});
	return data;
}

function renderLivePreview() {
	const layout = getCurrentLayout();
	if (!layout) return;
	layout.html = layoutHtmlInput.value;
	layout.css = layoutCssInput.value;
	const base = buildSampleData(layout);
	const derived = computeDerived(base, getCurrentGame()?.derived);
	const ctx = { ...base, ...derived };
	const rendered = renderTemplate(layout.html || '', ctx);
	const renderedCss = renderTemplate(layout.css || '', ctx);
	layoutPreviewRender.innerHTML = `<style>${renderedCss || ''}</style>${rendered}`;
}

function defaultHtml(layout) {
	const fields = (layout?.fields || []).slice(0, 4).map(f => `<div><strong>${f.label || f.id}:</strong> {{${f.id}}}</div>`).join('\n  ');
	return `<div class="card">
  <header>{{name}}</header>
  ${fields}
</div>`;
}

function defaultCss() {
	return `.card { background:#111827; color:#e5e7eb; border:1px solid #334155; border-radius:12px; padding:12px; }
.card header { font-weight:700; margin-bottom:8px; }`;
}

function truthy(value) {
	if (typeof value === 'boolean') return value;
	if (typeof value === 'number') return value !== 0;
	if (typeof value === 'string') return value.trim() !== '';
	return false;
}

function renderTemplate(tpl, data) {
	let out = tpl;

	const ifEq = /{{#if_eq\s+([\w-]+)\s+"([^"]*)"}}([\s\S]*?)(?:{{else}}([\s\S]*?))?{{\/if_eq}}/g;
	out = out.replace(ifEq, (_, varName, literal, truthyBlock, falsyBlock = '') => {
		const val = data[varName];
		return val === literal ? truthyBlock : falsyBlock;
	});

	const ifBlock = /{{#if\s+([\w-]+)}}([\s\S]*?)(?:{{else}}([\s\S]*?))?{{\/if}}/g;
	out = out.replace(ifBlock, (_, varName, truthyBlock, falsyBlock = '') => {
		return truthy(data[varName]) ? truthyBlock : falsyBlock;
	});

	out = out.replace(/{{\s*([\w-]+)\s*}}/g, (_, varName) => {
		const val = data[varName];
		return val !== undefined && val !== null ? String(val) : '';
	});

	return out;
}

function computeDerived(data) {
	return computeDerivedFromRules(data, getCurrentGame()?.derived);
}

function computeDerivedFromRules(data, rules) {
	const ctx = { ...data };
	if (!rules || typeof rules !== 'object') {
		// Fallback to simple defaults if no rules provided
		const get = key => (ctx[key] || '').toString().trim();
		const manaCost = get('manaCost');
		const power = get('power');
		const toughness = get('toughness');
		const loyalty = get('loyalty');
		const flavorText = get('flavorText');
		const typeLine = get('typeLine');
		const hasManaCost = manaCost !== '';
		const hasPower = power !== '';
		const hasToughness = toughness !== '';
		const hasPT = hasPower || hasToughness;
		const hasLoyalty = loyalty !== '';
		const hasFlavorText = flavorText !== '';
		const isCreature = typeLine.toLowerCase().includes('creature');
		const isPlaneswalker = typeLine.toLowerCase().includes('planeswalker');
		const PTCombined = hasPT ? `${power || '0'}/${toughness || '0'}` : '';
		const frameClass = isPlaneswalker ? 'mt-card--planeswalker' : (isCreature ? 'mt-card--creature' : 'mt-card--spell');
		return {
			hasManaCost,
			hasPower,
			hasToughness,
			hasPT,
			hasLoyalty,
			hasFlavorText,
			isCreature,
			isPlaneswalker,
			PTCombined,
			frameClass,
		};
	}

	for (const [key, rule] of Object.entries(rules)) {
		ctx[key] = evalRule(rule, ctx);
	}
	return ctx;
}

function evalRule(rule, ctx) {
	if (!rule || typeof rule !== 'object') return '';
	const type = rule.type;
	switch (type) {
		case 'nonEmpty': {
			const val = (ctx[rule.field] ?? '').toString().trim();
			return val !== '';
		}
		case 'includes': {
			const val = (ctx[rule.field] ?? '').toString();
			const match = rule.match || '';
			if (rule.caseInsensitive !== false) {
				return val.toLowerCase().includes(match.toLowerCase());
			}
			return val.includes(match);
		}
		case 'or': {
			return (rule.fields || []).some(f => truthy(ctx[f]));
		}
		case 'and': {
			return (rule.fields || []).every(f => truthy(ctx[f]));
		}
		case 'format': {
			if (rule.when && !truthy(ctx[rule.when])) return '';
			const tpl = rule.template || '';
			return tpl.replace(/{{\s*([\w-]+)\s*}}/g, (_, varName) => ctx[varName] ?? '');
		}
		case 'pick': {
			for (const c of rule.cases || []) {
				if (c.when && (c.equals !== undefined ? ctx[c.when] === c.equals : truthy(ctx[c.when]))) {
					return c.value;
				}
			}
			return rule.default ?? '';
		}
		case 'value': {
			return rule.value;
		}
		default:
			return '';
	}
}

function loadGameFromFile(file) {
	const reader = new FileReader();
	reader.onload = () => {
		try {
			const data = JSON.parse(reader.result);
			if (!data.id || !data.name) throw new Error('Game JSON must have id and name');
			upsertGame(data);
			state.currentGameId = data.id;
			state.currentLayoutId = data.layouts?.[0]?.id || null;
			layoutState.activeFieldIds = [];
			renderGameSelect();
		} catch (err) {
			alert(`Failed to parse game JSON: ${err.message}`);
		}
	};
	reader.readAsText(file);
}

function upsertGame(game) {
	const existing = state.games.find(g => g.id === game.id);
	if (existing) {
		Object.assign(existing, game);
	} else {
		state.games.push(game);
	}
}

async function loadSample() {
	const sampleBase = window.location.pathname.includes('/web/') ? '/samples/' : './samples/';
	const samples = [
		`${sampleBase}generic-tcg/game.json`,
		`${sampleBase}simple-duel/game.json`,
		`${sampleBase}mtg/game.json`,
	];
	for (const url of samples) {
		try {
			const data = await fetch(url).then(r => r.ok ? r.json() : Promise.reject(r));
			upsertGame(data);
		} catch (err) {
			console.error('Failed to load sample', url, err);
		}
	}
	if (!state.currentGameId && state.games.length) {
		state.currentGameId = state.games[0].id;
		state.currentLayoutId = state.games[0].layouts?.[0]?.id || null;
	}
	renderGameSelect();
}

// Event bindings
loadSampleBtn.addEventListener('click', loadSample);
addLayoutBtn.addEventListener('click', addLayout);
downloadGameBtn.addEventListener('click', downloadGame);
layoutHtmlInput.addEventListener('input', renderLivePreview);
layoutCssInput.addEventListener('input', renderLivePreview);

gameSelect.addEventListener('change', evt => {
	state.currentGameId = evt.target.value;
	state.currentLayoutId = getCurrentGame()?.layouts?.[0]?.id || null;
	layoutState.activeFieldIds = [];
	renderLayoutSelect();
	renderLayoutList();
	renderLayoutEditor();
});

layoutSelect.addEventListener('change', evt => {
	state.currentLayoutId = evt.target.value;
	layoutState.activeFieldIds = [];
	renderLayoutList();
	renderLayoutEditor();
});

fileInputGame.addEventListener('change', evt => {
	const file = evt.target.files?.[0];
	if (file) loadGameFromFile(file);
});

loadSample();
