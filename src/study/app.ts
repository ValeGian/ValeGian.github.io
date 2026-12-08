/**
 * The study tracker: a public JSON list of sources (public/data/study/items.json) that Valerio annotates in the
 * browser. Edits stay on this device as a pending overlay until "Publish" commits the merged file to the repo with
 * the same fine-grained token the collection tracker uses on this site.
 */
import { checkToken, commitFiles } from '../lib/github.mjs';

const TARGET = { owner: 'ValeGian', repo: 'ValeGian.github.io', branch: 'master' };
const DATA_URL = '/data/study/items.json';
const DATA_PATH = 'public/data/study/items.json';
// Shared with the collection tracker, so a device already connected there can publish here too.
const TOKEN_KEY = 'valegian.personal.token';
const PENDING_KEY = 'valegian.study.pending';
const VIEW_KEY = 'valegian.study.view';

type Status = 'todo' | 'doing' | 'done' | 'dropped';
type Verdict = 'core' | 'optional' | 'skim' | 'drop' | 'follow';

interface Item {
  id: string;
  url: string;
  title: string;
  author?: string;
  kind: string;
  minutes?: number | null;
  published?: string | null;
  level?: string;
  topics: string[];
  summary?: string;
  description?: string;
  labels?: string[];
  verdict?: Verdict;
  verdict_why?: string;
  relevance?: number;
  track?: string;
  order?: number;
  status: Status;
  priority?: number;
  notes?: string;
  added: string;
  done_at?: string | null;
}

interface Track {
  id: string;
  title: string;
  description: string;
}

interface Follow {
  name: string;
  url: string;
  kind: string;
  why: string;
}

interface StudyData {
  updated: string;
  tracks: Track[];
  follow: Follow[];
  items: Item[];
}

interface Pending {
  edits: Record<string, Partial<Item>>;
  added: Item[];
  removed: string[];
}

interface View {
  tab: 'plan' | 'library' | 'add';
  q: string;
  status: Status | 'open' | 'all';
  verdict: Verdict | 'all';
  topic: string;
  label: string;
  kind: string;
  track: string;
  sort: 'plan' | 'relevance' | 'minutes' | 'added';
}

const STATUS_LABEL: Record<Status, string> = { todo: 'To study', doing: 'In progress', done: 'Done', dropped: 'Dropped' };
const VERDICT_LABEL: Record<Verdict, string> = {
  core: 'Core', optional: 'Optional', skim: 'Skim', drop: 'Suggested drop', follow: 'Follow',
};
const DEFAULT_VIEW: View = {
  tab: 'plan', q: '', status: 'open', verdict: 'all', topic: '', label: '', kind: '', track: '', sort: 'plan',
};

let base: StudyData;
let pending: Pending = { edits: {}, added: [], removed: [] };
let view: View = { ...DEFAULT_VIEW };
let root: HTMLElement;
let notice = '';
let filtersOpen = false;

const esc = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const safeUrl = (url: string): string => (/^https?:\/\//.test(url) ? url : '#');
const today = (): string => new Date().toISOString().slice(0, 10);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    notice = 'This browser refused to store your changes; they will be lost on reload. Publish them now.';
  }
}

const getToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

function items(): Item[] {
  const removed = new Set(pending.removed);
  const merged = base.items.filter((item) => !removed.has(item.id)).map((item) => ({ ...item, ...pending.edits[item.id] }));
  return [...merged, ...pending.added.map((item) => ({ ...item, ...pending.edits[item.id] }))];
}

const pendingCount = (): number =>
  Object.keys(pending.edits).length + pending.added.length + pending.removed.length;

function edit(id: string, change: Partial<Item>): void {
  if (change.status === 'done' && !change.done_at) change.done_at = today();
  pending.edits[id] = { ...pending.edits[id], ...change };
  writeJson(PENDING_KEY, pending);
  render();
}

