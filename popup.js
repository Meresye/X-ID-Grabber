'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], _ = (k, ...a) => chrome.i18n.getMessage(k, a.map(String)), linkOf = id => 'https://x.com/i/user/' + id;
const DEF = { off: [], fmt: 'id', cut: [], zip: [], people: {}, track: ['at', 'name', 'img'] }, RECENT = 90 * 864e5;
let S = structuredClone(DEF), open = null;
const ICON = { link: 'M10 13.5a4 4 0 0 0 5.9.4l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10.5a4 4 0 0 0-5.9-.4l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3', ok: 'M4.5 12.5l5 5 10-11', to: 'M5 12h14M13 6l6 6-6 6', star: 'M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z' };
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const face = k => k === 'id' ? el('span', '', 'ID') : icon(k);
const send = m => chrome.runtime.sendMessage(m).catch(() => null);
const day = (ms, time) => new Intl.DateTimeFormat(chrome.i18n.getUILanguage(), { dateStyle: 'medium', ...(time ? { timeStyle: 'short' } : {}) }).format(ms);

// Aceita ID, @conta ou link do X e devolve o endereço para abrir
function target(v) {
  v = v.trim(); let m = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:i\/user\/(\d{1,20})|intent\/user\?user_id=(\d{1,20})|(\w{1,15}))(?:[/?#].*)?$/i.exec(v);
  if (m) return m[1] || m[2] ? linkOf(m[1] || m[2]) : 'https://x.com/' + m[3];
  if (/^\d{5,20}$/.test(v)) return linkOf(v);
  m = /^@?(\w{1,15})$/.exec(v); return m ? 'https://x.com/' + m[1] : null;
}

let timer; const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 1600); };
async function copy(u, k, b) {
  try { await navigator.clipboard.writeText(k === 'link' ? linkOf(u.id) : S.fmt === 'at' ? '@' + u.at + ' ' + u.id : u.id); } catch { return toast(_('fail')); }
  toast(_(k === 'id' ? 'idOk' : 'linkOk')); if (b?.classList.contains('ico')) { b.classList.add('ok'); b.replaceChildren(icon('ok')); setTimeout(() => { b.classList.remove('ok'); b.replaceChildren(face(k)); }, 1200); }
  if (!S.people[u.id]) send({ t: 'copied', u }); // já salva: a ordem da lista não pula debaixo do mouse
}
function who(u, top, sub, tag = 'div') {
  const w = el(tag, 'who'), d = el('div'), src = u.pic || u.img, p = el(src ? 'img' : 'span', 'pic'); if (src) { p.alt = ''; p.src = u.pic || u.img.replace(/_normal(\.\w+)$/, '_bigger$1'); p.onerror = () => p.replaceWith(el('span', 'pic')); }
  d.append(el('b', '', top), el('span', 'sub', sub)); w.append(p, d); return w;
}
const pair = u => { const two = el('div', 'two'), a = el('button', 'pill', _('copyId')), b = el('button', 'pill dim', _('copyLink')); a.onclick = () => copy(u, 'id'); b.onclick = () => copy(u, 'link'); two.append(a, b); return two; };

