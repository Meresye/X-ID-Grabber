// X ID Grabber, por Meresye. Roda dentro da página do X para ler os dados que ela mesma já carregou.
(() => {
  'use strict';
  const AT = /^@(\w{1,15})$/, NUM = /^\d{1,20}$/;
  const pt = () => /^pt/i.test(document.documentElement.lang || navigator.language);
  const TXT = {
    id: ['Copiar ID', 'Copy ID'], link: ['Copiar link com ID', 'Copy ID link'],
    idOk: ['ID copiado', 'ID copied'], linkOk: ['Link copiado', 'Link copied'],
    save: ['Salvar post', 'Save post'], note: ['Anotar conta', 'Add a note'], gone: ['O X não informou os dados deste post', 'X did not provide this post\'s data'],
    none: ['O X não informou o ID de @%', 'X did not provide the ID of @%'], fail: ['O navegador não deixou copiar', 'The browser blocked copying'],
  };
  const t = (k, v) => TXT[k][pt() ? 0 : 1].replace('%', v);
  const linkOf = id => 'https://x.com/i/user/' + id;
  const say = (name, detail) => dispatchEvent(new CustomEvent('xidg:' + name, { detail: JSON.stringify(detail) }));

  // ---------- De onde vem o ID ----------
  const fiberOf = el => { for (const k in el) if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) return el[k]; return null; };

  // X novo: todas as contas da tela ficam num banco em memória (Relay). Subindo pelos componentes chegamos nele.
  let env = null;
  function findEnv(el) {
    for (let f = el && fiberOf(el); f; f = f.return) {
      const p = f.memoizedProps; if (!p || typeof p !== 'object') continue;
      for (const k in p) { const v = p[k]; if (!v || typeof v !== 'object') continue;
        const e = typeof v.getStore === 'function' ? v : v.environment; if (typeof e?.getStore === 'function') return e; }
    }
    return null;
  }
  // IDs novos trazem a data dentro deles; nos antigos, só quando o X informa.
  const flake = id => { const n = BigInt(id); return n > 0xffffffffffffn ? Number((n >> 22n) + 1288834974657n) : 0; };
  const born = (id, ms) => Number(ms) || flake(id);
  function inStore(e, at) {
    const src = e?.getStore().getSource(); if (!src) return null;
    const ref = v => v?.__ref ? src.get(v.__ref) : null;
    for (const key of src.getRecordIDs()) {
      const r = src.get(key); if (r?.__typename !== 'User') continue;
      const c = ref(r.core) || ref(r.legacy); if (typeof c?.screen_name !== 'string' || c.screen_name.toLowerCase() !== at) continue;
      let id = r.rest_id; if (!NUM.test(id)) { try { id = atob(key).split(':')[1]; } catch { } }
      if (NUM.test(id)) return { id: String(id), at: c.screen_name, name: c.name || '', img: ref(r.avatar)?.image_url || '', born: born(id, c.created_at_ms) };
    }
    return null;
  }
  // X antigo: o usuário vem nas propriedades dos componentes. Só vale se o @ for o mesmo que está na tela.
  function dig(o, at, left, seen) {
    if (!o || typeof o !== 'object' || left < 0 || seen.has(o) || o instanceof Node || o.$$typeof) return null; seen.add(o);
    const s = o.screen_name || o.core?.screen_name || o.legacy?.screen_name, id = o.rest_id || o.id_str;
    if (typeof s === 'string' && s.toLowerCase() === at && NUM.test(id)) return { id: String(id), at: s, name: o.name || o.core?.name || o.legacy?.name || '', img: o.profile_image_url_https || '' };
    for (const k of Object.keys(o).slice(0, 80)) { if (k === 'children' || k[0] === '_') continue; let v; try { v = o[k]; } catch { continue; } const r = dig(v, at, left - 1, seen); if (r) return r; }
    return null;
  }
  function inProps(el, at) {
    const seen = new WeakSet(); let f = fiberOf(el);
    for (let i = 0; f && i < 60; i++, f = f.return) { const r = dig(f.memoizedProps, at, 4, seen); if (r) return r; }
    return null;
  }
  function find(at, el) {
    at = at.toLowerCase();
    try { let r = inStore(env, at); if (!r) { const e = findEnv(el); if (e && e !== env) { env = e; r = inStore(e, at); } } if (r) return r; } catch { env = null; }
    try { return el ? inProps(el, at) : null; } catch { return null; }
  }

  // ---------- Leitura de um post ----------
  // Só uma lista fechada de campos do post: o banco da página também tem dados privados de quem está logado.
  const source = () => env?.getStore().getSource();
  function tweetOf(src, key) {
    let r = src.get(key);
    for (let i = 0; r && i < 5; i++) {
      if (r.__typename === 'Tweet') { const l = r.legacy?.__ref && src.get(r.legacy.__ref), o = l?.retweeted_status_results?.__ref; if (!o) return r; r = src.get(o); continue; }
      const n = r.result?.__ref || r.tweet?.__ref; r = n ? src.get(n) : null;
    }
    return null;
  }
  function userOf(src, v) {
    let r = v?.__ref ? src.get(v.__ref) : null; if (r?.__typename === 'UserResults') r = r.result?.__ref ? src.get(r.result.__ref) : null; if (!r) return null;
    const g = x => x?.__ref ? src.get(x.__ref) : null, c = g(r.core) || {}, k = g(r.verification) || {};
    return c.screen_name ? { id: String(r.rest_id || ''), at: c.screen_name, name: c.name || '', img: g(r.avatar)?.image_url || '', verified: k.verified_type || (k.is_blue_verified ? 'Blue' : ''), protected: !!g(r.privacy)?.protected } : null;
  }
  function readCard(src, r, links) {
    const g = x => x?.__ref ? src.get(x.__ref) : null, l = g(g(r.card)?.legacy); if (!l) return null;
    const v = {}; for (const x of l.binding_values?.__refs || []) { const b = src.get(x), z = g(b?.value) || b?.value; if (z) v[b.key] = z.string_value ?? g(z.image_value)?.url ?? z.boolean_value; }
    const poll = []; for (let i = 1; i < 5 && v['choice' + i + '_label']; i++) poll.push({ label: String(v['choice' + i + '_label']), votes: +v['choice' + i + '_count'] || 0 });
    const to = v.broadcast_url || v.card_url || l.url || '';
    return { type: String(l.name || '').split(':').pop(), url: links[to] || to, title: v.title || v.broadcast_title || '', text: v.description || '', site: v.vanity_url || v.domain || '',
      img: v.photo_image_full_size_large || v.summary_photo_image_large || v.thumbnail_image_large || v.broadcast_thumbnail_large || v.player_image_large || v.thumbnail_image || '', ...(poll.length ? { poll, ends: v.end_datetime_utc || '', final: v.counts_are_final === true } : {}) };
  }
  const plain = s => String(s || '').replace(/&(amp|lt|gt);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>' })[k]);
  function readPost(src, key, depth = 0) {
    const r = tweetOf(src, key); if (!r) return null;
    const g = x => x?.__ref ? src.get(x.__ref) : null, gs = x => (x?.__refs || []).map(k => src.get(k)).filter(Boolean);
    const d = g(r.details) || {}, l = g(r.legacy) || {}, n = g(r.counts) || {}, long = g(g(g(r.note_tweet)?.note_tweet_results)?.result), set = g(long?.entity_set), id = String(r.rest_id);
    const links = {}; for (const u of [...gs(r.url_entities), ...gs(set?.urls)]) if (u.url) links[u.url] = u.expanded_url || u.url;
    let text; if (long?.text) text = long.text; else { const [a, b] = d.display_text_range || []; text = plain([...String(d.full_text || '')].slice(a || 0, b ?? undefined).join('')); }
    text = text.replace(/https:\/\/t\.co\/\w+/g, u => links[u] || u);
    const media = gs(r.media_entities2).map(m => {
      const o = g(m.original_info) || {}, v = g(m.video_info), mp4 = gs(v?.variants).filter(x => x.content_type === 'video/mp4').sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
      return { type: m.type === 'photo' ? 'photo' : m.type === 'animated_gif' ? 'gif' : 'video', id: m.id_str || '', img: m.media_url_https || '', w: o.width || 0, h: o.height || 0, alt: m.ext_alt_text || '', ...(v ? { video: mp4?.url || '', ms: v.duration_millis || 0, blocked: g(m.allow_download_status)?.allow_download === false } : {}) };
    });
    const e = g(r.edit_control), ids = e?.edit_tweet_ids || g(e?.edit_control_initial)?.edit_tweet_ids || [], b = g(r.birdwatch_pivot), bt = g(g(b?.note)?.summary) || g(b?.subtitle), tr = g(g(r.grok_translated_post_with_availability)?.data), who = userOf(src, r.reply_to_user_results), up = r.reply_to_results?.__ref, upId = up && (src.get(up)?.rest_id || tweetOf(src, up)?.rest_id);
    const user = userOf(src, g(r.core)?.user_results);
    return {
      id, url: 'https://x.com/' + (user?.at || 'i') + '/status/' + id, created: Number(d.created_at_ms) || flake(id), lang: l.lang || '', user, text, media, card: readCard(src, r, links),
      counts: { replies: n.reply_count, reposts: n.retweet_count, quotes: n.quote_count, likes: n.favorite_count, bookmarks: n.bookmark_count, views: Number(g(r.views)?.count) || undefined },
      edits: ids.length > 1 ? ids.map(String) : [], conversation: l.conversation_id_str || '', sensitive: !!l.possibly_sensitive, ai: !!g(g(r.content_disclosure)?.ai_generated_disclosure)?.has_ai_generated_media,
      replyTo: upId || who ? { id: String(upId || ''), at: who?.at || '', post: depth < 1 && up ? readPost(src, up, 2) : null } : null,
      quote: depth < 1 && r.quoted_tweet_results ? readPost(src, r.quoted_tweet_results.__ref, 1) : null, quoteGone: depth < 1 && !!r.quoted_tweet_results && !tweetOf(src, r.quoted_tweet_results.__ref),
      community: bt?.text ? { text: plain(bt.text), pending: b.visual_style === 'Tentative' } : null, translation: tr?.translation ? { text: plain(tr.translation) } : null,
    };
  }
  // O post dono daquela linha: o mais próximo cujo autor é o @ que está na tela.
  function postKey(leaf) {
    const at = AT.exec(leaf.textContent.trim())?.[1].toLowerCase(); if (!env) env = findEnv(leaf); const src = source(); if (!src || !at) return null;
    for (let f = fiberOf(leaf), i = 0; f && i < 45; i++, f = f.return) {
      const p = f.memoizedProps; if (!p || typeof p !== 'object') continue;
      for (const v of [p.tweet, p.tweetResults]) if (typeof v?.__id === 'string') { const r = tweetOf(src, v.__id), u = r && userOf(src, src.get(r.core?.__ref)?.user_results); if (u?.at.toLowerCase() === at) return r.__id; }
    }
    return null;
  }
  function pack(key) {
    const src = source(), post = src && key && readPost(src, key); if (!post) return null;
    const replies = [];
    if (location.pathname.includes('/status/') && post.conversation) for (const k of src.getRecordIDs()) {
      const r = src.get(k); if (r?.__typename !== 'Tweet' || String(r.rest_id) === post.id || src.get(r.legacy?.__ref)?.conversation_id_str !== post.conversation) continue;
      const p = readPost(src, k, 2); if (p?.user && p.created > post.created) replies.push(p); if (replies.length >= 300) break;
    }
    return { post, replies: replies.sort((a, b) => a.created - b.created) };
  }

  // ---------- Botões ----------
  const SVG = 'http://www.w3.org/2000/svg';
  const ICON = {
    link: 'M10 13.5a4 4 0 0 0 5.9.4l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10.5a4 4 0 0 0-5.9-.4l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3',
    save: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14', note: 'M4.5 19.5l1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z',
    ok: 'M4.5 12.5l5 5 10-11',
  };
  function icon(k) { const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[k]); s.append(p); return s; }

  const face = k => { if (k !== 'id') return icon(k); const s = document.createElement('span'); s.textContent = 'ID'; return s; };

  async function put(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { }
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok;
  }
  let pill, timer;
  function toast(msg, sub = '', keep) {
    if (!pill) { pill = document.createElement('div'); pill.className = 'xidg-toast'; pill.setAttribute('role', 'status'); }
    if (!pill.isConnected) { document.body.append(pill); pill.offsetWidth; }
    const b = document.createElement('b'), s = document.createElement('span'); b.textContent = msg; s.textContent = sub; pill.replaceChildren(b, ...(sub ? [s] : []));
    pill.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => pill.classList.remove('on'), keep ? 120000 : 2200);
  }
  addEventListener('xidg:toast', e => { try { const d = JSON.parse(e.detail); toast(String(d.msg), String(d.sub || ''), d.keep); } catch { } });

  const leafOf = new WeakMap(), boxes = new Set();
  const atOf = box => AT.exec(leafOf.get(box)?.textContent.trim() || '')?.[1]; // lido na hora: o X reaproveita a mesma linha para outras contas
  function button(box, k) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.a = k; b.append(face(k)); b.setAttribute('aria-label', t(k));
    const tip = () => { if (k === 'save' || k === 'note') return void (b.title = t(k)); const at = atOf(box), u = at && find(at, leafOf.get(box)); b.title = u ? t(k) + ': ' + (k === 'id' ? u.id : linkOf(u.id)) : t(k); };
    b.addEventListener('pointerenter', tip); b.addEventListener('focus', tip);
    b.addEventListener('click', async e => {
      e.preventDefault(); const at = atOf(box); if (!at) return;
      const q = b.getBoundingClientRect(), rect = { x: q.x, y: q.y, w: q.width, h: q.height };
      if (k === 'save') { let d = null; try { d = pack(postKey(leafOf.get(box))); } catch { } return d ? say('save', { ...d, rect }) : toast(t('gone')); }
      const u = find(at, leafOf.get(box)); if (!u) return toast(t('none', at));
      if (k === 'note') return say('note', { u, rect });
      const text = k === 'id' ? (document.documentElement.dataset.xidgFmt === 'at' ? '@' + u.at + ' ' + u.id : u.id) : linkOf(u.id); if (!await put(text)) return toast(t('fail'));
      toast(t(k + 'Ok'), '@' + u.at + ' · ' + u.id); say('copy', u);
      b.classList.add('ok'); b.replaceChildren(icon('ok')); clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('ok'); b.replaceChildren(face(k)); }, 1400);
    });
    return b;
  }
  function make(kind) {
    const box = document.createElement('span'); box.className = 'xidg'; box.dataset.k = kind; box.append(button(box, 'id'), button(box, 'link')); if (kind === 'profile') box.append(button(box, 'note'));
    // sem isto, o clique também abriria o post ou o perfil que está por baixo
    for (const n of ['click', 'dblclick', 'auxclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown', 'keyup']) box.addEventListener(n, e => e.stopPropagation());
    return box;
  }

  // A linha do @ é sempre uma caixa horizontal; menções no meio do texto não são, e ficam sem botão.
  const SKIP = 'button,nav,form,[contenteditable],[role=listbox],[role=menu],[role=tablist],.xidg,.xidg-toast';
  function rowOf(leaf) {
    for (let e = leaf.parentElement, i = 0; e && i < 2; i++, e = e.parentElement) { const s = getComputedStyle(e); if (s.display.endsWith('flex') && s.flexDirection === 'row') return s.pointerEvents === 'none' ? null : e; }
    return null;
  }
  function place(leaf) {
    if (leaf.closest(SKIP) || /^\/(i\/chat|messages)\b/.test(location.pathname)) return;
    const old = leaf.closest('[data-testid="User-Name"],[data-testid="UserName"]'); let host, after = null, kind;
    if (old) { const post = old.dataset.testid === 'User-Name'; host = post ? old.lastElementChild : old; kind = post ? 'post' : 'profile'; }
    else {
      const row = rowOf(leaf); if (!row) return;
      after = row.closest('.x-middot-group'); host = after ? after.parentElement : row; // depois de "@conta · 11 h"
      kind = leaf.closest('article') ? 'post' : leaf.closest('main') && !leaf.closest('a') ? 'profile' : 'list';
    }
    let box = [...host.children].find(c => c.classList.contains('xidg'));
    if (!box) { box = make(kind); after ? after.after(box) : host.append(box); boxes.add(box); }
    leafOf.set(box, leaf); let key = null; if (kind === 'post' && !old) try { key = postKey(leaf); } catch { }
    if (key && !box.querySelector('[data-a=save]')) box.append(button(box, 'save'));
    mark(box);
  }

  // Cada grupo de botões leva o ID da conta, para a extensão achar notas e trocas de @.
  let ids = null, news = false;
  function mark(box) {
    const at = atOf(box); if (!at || box.dataset.at === at || box._n > 6) return;
    if (!ids) { ids = new Map(); try { if (!env) env = findEnv(leafOf.get(box)); const s = source(); if (s) for (const k of s.getRecordIDs()) { const r = s.get(k); if (r?.__typename !== 'User' || !r.core?.__ref || !NUM.test(r.rest_id)) continue; const c = s.get(r.core.__ref)?.screen_name; if (c) ids.set(c.toLowerCase(), String(r.rest_id)); } } catch { env = null; } }
    const id = ids.get(at.toLowerCase()); if (id) { box.dataset.at = at; box.dataset.id = id; box._n = 0; } else { box._n = (box._n || 0) + 1; delete box.dataset.id; delete box.dataset.at; } news = true;
  }

  // ---------- Acompanhar a página ----------
  const late = new Map(); // linhas que o X ainda está montando: mexer nelas antes da hora faria a página recarregar o pedaço
  function meet(leaf) { if (fiberOf(leaf)) place(leaf); else late.set(leaf, 0); }
  function walk(node) {
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let n = node.nodeType === 3 ? node : w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement; if (n.data.trimStart()[0] === '@' && p && !p.childElementCount && AT.test(p.textContent.trim())) meet(p); }
  }
  setInterval(() => { for (const [l, n] of late) { if (!l.isConnected || n > 80) late.delete(l); else if (!fiberOf(l)) late.set(l, n + 1); else if (n >= 0) late.set(l, -1); else { late.delete(l); place(l); } } ids = null; if (news) { news = false; say('see', 1); } }, 250);

  let added = new Set(), waiting = false;
  function flush() {
    waiting = false; const list = added; added = new Set();
    for (const n of list) if (n.isConnected) walk(n);
    for (const b of boxes) { if (!b.isConnected) boxes.delete(b); else if (!leafOf.get(b).isConnected) { b.remove(); boxes.delete(b); } else mark(b); }
    ids = null; if (news) { news = false; say('see', 1); }
  }
  new MutationObserver(ms => {
    if (ms.every(m => m.type === 'childList' && !m.removedNodes.length && [...m.addedNodes].every(n => n.classList?.contains('xidg')))) return;
    for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 3 || (n.nodeType === 1 && !n.classList.contains('xidg'))) added.add(n);
    if (!waiting) { waiting = true; requestAnimationFrame(flush); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  walk(document.body);

  // A janela da extensão pergunta qual é a conta do perfil ou post aberto.
  addEventListener('xidg:ask', () => {
    const at = location.pathname.split('/')[1]; let u = null;
    if (/^\w{1,15}$/.test(at)) for (const el of [[...boxes].map(b => leafOf.get(b)).find(l => l?.isConnected), document.querySelector('main article'), document.querySelector('main a')]) if (el && (u = find(at, el))) break;
    say('who', u);
  });
  addEventListener('xidg:lookup', e => {
    const out = []; try { const ask = JSON.parse(e.detail), src = source(); if (src && Array.isArray(ask)) for (const id of ask.slice(0, 200)) { const k = btoa('User:' + id), r = src.get(k); if (r?.core?.__ref) { const c = src.get(r.core.__ref), v = r.avatar?.__ref && src.get(r.avatar.__ref); if (c?.screen_name) out.push({ id, at: c.screen_name, name: c.name || '', img: v?.image_url || '', born: born(id, c.created_at_ms) }); } } } catch { }
    say('users', out);
  });
  addEventListener('xidg:askpost', () => {
    const id = /\/status\/(\d+)/.exec(location.pathname)?.[1]; let d = null;
    try { if (!env) env = findEnv(document.querySelector('main article')); if (id) d = pack(btoa('Tweet:' + id)); } catch { }
    say('post', d);
  });
})();
