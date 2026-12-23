/* Agent page prototype: the live Build page (and its tabs), captured as states,
   with the clay agent avatars from Nod in place of the icon. The avatar button
   opens the live icon-picker popover, filled with clay characters and colours. */
import {
  createAvatar, subscribeClayAvailability, clayAvailable, OPTIONS, styleOf, STYLES,
} from './clay/avatar.js';

const COLORS = ['pink', 'tangerine', 'butter', 'leaf', 'mint', 'sky', 'iris', 'ink'];
const SWATCH = { pink: '#ff8fb1', tangerine: '#ff9a52', butter: '#f7d456', leaf: '#6fd26f', mint: '#5fd6c4', sky: '#59b8f5', iris: '#a98cf5', ink: '#2b2b2b' };
const CHARACTERS = OPTIONS.find((g) => g.key === 'character').items;
const KEY = 'agent-page.avatar';

let avatarCfg = { character: 'robot', color: 'iris', head: 'none', face: 'none', body: 'none' };
try { Object.assign(avatarCfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked */ }

const cache = {};
let state = 'build';
let live = [];          // avatars on the current page, destroyed on every swap
let picker = null;      // open popover element
let pickerTemplate = null;

const $ = (root, sel) => root.querySelector(sel);
const $$ = (root, sel) => Array.from(root.querySelectorAll(sel));
const load = (name) => cache[name]
  ? Promise.resolve(cache[name])
  : fetch(`states/${name}.html`).then((r) => r.text()).then((t) => (cache[name] = t));

function destroyAvatars() { live.forEach((a) => a.destroy()); live = []; }

function mount(host, cfg, opts) {
  if (!clayAvailable()) return null;
  const a = createAvatar(host, { ...cfg, state: 'idle' }, opts);
  live.push(a);
  return a;
}

/* ---------- the avatar in the page header (and the Sessions empty state) ---------- */
let headerAvatar = null;
function placeAvatars() {
  const btn = $(document, '[data-test-id=icon-picker-button]');
  if (btn) {
    btn.classList.add('ag-clay-btn');
    const inner = $(btn, '._button-inner_uctyu_254') || btn;
    inner.innerHTML = '';
    const host = document.createElement('div');
    host.className = 'ag-clay ag-clay-header';
    inner.appendChild(host);
    headerAvatar = mount(host, avatarCfg, { animated: true, paused: true });
  }
  if (state === 'sessions') {
    const empty = $$(document, 'svg[data-icon="bot"]').find((s) => s.closest('[class*="empty"], [class*="Empty"]') || s.getBoundingClientRect().width >= 32);
    if (empty) {
      const host = document.createElement('div');
      host.className = 'ag-clay ag-clay-empty';
      empty.replaceWith(host);
      mount(host, avatarCfg, { animated: true, paused: true });
    }
  }
}

/* ---------- states ---------- */
async function show(name) {
  closePicker();
  const html = await load(name);
  destroyAvatars();
  state = name;
  document.body.innerHTML = html;
  placeAvatars();
  try { history.replaceState(null, '', `#/${name}`); } catch (e) { /* file:// */ }
}

/* ---------- icon picker with clay characters ---------- */
async function openPicker(trigger) {
  if (!pickerTemplate) {
    const doc = new DOMParser().parseFromString(await load('picker'), 'text/html');
    pickerTemplate = $(doc, '[data-reka-popper-content-wrapper]');
  }
  const pop = pickerTemplate.cloneNode(true);
  const r = trigger.getBoundingClientRect();
  pop.style.transform = `translate(${Math.round(r.left)}px, ${Math.round(r.bottom + 8)}px)`;
  const area = $(pop, '[data-icon-picker-scroll-area]');
  area.innerHTML = '';
  // colours first, then one group per style, in the same section-header + grid pattern as the live icons
  const section = (title) => {
    const h = document.createElement('div');
    h.className = '_sectionHeaderRow_v2jmc_262';
    h.innerHTML = '<span class="n8n-text _text-light_1txi9_108 _step-xs_1txi9_52 _bold_1txi9_1"></span>';
    h.firstChild.textContent = title;
    area.appendChild(h);
    const row = document.createElement('div');
    row.setAttribute('role', 'row');
    row.className = '_iconGridRow_v2jmc_268 ag-grid';
    area.appendChild(row);
    return row;
  };
  const colorRow = section('Colour');
  COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'button _button_uctyu_7 _ghost_uctyu_162 _medium_uctyu_71 _iconOnly_uctyu_235 ag-swatch' + (c === avatarCfg.color ? ' ag-on' : '');
    b.setAttribute('aria-label', c);
    b.dataset.color = c;
    b.innerHTML = `<span style="background:${SWATCH[c]}"></span>`;
    colorRow.appendChild(b);
  });
  for (const [style, label] of Object.entries(STYLES)) {
    if (style === 'discarded') continue;
    const items = CHARACTERS.filter((c) => styleOf(c.id) === style);
    if (!items.length) continue;
    const row = section(label);
    items.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'button _button_uctyu_7 _ghost_uctyu_162 _medium_uctyu_71 _iconOnly_uctyu_235 ag-char' + (c.id === avatarCfg.character ? ' ag-on' : '');
      b.setAttribute('aria-label', c.label);
      b.dataset.character = c.id;
      b.dataset.label = c.label.toLowerCase();
      const host = document.createElement('div');
      host.className = 'ag-clay ag-clay-cell';
      b.appendChild(host);
      row.appendChild(b);
    });
  }
  document.body.appendChild(pop);
  picker = pop;
  trigger.setAttribute('aria-expanded', 'true');
  $$(pop, '.ag-char').forEach((b) => mount($(b, '.ag-clay'), { ...avatarCfg, character: b.dataset.character }, { animated: false }));
  const search = $(pop, '[data-test-id=icon-picker-search]');
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    $$(pop, '.ag-char').forEach((b) => { b.hidden = q && !b.dataset.label.includes(q); });
  });
  search.focus();
}