function matches(item: Item): boolean {
  const q = view.q.trim().toLowerCase();
  if (q) {
    const hay = [item.title, item.author, item.description, item.summary, item.notes, item.topics.join(' '),
      (item.labels ?? []).join(' '), item.url].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (view.status === 'open' && (item.status === 'done' || item.status === 'dropped')) return false;
  if (view.status !== 'open' && view.status !== 'all' && item.status !== view.status) return false;
  if (view.verdict !== 'all' && item.verdict !== view.verdict) return false;
  if (view.topic && !item.topics.includes(view.topic)) return false;
  if (view.label && !(item.labels ?? []).includes(view.label)) return false;
  if (view.kind && item.kind !== view.kind) return false;
  if (view.track && item.track !== view.track) return false;
  return true;
}

const trackIndex = (id?: string): number => {
  const index = base.tracks.findIndex((track) => track.id === id);
  return index === -1 ? 999 : index;
};

function sorted(list: Item[]): Item[] {
  const by: Record<View['sort'], (a: Item, b: Item) => number> = {
    plan: (a, b) => trackIndex(a.track) - trackIndex(b.track) || (a.order ?? 999) - (b.order ?? 999),
    relevance: (a, b) => (b.relevance ?? 0) - (a.relevance ?? 0) || (b.priority ?? 0) - (a.priority ?? 0),
    minutes: (a, b) => (a.minutes ?? 9999) - (b.minutes ?? 9999),
    added: (a, b) => b.added.localeCompare(a.added),
  };
  return [...list].sort(by[view.sort]);
}

const hours = (list: Item[]): string => {
  const minutes = list.reduce((sum, item) => sum + (item.minutes ?? 0), 0);
  return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} h`;
};

function meta(item: Item): string {
  const parts = [item.author, item.kind, item.minutes ? `${item.minutes} min` : '', item.level, item.published];
  return parts.filter(Boolean).map(esc).join(' · ');
}

function statusSelect(item: Item): string {
  const options = (Object.keys(STATUS_LABEL) as Status[])
    .map((s) => `<option value="${s}"${s === item.status ? ' selected' : ''}>${STATUS_LABEL[s]}</option>`).join('');
  return `<select data-field="status" data-id="${esc(item.id)}" aria-label="Status">${options}</select>`;
}

function labelChips(item: Item, limit = 6): string {
  return (item.labels ?? []).slice(0, limit)
    .map((label) => `<button class="tag" data-label="${esc(label)}">${esc(label)}</button>`).join('');
}

function card(item: Item): string {
  const verdict = item.verdict ? `<span class="verdict v-${item.verdict}">${VERDICT_LABEL[item.verdict]}</span>` : '';
  const description = item.description || item.summary;
  return `<article class="study-card s-${item.status}">
    <div class="card-head">
      <a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener" class="card-title">${esc(item.title)}</a>
      ${verdict}
    </div>
    <div class="card-meta">${meta(item)}</div>
    ${description ? `<p class="card-summary">${esc(description)}</p>` : ''}
    <div class="card-tags">${labelChips(item)}</div>
    ${item.verdict_why ? `<p class="card-why">${esc(item.verdict_why)}</p>` : ''}
    <div class="card-actions">
      ${statusSelect(item)}
      <label class="prio">Priority <select data-field="priority" data-id="${esc(item.id)}">
        ${[0, 1, 2, 3].map((p) => `<option value="${p}"${(item.priority ?? 0) === p ? ' selected' : ''}>${p ? '★'.repeat(p) : '–'}</option>`).join('')}
      </select></label>
      ${item.done_at ? `<span class="done-at">done ${esc(item.done_at)}</span>` : ''}
      <button class="link-btn danger" data-remove="${esc(item.id)}">Remove</button>
    </div>
    <details class="card-notes"${item.notes ? ' open' : ''}>
      <summary>Notes${item.notes ? '' : ' (empty)'}</summary>
      <textarea data-field="notes" data-id="${esc(item.id)}" rows="4" placeholder="What you learned, questions, links…">${esc(item.notes)}</textarea>
    </details>
  </article>`;
}

function planView(all: Item[]): string {
  return base.tracks.map((track) => {
    const list = sorted(all.filter((item) => item.track === track.id));
    if (!list.length) return '';
    const open = list.filter((item) => item.status !== 'done' && item.status !== 'dropped');
    const done = list.filter((item) => item.status === 'done').length;
    const rows = list.map((item) => `<li class="plan-row s-${item.status}">
        <input type="checkbox" data-done="${esc(item.id)}" ${item.status === 'done' ? 'checked' : ''} aria-label="Done" />
        <div class="plan-body">
          <div class="plan-line">
            <a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener">${esc(item.title)}</a>
            ${item.verdict ? `<span class="verdict v-${item.verdict}">${VERDICT_LABEL[item.verdict]}</span>` : ''}
          </div>
          <span class="plan-meta">${meta(item)}</span>
          ${item.description ? `<p class="plan-desc">${esc(item.description)}</p>` : ''}
          <div class="card-tags">${labelChips(item, 4)}</div>
        </div>
      </li>`).join('');
    return `<section class="track">
      <h2>${esc(track.title)} <span class="track-progress">${done}/${list.length} done · ${hours(open)} left</span></h2>
      <p class="track-desc">${esc(track.description)}</p>
      <progress max="${list.length}" value="${done}"></progress>
      <ol class="plan-list">${rows}</ol>
    </section>`;
  }).join('');
}

function chips(name: keyof View, values: [string, string][], current: string): string {
  return values.map(([value, label]) =>
    `<button class="chip" data-view="${name}" data-value="${esc(value)}" aria-pressed="${current === value}">${esc(label)}</button>`).join('');
}

function topLabels(all: Item[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const label of all.flatMap((item) => item.labels ?? [])) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([label]) => label);
}

function activeFilters(): number {
  return (['status', 'verdict', 'topic', 'label', 'kind', 'track'] as const)
    .filter((key) => view[key] !== DEFAULT_VIEW[key]).length;
}

function libraryView(all: Item[]): string {
  const topics = [...new Set(all.flatMap((item) => item.topics))].sort();
  const kinds = [...new Set(all.map((item) => item.kind))].sort();
  const labels = topLabels(all, 999).sort();
  const shown = sorted(all.filter(matches));
  const active = activeFilters();
  const select = (name: keyof View, none: string, values: [string, string][]) =>
    `<select data-view-select="${name}" aria-label="${none}"><option value="">${none}</option>${values
      .map(([v, l]) => `<option value="${esc(v)}"${v === view[name] ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="filters">
      <input type="search" id="study-q" placeholder="Search titles, labels, notes…" value="${esc(view.q)}" />
      <div class="chip-row scroll">${chips('label', [['', 'All labels'], ...topLabels(all, 16).map((l) => [l, l] as [string, string])], view.label)}</div>
      <button class="filter-toggle" data-toggle-filters aria-expanded="${filtersOpen}">Filters${active ? ` · ${active} active` : ''}</button>
      <div class="filter-panel${filtersOpen ? ' open' : ''}">
        <div class="chip-row scroll">${chips('status', [['open', 'Open'], ['todo', 'To study'], ['doing', 'In progress'], ['done', 'Done'], ['dropped', 'Dropped'], ['all', 'All']], view.status)}</div>
        <div class="chip-row scroll">${chips('verdict', [['all', 'Any advice'], ['core', 'Core'], ['optional', 'Optional'], ['skim', 'Skim']], view.verdict)}</div>
        <div class="filter-selects">
          ${select('label', 'Any label', labels.map((l) => [l, l]))}
          ${select('topic', 'Any topic', topics.map((t) => [t, t]))}
          ${select('kind', 'Any kind', kinds.map((k) => [k, k]))}
          ${select('track', 'Any track', base.tracks.map((t) => [t.id, t.title]))}
          <select data-view-select="sort" aria-label="Sort">${([['plan', 'Plan order'], ['relevance', 'Relevance'], ['minutes', 'Shortest first'], ['added', 'Newest']] as [string, string][]).map(([v, l]) => `<option value="${v}"${v === view.sort ? ' selected' : ''}>${l}</option>`).join('')}</select>
        </div>
        ${active ? '<button class="link-btn" data-reset-filters>Reset filters</button>' : ''}
      </div>
      <p class="count">${shown.length} of ${all.length} sources · ${hours(shown.filter((i) => i.status !== 'done'))} to study</p>
    </div>
    <div class="cards">${shown.map(card).join('') || '<p class="empty">Nothing matches these filters.</p>'}</div>`;
}

function addView(): string {
  const kinds = ['video', 'playlist', 'paper', 'blog-post', 'docs', 'repo', 'course', 'book', 'channel', 'blog', 'other'];
  return `<form id="study-add" class="add-form">
    <label>URL <input name="url" type="url" required placeholder="https://…" /></label>
    <label>Title <input name="title" required /></label>
    <label>Kind <select name="kind">${kinds.map((k) => `<option>${k}</option>`).join('')}</select></label>
    <label>Minutes <input name="minutes" type="number" min="0" step="5" /></label>
    <label>Topics <input name="topics" placeholder="comma, separated" /></label>
    <label>Track <select name="track"><option value="">None</option>${base.tracks.map((t) => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select></label>
    <label class="wide">Notes <textarea name="notes" rows="3"></textarea></label>
    <button type="submit" class="primary">Add source</button>
  </form>`;
}

function followStrip(): string {
  return `<nav class="follow" aria-label="Channels and blogs">${base.follow.map((f) =>
    `<a href="${esc(safeUrl(f.url))}" target="_blank" rel="noopener" title="${esc(f.why)}"><span class="follow-kind">${esc(f.kind)}</span>${esc(f.name)}</a>`).join('')}</nav>`;
}

function publishBar(): string {
  const count = pendingCount();
  if (!count && !notice) return '';
  const token = getToken();
  const action = token
    ? `<button class="primary" id="study-publish">Publish ${count} change${count === 1 ? '' : 's'}</button>`
    : `<form id="study-token" class="token-form"><input type="password" name="token" placeholder="Fine-grained token (contents: write)" autocomplete="off" /><button>Connect</button></form>`;
  return `<div class="publish-bar">
    <span>${count ? `${count} unpublished change${count === 1 ? '' : 's'} on this device.` : ''} ${esc(notice)}</span>
    ${count ? action : ''}
    ${count ? '<button class="link-btn" id="study-discard">Discard</button>' : ''}
  </div>`;
}

function render(): void {
  const all = items();
  const done = all.filter((item) => item.status === 'done').length;
  const open = all.filter((item) => (item.status === 'todo' || item.status === 'doing') && item.verdict !== 'drop');
  const tabs = ([['plan', 'Plan'], ['library', 'Library'], ['add', 'Add']] as [View['tab'], string][])
    .map(([id, label]) => `<button class="tab" data-tab="${id}" aria-selected="${view.tab === id}">${label}</button>`).join('');
  const body = view.tab === 'plan' ? planView(all) : view.tab === 'library' ? libraryView(all) : addView();
  root.innerHTML = `${publishBar()}
    <p class="study-summary">${all.length} sources · ${done} done · ${open.length} open (${hours(open)}) · data updated ${esc(base.updated.slice(0, 10))}</p>
    ${followStrip()}
    <div class="tabs" role="tablist">${tabs}<button class="link-btn" id="study-export">Export JSON</button></div>
    <div class="tab-body">${body}</div>`;
  writeJson(VIEW_KEY, view);
}

function mergedData(): StudyData {
  return { ...base, updated: new Date().toISOString(), items: items() };
}

async function publish(): Promise<void> {
  const token = getToken();
  if (!token) return;
  notice = 'Publishing…';
  render();
  try {
    const data = mergedData();
    const result = await commitFiles({ ...TARGET, token }, [{ path: DATA_PATH, content: `${JSON.stringify(data, null, 1)}\n` }],
      'chore(study): update from the browser');
    base = data;
    pending = { edits: {}, added: [], removed: [] };
    writeJson(PENDING_KEY, pending);
    notice = `Published (commit ${result.sha.slice(0, 7)}); the live page updates in about a minute.`;
  } catch (error) {
    notice = `Publish failed: ${error instanceof Error ? error.message : String(error)} Your changes are still on this device.`;
  }
  render();
}

async function connect(token: string): Promise<void> {
  const result = await checkToken({ ...TARGET, token });
  if (!result.ok) {
    notice = result.reason ?? 'That token was not accepted.';
  } else {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      notice = '';
    } catch {
      notice = 'This browser refused to store the token.';
    }
  }
  render();
}

function exportJson(): void {
  const blob = new Blob([JSON.stringify(mergedData(), null, 1)], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `study-${today()}.json` });
  link.click();
  URL.revokeObjectURL(link.href);
}

