const cardListEl = document.querySelector('#card-list');
const previewEl = document.querySelector('#preview');
const editTitleEl = document.querySelector('#edit-title');
const dynamicFieldsEl = document.querySelector('#dynamic-fields');
const gameSelect = document.querySelector('#game-select');
const setSelect = document.querySelector('#set-select');
const fileInputGame = document.querySelector('#file-input-game');
const fileInputSet = document.querySelector('#file-input-set');
const validationEl = document.querySelector('#validation');
const atomicListEl = document.querySelector('#atomic-list');
const showAdvancedToggle = document.querySelector('#show-advanced');
const clearSuggestionsBtn = document.querySelector('#clear-suggestions');

const fields = {
	name: document.querySelector('#field-name'),
	cardType: document.querySelector('#field-cardtype'),
	layout: document.querySelector('#field-layout'),
};

const state = {
	games: [],
	sets: [],
	atomics: {}, // gameId -> [{ name, cardType, layout, fields, frozen }]
	currentGameId: null,
	currentSetId: null,
	selectedCardId: null,
	showAdvanced: false,
	suggestions: {} // cardId -> [{ fieldId, defaultValue }]
};

function getCurrentGame() {
	return state.games.find(g => g.id === state.currentGameId) || null;
}

function getCurrentSet() {
	return state.sets.find(s => s.id === state.currentSetId) || null;
}

function getAtomicsForGame() {
	return state.atomics[state.currentGameId] || [];
}

function findAtomicByName(name) {
	return getAtomicsForGame().find(a => a.name.toLowerCase() === name.toLowerCase());
}

