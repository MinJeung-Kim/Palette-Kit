// 6. 메모리 작업 공간 프로토타입 (#33·#34). 모든 데이터는 메모리에만 있고 실제 파일을 쓰지 않는다.
'use strict';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const TOAST_MS = 1800;
const FORBIDDEN = /[\\/:*?"<>|]/;
const TEXT_EXT = ['html', 'css', 'scss', 'js', 'ts', 'json', 'md', 'svg', 'txt'];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
const PALETTES = [
  { primary: '#3B82F6', bg: '#F5F7FA', accent: '#F6AE3B' },
  { primary: '#9C4521', bg: '#FFF6D6', accent: '#E77B2F' },
];

const $ = (id) => document.getElementById(id);
let paletteIndex = 0;

/** 출력 파일: 고치기 전까지 팔레트에서 계산한다 */
const GENERATED = {
  'preview/landing.html': () => `<link rel="stylesheet" href="../tokens.css" />\n<header class="gnb">…</header>\n<section class="hero">팀의 색을 한 번에</section>\n`,
  'preview/dashboard.html': () => '<link rel="stylesheet" href="../tokens.css" />\n<aside class="side">…</aside>\n<main class="kpis">…</main>\n',
  'preview/poster.html': () => '<link rel="stylesheet" href="../tokens.css" />\n<article class="poster">COLOR WEEK</article>\n',
  'preview/mobile.html': () => '<link rel="stylesheet" href="../tokens.css" />\n<div class="phone">…</div>\n',
  'tokens.css': () => { const p = PALETTES[paletteIndex]; return `:root {\n  --pk-bg: ${p.bg};\n  --pk-primary: ${p.primary};\n  --pk-accent: ${p.accent};\n}\n`; },
  '_palette.scss': () => { const p = PALETTES[paletteIndex]; return `$pk-bg: ${p.bg};\n$pk-primary: ${p.primary};\n$pk-accent: ${p.accent};\n`; },
  'tailwind.css': () => { const p = PALETTES[paletteIndex]; return `@import "tailwindcss";\n\n@theme {\n  --color-brand-primary: ${p.primary};\n}\n`; },
  'tailwind.config.js': () => { const p = PALETTES[paletteIndex]; return `export default { theme: { extend: { colors: { brand: { primary: '${p.primary}' } } } } };\n`; },
};

/** 작업 공간: 경로 → { kind, source, content?, edited? }. 출력 파일은 고친 내용만 content로 둔다. */
let files = new Map();
let folders = new Set();
const state = { selected: '', expanded: new Set(['preview']), editing: null, query: '', tabs: [], active: null };
let menuTarget = null;

function initial() {
  files = new Map(Object.keys(GENERATED).map((path) => [path, { kind: 'text', source: 'generated' }]));
  folders = new Set(['preview']);
  state.tabs = [];
  state.active = null;
  state.selected = '';
}

function contentOf(path) {
  const f = files.get(path);
  if (!f) return '';
  if (f.source === 'generated' && f.content === undefined) return GENERATED[f.origin || path]();
  return f.content;
}
function isEdited(path) { const f = files.get(path); return f && f.source === 'generated' && f.content !== undefined; }
function parentOf(path) { const i = path.lastIndexOf('/'); return i < 0 ? '' : path.slice(0, i); }
function baseName(path) { return path.slice(path.lastIndexOf('/') + 1); }
function join(parent, name) { return parent ? `${parent}/${name}` : name; }
function childrenOf(dir) {
  const names = new Map();
  const prefix = dir ? `${dir}/` : '';
  for (const p of [...folders, ...files.keys()]) {
    if (!p.startsWith(prefix) || p === dir) continue;
    const rest = p.slice(prefix.length);
    const name = rest.split('/')[0];
    const full = join(dir, name);
    names.set(name, folders.has(full) ? 'dir' : 'file');
  }
  return [...names.entries()].sort(([a, ka], [b, kb]) => (ka === kb ? a.localeCompare(b) : ka === 'dir' ? -1 : 1));
}
function exists(path) { return files.has(path) || folders.has(path); }
function targetFolder() { return folders.has(state.selected) ? state.selected : files.has(state.selected) ? parentOf(state.selected) : ''; }

function validateName(name, parent, except) {
  const n = name.trim();
  if (!n) return '이름을 입력해 주세요.';
  if (n === '.' || n === '..' || FORBIDDEN.test(n)) return '이름에 \\ / : * ? " < > | 는 쓸 수 없습니다.';
  if (exists(join(parent, n)) && n !== except) return `"${n}"이(가) 이미 있습니다.`;
  return null;
}

function setStatus(text, kind) { $('wsp-status').textContent = text; $('wsp-status').className = `wsp-status${kind ? ` ${kind}` : ''}`; }
function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), TOAST_MS); }
function matches(name) { return name.toLowerCase().includes(state.query.toLowerCase()); }
function visible(path, kind) {
  if (!state.query) return true;
  if (kind === 'file') return matches(baseName(path));
  return [...files.keys()].some((f) => f.startsWith(`${path}/`) && matches(baseName(f)));
}

