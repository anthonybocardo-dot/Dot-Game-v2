const DOT_DEFS = [
  { id: "skins", name: "Skins Won", value: 1, type: "special", def: "Award a skins dot when a hole is won outright by a single player. If no single player wins the hole, the skin carries to the next hole until won." },
  { id: "birdie", name: "Birdie", value: 1, type: "positive", def: "Make birdie on the hole." },
  { id: "eagle", name: "Eagle", value: 2, type: "positive", def: "Make eagle on the hole." },
  { id: "greenie", name: "Greenie", value: 1, type: "positive", def: "Hit the green in regulation on a par 3. Some groups require par or better to keep it." },
  { id: "sandy", name: "Sandy", value: 1, type: "positive", def: "Make par or better after hitting from a greenside bunker." },
  { id: "barkie", name: "Barkie", value: 1, type: "positive", def: "Hit a tree and still make par or better." },
  { id: "arnie", name: "Arnie", value: 1, type: "positive", def: "Make par or better without hitting the fairway in regulation." },
  { id: "chipin", name: "Chip-In", value: 1, type: "positive", def: "Hole out from off the green." },
  { id: "poley", name: "Poley", value: 1, type: "positive", def: "Make a putt after hitting the flagstick." },
  { id: "pulley", name: "Pulley", value: 1, type: "positive", def: "Make your first putt from outside the length of the flagstick." },
  { id: "luigi", name: "Luigi", value: 1, type: "positive", def: "Your GIR finishes within the length of the flagstick from the hole." },
  { id: "double_luigi", name: "Double Luigi", value: 2, type: "positive", def: "Your GIR finishes inside the length of the putter from the hole." },
  { id: "updown", name: "Up-and-Down", value: 1, type: "positive", def: "Get up-and-down for par from off the green." },
  { id: "closest2", name: "Closest in Two", value: 1, type: "positive", def: "On a par 5, be closest to the hole in two shots." },
  { id: "noputt", name: "No Putt", value: 1, type: "positive", def: "Hole out from off the green without taking a putt." },
  { id: "holeout", name: "Hole-Out", value: 1, type: "positive", def: "Any hole-out from outside the green complex." },
  { id: "threeputt", name: "3-Putt", value: -1, type: "penalty", def: "Penalty dot for a 3-putt." },
  { id: "water", name: "Water Ball", value: -1, type: "penalty", def: "Penalty dot for a ball hit into the water." },
  { id: "ob", name: "Out of Bounds", value: -1, type: "penalty", def: "Penalty dot for a ball hit out of bounds." },
  { id: "double", name: "Double Bogey+", value: -1, type: "penalty", def: "Penalty dot for double bogey or worse." },
];

const HOLES_FRONT = [1,2,3,4,5,6,7,8,9];
const HOLES_BACK = [10,11,12,13,14,15,16,17,18];
const ALL_HOLES = [...HOLES_FRONT, ...HOLES_BACK];
const STORAGE_KEY = 'golf-dots-final-v1';

const defaultState = {
  activeTab: 'scorecard',
  roundName: 'Saturday Dots',
  courseName: '',
  valuePerDot: 1,
  players: ['Tony', 'Player 2', 'Player 3', 'Player 4'],
  settings: {
    doubleLuigiOverridesLuigi: true,
    allowStacking: true,
    colorMode: 'frontBack',
  },
  scores: {
    'Tony': {},
    'Player 2': {},
    'Player 3': {},
    'Player 4': {},
  },
  modal: { open: false, player: '', hole: null },
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const saved = JSON.parse(raw);
    return mergeState(saved);
  } catch (e) {
    return structuredClone(defaultState);
  }
}

function mergeState(saved) {
  const next = structuredClone(defaultState);
  Object.assign(next, saved || {});
  next.settings = { ...defaultState.settings, ...(saved.settings || {}) };
  next.scores = saved.scores || next.scores;
  next.players = Array.isArray(saved.players) && saved.players.length ? saved.players : next.players;
  next.modal = { open: false, player: '', hole: null };
  next.players.forEach((player) => {
    if (!next.scores[player]) next.scores[player] = {};
  });
  return next;
}

function persist() {
  const clean = { ...state, modal: { open: false, player: '', hole: null } };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
}

function getDotById(id) {
  return DOT_DEFS.find((d) => d.id === id);
}

function playerHoleDots(player, hole) {
  return state.scores[player]?.[hole] || [];
}

