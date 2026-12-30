// Gera os arquivos de um post: imagem, PDF, página, texto, dados, mídias e o ZIP com tudo. Tudo acontece no navegador.
const XSave = (() => {
  'use strict';
  const _ = (k, ...a) => chrome.i18n.getMessage(k, a.map(String)), NS = 'http://www.w3.org/1999/xhtml', W = 600, enc = new TextEncoder();
  const clean = s => String(s ?? '').toWellFormed().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
  const lang = () => chrome.i18n.getUILanguage(), num = n => new Intl.NumberFormat(lang()).format(n);
  const when = ms => { const d = new Date(ms), z = -d.getTimezoneOffset(), p = n => String(Math.floor(Math.abs(n))).padStart(2, '0'); return new Intl.DateTimeFormat(lang(), { dateStyle: 'long', timeStyle: 'medium' }).format(d) + ' (UTC' + (z < 0 ? '−' : '+') + p(z / 60) + ':' + p(z % 60) + ')'; };
  const stamp = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + '-' + p(d.getMinutes()) + '-' + p(d.getSeconds()); };
  const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' && /^(pbs|video)\.twimg\.com$/.test(x.hostname) ? x : null; } catch { return null; } };
  const web = u => /^https?:\/\//i.test(u) ? u : '';
  const size = (u, name) => { const x = safe(u); if (!x) return ''; if (/^\/media\//.test(x.pathname)) x.searchParams.set('name', name); return x.href; };

  const cache = new Map(); // fotos já baixadas nesta página
  async function grab(url) {
    const x = safe(url); if (!x) throw new Error('host'); if (cache.has(x.href)) return cache.get(x.href);
    const r = await fetch(x.href, { credentials: 'omit' }); if (!r.ok) throw new Error('http ' + r.status); const b = await r.blob(); if (b.size < 8e6) { if (cache.size > 40) cache.clear(); cache.set(x.href, b); } return b;
  }
  const dataUrl = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); });
  const extOf = (b, u) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4' })[b.type.split(';')[0]] || /\.(\w{3,4})(?:$|\?)/.exec(u)?.[1] || 'bin';

  // ---------- Aparência do post salvo ----------
  const CSS = `.p{box-sizing:border-box;width:${W}px;padding:24px;background:var(--b);color:var(--f);font:400 16px/22px "Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,"Segoe UI Emoji","Noto Color Emoji",sans-serif;--b:#000;--f:#fff;--s:#8b8b8b;--l:#2a2a2a;--k:#141414;--u:#1d9bf0}
.p.light{--b:#fff;--f:#0a0a0a;--s:#606060;--l:#dcdcdc;--k:#f5f5f5;--u:#0b6fb8}
.p *{box-sizing:border-box;margin:0}
.p a{color:var(--u);text-decoration:none;overflow-wrap:anywhere}
.h{display:flex;gap:12px;align-items:center}
.h img,.h i{flex:none;width:44px;height:44px;border-radius:50%;background:var(--k);object-fit:cover}
.h div{min-width:0;flex:1}
.h b{display:block;font-weight:600;overflow-wrap:anywhere}
.h span,.m{color:var(--s);font-size:14px;line-height:19px}
.t{margin-top:12px;font-size:17px;line-height:24px;white-space:pre-wrap;overflow-wrap:anywhere}
.g{display:grid;gap:8px;margin-top:14px;align-items:start}
.g.two{grid-template-columns:1fr 1fr}
.g figure{border:1px solid var(--l);border-radius:14px;overflow:hidden;background:var(--k)}
.g img,.g video{display:block;width:100%;height:auto}
.g figcaption{padding:8px 12px;color:var(--s);font-size:13px;line-height:17px;overflow-wrap:anywhere}
.x{display:block;margin-top:14px;padding:14px;border:1px solid var(--l);border-radius:14px}
.x .h img,.x .h i{width:28px;height:28px}
.x .t{margin-top:8px;font-size:15px;line-height:21px}
.x>.m:first-child{margin-bottom:8px}
.c{padding:0;overflow:hidden}
.c img{display:block;width:100%;height:auto}
.c div{padding:10px 14px}
.o{position:relative;display:flex;justify-content:space-between;gap:12px;margin-top:8px;padding:7px 12px;border-radius:8px;overflow:hidden;background:var(--k)}
.o i{position:absolute;inset:0 auto 0 0;background:var(--u);opacity:.28}
.o span{position:relative}
.d{margin-top:16px;color:var(--s);font-size:15px;line-height:21px}
.n{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:12px;padding:12px 0;border:solid var(--l);border-width:1px 0;color:var(--s);font-size:14px;line-height:20px}
.n b{color:var(--f);font-weight:600}
.r{margin-top:20px}
.r h2{font-size:17px;line-height:22px;font-weight:600}
.r article{padding:14px 0;border-bottom:1px solid var(--l)}
.r .h img,.r .h i{width:32px;height:32px}
.r .t{margin-top:6px;font-size:15px;line-height:21px}
.f{margin-top:16px;color:var(--s);font-size:12px;line-height:17px;overflow-wrap:anywhere}
.f a{color:inherit}`;

  // Monta sempre com createElement: nada do post vira código, nem na página salva.
  function maker(doc) {
    const el = (tag, cls, ...kids) => { const e = doc.createElementNS(NS, tag); if (cls) e.className = cls; for (const k of kids.flat()) if (k || k === ' ') e.append(typeof k === 'string' ? clean(k) : k); return e; };
    const link = (href, text) => { const a = el('a', '', text); a.setAttribute('href', href); a.setAttribute('rel', 'noopener noreferrer'); return a; };
    const rich = s => { const out = []; let at = 0; const re = /https?:\/\/[^\s<>"]+|(?<![\w/])@\w{1,15}\b|(?<![\w/&])#[\p{L}\p{N}_]+/gu; for (const m of clean(s).matchAll(re)) { if (m.index > at) out.push(clean(s).slice(at, m.index)); const v = m[0]; out.push(link(v[0] === '@' ? 'https://x.com/' + v.slice(1) : v[0] === '#' ? 'https://x.com/hashtag/' + encodeURIComponent(v.slice(1)) : v, v)); at = m.index + v.length; } out.push(clean(s).slice(at)); return out; };
    const pic = (src, w, h, alt) => { const i = el('img'); i.setAttribute('src', src); i.setAttribute('alt', clean(alt)); if (w && h) { i.setAttribute('width', w); i.setAttribute('height', h); i.style.aspectRatio = w + '/' + h; } return i; };
    return { el, link, rich, pic };
  }
  const LABEL = { replies: 'nReplies', reposts: 'nReposts', quotes: 'nQuotes', likes: 'nLikes', bookmarks: 'nBookmarks', views: 'nViews' };
  const listCounts = p => Object.keys(LABEL).filter(k => Number.isFinite(p.counts[k])).map(k => [num(p.counts[k]), _(LABEL[k])]);
  const clip = s => s.length > 80 ? s.slice(0, 79) + '…' : s;

  function view(doc, data, ctx) {
    const { el, link, rich, pic } = maker(doc), { post, replies = [] } = data;
    const head = (u, extra) => { const src = u && ctx.pic(u.img); return el('div', 'h', src ? pic(src) : el('i'), el('div', '', el('b', '', u ? (u.name || '@' + u.at) + (u.verified ? ' ✓' : '') : _('noAuthor')), el('span', '', u ? '@' + u.at + (u.id ? ' · ID ' + u.id : '') + (extra ? ' · ' + extra : '') : ''))); };
    const media = p => p.media.length ? el('div', 'g' + (p.media.length > 1 ? ' two' : ''), p.media.map(m => {
      const src = ctx.pic(size(m.img, ctx.name)), film = ctx.video?.(m), kids = [];
      if (film) { const v = el('video'); v.setAttribute('controls', ''); v.setAttribute('src', film); if (src) v.setAttribute('poster', src); if (m.w && m.h) v.style.aspectRatio = m.w + '/' + m.h; kids.push(v); } else if (src) kids.push(pic(src, m.w, m.h, m.alt));
      const cap = [m.type !== 'photo' && !film && _(m.type === 'gif' ? 'isGif' : 'isVideo', m.ms ? Math.round(m.ms / 1000) + ' s' : ''), m.blocked && _('blocked'), !src && !film && _('lost') + ' ' + m.img, m.alt && _('alt') + ' ' + m.alt].filter(Boolean).join(' ');
      return el('figure', '', kids, cap && el('figcaption', '', cap));
    })) : null;
    const card = c => { if (!c) return null; if (c.poll) { const all = c.poll.reduce((s, o) => s + o.votes, 0); return el('div', 'x', c.poll.map(o => { const q = all ? Math.round(o.votes / all * 100) : 0, bar = el('i'); bar.style.width = q + '%'; return el('div', 'o', bar, el('span', '', o.label), el('span', '', q + '% (' + num(o.votes) + ')')); }), el('p', 'm', _(c.final ? 'pollEnd' : 'pollNow', num(all)))); }
      const src = ctx.pic(c.img); return c.title || web(c.url) ? el('div', 'x c', src && pic(src), el('div', '', c.site && el('p', 'm', c.site), c.title && el('b', '', c.title), c.text && el('p', 'm', c.text), web(c.url) && link(c.url, clip(c.url)))) : null; };
    const inner = (p, label) => el('div', 'x', label && el('p', 'm', label), head(p.user, when(p.created)), p.text && el('p', 't', rich(p.text)), media(p), card(p.card));
    const p = post, root = el('div', 'p' + (ctx.light ? ' light' : ''));
    root.append(...[
      p.replyTo && (p.replyTo.post ? inner(p.replyTo.post, _('replyTo', p.replyTo.at || p.replyTo.post.user?.at || '')) : el('p', 'm', _('replyTo', p.replyTo.at || p.replyTo.id))),
      head(p.user), p.text && el('p', 't', rich(p.text)), media(p), card(p.card), p.quote ? inner(p.quote, _('quoted')) : p.quoteGone && el('p', 'x', _('quoteGone')),
      p.community && el('div', 'x', el('p', 'm', _(p.community.pending ? 'communityWait' : 'community')), el('p', 't', rich(p.community.text))),
      el('p', 'd', when(p.created) + (p.edits.length ? ' · ' + _('edited', p.edits.length - 1) : '') + (p.ai ? ' · ' + _('ai') : '')), listCounts(p).length && el('div', 'n', listCounts(p).map(([n, l]) => el('span', '', el('b', '', n), ' ' + l))),
    ].filter(Boolean));
    if (p.replyTo) root.children[1].style.marginTop = '16px';
    if (replies.length) root.append(el('div', 'r', el('h2', '', _('replies', replies.length)), replies.map(q => el('article', '', head(q.user, when(q.created)), q.text && el('p', 't', rich(q.text)), q.media.map(m => el('p', 'm', _(m.type === 'photo' ? 'isPhoto' : 'isVideo', '') + ' ', link(web(m.img) || p.url, clip(m.img))))))));
    root.append(el('div', 'f', el('p', '', link(p.url, p.url)), el('p', '', _('ids', p.id, p.user?.id || '?')), el('p', '', _('savedAt', when(data.at), new Date(data.at).toISOString(), chrome.runtime.getManifest().version)), data.left?.length ? el('p', '', _('left', data.left.join(', '))) : null));
    return root;
  }

  // ---------- Fotos necessárias para montar ----------
  function pics(post, name) {
    const s = new Set(), add = u => { const x = safe(u); if (x) s.add(x.href); };
    for (const p of [post, post.quote, post.replyTo?.post]) if (p) { add(p.user?.img); add(p.card?.img); for (const m of p.media) add(size(m.img, name)); } return [...s];
  }
  async function embed(data, name) {
    const got = new Map(), list = pics(data.post, name); for (const r of data.replies || []) { const x = safe(r.user?.img); if (x && !list.includes(x.href)) list.push(x.href); }
    let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const u = list[i++]; try { got.set(u, await dataUrl(await grab(u))); } catch { } } }));
    return u => { const x = safe(u); return x ? got.get(x.href) || '' : ''; };
  }

  // ---------- Imagem ----------
  async function canvas(data, light) {
    const doc = document.implementation.createHTMLDocument(''), root = view(doc, data, { pic: await embed(data, 'medium'), name: 'medium', light });
    const host = document.createElement('div'); host.style.cssText = 'all:initial;position:fixed;left:-9999px;top:0;width:' + W + 'px;visibility:hidden;contain:layout style'; const sh = host.attachShadow({ mode: 'closed' }), sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); sh.adoptedStyleSheets = [sheet];
    const probe = document.importNode(root, true); for (const i of probe.querySelectorAll('img')) i.removeAttribute('src'); sh.append(probe); document.body.append(host); const h = Math.ceil(probe.getBoundingClientRect().height); host.remove();
    const st = doc.createElementNS(NS, 'style'); st.textContent = CSS; const wrap = doc.createElementNS(NS, 'div'); wrap.append(st, root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(wrap)}</foreignObject></svg>`;
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
    const k = Math.min(2, 16000 / h), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.fillStyle = light ? '#fff' : '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c;
  }
  const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('canvas')), type, q));
  const png = async d => toBlob(await canvas({ ...d, replies: [] }, d.light), 'image/png');

  // ---------- PDF: uma página com a imagem e o endereço clicável ----------
  async function pdf(d) {
    const c = await canvas({ ...d, replies: (d.replies || []).slice(0, 40) }, true), jpg = new Uint8Array(await (await toBlob(c, 'image/jpeg', .93)).arrayBuffer());
    const w = 595.28, m = 28, iw = w - m * 2, ih = c.height * iw / c.width, h = Math.max(841.89, ih + m * 2), f = n => n.toFixed(2), hex = s => '<FEFF' + [...clean(s)].map(ch => { const v = []; for (let i = 0; i < ch.length; i++) v.push(ch.charCodeAt(i).toString(16).padStart(4, '0')); return v.join(''); }).join('').toUpperCase() + '>';
    const draw = `q ${f(iw)} 0 0 ${f(ih)} ${m} ${f(h - m - ih)} cm /I Do Q`, date = new Date(d.at).toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';
    const obj = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(w)} ${f(h)}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R/Annots[6 0 R]>>`,
      [`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream'], `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`,
      `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${m} ${f(h - m - ih)} ${f(w - m)} ${f(h - m - ih + 74)}]/A<</S/URI/URI(${d.post.url.replace(/[^\x21-\x7e]|[()\\]/g, encodeURIComponent)})>>>>`, `<</Title${hex('@' + (d.post.user?.at || '') + ' ' + d.post.id)}/Producer(X ID Grabber)/CreationDate(D:${date})>>`];
    const out = [], pos = []; let n = 0; const put = x => { const u = typeof x === 'string' ? enc.encode(x) : x; out.push(u); n += u.length; };
    put('%PDF-1.4\n%\u00e2\u00e3\n'); obj.forEach((o, i) => { pos.push(n); put(i + 1 + ' 0 obj\n'); [o].flat().forEach(put); put('\nendobj\n'); }); const start = n;
    put(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${obj.length + 1}/Root 1 0 R/Info 7 0 R>>\nstartxref\n${start}\n%%EOF`); return new Blob(out, { type: 'application/pdf' });
  }

  // ---------- Página, texto e dados ----------
  function page(d, ctx) {
    const doc = document.implementation.createHTMLDocument(''); const head = (tag, at) => { const e = doc.createElement(tag); for (const k in at) e.setAttribute(k, at[k]); doc.head.append(e); return e; };
    doc.documentElement.lang = lang(); doc.head.replaceChildren(); head('meta', { charset: 'utf-8' }); head('meta', { name: 'viewport', content: 'width=device-width' }); head('meta', { 'http-equiv': 'Content-Security-Policy', content: "default-src 'none'; img-src 'self' data: file:; media-src 'self' data: file:; style-src 'unsafe-inline'" });
    head('title').textContent = clean('@' + (d.post.user?.at || '') + ': ' + clip(d.post.text)); head('style').textContent = CSS + `\nbody{margin:0;background:${d.light ? '#fff' : '#000'}}.p{margin:0 auto;max-width:100%}`;
    doc.body.append(view(doc, d, { ...ctx, light: d.light })); return new Blob(['<!doctype html>\n' + doc.documentElement.outerHTML], { type: 'text/html' });
  }
  const films = p => [p, p.quote].filter(Boolean).flatMap(x => x.media).filter(m => m.video && !m.blocked);
  async function html(d) {
    const vids = new Map(); for (const m of films(d.post)) try { const b = await grab(m.video); if (b.size < 40e6) vids.set(m, await dataUrl(b)); } catch { }
    return page(d, { pic: await embed(d, 'large'), name: 'large', video: m => vids.get(m) || '' });
  }
  function txt(d) {
    const p = d.post, L = []; const block = (q, pre = '') => { L.push(pre + (q.user ? q.user.name + ' (@' + q.user.at + ', ID ' + q.user.id + ')' : _('noAuthor')), pre + when(q.created), pre + q.url, ''); if (q.text) L.push(...q.text.split('\n').map(x => pre + x), ''); q.media.forEach((m, i) => L.push(pre + '[' + (i + 1) + '] ' + _(m.type === 'photo' ? 'isPhoto' : m.type === 'gif' ? 'isGif' : 'isVideo', '').trim() + ': ' + size(m.img, 'orig') + (m.alt ? ' (' + _('alt') + ' ' + m.alt + ')' : ''))); if (q.media.length) L.push(''); if (q.card?.poll) L.push(...q.card.poll.map(o => pre + '- ' + o.label + ': ' + num(o.votes)), ''); else if (q.card) L.push(pre + [q.card.title, q.card.url].filter(Boolean).join(' '), ''); };
    if (p.replyTo) { L.push(_('replyTo', p.replyTo.at || p.replyTo.id)); if (p.replyTo.post) block(p.replyTo.post, '> '); else L.push(''); }
    block(p); if (p.quote) { L.push(_('quoted')); block(p.quote, '> '); } else if (p.quoteGone) L.push(_('quoteGone'), ''); if (p.community) L.push(_(p.community.pending ? 'communityWait' : 'community'), p.community.text, ''); if (p.edits.length) L.push(_('edited', p.edits.length - 1) + ': ' + p.edits.join(', '), ''); if (p.translation) L.push(_('translated'), p.translation.text, '');
    L.push(listCounts(p).map(x => x.join(' ')).join(', '), ''); if (d.replies?.length) { L.push(_('replies', d.replies.length), ''); d.replies.forEach(q => block(q, '  ')); }
    L.push('---', p.url, _('ids', p.id, p.user?.id || '?'), _('savedAt', when(d.at), new Date(d.at).toISOString(), chrome.runtime.getManifest().version), ...(d.left?.length ? [_('left', d.left.join(', '))] : [])); return new Blob(['\ufeff' + clean(L.join('\r\n').replace(/\r?\n/g, '\r\n').replace(/\r/g, '')).replace(/\n/g, '\r\n')], { type: 'text/plain' });
  }
  const iso = p => p && { ...p, created: new Date(p.created).toISOString(), quote: iso(p.quote), replyTo: p.replyTo && { ...p.replyTo, post: iso(p.replyTo.post) } };
  const json = d => new Blob([JSON.stringify({ format: 'x-id-grabber-post', version: 1, savedAt: new Date(d.at).toISOString(), ...(d.left?.length ? { leftOut: d.left } : {}), post: iso(d.post), replies: (d.replies || []).map(iso) }, null, 2)], { type: 'application/json' });

  // ---------- Mídias originais e ZIP ----------
  async function media(d, step) {
    const out = [], miss = []; let n = 0; const all = [d.post, d.post.quote].filter(Boolean).flatMap((p, i) => p.media.map(m => [m, i ? 'citado-' : '']));
    for (const [m, pre] of all) { n++; step?.(n, all.length); const tag = pre + n; try { const b = await grab(size(m.img, 'orig')); out.push({ m, kind: 'img', name: tag + (m.type === 'photo' ? '' : '-capa') + '.' + extOf(b, m.img), blob: b }); } catch { miss.push(m.img); } if (!m.video) continue; if (m.blocked) { miss.push(_('blocked') + ' ' + m.img); continue; } try { const b = await grab(m.video); out.push({ m, kind: 'video', name: tag + '.' + extOf(b, m.video), blob: b }); } catch { miss.push(m.video); } } return { out, miss };
  }
  const CRC = Uint32Array.from({ length: 256 }, (_x, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const sha = async u => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(x => x.toString(16).padStart(2, '0')).join('');
  function zip(files, ms) {
    const t = new Date(ms), time = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, date = (t.getFullYear() - 1980) << 9 | (t.getMonth() + 1) << 5 | t.getDate(), body = [], dir = []; let at = 0, dl = 0;
    for (const f of files) { const n = enc.encode(f.name), c = crc(f.u8), L = f.u8.length, a = new DataView(new ArrayBuffer(30)), b = new DataView(new ArrayBuffer(46));
      a.setUint32(0, 0x04034b50, true); b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); for (const [v, o] of [[a, 4], [b, 6]]) { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, L, true); v.setUint32(o + 18, L, true); v.setUint16(o + 22, n.length, true); }
      b.setUint32(42, at, true); body.push(a, n, f.u8); dir.push(b, n); at += 30 + n.length + L; dl += 46 + n.length; }
    const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, at, true); return new Blob([...body, ...dir, e], { type: 'application/zip' });
  }
  async function all(d, step) {
    const m = await media(d, step); if (d.noShot) m.miss.push(_('noShot')); const file = new Map(m.out.map(x => [x.kind + x.m.id + x.m.img, 'midia/' + x.name])), av = await embed(d, 'large');
    const want = k => !d.zip || d.zip.includes(k), files = []; for (const k of ['png', 'pdf', 'txt', 'json']) if (want(k)) files.push(['post.' + k, await MAKE[k](d)]);
    const byPic = new Map(m.out.filter(x => x.kind === 'img').map(x => [size(x.m.img, 'large'), 'midia/' + x.name]));
    if (want('html')) files.push(['post.html', page(d, { name: 'large', pic: u => byPic.get(u) || av(u), video: x => file.get('video' + x.id + x.img) || '' })]); if (d.shot) files.push(['tela.png', d.shot]); for (const x of m.out) files.push(['midia/' + x.name, x.blob]);
    const list = []; for (const [name, b] of files) list.push({ name, u8: new Uint8Array(await b.arrayBuffer()) }); const lines = []; for (const f of list) lines.push(await sha(f.u8) + '  ' + f.name);
    const info = [_('proofTitle'), '', d.post.url, _('ids', d.post.id, d.post.user?.id || '?'), _('savedAt', when(d.at), new Date(d.at).toISOString(), chrome.runtime.getManifest().version), '', _('proofHow'), 'Get-FileHash ' + files[0]?.[0], '', 'SHA-256', ...lines, ...(d.left?.length ? ['', _('left', d.left.join(', '))] : []), ...(m.miss.length ? ['', _('missing'), ...m.miss] : [])].join('\r\n');
    list.push({ name: _('proofFile'), u8: enc.encode('\ufeff' + info) }); return zip(list, d.at);
  }

  const MAKE = { png, pdf, html, txt, json, zip: all };
  return {
    kinds: ['png', 'pdf', 'html', 'txt', 'json'], png,
    async make(kind, data, step) {
      const d = { at: Date.now(), ...data }, base = 'x_' + (d.post.user?.at || 'post') + '_' + d.post.id + '_' + stamp(d.at);
      if (kind !== 'media') return { name: base + '.' + kind, blob: await MAKE[kind](d, step) };
      const m = await media(d, step); if (!m.out.length) throw new Error('media'); if (m.out.length === 1) return { name: base + '.' + m.out[0].name.split('.').pop(), blob: m.out[0].blob };
      const list = []; for (const x of m.out) list.push({ name: x.name, u8: new Uint8Array(await x.blob.arrayBuffer()) }); return { name: base + '_midia.zip', blob: zip(list, d.at) };
    },
    down({ name, blob }) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); },
  };
})();
