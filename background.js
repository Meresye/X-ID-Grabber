// Guarda as contas em fila única, para duas abas nunca apagarem o que a outra salvou, e atende os atalhos do teclado.
const FIELDS = ['at', 'name', 'img'], NUM = /^\d{1,20}$/, AT = /^\w{1,15}$/, MAX = 500;
const text = (v, n) => String(v ?? '').slice(0, n), pics = u => /^https:\/\/pbs\.twimg\.com\//.test(u) ? text(u, 300) : '', thumb = u => /^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/.test(u) && u.length < 60000 ? u : '';
const same = (k, a, b) => k === 'at' ? a.toLowerCase() === b.toLowerCase() : k === 'img' ? a.replace(/_(normal|bigger|x96|400x400)(?=\.\w+$)/, '') === b.replace(/_(normal|bigger|x96|400x400)(?=\.\w+$)/, '') : a === b;
const basic = u => u && NUM.test(u.id) && AT.test(u.at) ? { id: String(u.id), at: String(u.at), name: text(u.name, 80), img: pics(u.img), ...(Number(u.born) > 0 ? { born: Number(u.born) } : {}), ...(thumb(u.pic) ? { pic: u.pic } : {}) } : null;
function full(u) { // conta vinda de um arquivo de backup
  const b = basic(u); if (!b) return null;
  return { ...b, t: Number(u.t) || 0, ...(u.pin === true ? { pin: true } : {}), ...(u.note ? { note: text(u.note, 200) } : {}), ...(Array.isArray(u.track) ? { track: u.track.filter(k => FIELDS.includes(k)) } : {}),
    log: (Array.isArray(u.log) ? u.log : []).filter(l => FIELDS.includes(l?.k) && Number(l.when) > 0).slice(-50).map(l => ({ k: l.k, from: l.k === 'img' ? thumb(l.from) || pics(l.from) : text(l.from, 80), to: l.k === 'img' ? '' : text(l.to, 80), when: Number(l.when) })) };
}

let line = Promise.resolve();
const edit = fn => line = line.then(async () => {
  const s = await chrome.storage.local.get({ people: {}, recent: null, track: FIELDS, news: 0 }), p = s.people;
  if (s.recent) { s.recent.forEach((u, i) => { const b = basic(u); if (b && !p[b.id]) p[b.id] = { ...b, t: Date.now() - i, log: [] }; }); await chrome.storage.local.remove('recent'); }
  const r = fn(p, s), spare = Object.values(p).filter(u => !u.pin && !u.note && !u.log?.length).sort((a, b) => b.t - a.t); for (const u of spare.slice(MAX)) delete p[u.id];
  await chrome.storage.local.set({ people: p, news: s.news }); badge(s.news); return r;
}).catch(e => { console.warn(e); });
const badge = n => { chrome.action.setBadgeText({ text: n ? String(Math.min(n, 99)) : '' }); chrome.action.setBadgeBackgroundColor({ color: '#1d9bf0' }); };

const DO = {
  see: m => (p, s) => { for (const x of m.list || []) { const u = basic(x), o = u && p[u.id]; if (!o) continue; const on = o.track || s.track; let hit = false;
    for (const k of FIELDS) if (u[k] && !(o[k] && same(k, u[k], o[k]))) { if (o[k] && on.includes(k)) { o.log = [...(o.log || []), { k, from: k === 'img' ? o.pic || o[k] : o[k], to: k === 'img' ? '' : u[k], when: Date.now() }].slice(-50); hit = true; } o[k] = u[k]; }
    if (hit) s.news++;
    if (u.pic) o.pic = u.pic; if (u.born) o.born ||= u.born; } },
  copied: m => (p, s) => { const u = basic(m.u); if (!u) return; if (p[u.id]) DO.see({ list: [m.u] })(p, s); else p[u.id] = { ...u, log: [] }; p[u.id].t = Date.now(); },
  note: m => (p, s) => { DO.keep(m)(p, s); const o = p[m.u.id]; if (!o) return; const n = text(m.note, 200).trim(); if (n) o.note = n; else delete o.note; },
  pin: m => (p, s) => { DO.keep(m)(p, s); const o = p[m.u.id]; if (!o) return; if (m.pin) o.pin = true; else delete o.pin; },
  track: m => (p, s) => { DO.keep(m)(p, s); const o = p[m.u.id]; if (o && Array.isArray(m.track)) o.track = m.track.filter(k => FIELDS.includes(k)); },
  keep: m => p => { const u = basic(m.u); if (u && !p[u.id]) p[u.id] = { ...u, t: Date.now(), log: [] }; },
  drop: m => p => { delete p[m.id]; },
  clear: () => p => { for (const k in p) if (!p[k].pin && !p[k].note && !p[k].log?.length) delete p[k]; },
  read: () => (_p, s) => { s.news = 0; },
  load: m => p => { let n = 0; for (const x of m.list || []) { const u = full(x); if (!u) continue; const o = p[u.id]; const log = [...(o?.log || []), ...u.log].filter((l, i, a) => a.findIndex(z => z.k === l.k && z.when === l.when) === i).sort((a, b) => a.when - b.when).slice(-50); p[u.id] = o ? { ...u, ...o, note: o.note || u.note, pin: o.pin || u.pin, t: Math.max(o.t, u.t), log } : u; if (!p[u.id].note) delete p[u.id].note; if (!p[u.id].pin) delete p[u.id].pin; n++; } return n; },
};
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (from.id !== chrome.runtime.id) return;
  if (m?.t === 'opts') { chrome.tabs.create({ url: chrome.runtime.getURL('popup.html#save') }); return; }
  if (!Object.hasOwn(DO, m?.t)) return; edit(DO[m.t](m)).then(r => reply(r ?? null)); return true;
});
chrome.commands.onCommand.addListener(async (cmd, tab) => { if (tab?.id) try { await chrome.tabs.sendMessage(tab.id, { t: cmd }); } catch { /* a aba não é do X */ } });
chrome.runtime.onInstalled.addListener(() => edit(() => { }));