function label(name) {
  const span = document.createElement('span');
  const i = state.query ? name.toLowerCase().indexOf(state.query.toLowerCase()) : -1;
  if (i < 0) { span.textContent = name; return span; }
  const mark = document.createElement('mark');
  mark.textContent = name.slice(i, i + state.query.length);
  span.append(name.slice(0, i), mark, name.slice(i + state.query.length));
  return span;
}

function nameInput(initialValue, onCommit) {
  const input = document.createElement('input');
  input.className = 'wsp-input';
  input.value = initialValue;
  input.setAttribute('aria-label', '이름');
  const dot = initialValue.lastIndexOf('.');
  input.dataset.selectEnd = String(dot > 0 ? dot : initialValue.length);
  let done = false;
  const finish = (commit) => { if (done) return; done = true; if (commit) onCommit(input.value); else { state.editing = null; render(); } };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(false));
  return input;
}

function rowFor(path, kind) {
  const li = document.createElement('li');
  if (state.editing && state.editing.mode === 'rename' && state.editing.path === path) {
    li.append(nameInput(baseName(path), (v) => commitRename(path, v)));
    return li;
  }
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'wsp-row';
  row.dataset.path = path;
  row.setAttribute('aria-current', String(state.selected === path));
  const chev = document.createElement('span');
  chev.className = 'chev';
  chev.setAttribute('aria-hidden', 'true');
  const open = state.query ? true : state.expanded.has(path);
  if (kind === 'dir') { row.setAttribute('aria-expanded', String(open)); chev.textContent = open ? '▾' : '▸'; } else chev.textContent = '·';
  const f = files.get(path);
  const icon = kind === 'dir' ? '📁 ' : f && f.kind === 'image' ? '🖼 ' : '📄 ';
  row.append(chev, icon, label(baseName(path)));
  if (isEdited(path) || (f && f.source === 'user' && f.dirty)) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.textContent = '●';
    dot.title = '고친 파일';
    row.append(dot);
  }
  li.append(row);
  if (kind === 'dir' && open) {
    const ul = document.createElement('ul');
    if (state.editing && state.editing.mode !== 'rename' && state.editing.parent === path) {
      const e = document.createElement('li');
      e.append(nameInput('', (v) => commitCreate(path, state.editing.mode, v)));
      ul.append(e);
    }
    for (const [name, k] of childrenOf(path)) { const p = join(path, name); if (visible(p, k)) ul.append(rowFor(p, k)); }
    li.append(ul);
  }
  return li;
}

function render() {
  const tree = $('wsp-tree');
  tree.replaceChildren();
  if (state.editing && state.editing.mode !== 'rename' && state.editing.parent === '') {
    const li = document.createElement('li');
    li.append(nameInput('', (v) => commitCreate('', state.editing.mode, v)));
    tree.append(li);
  }
  let shown = 0;
  for (const [name, kind] of childrenOf('')) { if (visible(name, kind)) { tree.append(rowFor(name, kind)); shown += 1; } }
  if (shown === 0) {
    const p = document.createElement('p');
    p.className = 'wsp-empty';
    p.textContent = state.query ? '일치하는 파일이 없습니다.' : '파일이 없습니다. [↺]로 처음 상태로 되돌릴 수 있습니다.';
    tree.append(p);
  }
  renderEditor();
  const input = tree.querySelector('.wsp-input');
  if (input && document.activeElement !== input) { input.focus(); input.setSelectionRange(0, Number(input.dataset.selectEnd)); }
}

function renderEditor() {
  const tabs = $('wsp-tabs');
  tabs.replaceChildren();
  for (const path of state.tabs) {
    const span = document.createElement('span');
    span.textContent = baseName(path) + (isEdited(path) ? ' ●' : '');
    span.title = path;
    if (path === state.active) span.className = 'active';
    tabs.append(span);
  }
  const spacer = document.createElement('span');
  spacer.className = 'spacer';
  tabs.append(spacer);
  if (state.active && isEdited(state.active)) {
    const revert = document.createElement('button');
    revert.type = 'button';
    revert.className = 'ws-btn';
    revert.textContent = '원래대로';
    revert.title = '고친 내용을 버리고 다시 팔레트·카테고리를 따릅니다';
    revert.addEventListener('click', () => {
      files.get(state.active).content = undefined;
      setStatus(`${baseName(state.active)}을(를) 원래대로 돌렸습니다. 다시 팔레트를 따릅니다.`, 'ok');
      render();
    });
    tabs.append(revert);
  }
  const f = state.active ? files.get(state.active) : null;
  $('wsp-empty').hidden = Boolean(f);
  $('wsp-code').hidden = !f || f.kind !== 'text';
  $('wsp-image').hidden = !f || f.kind !== 'image';
  if (f && f.kind === 'text' && document.activeElement !== $('wsp-code')) $('wsp-code').value = contentOf(state.active);
  if (f && f.kind === 'image') { $('wsp-img').src = f.content; $('wsp-img').alt = baseName(state.active); }
}

