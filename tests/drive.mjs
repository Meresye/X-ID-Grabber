// Abre o Edge/Chrome sem janela com a extensão carregada. As páginas do X e as fotos são locais: nada fala com o X de verdade.
import { spawn } from 'node:child_process'; import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { resolve, join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { pages, media } from './fixture.js';
const here = dirname(fileURLToPath(import.meta.url)), ext = resolve(process.argv[2] || join(here, '..'));
const exe = process.env.BROWSER_EXE || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const prof = mkdtempSync(join(tmpdir(), 'xidg-'));
const p = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--lang=pt-BR', '--accept-lang=pt-BR', '--enable-unsafe-extension-debugging', '--remote-debugging-pipe', '--user-data-dir=' + prof, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const guard = setTimeout(() => { console.log('TEMPO ESGOTADO'); p.kill(); process.exit(1); }, 80000);
let n = 0, buf = '', sid; let L; const wait = {}, errors = [], asked = [], worlds = {}; const W = ms => new Promise(r => setTimeout(r, ms));
const raw = (method, params = {}, s) => new Promise(r => { wait[++n] = r; p.stdio[3].write(JSON.stringify({ id: n, method, params, ...(s ? { sessionId: s } : {}) }) + '\0'); });
p.stdio[4].on('data', d => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id) { wait[m.id]?.(m); delete wait[m.id]; }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.executionContextCreated' && m.params.context.origin === 'chrome-extension://' + (L?.result.id || '')) worlds[m.sessionId] = m.params.context.id;
  if (m.method === 'Fetch.requestPaused') { const u = new URL(m.params.request.url), x = u.hostname.endsWith('twimg.com'), f = x ? media(u) : pages[u.pathname] && { type: 'text/html; charset=utf-8', body: pages[u.pathname] }; asked.push(u.href); raw('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: f ? 200 : 404, responseHeaders: [{ name: 'content-type', value: f?.type || 'text/plain' }, { name: 'access-control-allow-origin', value: '*' }, { name: 'content-security-policy', value: "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://pbs.twimg.com; connect-src 'self'" + (u.pathname.includes('/status/') ? "; require-trusted-types-for 'script'" : '') }], body: Buffer.from(f?.body || '').toString('base64') }, m.sessionId); } } });
let bad = 0, good = 0; const ok = (name, got, want = true) => { const s = JSON.stringify(got) === JSON.stringify(want); s ? good++ : bad++; if (!s) console.log('FALHOU', name, '\n   veio', JSON.stringify(got), '\n   esperado', JSON.stringify(want)); };
const attach = async url => { const t = (await raw('Target.createTarget', { url: 'about:blank' })).result.targetId; const s = (await raw('Target.attachToTarget', { targetId: t, flatten: true })).result.sessionId; await raw('Runtime.enable', {}, s); await raw('Page.enable', {}, s); if (url) await raw('Page.navigate', { url }, s); return s; };
const ev = async (x, s = sid) => { const r = await raw('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true, userGesture: true }, s); return r.result?.exceptionDetails ? 'ERRO ' + r.result.exceptionDetails.exception?.description : r.result?.result?.value; };
const until = async (x, s = sid, ms = 4000) => { for (let t = 0; t < ms; t += 100) { if (await ev('return !!(' + x + ')', s)) return true; await W(100); } return false; };
const go = async path => { await raw('Page.navigate', { url: 'https://x.com' + path }, sid); await until('document.readyState==="complete"'); await W(500); await ev(`window.clip='';navigator.clipboard.writeText=async t=>{window.clip=t}`); };
const B = (sel, k) => `document.querySelector(${JSON.stringify(sel)}).querySelector('.xidg [data-a=${k}]')`;
const press = async (sel, k) => { await ev(B(sel, k) + '?.click()'); await W(60); return ev('return window.clip'); };


L = await raw('Extensions.loadUnpacked', { path: ext }); if (L.error) { console.log('extensão não carregou', L.error); process.exit(1); } const extId = L.result.id, files = mkdtempSync(join(tmpdir(), 'xidg-f-'));
await raw('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: files });
sid = await attach(); await raw('Fetch.enable', { patterns: [{ urlPattern: 'https://x.com/*' }, { urlPattern: 'https://*.twimg.com/*' }] }, sid);
// Lado da extensão dentro da página (mundo isolado)
const iso = async x => { const r = await raw('Runtime.evaluate', { expression: `(async()=>{${x}})()`, contextId: worlds[sid], awaitPromise: true, returnByValue: true, userGesture: true }, sid); return r.result?.exceptionDetails ? 'ERRO ' + r.result.exceptionDetails.exception?.description : r.result?.result?.value; };
// As janelinhas ficam em caixa fechada: acha pelo depurador e usa mouse de verdade
const inside = async () => { const d = (await raw('DOM.getDocument', { depth: -1, pierce: true }, sid)).result.root, out = []; const text = x => (x.nodeValue || '') + (x.children || []).map(text).join('|'); const go = (x, sh) => { for (const s of x.shadowRoots || []) go(s, true); if (sh && ['BUTTON', 'INPUT'].includes(x.nodeName)) out.push({ id: x.nodeId, tag: x.nodeName, text: text(x) }); for (const c of x.children || []) go(c, sh); }; go(d, false); return out; };
const tap = async label => { const b = (await inside()).find(x => x.text.startsWith(label)); if (!b) return false; const q = (await raw('DOM.getBoxModel', { nodeId: b.id }, sid)).result?.model.border; if (!q) return false; const x = (q[0] + q[4]) / 2, y = (q[1] + q[5]) / 2; for (const type of ['mousePressed', 'mouseReleased']) await raw('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }, sid); return true; };
const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await raw('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code, ...(k.length === 1 && type === 'keyDown' ? { text: k } : {}) }, sid); };
const file = async (end, ms = 15000) => { for (let t = 0; t < ms; t += 100) { const f = readdirSync(files).find(x => x.endsWith(end)); if (f) { await W(150); return { name: f, data: readFileSync(join(files, f)) }; } await W(100); } return null; };
const shot = async (f, s = sid) => { const r = await raw('Page.captureScreenshot', { format: 'png' }, s); writeFileSync(f, Buffer.from(r.result.data, 'base64')); };
const end = async () => { ok('sem erros no console', errors, []); console.log(`${good} certos, ${bad} falhas`); clearTimeout(guard); await raw('Browser.close'); p.on('exit', () => { for (const d of [prof, files]) try { rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { } process.exit(bad ? 1 : 0); }); };
const stop = e => { bad++; console.log('PAROU', e.stack); };
const page = () => sid;
export { raw, W, ok, attach, ev, until, go, B, press, iso, inside, tap, key, file, shot, end, stop, page, extId, asked, errors, files };
