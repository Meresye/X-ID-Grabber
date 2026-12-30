// Lado da extensão dentro do X: opções, notas, aviso de mudança e o menu de salvar post.
(() => {
  'use strict';
  const DEF = { off: [], fmt: 'id', cut: [], zip: [], people: {}, track: ['at', 'name', 'img'] }, KINDS = ['post', 'profile', 'list', 'save', 'tag'], RECENT = 90 * 864e5;
  let S = structuredClone(DEF);
  const _ = (k, ...a) => chrome.i18n.getMessage(k, a.map(String)), root = document.documentElement;
  const say = (name, detail) => dispatchEvent(new CustomEvent('xidg:' + name, { detail: JSON.stringify(detail) })), toast = (msg, sub, keep) => say('toast', { msg, sub, keep });
  const alive = () => { if (chrome.runtime?.id) return true; toast(/^pt/i.test(root.lang) ? 'A extensão foi atualizada: recarregue esta página' : 'The extension was updated: reload this page'); return false; };
  const send = m => { try { return chrome.runtime.sendMessage(m).catch(() => null); } catch { return Promise.resolve(null); } };
  const parse = e => { try { return JSON.parse(e.detail); } catch { return null; } };
  function clean(u) { // vem da página: só passa o que tem cara de conta do X
    if (!u || !/^\d{1,20}$/.test(u.id) || !/^\w{1,15}$/.test(u.at)) return null;
    return { id: String(u.id), at: String(u.at), name: String(u.name || '').slice(0, 80), img: /^https:\/\/pbs\.twimg\.com\//.test(u.img) ? String(u.img).slice(0, 300) : '', born: Number(u.born) || 0 };
  }
  const ask = (q, a, arg) => { let r = null; const on = e => { r = parse(e); }; addEventListener('xidg:' + a, on); say(q, arg ?? 1); removeEventListener('xidg:' + a, on); return r; };

  function apply() { root.dataset.xidgOff = S.off.filter(k => KINDS.includes(k)).join(' '); root.dataset.xidgFmt = S.fmt; paint(); }
  chrome.storage.local.get(DEF).then(s => { S = s; apply(); look(); });
  chrome.storage.onChanged.addListener(c => { let hit = false; for (const k in DEF) if (c[k]) { S[k] = c[k].newValue ?? DEF[k]; hit = true; } if (hit) apply(); });

  // Miniatura da foto: guardada para o histórico, porque o X apaga a antiga quando a pessoa troca.
  async function withPic(u) {
    if (!u.img || !(S.people[u.id]?.track || S.track).includes('img')) return u;
    try { const r = await fetch(u.img, { credentials: 'omit' }), b = await r.blob(); if (!r.ok || b.size > 40000) return u; return { ...u, pic: await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); }) }; } catch { return u; }
  }
  addEventListener('xidg:copy', async e => { const u = clean(parse(e)); if (u && alive()) send({ t: 'copied', u: await withPic(u) }); });

  // ---------- Contas salvas que aparecem na tela ----------
  const seen = new Map();
  async function look() {
    const ids = [...new Set([...document.querySelectorAll('.xidg[data-id]')].filter(b => S.people[b.dataset.id] && seen.get(b.dataset.id) !== b.dataset.at).map(b => { seen.set(b.dataset.id, b.dataset.at); return b.dataset.id; }))];
    if (!ids.length || !chrome.runtime?.id) return; const list = [];
    for (const x of ask('lookup', 'users', ids) || []) { const u = clean(x), o = u && S.people[u.id]; if (!o) continue; const moved = o.img !== u.img; if (moved || !o.pic || o.at !== u.at || o.name !== u.name) list.push(moved || !o.pic ? await withPic(u) : u); }
    if (list.length) send({ t: 'see', list });
  }
  const TAG = new CSSStyleSheet(); TAG.replaceSync(`:host{all:initial;display:inline-flex;gap:4px;margin-inline-start:4px;vertical-align:middle}button{all:unset;box-sizing:border-box;max-width:140px;height:18px;padding:0 7px;border-radius:9999px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 12px/18px TwitterChirp,"Segoe UI",-apple-system,Roboto,Helvetica,Arial,sans-serif;color:var(--x-fg-primary,#e7e9ea);background:var(--x-btn-tertiary,rgba(127,127,127,.2));cursor:pointer}button:hover{background:var(--x-btn-tertiary-hover,rgba(127,127,127,.3))}button:focus-visible{outline:2px solid var(--x-btn-brand,#1d9bf0)}.was{color:var(--x-btn-brand,#1d9bf0);background:rgba(29,155,240,.14)}.was:hover{background:rgba(29,155,240,.22)}`);
  const tags = new WeakMap();
  function paint() {
    for (const b of document.querySelectorAll('.xidg')) {
      const u = b.dataset.id && S.people[b.dataset.id], old = u && (u.log || []).findLast(l => l.k === 'at' && Date.now() - l.when < RECENT)?.from, note = u?.note || '', key = u && (old || note) ? JSON.stringify([u.id, old, note]) : '', now = tags.get(b);
      if ((now?.key || '') === key) continue; now?.el.remove(); tags.delete(b); if (!key) continue;
      // caixa fechada: a página do X não consegue ler as suas notas
      const el = document.createElement('span'), sh = el.attachShadow({ mode: 'closed' }); el.className = 'xidg-tag'; sh.adoptedStyleSheets = [TAG];
      const add = (cls, text, tip) => { const t = document.createElement('button'); t.className = cls; t.textContent = text; t.title = tip; t.onclick = e => { e.preventDefault(); if (alive()) noteBox(u, el.getBoundingClientRect()); }; sh.append(t); };
      if (old) add('was', _('was', old), _('wasTip', old, u.at)); if (note) add('', note, note); b.append(el); tags.set(b, { key, el });
    }
  }
  addEventListener('xidg:see', () => { paint(); look(); });

  // ---------- Janelinhas ----------
  const SHEET = new CSSStyleSheet(); SHEET.replaceSync(`:host{all:initial;position:fixed;z-index:2147483000}
*{box-sizing:border-box}
.w{width:264px;padding:6px;border:1px solid var(--x-border-normal,rgba(127,127,127,.3));border-radius:16px;background:var(--x-bg-modal,var(--x-bg-primary,#000));color:var(--x-fg-primary,#e7e9ea);box-shadow:0 8px 32px rgba(0,0,0,.35);font:400 15px/20px TwitterChirp,"Segoe UI",-apple-system,Roboto,Helvetica,Arial,sans-serif;animation:in .16s cubic-bezier(.2,.9,.3,1);transform-origin:var(--o,top left)}
@keyframes in{from{opacity:0;transform:scale(.96)}}
button{all:unset;box-sizing:border-box;cursor:pointer}
.i{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;height:36px;padding:0 12px;border-radius:10px;font-weight:500}
.i:hover,.i:focus-visible{background:var(--x-hover-subtle,rgba(127,127,127,.14))}
.i small{color:var(--x-fg-secondary,#8b98a5);font-size:13px;font-weight:400}
hr{margin:6px 12px;border:0;border-top:1px solid var(--x-border-normal,rgba(127,127,127,.3));opacity:.6}
.l{height:32px;color:var(--x-btn-brand,#1d9bf0);font-size:14px;font-weight:400}
.n{padding:10px}
.n b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.n p{margin:2px 0 0;color:var(--x-fg-secondary,#8b98a5);font-size:13px;line-height:17px;overflow-wrap:anywhere}
.n input{all:unset;box-sizing:border-box;width:100%;height:38px;margin:10px 0;padding:0 12px;border:1px solid var(--x-border-normal,rgba(127,127,127,.3));border-radius:10px;font:inherit;color:inherit}
.n input:focus{border-color:var(--x-btn-brand,#1d9bf0)}
.n div{display:flex;gap:8px}
.b{flex:1;height:32px;border-radius:9999px;text-align:center;font-size:14px;font-weight:600;line-height:32px;color:var(--x-btn-inverted,#000);background:var(--x-btn-primary,#fff)}
.b:hover{background:var(--x-btn-primary-hover,rgba(255,255,255,.8))}
.b.d{color:inherit;background:var(--x-btn-secondary,rgba(127,127,127,.2))}
.b.d:hover{background:var(--x-btn-secondary-hover,rgba(127,127,127,.3))}
.b:focus-visible{outline:2px solid var(--x-btn-brand,#1d9bf0);outline-offset:1px}
@media (prefers-reduced-motion:reduce){.w{animation:none}}`);
  let open = null;
  function close() { if (!open) return; const o = open; open = null; xidgKey = null; o.host.remove(); removeEventListener('pointerdown', o.out, true); removeEventListener('scroll', o.roll, true); removeEventListener('resize', close); }
  function pop(r, label, stay, fill) {
    close(); const host = document.createElement('div'), sh = host.attachShadow({ mode: 'closed' }), w = document.createElement('div'); host.className = 'xidg-pop'; sh.adoptedStyleSheets = [SHEET]; w.className = 'w'; w.setAttribute('role', stay ? 'dialog' : 'menu'); w.setAttribute('aria-label', label); fill(w); sh.append(w);
    for (const n of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) host.addEventListener(n, e => e.stopPropagation());
    document.body.append(host); const { offsetWidth: W, offsetHeight: H } = w, x = Math.max(8, Math.min(innerWidth - W - 8, r.x)), up = r.y + r.h + 6 + H > innerHeight - 8 && r.y - H - 6 > 8, y = Math.max(8, Math.min(innerHeight - H - 8, up ? r.y - H - 6 : r.y + r.h + 6));
    host.style.left = x + 'px'; host.style.top = y + 'px'; w.style.setProperty('--o', (up ? 'bottom ' : 'top ') + (r.x > x + W / 2 ? 'right' : 'left'));
    const at = scrollY, out = e => { if (!e.composedPath().includes(host)) close(); }, roll = () => { if (!stay && Math.abs(scrollY - at) > 60) close(); };
    open = { host, out, roll }; addEventListener('pointerdown', out, true); addEventListener('scroll', roll, true); addEventListener('resize', close);
    const all = () => [...w.querySelectorAll('button,input')]; all()[0]?.focus({ preventScroll: true });
    xidgKey = e => {
      e.stopImmediatePropagation(); if (e.type !== 'keydown') return; const L = all(), i = L.indexOf(sh.activeElement), go = n => { e.preventDefault(); L[(n + L.length) % L.length].focus({ preventScroll: true }); };
      if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1)); else if (!stay && e.key === 'ArrowDown') go(i + 1); else if (!stay && e.key === 'ArrowUp') go(i < 0 ? -1 : i - 1); else if (e.key === 'Enter' && !e.isComposing && sh.activeElement?.localName === 'input') { e.preventDefault(); w.querySelector('.b').click(); }
    };
  }
  const btn = (cls, text, sub, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; const s = document.createElement('span'); s.textContent = text; b.append(s); if (sub) { const m = document.createElement('small'); m.textContent = sub; b.append(m); } b.onclick = fn; return b; };

  function noteBox(u, q) {
    const r = { x: q.x, y: q.y, w: q.w ?? q.width, h: q.h ?? q.height }, me = () => S.people[u.id] || u;
    pop(r, _('noteT'), true, w => {
      const d = document.createElement('div'), t = document.createElement('b'), p = document.createElement('p'), i = document.createElement('input'), row = document.createElement('div'); d.className = 'n'; t.textContent = '@' + me().at; const was = (me().log || []).filter(l => l.k === 'at').map(l => '@' + l.from).reverse(); p.textContent = 'ID ' + u.id + (was.length ? ' · ' + _('before') + ' ' + [...new Set(was)].slice(0, 4).join(', ') : '');
      i.maxLength = 200; i.placeholder = _('noteP'); i.setAttribute('aria-label', _('noteT')); i.value = me().note || '';
      const store = async v => { close(); await send({ t: 'note', u: await withPic(clean(me())), note: v }); toast(_(v.trim() ? 'noteOk' : 'noteGone'), '@' + me().at); };
      row.append(btn('b', _('save'), '', () => store(i.value))); if (me().note) row.append(btn('b d', _('erase'), '', () => store(''))); d.append(t, p, i, row); w.append(d);
    });
  }
  addEventListener('xidg:note', e => { const d = parse(e), u = clean(d?.u); if (u && alive()) noteBox(u, d.rect); });

  // ---------- Salvar post ----------
  const PARTS = ['photos', 'videos', 'quote', 'counts', 'community', 'replies'];
  function trim(d) { // aplica as escolhas do painel e anota no arquivo o que ficou de fora
    const no = k => S.cut.includes(k), one = p => p && { ...p, media: p.media.filter(m => m.type !== 'photo' || !no('photos')).map(m => m.type !== 'photo' && no('videos') ? { ...m, video: '' } : m), counts: no('counts') ? {} : p.counts, community: no('community') ? null : p.community, quote: no('quote') ? null : one(p.quote), quoteGone: !no('quote') && p.quoteGone, replyTo: p.replyTo && { ...p.replyTo, post: one(p.replyTo.post) } };
    const has = { photos: d.post.media.some(m => m.type === 'photo'), videos: d.post.media.some(m => m.type !== 'photo'), quote: !!d.post.quote, counts: true, community: !!d.post.community, replies: d.replies.length > 0 };
    return { post: one(d.post), replies: no('replies') ? [] : d.replies.map(one), left: PARTS.filter(k => no(k) && has[k]).map(k => _('part_' + k)), light: root.dataset.theme === 'light', zip: XSave.kinds.filter(k => !S.zip.includes(k)) };
  }
  let busy = false;
  async function work(label, fn) { if (busy) return; busy = true; toast(label, '', true); try { await fn(); } catch (e) { console.warn('X ID Grabber', e); toast(_('saveFail'), _(e?.name === 'NotAllowedError' ? 'saveFocus' : 'saveFailP')); } busy = false; }
  const save = (kind, d) => work(_('making'), async () => { const f = await XSave.make(kind, d, (i, n) => toast(_('fetching', i, n), '', true)); XSave.down(f); toast(_('saved'), d.noShot ? _('noShot') : f.name); });
  const copyImage = d => work(_('making'), async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': XSave.png({ at: Date.now(), ...d }) })]); toast(_('imgOk'), _('imgOkP')); });
  function menu(raw, rect) {
    const d = trim(raw), n = d.post.media.length + (d.post.quote?.media.length || 0), u = clean(d.post.user);
    pop(rect, _('saveT'), false, w => {
      const add = (k, sub, fn) => w.append(btn('i', _(k), sub, () => { close(); fn(); })), hr = () => w.append(document.createElement('hr'));
      add('copyImg', 'Ctrl+V', () => copyImage(d)); add('saveAll', 'ZIP', () => save('zip', d)); hr();
      for (const k of XSave.kinds) add('as_' + k, k.toUpperCase(), () => save(k, d)); if (n) add('as_media', String(n), () => save('media', d)); hr();
      if (u) add('noteT', '@' + u.at, () => noteBox(u, rect)); w.append(btn('i l', _('choose'), '', () => { close(); send({ t: 'opts' }); })); for (const b of w.querySelectorAll('button')) b.setAttribute('role', 'menuitem');
    });
  }
  const okPost = d => d?.post && /^\d{1,20}$/.test(d.post.id) && Array.isArray(d.post.media) && Array.isArray(d.replies);
  addEventListener('xidg:save', e => { const d = parse(e); if (okPost(d) && alive()) menu(d, d.rect); });

  // Pedidos do painel e dos atalhos
  function menuHere() { const d = ask('askpost', 'post'), b = document.querySelector('main article .xidg [data-a=save]'); if (!okPost(d)) return toast(_('noPost')); const r = b?.getBoundingClientRect(); menu(d, r && r.top > 0 && r.bottom < innerHeight ? { x: r.x, y: r.y, w: r.width, h: r.height } : { x: innerWidth / 2 - 132, y: 80, w: 0, h: 0 }); }
  chrome.runtime.onMessage.addListener((m, _from, reply) => {
    const t = m?.t || m;
    if (t === 'who') reply(clean(ask('ask', 'who')));
    else if (t === 'post') { const d = ask('askpost', 'post'); reply(okPost(d) ? { id: d.post.id, at: d.post.user?.at || '', text: d.post.text.slice(0, 200), media: d.post.media.length, replies: d.replies.length } : null); }
    else if (t === 'menu' || t === 'save-post') { menuHere(); reply(1); }
    else if (t === 'zip') { const d = ask('askpost', 'post'); if (!okPost(d)) return reply(0); reply(1); let shot = null; try { shot = new Blob([Uint8Array.from(atob(m.shot.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/png' }); } catch { } save('zip', { ...trim(d), shot, noShot: !shot }); }
    else if (t === 'copy-id') { const u = clean(ask('ask', 'who')); reply(1); if (!u) return toast(_('noneT')); navigator.clipboard.writeText(S.fmt === 'at' ? '@' + u.at + ' ' + u.id : u.id).then(async () => { toast(_('idOk'), '@' + u.at + ' · ' + u.id); send({ t: 'copied', u: await withPic(u) }); }, () => toast(_('fail'))); }
  });
})();