function focusRow(path) { const r = $('wsp-tree').querySelector(`[data-path="${CSS.escape(path)}"]`); if (r) r.focus(); }

function commitCreate(parent, mode, value) {
  const error = validateName(value, parent);
  state.editing = null;
  if (error) { setStatus(error, 'error'); render(); return; }
  const path = join(parent, value.trim());
  if (mode === 'new-folder') folders.add(path); else files.set(path, { kind: 'text', source: 'user', content: '' });
  if (parent) state.expanded.add(parent);
  state.selected = path;
  setStatus(`${mode === 'new-folder' ? '폴더' : '파일'} "${value.trim()}"을(를) 만들었습니다.`, 'ok');
  render();
  focusRow(path);
}

function movePrefix(from, to) {
  const remap = (p) => (p === from ? to : p.startsWith(`${from}/`) ? to + p.slice(from.length) : p);
  files = new Map([...files.entries()].map(([p, f]) => {
    const next = remap(p);
    if (next !== p && f.source === 'generated' && !f.origin) f.origin = p;
    return [next, f];
  }));
  folders = new Set([...folders].map(remap));
  state.tabs = state.tabs.map(remap);
  if (state.active) state.active = remap(state.active);
  state.expanded = new Set([...state.expanded].map(remap));
}

function commitRename(path, value) {
  const parent = parentOf(path);
  const error = validateName(value, parent, baseName(path));
  state.editing = null;
  if (error) { setStatus(error, 'error'); render(); focusRow(path); return; }
  const next = join(parent, value.trim());
  if (next !== path) movePrefix(path, next);
  state.selected = next;
  setStatus(`이름을 "${value.trim()}"(으)로 바꿨습니다.`, 'ok');
  render();
  focusRow(next);
}

function askConfirm(title, body, okLabel) {
  return new Promise((resolve) => {
    $('wsp-confirm-title').textContent = title;
    $('wsp-confirm-body').textContent = body;
    $('wsp-confirm-ok').textContent = okLabel;
    const close = (r) => { $('wsp-confirm').close(); resolve(r); };
    $('wsp-confirm-ok').onclick = () => close(true);
    $('wsp-confirm-cancel').onclick = () => close(false);
    $('wsp-confirm').oncancel = (e) => { e.preventDefault(); close(false); };
    $('wsp-confirm').showModal();
    $('wsp-confirm-cancel').focus();
  });
}

async function deleteEntry(path) {
  const isDir = folders.has(path);
  const inside = isDir ? [...files.keys(), ...folders].filter((p) => p.startsWith(`${path}/`)).length : 0;
  const ok = await askConfirm(`"${baseName(path)}"을(를) 삭제할까요?`, `작업 공간에서 지웁니다${isDir ? ` (안의 항목 ${inside}개 포함)` : ''}. 새로고침하거나 [↺]를 누르면 처음 상태로 돌아갑니다.`, '삭제');
  if (!ok) { focusRow(path); return; }
  for (const p of [...files.keys()]) if (p === path || p.startsWith(`${path}/`)) files.delete(p);
  for (const p of [...folders]) if (p === path || p.startsWith(`${path}/`)) folders.delete(p);
  state.tabs = state.tabs.filter((t) => files.has(t));
  if (state.active && !files.has(state.active)) state.active = state.tabs[state.tabs.length - 1] || null;
  state.selected = parentOf(path);
  setStatus(`"${baseName(path)}"을(를) 삭제했습니다.`, 'ok');
  render();
}

function openMenu(path, x, y) {
  menuTarget = path;
  $('wsp-menu').hidden = false;
  $('wsp-menu').style.left = `${Math.min(x, innerWidth - 180)}px`;
  $('wsp-menu').style.top = `${Math.min(y, innerHeight - 90)}px`;
  $('wsp-menu').querySelector('button').focus();
}
function closeMenu(returnFocus) { if ($('wsp-menu').hidden) return; $('wsp-menu').hidden = true; if (returnFocus && menuTarget) focusRow(menuTarget); }

