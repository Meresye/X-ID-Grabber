// node tests/run.mjs [pasta-da-extensao]: botões, contas, histórico, notas e painel.
import { post } from './fixture.js';
import { raw, W, ok, attach, ev, until, go, B, press, iso, inside, tap, key, end, stop, page, extId } from './drive.mjs';

try {
  await go('/NASA');
  ok('botões por lugar', await ev(`return [...document.querySelectorAll('.xidg')].map(b=>(b.closest('article,[role=link],#perfil')||{}).id+':'+b.dataset.k)`), ['perfil:profile', 'p1:post', 'p2:post', 'q1:post', 'p3:post', 'p4:post', 'c1:list']);
  ok('menção no texto e botão da conta sem nada', await ev(`return document.querySelectorAll('.t .xidg, body>button .xidg').length`), 0);
  ok('post: ID', await press('#p1', 'id'), '11348282'); ok('post: link direto', await press('#p1', 'link'), 'https://x.com/i/user/11348282');
  ok('citado: conta certa', await press('#q1', 'id'), '1451773004'); ok('quem citou: conta certa', await press('#p2', 'id'), '19802879');
  ok('perfil', await press('#perfil', 'id'), '11348282'); ok('lista', await press('#c1', 'id'), '777'); ok('ID grande inteiro', await ev(`document.querySelector('#p1 .s').textContent='@Conta_Longa';${B('#p1', 'id')}.click();await new Promise(r=>setTimeout(r,50));return window.clip`), '1800000000000000123');
  ok('clicar não abre o post', await ev('return opened'), []);
  ok('sem ID: avisa e não copia', await ev(`window.clip='nada';${B('#p4', 'id')}.click();await new Promise(r=>setTimeout(r,60));return [window.clip,/Sumido/.test(document.querySelector('.xidg-toast')?.textContent)]`), ['nada', true]);
  ok('sem borda, transparente, cinza', await ev(`const c=getComputedStyle(${B('#p3', 'id')});return [c.borderTopWidth,c.backgroundColor,c.color]`), ['0px', 'rgba(0, 0, 0, 0)', 'rgb(153, 153, 153)']);
  ok('linha do post não cresce', await ev(`const l=document.querySelector('#p2 .sb'),a=l.offsetHeight;l.querySelector('.xidg').style.display='none';const b=l.offsetHeight;l.querySelector('.xidg').style.display='';return a-b`), 0);
  { const r = await ev(`const r=${B('#p3', 'id')}.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]`); await raw('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0], y: r[1] }, page()); await W(300);
    ok('cor no hover', await ev(`const c=getComputedStyle(${B('#p3', 'id')});return [c.color,c.backgroundColor!=='rgba(0, 0, 0, 0)',${B('#p3', 'id')}.title]`), ['rgb(29, 155, 240)', true, 'Copiar ID: 25010012']); }
  ok('rolagem: novos posts', await ev(`const d=document.createElement('div');d.innerHTML=${JSON.stringify(post('esa', 'n1') + post('NASA', 'n2'))};hydrate(d);document.querySelector('main').append(d);await new Promise(r=>setTimeout(r,150));return d.querySelectorAll('.xidg').length`), 2);
  ok('linha refeita pelo X não duplica', await ev(`const g=document.querySelector('#n1 .x-middot-group'),c=g.cloneNode(true);hydrate(c);g.replaceWith(c);await new Promise(r=>setTimeout(r,150));c.querySelector('.s').textContent='@NASAJPL';${B('#n1', 'id')}.click();await new Promise(r=>setTimeout(r,50));return [document.querySelectorAll('#n1 .xidg').length,window.clip]`), [1, '19802879']);
  ok('linha removida leva os botões', await ev(`document.querySelector('#n2 .x-middot-group').remove();await new Promise(r=>setTimeout(r,150));return document.querySelectorAll('#n2 .xidg').length`), 0);
  ok('500 posts de uma vez (ms)', await ev(`const d=document.createElement('div');d.innerHTML=Array(500).fill(${JSON.stringify(post('esa', 'm'))}).join('');hydrate(d);const t=performance.now();document.querySelector('main').append(d);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));const q=performance.now()-t;const n=d.querySelectorAll('.xidg').length;d.remove();return n===500&&q<900||[n,q]`));

  await go('/tarde'); ok('espera o X terminar de montar', await ev(`const a=document.querySelectorAll('.xidg').length;return a`), 0); ok('e então aparece', await until(`document.querySelectorAll('.xidg').length===1`)); ok('tarde: ID', await press('#p1', 'id'), '11348282');
  await go('/antigo'); ok('X antigo: botões', await until(`document.querySelectorAll('.xidg').length===2`)); ok('X antigo: post', await press('#v1', 'id'), '11348282'); ok('X antigo: perfil', await press('#un', 'link'), 'https://x.com/i/user/11348282');

  // troca de @, nome e foto
  const pop = await attach(`chrome-extension://${extId}/popup.html`); await until('document.body.dataset.ready', pop); await ev('await chrome.storage.local.set({people:{}})', pop);
  await go('/antes'); await press('#p3', 'id'); await press('#p1', 'id'); await W(500);
  const people = () => ev('return (await chrome.storage.local.get("people")).people', pop), set = o => ev(`await chrome.storage.local.set(${JSON.stringify(o)})`, pop), rows = () => ev(`return [...document.querySelectorAll('#list .row')].map(r=>r.querySelector('b').textContent+' '+r.querySelector('.sub').textContent)`, pop);
  { const p = await people(); ok('conta salva com foto e data', [p['25010012'].at, p['25010012'].name, /^data:image\/png/.test(p['25010012'].pic), p['25010012'].log], ['esa', 'Nome esa', true, []]); }
  await ev(`send({t:'track',u:S.people['11348282'],track:['at']})`, pop); await W(200);
  await go('/depois'); await W(700);
  { const e = (await people())['25010012'], a = (await people())['11348282']; ok('mudança: @, nome e foto antigos ficam', [e.at, e.name, e.log.map(l => [l.k, l.k === 'img' ? /^data:image/.test(l.from) : l.from, l.to])], ['ESA_nova', 'Nome novo', [['at', 'esa', 'ESA_nova'], ['name', 'Nome esa', 'Nome novo'], ['img', true, '']]]);
    ok('só guarda o que foi escolhido na conta', [a.name, a.log], ['NASA de novo', []]); }
  ok('aviso no ícone conta contas, não campos', await ev('return chrome.action.getBadgeText({})', pop), '1');
  ok('etiqueta "antes @esa" no X', (await inside()).map(x => x.text), ['antes @esa']);
  ok('página do X não lê a etiqueta', await ev(`const t=document.querySelector('.xidg-tag');return [t.shadowRoot,document.body.innerText.includes('antes @')]`), [null, false]);
  await go('/depois'); await W(400); ok('não repete a mudança', (await people())['25010012'].log.length, 3);
  // nota pela página
  ok('etiqueta abre a nota', await tap('antes @esa')); await W(150); for (const c of 'loja') await key(c, c.toUpperCase().charCodeAt(0)); ok('salvar nota', await tap('Salvar')); await W(300);
  ok('nota guardada e visível', [(await people())['25010012'].note, (await inside()).map(x => x.text)], ['loja', ['antes @esa', 'loja']]);

  // janela da extensão
  ok('lista: mostra a mudança', await rows(), ['@NASA 11348282', '@ESA_nova antes @esa']);
  ok('textos traduzidos', await ev(`return [...document.querySelectorAll('[data-i]')].filter(e=>!e.textContent.trim()).map(e=>e.dataset.i)`, pop), []);
  ok('busca na lista por @ antigo e por nota', await ev(`const f=v=>{q.value=v;q.oninput();return document.querySelectorAll('#list .row').length};const r=[f('@esa'),f('loja'),f('zzz'),f('')];return r`, pop), [1, 1, 0, 2]);
  await ev(`document.querySelector('#list .row[data-id="25010012"] .who').click()`, pop);
  ok('conta: histórico, nota e escolhas', await ev(`return [accT.textContent,[...document.querySelectorAll('#log .log')].length,note.value,$$('[data-one]').map(b=>b.getAttribute('aria-checked'))]`, pop), ['@ESA_nova', 3, 'loja', ['true', 'true', 'true']]);
  await ev(`document.querySelector('[data-one=img]').click();document.querySelector('#pin').click();note.value='fornecedor';note.oninput()`, pop); await W(900);
  { const e = (await people())['25010012']; ok('escolha, favorito e nota salvos', [e.track, e.pin, e.note], [['at', 'name'], true, 'fornecedor']); }
  await ev(`document.querySelector('#acc [data-go]').click()`, pop); ok('favorito primeiro', (await rows())[0].startsWith('@ESA_nova'));
  ok('desligar em posts', await ev(`document.querySelector('[data-s=off][data-k=post]').click();await new Promise(r=>setTimeout(r,200));return (await chrome.storage.local.get('off')).off`, pop), ['post']); await go('/NASA');
  ok('some só nos posts', await ev(`return ['#p1','#perfil','#c1'].map(s=>getComputedStyle(document.querySelector(s+' .xidg')).display==='none')`), [true, false, false]);
  ok('religar', await ev(`document.querySelector('[data-s=off][data-k=post]').click();await new Promise(r=>setTimeout(r,200));return (await chrome.storage.local.get('off')).off`, pop), []);
  await ev(`document.querySelector('[data-f=at]').click()`, pop); await W(200); ok('copiar como @ + ID', await press('#p1', 'id'), '@NASA 11348282'); await set({ fmt: 'id' }); await W(100);
  ok('conta da página', await ev(`const t=(await chrome.tabs.query({url:'https://x.com/*'}))[0];const u=await chrome.tabs.sendMessage(t.id,'who');return [u.id,u.at,u.name]`, pop), ['11348282', 'NASA', 'Nome NASA']);
  ok('busca entende ID, @, link', await ev(`return ['11348282','@NASA','NASA','https://x.com/NASA/status/1','x.com/i/user/55','a b','@nomegrandedemaisaqui',''].map(target)`, pop), ['https://x.com/i/user/11348282', 'https://x.com/NASA', 'https://x.com/NASA', 'https://x.com/NASA', 'https://x.com/i/user/55', null, null, null]);
  ok('40 gravações ao mesmo tempo, nenhuma perdida', await ev(`await Promise.all(Array.from({length:40},(_x,i)=>send({t:'copied',u:{id:String(9000+i),at:'c'+i,name:'=SOMA(1)',img:''}})));return Object.keys((await chrome.storage.local.get('people')).people).length`, pop), 42);
  // backup
  ok('planilha sem fórmula e com ID inteiro', await ev(`const l=sheet().split('\\r\\n');return [l.length,l.some(x=>x.includes('"=SOMA')),l.some(x=>x.includes('"\\'=SOMA(1)"')),l.some(x=>x.includes('"=""25010012"""'))]`, pop), [43, false, true, true]);
  ok('exportar, apagar tudo e importar volta igual', await ev(`const b=backup(),a=JSON.stringify(Object.entries(S.people).sort());await chrome.storage.local.set({people:{},cut:['photos']});const n=await load(b);await new Promise(r=>setTimeout(r,200));const s=await chrome.storage.local.get(['people','cut']);const sorted=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);return [n,sorted(Object.fromEntries(Object.entries(s.people)))===sorted(Object.fromEntries(JSON.parse(a))),s.cut]`, pop), [42, true, []]);
  ok('arquivo errado é recusado', await ev(`return [await load('oi'),await load('{"people":[]}'),await load(JSON.stringify({format:'x-id-grabber-accounts',people:[{id:'<b>',at:'x'},{id:'7',at:'ok',img:'https://mal.example/a.png',note:5,log:[{k:'img',from:'javascript:1',when:1}]}]}))]`, pop), [-1, -1, 1]);
  { const o = (await people())['7']; ok('conta importada é limpa', [o.img, o.note, o.log[0].from], ['', '5', '']); }
  ok('limpar mantém favoritos, notas e mudanças', await ev(`document.querySelector('#clear').click();await new Promise(r=>setTimeout(r,250));return Object.keys((await chrome.storage.local.get('people')).people)`, pop), ['7', '25010012']);
  ok('evento forjado pela página é recusado', (await ev(`dispatchEvent(new CustomEvent('xidg:copy',{detail:JSON.stringify({id:'<img src=x>',at:'x y',name:'a'})}));dispatchEvent(new CustomEvent('xidg:copy',{detail:'{'}));dispatchEvent(new CustomEvent('xidg:save',{detail:'{"post":1}'}));dispatchEvent(new CustomEvent('xidg:note',{detail:'null'}));await new Promise(r=>setTimeout(r,150));return 1`), Object.keys(await people()).length), 2);
  ok('remover conta pede confirmação', await ev(`showAcc(S.people['7']);$('#drop').click();const a=!!S.people['7'];$('#drop').click();await new Promise(r=>setTimeout(r,250));return [a,!!S.people['7'],$('#home').hidden]`, pop), [true, false, false]);
  await ev(`await chrome.storage.local.set({people:{},recent:[{id:'11348282',at:'NASA',name:'NASA',img:''}]});await send({t:'read'})`, pop); ok('lista da versão 2.0 é aproveitada', Object.keys(await people()), ['11348282']);
} catch (e) { stop(e); }
await end();
