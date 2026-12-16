import { CATEGORIES, CATALOG } from './catalog.js';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};

/** The HUD and the build toolbar, built as plain DOM over the canvas. */
export class UI {
  constructor({ tools, atmo, city, cam, thumbnails, actions }) {
    this.tools = tools; this.atmo = atmo; this.city = city; this.cam = cam; this.actions = actions;
    const root = el('div', 'ui', document.body);
    this.root = root;

    const title = el('div', 'panel title', root);
    el('div', 'title-main', title, 'Christmas in Hyderabad');
    el('div', 'title-sub', title, 'build your own snowy Hyderabad');

    // Top right controls.
    const bar = el('div', 'panel topbar', root);
    this.undoBtn = this.btn(bar, '↶', 'Undo (Cmd+Z)', () => tools.undo());
    this.redoBtn = this.btn(bar, '↷', 'Redo (Shift+Cmd+Z)', () => tools.redo());
    el('div', 'sep', bar);
    this.snowBtn = this.btn(bar, '❄', 'Snow in Hyderabad (B)', () => actions.toggleSnow());
    this.clockBtn = this.btn(bar, '', 'Pause or play time', () => { atmo.running = !atmo.running; this.refresh(); });
    this.slider = el('input', 'time', bar);
    Object.assign(this.slider, { type: 'range', min: 0, max: 24, step: 0.05, title: 'Time of day' });
    this.slider.addEventListener('input', () => { atmo.hours = +this.slider.value; });
    el('div', 'sep', bar);
    this.cineBtn = this.btn(bar, '🎥', 'Cinematic orbit (C)', () => actions.toggleCinematic());
    this.btn(bar, '👁', 'Hide interface (H)', () => actions.toggleUI());
    this.btn(bar, '☰', 'Menu', () => this.menu.classList.toggle('open'));

    this.menu = el('div', 'panel menu', root);
    const item = (text, fn) => { const b = el('button', 'menu-item', this.menu, text); b.onclick = () => { this.menu.classList.remove('open'); fn(); }; };
    item('Demo city', () => actions.demo());
    item('Start a new city', () => actions.fresh());
    item('Reel frame 9:16', () => actions.toggleReelFrame());
    item('Sound on / off', () => actions.toggleSound());

    this.statusEl = el('div', 'status', root);
    this.toastEl = el('div', 'toast', root);

    // Build toolbar.
    const tb = el('div', 'panel toolbar', root);
    const tabs = el('div', 'tabs', tb);
    this.cards = el('div', 'cards', tb);
    this.tabBtns = {};
    const allTabs = [...CATEGORIES, { id: 'roads', name: 'Roads' }, { id: 'remove', name: 'Remove' }];
    for (const c of allTabs) {
      const b = el('button', 'tab', tabs, c.name);
      b.onclick = () => this.showTab(c.id);
      this.tabBtns[c.id] = b;
    }
    this.thumbs = thumbnails;
    this.showTab('landmarks');

    this.tip = el('div', 'tip', root);
    tools.onChange = () => this.refresh();
    setInterval(() => this.refreshClock(), 250);
    this.refresh();
  }

  btn(parent, text, title, fn) {
    const b = el('button', 'icon', parent, text);
    b.title = title;
    b.onclick = () => { this.actions.click(); fn(); };
    return b;
  }

  showTab(id) {
    this.tab = id;
    for (const [k, b] of Object.entries(this.tabBtns)) b.classList.toggle('on', k === id);
    this.cards.innerHTML = '';
    if (id === 'roads') {
      this.card('Road', 'Asphalt road with lane markings. Autos drive on it.', null, 'road', () => this.tools.setMode('road'), '#4a4a50');
      this.card('Old City Lane', 'Stone paving for the bazaar streets.', null, 'lane', () => this.tools.setMode('lane'), '#a8957a');
      return;
    }
    if (id === 'remove') {
      this.card('Remove', 'Click or drag over anything to remove it. Shortcut: X', null, 'bulldoze', () => this.tools.setMode('bulldoze'), '#c0392b');
      this.tools.setMode('bulldoze');
      return;
    }
    for (const e of CATALOG.filter((x) => x.cat === id))
      this.card(e.name, e.desc, this.thumbs[e.id], e.id, () => this.tools.setMode('place', e));
    this.refresh();
  }

  card(name, desc, img, key, fn, swatch) {
    const c = el('button', 'card', this.cards);
    c.dataset.key = key;
    if (img) { const i = el('img', '', c); i.src = img; }
    else { const s = el('div', 'swatch', c); s.style.background = swatch; }
    el('div', 'card-name', c, name);
    c.onclick = () => { this.actions.click(); fn(); this.refresh(); };
    c.onmouseenter = () => {
      this.tip.textContent = desc;
      const r = c.getBoundingClientRect();
      this.tip.style.left = `${r.left + r.width / 2}px`;
      this.tip.style.top = `${r.top - 10}px`;
      this.tip.classList.add('show');
    };
    c.onmouseleave = () => this.tip.classList.remove('show');
  }

  refresh() {
    const t = this.tools;
    const active = t.mode === 'place' ? t.entry?.id : t.mode;
    for (const c of this.cards.children) c.classList.toggle('on', c.dataset.key === active);
    this.undoBtn.disabled = !t.undoStack.length;
    this.redoBtn.disabled = !t.redoStack.length;
    this.snowBtn.classList.toggle('on', this.city.snow);
    this.cineBtn.classList.toggle('on', this.cam.cinematic);
    this.refreshClock();
  }

  refreshClock() {
    const h = this.atmo.hours;
    const night = h < 6.5 || h > 18.3;
    this.clockBtn.textContent = this.atmo.running ? (night ? '🌙' : '☀️') : '⏸';
    if (document.activeElement !== this.slider) this.slider.value = h;
  }

  status(text, bad) {
    this.statusEl.textContent = text || '';
    this.statusEl.classList.toggle('show', !!text);
    this.statusEl.classList.toggle('bad', !!bad);
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }

  setHidden(hidden) { this.root.classList.toggle('hidden', hidden); }
}