$('wsp-tree').addEventListener('click', (e) => {
  const row = e.target.closest('.wsp-row');
  if (!row) return;
  const path = row.dataset.path;
  state.selected = path;
  if (folders.has(path)) { if (state.expanded.has(path)) state.expanded.delete(path); else state.expanded.add(path); }
  else { if (!state.tabs.includes(path)) state.tabs.push(path); state.active = path; }
  render();
  focusRow(path);
});
$('wsp-tree').addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.wsp-row');
  if (!row) return;
  e.preventDefault();
  state.selected = row.dataset.path;
  render();
  openMenu(row.dataset.path, e.clientX, e.clientY);
});
$('wsp-tree').addEventListener('keydown', (e) => {
  const row = e.target.closest('.wsp-row');
  if (!row) return;
  const path = row.dataset.path;
  if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') { e.preventDefault(); const r = row.getBoundingClientRect(); state.selected = path; render(); openMenu(path, r.left + 24, r.bottom); }
  else if (e.key === 'F2') { e.preventDefault(); state.selected = path; state.editing = { mode: 'rename', path }; render(); }
  else if (e.key === 'Delete') { e.preventDefault(); state.selected = path; deleteEntry(path); }
});
$('wsp-menu').addEventListener('click', (e) => {
  const item = e.target.closest('[data-action]');
  if (!item) return;
  const path = menuTarget;
  closeMenu(false);
  if (item.dataset.action === 'rename') { state.editing = { mode: 'rename', path }; render(); }
  else deleteEntry(path);
});
$('wsp-menu').addEventListener('keydown', (e) => {
  const items = [...$('wsp-menu').querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(true); }
});
document.addEventListener('pointerdown', (e) => { if (!$('wsp-menu').hidden && !$('wsp-menu').contains(e.target)) closeMenu(false); });

function startCreate(mode) { const parent = targetFolder(); if (parent) state.expanded.add(parent); state.editing = { mode, parent }; render(); }
$('wsp-new-file').addEventListener('click', () => startCreate('new-file'));
$('wsp-new-folder').addEventListener('click', () => startCreate('new-folder'));

$('wsp-code').addEventListener('input', (e) => {
  const f = files.get(state.active);
  if (!f) return;
  f.content = e.target.value;
  if (f.source === 'user') f.dirty = true;
  renderTreeOnly();
});
$('wsp-code').addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || e.shiftKey) return;
  e.preventDefault();
  const t = e.target;
  const s = t.selectionStart;
  t.setRangeText('  ', s, t.selectionEnd, 'end');
  t.dispatchEvent(new Event('input'));
});
function renderTreeOnly() { const active = document.activeElement; render(); if (active === $('wsp-code')) $('wsp-code').focus(); }

$('wsp-upload').addEventListener('click', () => $('wsp-upload-input').click());
$('wsp-upload-input').addEventListener('change', async (e) => {
  const picked = [...e.target.files];
  e.target.value = '';
  const parent = targetFolder();
  const rejected = [];
  const accepted = [];
  for (const file of picked) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (![...TEXT_EXT, ...IMAGE_EXT].includes(ext)) rejected.push(`${file.name}(형식)`);
    else if (file.size > MAX_UPLOAD_BYTES) rejected.push(`${file.name}(5MB 초과)`);
    else accepted.push(file);
  }
  const dup = accepted.filter((f) => exists(join(parent, f.name)));
  if (dup.length && !(await askConfirm(`같은 이름 파일 ${dup.length}개를 바꿀까요?`, dup.map((f) => f.name).join(', '), '바꾸기'))) { setStatus('업로드를 취소했습니다.'); return; }
  for (const file of accepted) {
    const ext = file.name.split('.').pop().toLowerCase();
    const isImage = IMAGE_EXT.includes(ext);
    const content = isImage
      ? await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); })
      : await file.text();
    files.set(join(parent, file.name), { kind: isImage ? 'image' : 'text', source: 'user', content });
  }
  if (parent) state.expanded.add(parent);
  setStatus(`파일 ${accepted.length}개를 올렸습니다 (메모리에만 있음).${rejected.length ? ` 올리지 않음: ${rejected.join(', ')}` : ''}`, rejected.length ? 'error' : 'ok');
  render();
});

$('wsp-reset').addEventListener('click', async () => {
  if (!(await askConfirm('처음 상태로 되돌릴까요?', '고친 내용·새 파일·올린 파일을 모두 지우고 출력 파일만 남깁니다.', '되돌리기'))) return;
  initial();
  setStatus('처음 상태로 되돌렸습니다.', 'ok');
  render();
});
$('wsp-zip').addEventListener('click', () => toast(`palettekit-workspace.zip 내려받기 (파일 ${files.size}개, 프로토타입)`));
$('wsp-search').addEventListener('input', (e) => { state.query = e.target.value.trim(); render(); });
$('wsp-palette').addEventListener('click', () => {
  paletteIndex = (paletteIndex + 1) % PALETTES.length;
  toast('팔레트를 바꿨습니다. 고치지 않은 출력 파일만 새 색을 따릅니다.');
  render();
});

initial();
render();
