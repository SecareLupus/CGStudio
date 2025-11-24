const gameSelect = document.querySelector('#game-select');
const layoutSelect = document.querySelector('#layout-select');
const layoutListEl = document.querySelector('#layout-list');
const layoutTitleEl = document.querySelector('#layout-title');
const fieldEditorEl = document.querySelector('#field-editor');
const fileInputGame = document.querySelector('#file-input-game');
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
	if (!layout) {
		layoutTitleEl.textContent = 'Select a layout';
		return;
	}
	layoutTitleEl.textContent = layout.name || 'Untitled layout';
	layoutState.activeFieldIds = layoutState.activeFieldIds.length ? layoutState.activeFieldIds : (layout.fields || []).map(f => f.id);

	const selector = document.createElement('div');
	selector.className = 'field field-full';
	selector.innerHTML = `<span>Visible fields</span>`;
	const list = document.createElement('div');
	list.className = 'field-list';

	(layout.fields || []).forEach(f => {
		const item = document.createElement('label');
		item.className = 'toggle';
		const input = document.createElement('input');
		input.type = 'checkbox';
		input.checked = layoutState.activeFieldIds.includes(f.id);
		input.addEventListener('change', () => toggleFieldVisibility(f.id, input.checked));
		const text = document.createElement('span');
		text.textContent = `${f.label || f.id} (${f.kind || ''})`;
		item.appendChild(input);
		item.appendChild(text);
		list.appendChild(item);
	});

	selector.appendChild(list);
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