function sanitizeHoleDots(dotIds) {
  let next = [...dotIds];
  if (state.settings.doubleLuigiOverridesLuigi && next.includes('double_luigi') && next.includes('luigi')) {
    next = next.filter((id) => id !== 'luigi');
  }
  return next;
}

function baseHoleTotal(dotIds) {
  return dotIds
    .filter((id) => id !== 'skins')
    .reduce((sum, id) => sum + (getDotById(id)?.value || 0), 0);
}

function getSkinCarryValue(player, hole) {
  const holeNumber = Number(hole);
  const holeIndex = ALL_HOLES.indexOf(holeNumber);
  if (holeIndex === -1) return 0;

  let carry = 1;
  for (let i = 0; i <= holeIndex; i++) {
    const currentHole = ALL_HOLES[i];
    const winners = state.players.filter((p) => playerHoleDots(p, currentHole).includes('skins'));

    if (currentHole === holeNumber) {
      return winners.length === 1 && winners[0] === player ? carry : 0;
    }

    if (winners.length === 1) {
      carry = 1;
    } else {
      carry += 1;
    }
  }
  return 0;
}

function displayHoleTotal(player, hole) {
  const dotIds = playerHoleDots(player, hole);
  const base = baseHoleTotal(dotIds);
  const skins = dotIds.includes('skins') ? getSkinCarryValue(player, hole) : 0;
  return base + skins;
}

function rangeTotal(player, holes) {
  return holes.reduce((sum, hole) => sum + displayHoleTotal(player, hole), 0);
}

function playerTotal(player) {
  return rangeTotal(player, ALL_HOLES);
}

function moneySummary() {
  return state.players
    .map((name) => ({ name, dots: playerTotal(name), money: playerTotal(name) * Number(state.valuePerDot || 0) }))
    .sort((a, b) => b.money - a.money);
}

function moneyClass(num) {
  return num >= 0 ? 'money-pos' : 'money-neg';
}

function totalClass(num) {
  if (num > 0) return 'pos';
  if (num < 0) return 'neg';
  return '';
}

function showSigned(num) {
  return num > 0 ? `+${num}` : `${num}`;
}

function holeColorClass(hole) {
  const mode = state.settings.colorMode;
  if (mode === 'alternating') return hole % 2 === 1 ? 'hole-odd' : 'hole-even';
  if (mode === 'neutral') return 'hole-neutral';
  return hole <= 9 ? 'hole-front' : 'hole-back';
}

function openModal(player, hole) {
  state.modal = { open: true, player, hole };
  render();
}

function closeModal() {
  state.modal = { open: false, player: '', hole: null };
  render();
}

function updateField(key, value, rerender = true) {
  state[key] = value;
  persist();
  if (rerender) render();
}

function updateSetting(key, value) {
  state.settings[key] = value;
  persist();
  render();
}

function addPlayer() {
  const input = document.getElementById('new-player');
  const name = (input.value || '').trim();
  if (!name || state.players.includes(name)) return;
  state.players.push(name);
  state.scores[name] = {};
  input.value = '';
  persist();
  render();
}

function removePlayer(name) {
  state.players = state.players.filter((p) => p !== name);
  delete state.scores[name];
  persist();
  render();
}

function toggleDot(dotId) {
  const { player, hole } = state.modal;
  if (!player || !hole) return;
  const current = playerHoleDots(player, hole);
  let next;
  if (state.settings.allowStacking) {
    next = current.includes(dotId) ? current.filter((id) => id !== dotId) : [...current, dotId];
  } else {
    next = current.includes(dotId) ? [] : [dotId];
  }
  next = sanitizeHoleDots(next);
  state.scores[player][hole] = next;
  persist();
  render();
}

function clearHole() {
  const { player, hole } = state.modal;
  if (!player || !hole) return;
  state.scores[player][hole] = [];
  persist();
  render();
}

function resetRound() {
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(defaultState);
  render();
}

function setTab(tab) {
  state.activeTab = tab;
  render();
}