// ---------- Início ----------
function drawNow(u, tab) {
  const c = $('#now'); c.replaceChildren();
  if (u) { const w = who(u, u.name || '@' + u.at, '@' + u.at, 'button'); w.classList.add('go'); w.title = _('seeAcc'); w.onclick = () => showAcc(u); c.append(w, el('span', 'num', u.id), pair(u)); return; }
  const say = (h, p, label, fn) => { const b = el('button', 'pill dim', label); b.onclick = fn; c.append(el('h2', '', _(h)), el('p', '', _(p)), b); };
  if (tab === 'stale') say('staleT', 'staleP', _('reload'), async () => { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); await chrome.tabs.reload(t.id); close(); });
  else if (tab === 'x') c.append(el('h2', '', _('noneT')), el('p', '', _('noneP')));
  else say('awayT', 'awayP', _('openX'), () => { chrome.tabs.create({ url: 'https://x.com/' }); });
}
function drawPost(p, t) {
  $('#post').hidden = !p; if (!p) return; $('#postText').textContent = p.text || '@' + p.at;
  $('#postMenu').onclick = () => { chrome.tabs.sendMessage(t.id, 'menu').catch(() => { }).finally(() => close()); };
  // A foto da tela é tirada agora, com a permissão que o clique no ícone dá, e segue para a página montar o ZIP.
  $('#postZip').onclick = async () => { let shot = ''; try { shot = await chrome.tabs.captureVisibleTab(t.windowId, { format: 'png' }); } catch { } await chrome.tabs.sendMessage(t.id, { t: 'zip', shot }).catch(() => { }); close(); };
}
async function readTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); const onX = /^https:\/\/(x|twitter)\.com\//.test(t?.url || '');
  if (!onX) return drawNow(null, 'away');
  try { drawNow(await chrome.tabs.sendMessage(t.id, 'who'), 'x'); drawPost(await chrome.tabs.sendMessage(t.id, 'post'), t); } catch { drawNow(null, 'stale'); }
}
const lastOf = u => { const L = (u.log || []).filter(l => Date.now() - l.when < RECENT); return L.findLast(l => l.k === 'at') || L.findLast(l => l.k === 'name') || L.at(-1); };
const saw = l => l.k === 'at' ? _('was', l.from) : _(l.k === 'name' ? 'newName' : 'newImg');
function drawPeople() {
  const all = Object.values(S.people).sort((a, b) => !!b.pin - !!a.pin || b.t - a.t), f = $('#q').value.trim().replace(/^@/, '').toLowerCase();
  const list = f ? all.filter(u => [u.at, u.name, u.id, u.note || '', ...(u.log || []).map(l => l.k === 'img' ? '' : l.from)].some(x => x.toLowerCase().includes(f))) : all;
  $('#people').hidden = !list.length; $('#clear').hidden = !all.some(u => !u.pin && !u.note && !u.log?.length);
  $('#list').replaceChildren(...list.slice(0, 100).map(u => {
    const r = el('div', 'row'), l = lastOf(u), w = who(u, '@' + u.at, l ? saw(l) : u.note || u.id, 'button'); r.dataset.id = u.id; if (l) $('.sub', w).classList.add('new'); if (u.pin) $('b', w).append(icon('star')); w.title = [u.name, u.id, u.note].filter(Boolean).join('\n'); w.onclick = () => showAcc(u); r.append(w);
    for (const k of ['id', 'link']) { const b = el('button', 'ico'); b.append(face(k)); b.title = _(k === 'id' ? 'copyId' : 'copyLink'); b.setAttribute('aria-label', b.title + ' @' + u.at); b.onclick = () => copy(u, k, b); r.append(b); }
    return r;
  }));
}