function closePicker() {
  if (!picker) return;
  picker.remove();
  picker = null;
  show(state); // rebuild the page so only its own avatars stay live, with the new pick
}

function choose(patch) {
  Object.assign(avatarCfg, patch);
  try { localStorage.setItem(KEY, JSON.stringify(avatarCfg)); } catch (e) { /* storage blocked */ }
  if (headerAvatar) headerAvatar.set(avatarCfg);
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const t = e.target;
  if (picker) {
    if (!picker.contains(t)) { e.preventDefault(); closePicker(); return; }
    const sw = t.closest('.ag-swatch');
    if (sw) { choose({ color: sw.dataset.color }); $$(picker, '.ag-swatch').forEach((b) => b.classList.toggle('ag-on', b === sw)); return; }
    const ch = t.closest('.ag-char');
    if (ch) { choose({ character: ch.dataset.character }); closePicker(); return; }
    if (t.closest('[data-test-id=icon-picker-random]')) {
      const c = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id;
      choose({ character: c, color: COLORS[Math.floor(Math.random() * COLORS.length)] });
      closePicker();
    }
    return;
  }
  const btn = t.closest('[data-test-id=icon-picker-button]');
  if (btn) { e.preventDefault(); openPicker(btn); return; }
  const tab = t.closest('[role=tab]');
  if (tab) {
    const name = tab.textContent.trim().toLowerCase();
    if (['build', 'knowledge', 'sessions', 'settings'].includes(name)) { e.preventDefault(); show(name); }
    return;
  }
  const a = t.closest('a[href="#"]');
  if (a) e.preventDefault();
}, true);

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picker) closePicker(); });

/* ---------- start once WebGL is ready ---------- */
const start = (location.hash.match(/^#\/(\w+)/) || [])[1];
let started = false;
subscribeClayAvailability(() => {
  if (started) return;
  started = true;
  if (start && start !== 'build' && start !== 'picker') show(start);
  else { state = 'build'; placeAvatars(); }
});
// without WebGL the live icon stays
setTimeout(() => { if (!started) { started = true; } }, 3000);