function escapeHTML(str) {
	return (str || '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function renderCardPreview(card) {
	if (!card) {
		previewEl.innerHTML = '<div class="muted">Select or create a card to see the preview.</div>';
		return;
	}
	const f = card.fields || {};
	previewEl.innerHTML = `
<div class="card-preview">
  <header>
    <div class="name">${escapeHTML(card.name || 'Untitled')}</div>
    <div class="cost">${escapeHTML(f.cost || f.manaCost || '')}</div>
  </header>
  <div class="type">${escapeHTML(f.type || f.typeLine || '')}</div>
  <div class="rules">${escapeHTML(f.rules || f.text || '')}</div>
  ${f.stats || f.power || f.loyalty ? `<div class="stats">${escapeHTML(f.stats || `${f.power ?? ''}${f.toughness ? '/' + f.toughness : ''}${f.loyalty ? ` (Loyalty ${f.loyalty})` : ''}`)}</div>` : ''}
</div>`;
}

function selectCard(id) {
	state.selectedCardId = id;
	updateCardList();
	const set = getCurrentSet();
	const card = set?.cards.find(c => c.id === id);
	if (card) {
		editTitleEl.textContent = card.name || 'Untitled card';
		fields.name.value = card.name || '';
		fields.cardType.value = card.cardType || 'custom';
		fields.layout.value = card.layout || '';
	} else {
		editTitleEl.textContent = 'Select a card';
		fields.name.value = '';
		fields.cardType.value = 'custom';
		fields.layout.value = '';
	}
	renderDynamicFields(card);
	renderCardPreview(card);
	renderValidation(card);
}

function updateCardList() {
	const set = getCurrentSet();
	cardListEl.innerHTML = '';
	if (!set) return;
	set.cards.forEach(card => {
		const li = document.createElement('li');
		const btn = document.createElement('button');
		btn.className = card.id === state.selectedCardId ? 'active' : '';
		btn.innerHTML = `<span class="title">${escapeHTML(card.name || 'Untitled')}</span>
<span class="meta">${escapeHTML(card.fields?.type || card.fields?.typeLine || '')}</span>`;
		btn.addEventListener('click', () => selectCard(card.id));
		li.appendChild(btn);
		cardListEl.appendChild(li);
	});
}

function renderDynamicFields(card) {
	dynamicFieldsEl.innerHTML = '';
	const game = getCurrentGame();
	if (!card || !game) return;
	const layout = game.layouts?.find(l => l.id === card.layout) || game.layouts?.[0];
	const type = (game.types || []).find(t => t.id === card.cardType);
	if (type && type.layout && card.layout !== type.layout) {
		card.layout = type.layout;
	}
	fields.layout.innerHTML = (game.layouts || []).map(l => `<option value="${l.id}">${escapeHTML(l.name)}</option>`).join('');
	if (layout) {
		fields.layout.value = layout.id;
	} else if (fields.layout.options.length) {
		card.layout = fields.layout.options[0].value;
		fields.layout.value = card.layout;
	}

	const typeOptions = ['<option value="custom">Custom / undefined</option>']
		.concat((game.types || []).map(t => `<option value="${t.id}">${escapeHTML(t.name)}</option>`));
	fields.cardType.innerHTML = typeOptions.join('');
	if (type) {
		fields.cardType.value = type.id;
	}

	const defs = (type?.fields && type.fields.length) ? type.fields : (layout?.fields || []);
	const extraKeys = Object.keys(card.fields || {}).filter(k => !defs.find(d => d.id === k));
	defs
		.filter(def => state.showAdvanced || !def.advanced)
		.forEach(def => {
			const wrapper = document.createElement('label');
			wrapper.className = 'field';
			const suggestion = findSuggestion(card, def.id);
			const labelSpan = document.createElement('span');
			labelSpan.textContent = def.label || def.id;
			wrapper.appendChild(labelSpan);
			if (suggestion) {
				const badge = document.createElement('span');
				badge.className = 'suggestion-badge';
				badge.title = `Suggested default: ${suggestion.defaultValue}`;
				const text = document.createElement('span');
				text.textContent = 'default';
				const applyBtn = document.createElement('button');
				applyBtn.type = 'button';
				applyBtn.textContent = 'apply';
				applyBtn.addEventListener('click', () => applySuggestion(card, def.id));
				const dismissBtn = document.createElement('button');
				dismissBtn.type = 'button';
				dismissBtn.textContent = 'dismiss';
				dismissBtn.addEventListener('click', () => dismissSuggestion(card, def.id));
				badge.appendChild(text);
				badge.appendChild(applyBtn);
				badge.appendChild(dismissBtn);
				wrapper.appendChild(badge);
			}

			const inputTag = def.kind === 'rules' ? 'textarea' : 'input';
			const el = document.createElement(inputTag);
			if (inputTag === 'textarea') {
				el.rows = 4;
			}
			if (isFieldLocked(card, def.id)) {
				el.disabled = true;
			}
			el.value = card.fields?.[def.id] || '';
			el.addEventListener('input', evt => {
				updateCardField(def.id, evt.target.value);
			});
			wrapper.appendChild(el);
			dynamicFieldsEl.appendChild(wrapper);
		});
	extraKeys.forEach(key => {
		const wrapper = document.createElement('label');
		wrapper.className = 'field';
		wrapper.innerHTML = `<span>${escapeHTML(key)}</span>`;
		const input = document.createElement('input');
		if (isFieldLocked(card, key)) {
			input.disabled = true;
		}
		input.value = card.fields?.[key] || '';
		input.addEventListener('input', evt => updateCardField(key, evt.target.value));
		wrapper.appendChild(input);
		dynamicFieldsEl.appendChild(wrapper);
	});
}

function bindFieldUpdates() {
	fields.name.addEventListener('input', evt => updateCard('name', evt.target.value));
	fields.cardType.addEventListener('change', evt => updateCard('cardType', evt.target.value === 'custom' ? undefined : evt.target.value, { rerenderFields: true }));
	fields.layout.addEventListener('change', evt => updateCard('layout', evt.target.value, { rerenderFields: true }));
}

function updateCard(prop, value, opts = {}) {
	const set = getCurrentSet();
	if (!set || !state.selectedCardId) return;
	const card = set.cards.find(c => c.id === state.selectedCardId);
	if (!card) return;
	if (value === undefined) {
		delete card[prop];
	} else {
		card[prop] = value;
	}
	if (prop === 'cardType') {
		applyTypeDefaults(card);
	}
	editTitleEl.textContent = card.name || 'Untitled card';
	updateCardList();
	if (opts.rerenderFields) renderDynamicFields(card);
	renderCardPreview(card);
	renderValidation(card);
}

function updateCardField(field, value) {
	const set = getCurrentSet();
	if (!set || !state.selectedCardId) return;
	const card = set.cards.find(c => c.id === state.selectedCardId);
	if (!card) return;
	if (isFieldLocked(card, field)) return;
	clearSuggestion(card, field);
	card.fields = card.fields || {};
	card.fields[field] = value;
	syncAtomicFromCard(card);
	propagateAtomicToSets(card.name);
	updateCardList();
	renderCardPreview(card);
	renderValidation(card);
}

function addCard() {
	const set = getCurrentSet();
	const game = getCurrentGame();
	if (!set || !game) return;
	const defaultLayout = game.layouts?.[0]?.id || 'standard';
	const id = `card-${Date.now()}`;
	const newCard = {
		id,
		name: 'New Card',
		layout: defaultLayout,
		fields: {},
		tags: []
	};
	applyAtomicTemplate(newCard);
	applyTypeDefaults(newCard);
	set.cards.push(newCard);
	selectCard(id);
}

function addSet() {
	const game = getCurrentGame();
	if (!game) {
		alert('Load or select a game first.');
		return;
	}
	const id = `set-${Date.now()}`;
	const set = {
		id,
		name: 'New Set',
		gameId: game.id,
		cards: []
	};
	state.sets.push(set);
	state.currentSetId = id;
	renderSetSelect();
	selectCard(null);
}

function downloadJson() {
	const set = getCurrentSet();
	if (!set) return;
	const blob = new Blob([JSON.stringify(set, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = `${set.id || 'set'}.json`;
	a.click();
	URL.revokeObjectURL(url);
}

function applyAtomicTemplate(card) {
	const atomic = findAtomicByName(card.name || '');
	if (!atomic) return;
	card.cardType = card.cardType || atomic.cardType;
	card.layout = card.layout || atomic.layout;
	card.fields = { ...atomic.fields, ...card.fields };
}

function applyTypeDefaults(card) {
	const game = getCurrentGame();
	if (!game || !card?.cardType) return;
	resetSuggestions(card);
	const type = (game.types || []).find(t => t.id === card.cardType);
	if (!type) return;
	(type.fields || []).forEach(def => {
		if (def.default !== undefined) {
			if (!card.fields) card.fields = {};
			const current = card.fields[def.id];
			if (current === undefined || current === '') {
				card.fields[def.id] = def.default;
			} else if (current !== def.default) {
				addSuggestion(card, def.id, def.default);
			}
		}
	});
}

function syncAtomicFromCard(card) {
	if (!card?.name) return;
	const gameId = state.currentGameId;
	state.atomics[gameId] = state.atomics[gameId] || [];
	let atomic = findAtomicByName(card.name);
	if (!atomic) {
		atomic = { name: card.name, cardType: card.cardType, layout: card.layout, fields: {}, frozen: false };
		state.atomics[gameId].push(atomic);
	}
	if (atomic.frozen) return;
	atomic.cardType = card.cardType || atomic.cardType;
	atomic.layout = card.layout || atomic.layout;
	atomic.fields = { ...atomic.fields, ...card.fields };
}

function propagateAtomicToSets(name) {
	if (!name) return;
	const atomic = findAtomicByName(name);
	if (!atomic || atomic.frozen) return;
	state.sets
		.filter(s => s.gameId === state.currentGameId)
		.forEach(set => {
			set.cards?.forEach(card => {
				if (card.name.toLowerCase() === name.toLowerCase()) {
					card.cardType = card.cardType || atomic.cardType;
					card.layout = card.layout || atomic.layout;
					card.fields = { ...atomic.fields, ...card.fields };
				}
			});
		});
	updateCardList();
	renderCardPreview(getCurrentSet()?.cards.find(c => c.id === state.selectedCardId));
}

function isFieldLocked(card, fieldId) {
	const atomic = findAtomicByName(card.name || '');
	if (!atomic || !atomic.frozen) return false;
	return Object.prototype.hasOwnProperty.call(atomic.fields || {}, fieldId);
}

function addSuggestion(card, fieldId, defaultValue) {
	if (!card?.id) return;
	state.suggestions[card.id] = state.suggestions[card.id] || [];
	const existing = state.suggestions[card.id].find(s => s.fieldId === fieldId);
	if (existing) {
		existing.defaultValue = defaultValue;
	} else {
		state.suggestions[card.id].push({ fieldId, defaultValue });
	}
	updateSuggestionUI();
}

function resetSuggestions(card) {
	if (card?.id) {
		state.suggestions[card.id] = [];
	}
	updateSuggestionUI();
}

function clearSuggestion(card, fieldId) {
	if (!card?.id || !state.suggestions[card.id]) return;
	state.suggestions[card.id] = state.suggestions[card.id].filter(s => s.fieldId !== fieldId);
	updateSuggestionUI();
}

function findSuggestion(card, fieldId) {
	if (!card?.id) return null;
	return (state.suggestions[card.id] || []).find(s => s.fieldId === fieldId) || null;
}

function applySuggestion(card, fieldId) {
	const suggestion = findSuggestion(card, fieldId);
	if (!suggestion) return;
	updateCardField(fieldId, suggestion.defaultValue);
	clearSuggestion(card, fieldId);
	renderDynamicFields(card);
	updateSuggestionUI();
}

function dismissSuggestion(card, fieldId) {
	clearSuggestion(card, fieldId);
	renderDynamicFields(card);
}

function clearAllSuggestions() {
	const card = getCurrentSet()?.cards.find(c => c.id === state.selectedCardId);
	if (!card) return;
	resetSuggestions(card);
	renderDynamicFields(card);
	updateSuggestionUI();
}

function updateSuggestionUI() {
	const card = getCurrentSet()?.cards.find(c => c.id === state.selectedCardId);
	const active = card && state.suggestions[card.id] && state.suggestions[card.id].length > 0;
	clearSuggestionsBtn.style.display = active ? 'inline-block' : 'none';
}

function renderValidation(card) {
	const game = getCurrentGame();
	if (!card || !game) {
		validationEl.style.display = 'none';
		return;
	}
	const warnings = [];
	const type = (game.types || []).find(t => t.id === card.cardType);
	if (type) {
		if (type.layout && card.layout && type.layout !== card.layout) {
			warnings.push(`Card type "${type.name}" expects layout "${type.layout}", but card uses "${card.layout}".`);
		}
		(type.fields || []).forEach(def => {
			if (def.required) {
				const val = card.fields?.[def.id];
				if (!val) {
					warnings.push(`Missing required field "${def.label || def.id}" for type "${type.name}".`);
				}
			}
		});
	}
	const layout = game.layouts?.find(l => l.id === card.layout);
	if (!layout) {
		warnings.push('Layout not set or not found in game definition.');
	}
	if (card.frozen) {
		warnings.push('Card is frozen and shared fields are locked.');
	}
	if (warnings.length === 0) {
		validationEl.style.display = 'none';
		return;
	}
	validationEl.style.display = 'block';
	validationEl.innerHTML = `<h4>Validation (warnings only)</h4><ul>${warnings.map(w => `<li>${escapeHTML(w)}</li>`).join('')}</ul>`;
}

function renderAtomicList() {
	const atomics = getAtomicsForGame();
	atomicListEl.innerHTML = '';
	atomics.forEach(a => {
		const li = document.createElement('li');
		const btn = document.createElement('button');
		btn.className = a.frozen ? 'active' : '';
		btn.innerHTML = `<span class="title">${escapeHTML(a.name)}</span>
<span class="meta">${escapeHTML(a.cardType || '')}${a.frozen ? ' • Frozen' : ''}</span>`;
		btn.addEventListener('click', () => toggleAtomicFreeze(a.name));
		li.appendChild(btn);
		atomicListEl.appendChild(li);
	});
}

function toggleAtomicFreeze(name) {
	const atomic = findAtomicByName(name);
	if (!atomic) return;
	atomic.frozen = !atomic.frozen;
	renderAtomicList();
	renderValidation(getCurrentSet()?.cards.find(c => c.id === state.selectedCardId));
}

function freezeCurrentSet() {
	const set = getCurrentSet();
	if (!set) return;
	set.frozen = true;
	const atomics = state.atomics[state.currentGameId] || [];
	set.cards.forEach(card => {
		let atomic = findAtomicByName(card.name);
		if (!atomic) {
			atomic = { name: card.name, cardType: card.cardType, layout: card.layout, fields: { ...card.fields }, frozen: true };
			atomics.push(atomic);
		} else if (!atomic.frozen) {
			atomic.fields = { ...atomic.fields, ...card.fields };
			atomic.frozen = true;
		}
	});
	state.atomics[state.currentGameId] = atomics;
	renderAtomicList();
	renderValidation(getCurrentSet()?.cards.find(c => c.id === state.selectedCardId));
}

async function loadSample() {
	const sampleBase = window.location.pathname.includes('/web/') ? '/samples/' : './samples/';
	const samples = [
		{ game: `${sampleBase}generic-tcg/game.json`, set: `${sampleBase}generic-tcg/set.sample.json` },
		{ game: `${sampleBase}simple-duel/game.json`, set: `${sampleBase}simple-duel/set.sample.json` },
		{ game: `${sampleBase}mtg/game.json`, set: `${sampleBase}mtg/set.sample.json`, atomic: `${sampleBase}mtg/atomic.sample.json` },
	];
	for (const item of samples) {
		const promises = [
			fetch(item.game).then(r => r.ok ? r.json() : Promise.reject(r)),
			fetch(item.set).then(r => r.ok ? r.json() : Promise.reject(r)),
		];
		if (item.atomic) {
			promises.push(fetch(item.atomic).then(r => r.ok ? r.json() : Promise.reject(r)));
		}
		let gameData, setData, atomicData;
		try {
			[gameData, setData, atomicData] = await Promise.all(promises);
		} catch (err) {
			console.error('Failed to load sample', item, err);
			continue;
		}
		upsertGame(gameData);
		upsertSet(setData);
		if (atomicData) {
			state.atomics[atomicData.gameId] = atomicData.cards || [];
		}
	}
	if (!state.currentGameId && state.games.length) {
		state.currentGameId = state.games[0].id;
	}
	renderGameSelect();
	renderSetSelect();
	renderAtomicList();
	selectCard(getCurrentSet()?.cards?.[0]?.id || null);
}

function upsertGame(game) {
	const existing = state.games.find(g => g.id === game.id);
	if (existing) {
		Object.assign(existing, game);
	} else {
		state.games.push(game);
	}
}

function upsertSet(set) {
	const existing = state.sets.find(s => s.id === set.id);
	if (existing) {
		Object.assign(existing, set);
	} else {
		state.sets.push(set);
	}
	if (!state.currentSetId) {
		state.currentSetId = set.id;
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
			renderGameSelect();
			renderSetSelect();
			renderAtomicList();
			selectCard(null);
		} catch (err) {
			alert(`Failed to parse game JSON: ${err.message}`);
		}
	};
	reader.readAsText(file);
}

function loadSetFromFile(file) {
	const reader = new FileReader();
	reader.onload = () => {
		try {
			const data = JSON.parse(reader.result);
			if (!data.gameId) throw new Error('Set JSON must specify gameId');
			const game = state.games.find(g => g.id === data.gameId);
			if (!game) {
				alert(`Game "${data.gameId}" is not loaded. Load the game JSON first.`);
				return;
			}
			upsertSet(data);
			state.currentSetId = data.id;
			renderSetSelect();
			renderAtomicList();
			selectCard(data.cards?.[0]?.id || null);
		} catch (err) {
			alert(`Failed to parse set JSON: ${err.message}`);
		}
	};
	reader.readAsText(file);
}

function renderGameSelect() {
	gameSelect.innerHTML = state.games.map(g => `<option value="${g.id}">${escapeHTML(g.name)}</option>`).join('');
	if (state.currentGameId && state.games.some(g => g.id === state.currentGameId)) {
		gameSelect.value = state.currentGameId;
	} else if (state.games.length) {
		state.currentGameId = state.games[0].id;
		gameSelect.value = state.currentGameId;
	}
}

function renderSetSelect() {
	const sets = state.sets.filter(s => s.gameId === state.currentGameId);
	setSelect.innerHTML = sets.map(s => `<option value="${s.id}">${escapeHTML(s.name)}</option>`).join('');
	if (sets.length === 0) {
		state.currentSetId = null;
		cardListEl.innerHTML = '';
		selectCard(null);
		return;
	}
	if (state.currentSetId && sets.some(s => s.id === state.currentSetId)) {
		setSelect.value = state.currentSetId;
	} else {
		state.currentSetId = sets[0].id;
		setSelect.value = state.currentSetId;
	}
	updateCardList();
	selectCard(getCurrentSet()?.cards?.[0]?.id || null);
}

document.querySelector('#add-card').addEventListener('click', addCard);
document.querySelector('#download-set').addEventListener('click', downloadJson);
document.querySelector('#load-sample').addEventListener('click', loadSample);
document.querySelector('#add-set').addEventListener('click', addSet);

gameSelect.addEventListener('change', evt => {
	state.currentGameId = evt.target.value;
	renderSetSelect();
	renderAtomicList();
	selectCard(getCurrentSet()?.cards?.[0]?.id || null);
});

setSelect.addEventListener('change', evt => {
	state.currentSetId = evt.target.value;
	updateCardList();
	selectCard(getCurrentSet()?.cards?.[0]?.id || null);
});

fileInputGame.addEventListener('change', evt => {
	const file = evt.target.files?.[0];
	if (file) loadGameFromFile(file);
});

fileInputSet.addEventListener('change', evt => {
	const file = evt.target.files?.[0];
	if (file) loadSetFromFile(file);
});

document.querySelector('#freeze-set').addEventListener('click', freezeCurrentSet);
document.querySelector('#refresh-atomic').addEventListener('click', renderAtomicList);
showAdvancedToggle.addEventListener('change', evt => {
	state.showAdvanced = evt.target.checked;
	renderDynamicFields(getCurrentSet()?.cards.find(c => c.id === state.selectedCardId));
});
clearSuggestionsBtn.addEventListener('click', clearAllSuggestions);

bindFieldUpdates();
loadSample();