function renderTabs() {
  const tabs = [
    ['scorecard', 'Scorecard'],
    ['setup', 'Setup'],
    ['legend', 'Legend'],
    ['summary', 'Summary'],
  ];
  return tabs.map(([id, label]) => `<button class="tab ${state.activeTab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('');
}

function renderPlayerSummary() {
  return state.players.map((player) => `
    <div class="player-summary">
      <div><strong>${escapeHtml(player)}</strong></div>
      <div class="muted">Out: ${rangeTotal(player, HOLES_FRONT)}</div>
      <div class="muted">In: ${rangeTotal(player, HOLES_BACK)}</div>
      <div class="big">Total: ${playerTotal(player)}</div>
    </div>
  `).join('');
}

function renderHoleTile(player, hole) {
  const dots = playerHoleDots(player, hole);
  const total = displayHoleTotal(player, hole);
  const skinCarry = dots.includes('skins') ? getSkinCarryValue(player, hole) : 0;
  const tags = dots.slice(0, 2).map((id) => {
    const label = id === 'skins' && skinCarry > 1 ? `Skins x${skinCarry}` : getDotById(id)?.name;
    return `<span class="tag">${escapeHtml(label || id)}</span>`;
  }).join('');
  const extra = dots.length > 2 ? `<span class="tag">+${dots.length - 2}</span>` : '';

  return `
    <button class="hole-btn ${holeColorClass(hole)}" data-hole="${hole}" data-player="${escapeHtml(player)}">
      <div class="muted">Hole</div>
      <div class="hole-num">${hole}</div>
      <div class="muted" style="margin-top:6px;">Dots</div>
      <div class="hole-total ${totalClass(total)}">${showSigned(total)}</div>
      <div class="tags">${tags}${extra}</div>
    </button>
  `;
}

function renderPlayerBlocks() {
  return state.players.map((player) => `
    <div class="player-block card">
      <div class="card-title">${escapeHtml(player)}</div>
      <div class="row-label"><span>1–9</span><span class="badge">Out: ${rangeTotal(player, HOLES_FRONT)}</span></div>
      <div class="holes-grid">${HOLES_FRONT.map((hole) => renderHoleTile(player, hole)).join('')}</div>
      <div class="spacer"></div>
      <div class="row-label"><span>10–18</span><span class="badge">In: ${rangeTotal(player, HOLES_BACK)}</span></div>
      <div class="holes-grid">${HOLES_BACK.map((hole) => renderHoleTile(player, hole)).join('')}</div>
    </div>
  `).join('');
}

function renderLegendItems(type) {
  return DOT_DEFS.filter((d) => type === 'score' ? (d.type === 'positive' || d.type === 'special') : d.type === 'penalty')
    .map((dot) => `
      <div class="legend-item">
        <div class="dot-name-row">
          <strong>${escapeHtml(dot.name)}</strong>
          <span class="value-badge ${dot.value < 0 ? 'penalty' : 'positive'}">${showSigned(dot.value)}</span>
        </div>
        <div class="muted">${escapeHtml(dot.def)}</div>
      </div>
    `).join('');
}

function renderSummary() {
  const totals = moneySummary();
  const leaders = totals.map((item, idx) => `
    <div class="leader-item">
      <div>
        <div class="muted">#${idx + 1}</div>
        <div><strong>${escapeHtml(item.name)}</strong></div>
      </div>
      <div style="text-align:right;">
        <div class="big ${totalClass(item.dots)}" style="font-size:22px;">${showSigned(item.dots)} dots</div>
        <div class="muted">$${item.money.toFixed(2)}</div>
      </div>
    </div>
  `).join('');

  const money = totals.map((item) => `
    <div class="money-item">
      <span><strong>${escapeHtml(item.name)}</strong></span>
      <span class="${moneyClass(item.money)}">${item.money >= 0 ? '+' : ''}$${item.money.toFixed(2)}</span>
    </div>
  `).join('');

  return `
    <div class="summary-two-col">
      <div class="card">
        <div class="card-title">Leaderboard</div>
        <div class="card-desc">Total dots and cash value.</div>
        ${leaders}
      </div>
      <div class="card">
        <div class="card-title">Settle up</div>
        <div class="card-desc">Starter payout view based on total value only.</div>
        <div class="help">This version shows each player’s value for the round. Later, you could add optimized player-to-player payouts.</div>
        <div class="spacer"></div>
        ${money}
      </div>
    </div>
  `;
}

function renderSetup() {
  return `
    <div class="card">
      <div class="card-title">Round setup</div>
      <div class="card-desc">Make this your house game.</div>

      <div class="setup-grid">
        <label class="field">
          <span>Round name</span>
          <input id="round-name" value="${escapeHtml(state.roundName)}" />
        </label>
        <label class="field">
          <span>Course</span>
          <input id="course-name" value="${escapeHtml(state.courseName)}" />
        </label>
        <label class="field">
          <span>Dollar value per dot</span>
          <input id="value-per-dot" type="number" step="0.01" value="${state.valuePerDot}" />
        </label>
      </div>

      <div class="spacer"></div>
      <div><strong>Players</strong></div>
      <div class="spacer"></div>
      <div class="inline-add">
        <input id="new-player" placeholder="Add a player" />
        <button class="small-btn dark" id="add-player-btn">Add</button>
      </div>
      <div class="spacer"></div>
      <div>
        ${state.players.map((player) => `
          <span class="player-chip">
            <span>${escapeHtml(player)}</span>
            <button class="remove-x" data-remove-player="${escapeHtml(player)}">×</button>
          </span>
        `).join('')}
      </div>

      <div class="spacer"></div>
      <div><strong>Scorecard color mode</strong></div>
      <div class="spacer"></div>
      <div class="toggle-grid">
        ${renderModeCard('frontBack', 'Front / Back', 'Front 9 and back 9 use different colors.')}
        ${renderModeCard('alternating', 'Alternating holes', 'Odd and even holes alternate for easier scanning.')}
        ${renderModeCard('neutral', 'Neutral', 'Clean white cards with no color coding.')}
      </div>

      <div class="spacer"></div>
      <div class="toggle-grid">
        <label class="switch-row">
          <div>
            <div><strong>Double Luigi overrides Luigi</strong></div>
            <div class="muted">Keeps both from being counted on the same GIR.</div>
          </div>
          <input type="checkbox" id="setting-double-luigi" ${state.settings.doubleLuigiOverridesLuigi ? 'checked' : ''} />
        </label>
        <label class="switch-row">
          <div>
            <div><strong>Allow stacking on a hole</strong></div>
            <div class="muted">Turn off if your group wants one dot type max per hole.</div>
          </div>
          <input type="checkbox" id="setting-stacking" ${state.settings.allowStacking ? 'checked' : ''} />
        </label>
      </div>
    </div>
  `;
}

function renderModeCard(value, title, desc) {
  return `
    <button class="option-card ${state.settings.colorMode === value ? 'active' : ''}" data-color-mode="${value}">
      <div><strong>${title}</strong></div>
      <div class="${state.settings.colorMode === value ? '' : 'muted'}">${desc}</div>
    </button>
  `;
}

function renderScorecard() {
  return `
    <div class="card">
      <div class="card-title">${escapeHtml(state.roundName)}</div>
      <div class="card-desc">${escapeHtml(state.courseName || 'No course entered')} · $${Number(state.valuePerDot || 0).toFixed(2)} per dot</div>
      <div class="summary-grid">${renderPlayerSummary()}</div>
    </div>
    ${renderPlayerBlocks()}
  `;
}

function renderLegend() {
  return `
    <div class="card">
      <div class="card-title">Dots legend</div>
      <div class="card-desc">House rules and scoring reference.</div>
      <div class="legend-grid">
        <div>
          <div class="card-title" style="font-size:18px;">Scoring dots</div>
          ${renderLegendItems('score')}
        </div>
        <div>
          <div class="card-title" style="font-size:18px;">Penalty dots</div>
          ${renderLegendItems('penalty')}
          <div class="legend-item house-notes">
            <strong>Suggested house notes</strong>
            <ul>
              <li>Agree before the round which dots are active.</li>
              <li>Decide whether Greenies must be converted to par or better.</li>
              <li>Decide whether Double Luigi replaces Luigi or stacks with it.</li>
              <li>Set the dollar value per dot before teeing off.</li>
              <li>For skins, decide whether each carry adds one extra dot or one extra dollar value to the eventual winner.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderModal() {
  const modal = state.modal;
  if (!modal.open) return '';
  const dots = playerHoleDots(modal.player, modal.hole);
  const total = displayHoleTotal(modal.player, modal.hole);
  const dotButtons = DOT_DEFS.map((dot) => {
    const active = dots.includes(dot.id);
    const skinCarry = dot.id === 'skins' && active ? getSkinCarryValue(modal.player, modal.hole) : 0;
    const def = dot.id === 'skins' && active && skinCarry > 1
      ? `${dot.def} Current value: ${skinCarry} dots.`
      : dot.def;
    return `
      <button class="dot-btn ${active ? 'active' : ''}" data-dot-id="${dot.id}">
        <div class="dot-name-row">
          <strong>${escapeHtml(dot.name)}</strong>
          <span class="value-badge ${dot.value < 0 ? 'penalty' : 'positive'}">${showSigned(dot.value)}</span>
        </div>
        <div class="${active ? '' : 'muted'}">${escapeHtml(def)}</div>
      </button>
    `;
  }).join('');

  return `
    <div class="modal open" id="modal-overlay">
      <div class="modal-card" onclick="event.stopPropagation()">
        <div class="modal-head">
          <div>
            <div class="card-title">${escapeHtml(modal.player)} · Hole ${modal.hole}</div>
            <div class="card-desc">Tap any dot to add or remove it from this hole. Skins automatically carry until a single player wins one.</div>
          </div>
          <button class="close-btn" id="close-modal">×</button>
        </div>
        <div class="modal-total">
          <div>
            <div class="muted">Hole total</div>
            <div class="big ${totalClass(total)}">${showSigned(total)}</div>
          </div>
          <button class="small-btn" id="clear-hole">Clear hole</button>
        </div>
        <div class="dot-grid">${dotButtons}</div>
      </div>
    </div>
  `;
}

function render() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container">
      <div class="header">
        <div>
          <div class="pill">⛳ Golf Dots Tracker</div>
          <div class="title">Live side game scorecard</div>
          <div class="subtitle">Track dots by hole, total the front and back, and settle up fast.</div>
        </div>
        <button class="action-btn" id="reset-round">Reset demo round</button>
      </div>

      <div class="tabs-wrap">
        <div class="tabs">${renderTabs()}</div>
      </div>

      <section class="section ${state.activeTab === 'scorecard' ? 'active' : ''}">${renderScorecard()}</section>
      <section class="section ${state.activeTab === 'setup' ? 'active' : ''}">${renderSetup()}</section>
      <section class="section ${state.activeTab === 'legend' ? 'active' : ''}">${renderLegend()}</section>
      <section class="section ${state.activeTab === 'summary' ? 'active' : ''}">${renderSummary()}</section>
    </div>
    ${renderModal()}
  `;

  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('[data-tab]').forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.tab)));
  const resetBtn = document.getElementById('reset-round');
  if (resetBtn) resetBtn.addEventListener('click', resetRound);

  document.querySelectorAll('[data-hole]').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn.dataset.player, Number(btn.dataset.hole)));
  });

  const roundName = document.getElementById('round-name');
  if (roundName) {
    roundName.addEventListener('input', (e) => updateField('roundName', e.target.value, false));
    roundName.addEventListener('change', (e) => updateField('roundName', e.target.value, true));
    roundName.addEventListener('blur', (e) => updateField('roundName', e.target.value, true));
  }
  const courseName = document.getElementById('course-name');
  if (courseName) {
    courseName.addEventListener('input', (e) => updateField('courseName', e.target.value, false));
    courseName.addEventListener('change', (e) => updateField('courseName', e.target.value, true));
    courseName.addEventListener('blur', (e) => updateField('courseName', e.target.value, true));
  }
  const valuePerDot = document.getElementById('value-per-dot');
  if (valuePerDot) {
    valuePerDot.addEventListener('input', (e) => updateField('valuePerDot', Number(e.target.value || 0), false));
    valuePerDot.addEventListener('change', (e) => updateField('valuePerDot', Number(e.target.value || 0), true));
    valuePerDot.addEventListener('blur', (e) => updateField('valuePerDot', Number(e.target.value || 0), true));
  }

  const addBtn = document.getElementById('add-player-btn');
  if (addBtn) addBtn.addEventListener('click', addPlayer);
  const newPlayer = document.getElementById('new-player');
  if (newPlayer) newPlayer.addEventListener('keydown', (e) => { if (e.key === 'Enter') addPlayer(); });

  document.querySelectorAll('[data-remove-player]').forEach((btn) => btn.addEventListener('click', () => removePlayer(btn.dataset.removePlayer)));
  document.querySelectorAll('[data-color-mode]').forEach((btn) => btn.addEventListener('click', () => updateSetting('colorMode', btn.dataset.colorMode)));

  const dl = document.getElementById('setting-double-luigi');
  if (dl) dl.addEventListener('change', (e) => updateSetting('doubleLuigiOverridesLuigi', e.target.checked));
  const stacking = document.getElementById('setting-stacking');
  if (stacking) stacking.addEventListener('change', (e) => updateSetting('allowStacking', e.target.checked));

  const modalOverlay = document.getElementById('modal-overlay');
  if (modalOverlay) modalOverlay.addEventListener('click', closeModal);
  const closeBtn = document.getElementById('close-modal');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  const clearBtn = document.getElementById('clear-hole');
  if (clearBtn) clearBtn.addEventListener('click', clearHole);
  document.querySelectorAll('[data-dot-id]').forEach((btn) => btn.addEventListener('click', () => toggleDot(btn.dataset.dotId)));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