// ---------- Uma conta ----------
function showAcc(u) { open = u; armed(false); drawAcc(true); view('acc'); }
function drawAcc(first) {
  const u = S.people[open.id] || open, on = u.track || S.track; $('#accT').textContent = '@' + u.at;
  const p = $('#pin'); p.setAttribute('aria-pressed', String(!!u.pin)); p.title = _(u.pin ? 'unpin' : 'pin'); p.setAttribute('aria-label', p.title);
  $('#accCard').replaceChildren(who(u, u.name || '@' + u.at, '@' + u.at), el('span', 'num', u.id), el('span', 'sub', u.born ? _('born', day(u.born)) : ''), pair(u));
  const n = $('#note'); if (first || !noteT && document.activeElement !== n) n.value = u.note || '';
  for (const b of $$('[data-one]')) b.setAttribute('aria-checked', String(on.includes(b.dataset.one)));
  const log = [...(u.log || [])].reverse(); $('#drop').hidden = !S.people[u.id];
  $('#log').replaceChildren(...(log.length ? log.map(l => {
    const d = el('div', 'log'), r = el('p'); if (l.k === 'img') { const i = el('img'); i.alt = _('oldImg'); i.src = l.from; i.onerror = () => i.remove(); r.append(i, el('span', '', _('newImg'))); } else r.append(el('s', '', (l.k === 'at' ? '@' : '') + l.from), icon('to'), el('span', '', (l.k === 'at' ? '@' : '') + l.to));
    d.append(r, el('span', 'sub', day(l.when, true))); return d;
  }) : [el('p', 'hint', _('logNone'))]));
  if (!log.length) $('#log .hint').style.paddingBottom = '14px';
}
let noteT = 0; const noteSave = () => { clearTimeout(noteT); noteT = 0; const v = $('#note').value; if (!open || v.trim() === (S.people[open.id]?.note || '')) return; send({ t: 'note', u: open, note: v }); };
$('#note').oninput = () => { clearTimeout(noteT); noteT = setTimeout(noteSave, 500); }; $('#note').onblur = noteSave; $('#note').onkeydown = e => { if (e.key === 'Enter') { noteSave(); toast(_(e.target.value.trim() ? 'noteOk' : 'noteGone')); } };
$('#pin').onclick = () => send({ t: 'pin', u: open, pin: !S.people[open.id]?.pin });
for (const b of $$('[data-one]')) b.onclick = () => { const on = S.people[open.id]?.track || S.track, k = b.dataset.one; send({ t: 'track', u: open, track: on.includes(k) ? on.filter(x => x !== k) : [...on, k] }); };
let sure = false; const armed = v => { sure = v; $('#drop').textContent = _(v ? 'dropSure' : 'drop'); };
$('#drop').onclick = async () => { if (!sure) return armed(true); clearTimeout(noteT); noteT = 0; const id = open.id; open = null; await send({ t: 'drop', id }); view('home'); };

// ---------- Opções ----------
function drawOpts() {
  for (const b of $$('[data-s]')) { const has = S[b.dataset.s].includes(b.dataset.k); b.setAttribute('aria-checked', String(b.dataset.s === 'track' ? has : !has)); }
  for (const b of $$('[data-f]')) { const on = S.fmt === b.dataset.f; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
}
for (const b of $$('[data-s]')) b.onclick = () => { const s = b.dataset.s, k = b.dataset.k; S[s] = S[s].includes(k) ? S[s].filter(x => x !== k) : [...S[s], k]; chrome.storage.local.set({ [s]: S[s] }); drawOpts(); };
for (const b of $$('[data-f]')) { b.onclick = () => { S.fmt = b.dataset.f; chrome.storage.local.set({ fmt: S.fmt }); drawOpts(); }; b.onkeydown = e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const o = $$('[data-f]').find(x => x !== b); o.click(); o.focus(); } }; }
async function drawKeys() { const names = { 'copy-id': 'cmdCopy', 'save-post': 'cmdSave' }; $('#keys').replaceChildren(...(await chrome.commands.getAll()).filter(c => names[c.name]).map(c => { const r = el('div', 'key'); r.append(el('span', '', _(names[c.name])), el('span', '', c.shortcut || _('keysNone'))); return r; })); }
$('#keysGo').onclick = () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });

const down = (name, text, type) => { const a = el('a'), u = URL.createObjectURL(new Blob([text], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const backup = () => JSON.stringify({ format: 'x-id-grabber-accounts', version: 1, savedAt: new Date().toISOString(), options: { off: S.off, fmt: S.fmt, cut: S.cut, zip: S.zip, track: S.track }, people: Object.values(S.people) }, null, 1);
function sheet() { // planilha: o ID vai como texto (o Excel arredonda números grandes) e nenhum nome vira fórmula
  const sep = /^pt/.test(chrome.i18n.getUILanguage()) ? ';' : ',', q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', t = v => q(/^[=+\-@\t\r]/.test(v) ? "'" + v : v), iso = ms => ms ? new Date(ms).toISOString().slice(0, 10) : '';
  const rows = Object.values(S.people).sort((a, b) => b.t - a.t).map(u => [q('="' + u.id + '"'), t(u.at), t(u.name), t(u.note || ''), q(u.pin ? _('yes') : ''), q(iso(u.born)), q(iso(u.t)), t((u.log || []).filter(l => l.k === 'at').map(l => l.from).join(' ')), q(linkOf(u.id))].join(sep));
  return '\ufeff' + [['ID', '@', _('kName'), _('note'), _('fav'), _('cBorn'), _('cSaved'), _('cOld'), 'Link'].map(q).join(sep), ...rows].join('\r\n');
}
$('#out').onclick = () => { down('x-id-grabber_' + today() + '.json', backup(), 'application/json'); toast(_('backupOk')); };
$('#csv').onclick = () => { down('x-id-grabber_' + today() + '.csv', sheet(), 'text/csv'); toast(_('backupOk')); };
$('#in').onclick = () => { chrome.tabs.create({ url: chrome.runtime.getURL('popup.html#load') }); };
$('#pick').onclick = () => $('#file').click();
async function load(text) {
  let d = null; try { d = JSON.parse(text); } catch { } if (d?.format !== 'x-id-grabber-accounts' || !Array.isArray(d.people)) return -1;
  const o = d.options || {}, set = {}; for (const k of ['off', 'cut', 'zip', 'track']) if (Array.isArray(o[k])) { const known = $$(`[data-s=${k}]`).map(b => b.dataset.k); set[k] = o[k].filter(x => known.includes(x)); } if (['id', 'at'].includes(o.fmt)) set.fmt = o.fmt;
  await chrome.storage.local.set(set); return send({ t: 'load', list: d.people });
}
$('#file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const n = f.size > 60e6 ? -1 : await load(await f.text()); $('#loaded').textContent = n < 0 ? _('loadBad') : _('loadOk', n); e.target.value = ''; };

// ---------- Geral ----------
function view(id) { for (const v of ['home', 'acc', 'opts', 'save', 'load']) $('#' + v).hidden = v !== id; if (id !== 'acc') { noteSave(); open = null; } if (id === 'home') drawPeople(); scrollTo(0, 0); $('#' + id + ' header .ico')?.focus({ preventScroll: true, focusVisible: false }); }
document.documentElement.lang = chrome.i18n.getUILanguage();
for (const e of $$('[data-i]')) e.textContent = _(e.dataset.i);
for (const e of $$('[data-t]')) { e.title = _(e.dataset.t); if (!e.dataset.i) e.setAttribute('aria-label', e.title); }
for (const e of $$('[data-p]')) { e.placeholder = _(e.dataset.p); e.setAttribute('aria-label', e.placeholder); }
for (const e of $$('[data-go]')) e.onclick = () => view(e.dataset.go);
const q = $('#q'), openB = $('#go .pill');
$('.ver').textContent = _('version') + ' ' + chrome.runtime.getManifest().version;
q.oninput = () => { openB.hidden = !q.value.trim(); $('#bad').hidden = true; drawPeople(); };
$('#go').onsubmit = e => { e.preventDefault(); if (!q.value.trim()) return; const url = target(q.value); $('#bad').hidden = !!url; if (url) chrome.tabs.create({ url }); };
$('#clear').onclick = () => send({ t: 'clear' });
const draw = () => { drawPeople(); drawOpts(); if (open) drawAcc(); };
chrome.storage.onChanged.addListener(c => { let hit = false; for (const k in DEF) if (c[k]) { S[k] = c[k].newValue ?? DEF[k]; hit = true; } if (hit) draw(); });
const start = location.hash.slice(1);
if (['save', 'load', 'opts'].includes(start)) { document.documentElement.classList.add('tab'); view(start); }
chrome.storage.local.get(DEF).then(async s => { S = s; draw(); await Promise.all([start ? 0 : readTab(), drawKeys()]); send({ t: 'read' }); }).finally(() => { document.body.dataset.ready = 1; });