function wire(): void {
  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const tab = target.closest<HTMLElement>('[data-tab]');
    if (tab) { view.tab = tab.dataset.tab as View['tab']; render(); return; }
    const chip = target.closest<HTMLElement>('[data-view]');
    if (chip) { (view as unknown as Record<string, string>)[chip.dataset.view!] = chip.dataset.value!; render(); return; }
    const topic = target.closest<HTMLElement>('[data-topic]');
    if (topic) { view = { ...view, tab: 'library', topic: topic.dataset.topic! }; render(); return; }
    const label = target.closest<HTMLElement>('[data-label]');
    if (label) { view = { ...view, tab: 'library', label: label.dataset.label! }; render(); window.scrollTo({ top: 0 }); return; }
    if (target.closest('[data-toggle-filters]')) { filtersOpen = !filtersOpen; render(); return; }
    if (target.closest('[data-reset-filters]')) { view = { ...DEFAULT_VIEW, tab: 'library', q: view.q, sort: view.sort }; render(); return; }
    const remove = target.closest<HTMLElement>('[data-remove]');
    if (remove) {
      const id = remove.dataset.remove!;
      if (remove.dataset.armed !== 'yes') { remove.dataset.armed = 'yes'; remove.textContent = 'Click again to remove'; return; }
      if (pending.added.some((item) => item.id === id)) pending.added = pending.added.filter((item) => item.id !== id);
      else pending.removed.push(id);
      delete pending.edits[id];
      writeJson(PENDING_KEY, pending);
      render();
      return;
    }
    if (target.id === 'study-publish') { void publish(); return; }
    if (target.id === 'study-export') { exportJson(); return; }
    if (target.id === 'study-discard') { pending = { edits: {}, added: [], removed: [] }; writeJson(PENDING_KEY, pending); notice = ''; render(); }
  });
  root.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (target.dataset.done) { edit(target.dataset.done, { status: (target as HTMLInputElement).checked ? 'done' : 'todo' }); return; }
    if (target.dataset.viewSelect) { (view as unknown as Record<string, string>)[target.dataset.viewSelect] = target.value; render(); return; }
    const { field, id } = target.dataset;
    if (!field || !id) return;
    const value = field === 'priority' ? Number(target.value) : target.value;
    edit(id, { [field]: value } as Partial<Item>);
  });
  root.addEventListener('input', (event) => {
    const target = event.target as HTMLInputElement;
    if (target.id !== 'study-q') return;
    view.q = target.value;
    const caret = target.selectionStart;
    render();
    const box = root.querySelector<HTMLInputElement>('#study-q');
    box?.focus();
    box?.setSelectionRange(caret, caret);
  });
  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    if (form.id === 'study-token') { void connect(String(data.get('token') ?? '').trim()); return; }
    if (form.id !== 'study-add') return;
    const item: Item = {
      id: `u${Date.now().toString(36)}`, url: String(data.get('url')), title: String(data.get('title')),
      kind: String(data.get('kind')), minutes: Number(data.get('minutes')) || null,
      topics: String(data.get('topics') ?? '').split(',').map((t) => t.trim()).filter(Boolean),
      track: String(data.get('track')) || undefined, notes: String(data.get('notes') ?? ''), status: 'todo', added: today(),
    };
    pending.added.push(item);
    writeJson(PENDING_KEY, pending);
    view.tab = 'library';
    view.sort = 'added';
    render();
  });
}

export async function start(): Promise<void> {
  root = document.getElementById('study-app')!;
  pending = readJson(PENDING_KEY, pending);
  view = readJson(VIEW_KEY, view);
  try {
    const response = await fetch(`${DATA_URL}?v=${Date.now()}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    base = await response.json();
  } catch (error) {
    root.textContent = `Could not load the study list (${error instanceof Error ? error.message : error}).`;
    return;
  }
  wire();
  render();
}
