/* Vizor Hub: telas, banco de dados e integrações do artefato. Regras de negócio ficam em core.js. */
(function () {
  'use strict';
  const C = window.VizorCore;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  /* o que o banco devolve é somente leitura (congelado): toda leitura vira uma cópia nossa, que a tela pode alterar */
  const dados = d => { const x = d.data(); return x == null ? x : clone(x); };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const S = {
    clientes: [], acoes: {}, config: {}, crm: [], alertas: [], auditoria: [], minhaAud: [], acessos: [], acessoProprio: null,
    loaded: {}, erro: '', pend: 0, saveErr: '',
    me: { id: null, name: '' }, isOwner: false, perm: C.permissoes(null, false),
    rt: { db: null, user: null, sample: null, downloads: null },
    ui: { rota: 'meudia', clienteId: null, ym: C.hoje().slice(0, 7), filtro: 'todos', busca: '', modal: null, mais: false, apps: false, mod: null, chat: [], chatBusy: false, ia: {}, todas: {}, tests: null, importPrev: null, aba: 'pessoas', cliTab: 'resumo', cliTabDe: null, indPer: 'semana', indOff: 0, ab: {}, estEd: null }
  };

  const ICONS = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    moon: '<path d="M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 5.2a3.5 3.5 0 010 5.6M18 14.3c2 .7 3.5 2.5 3.5 5.7"/>',
    funnel: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    bell: '<path d="M6 17V11a6 6 0 1112 0v6l2 2H4l2-2zM10 21h4"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 118 0v3"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 01-12 0V8zM12 18v4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    grid: '<circle cx="5" cy="5" r="1.7"/><circle cx="12" cy="5" r="1.7"/><circle cx="19" cy="5" r="1.7"/><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/><circle cx="5" cy="19" r="1.7"/><circle cx="12" cy="19" r="1.7"/><circle cx="19" cy="19" r="1.7"/>',
    clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 14l2 2 4-4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
    back: '<path d="M15 5l-7 7 7 7"/>'
  };
  const MODI = { operacao: 'clip', crm: 'funnel', financeiro: 'wallet', admin: 'shield' };
  const icon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg>';
  const NAV = [
    { k: 'meudia', h: 'meu-dia', n: 'Meu dia', s: 'Meu dia', i: 'sun' }, { k: 'clientes', h: 'clientes', n: 'Clientes', s: 'Clientes', i: 'users' },
    { k: 'alertas', h: 'alertas', n: 'Alertas', s: 'Alertas', i: 'bell' }, { k: 'ia', h: 'assistente', n: 'Assistente', s: 'Assistente', i: 'spark' },
    { k: 'funil', h: 'funil', n: 'Funil comercial', s: 'Funil', i: 'funnel' }, { k: 'prospeccao', h: 'prospeccao', n: 'Prospecção', s: 'Prospecção', i: 'target' }, { k: 'indicadores', h: 'indicadores', n: 'Indicadores', s: 'Números', i: 'chart' },
    { k: 'financeiro', h: 'financeiro', n: 'Previsão do mês', s: 'Previsão', i: 'wallet' },
    { k: 'equipe', h: 'equipe', n: 'Equipe e acessos', s: 'Equipe', i: 'lock' }, { k: 'integracoes', h: 'integracoes', n: 'Integrações', s: 'Integrações', i: 'plug' },
    { k: 'sistema', h: 'sistema', n: 'Sistema', s: 'Sistema', i: 'gear' }
  ];

  /* ---------- utilidades ---------- */
  const equipe = () => (S.config.equipe && Array.isArray(S.config.equipe.nomes) && S.config.equipe.nomes.length ? S.config.equipe.nomes : ['Kaique']);
  const contatos = () => S.config.contatos || {};
  const contatoDe = p => contatos()[p] || {};
  const vis = () => C.clientesVisiveis(S.clientes, S.perm);
  const cliente = id => S.clientes.find(c => c.id === id);
  const nomeCli = c => c ? c.nome : '';
  const chipNivel = n => '<span class="chip ' + (n === 'crit' ? 'crit' : n === 'warn' ? 'warn' : 'ok') + '">' + (n === 'crit' ? 'Atrasado' : n === 'warn' ? 'Atenção' : 'Em dia') + '</span>';
  const kpi = (l, v, s, hot) => '<div class="kpi' + (hot ? ' hot' : '') + '"><div class="l">' + esc(l) + '</div><div class="v">' + esc(v) + '</div><div class="s">' + esc(s) + '</div></div>';
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const papelNome = k => (C.PAPEIS[k] || {}).nome || 'Sem papel';
  let toastT = 0;
  function toast(m, acao) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; if (acao) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-acao'; b.textContent = acao.t; b.addEventListener('click', () => { t.hidden = true; clearTimeout(toastT); acao.f(); }); t.appendChild(b); } t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, acao ? 7000 : 4200); }
  function copiar(texto, msg) {
    const ok = () => toast(msg || 'Copiado.');
    const fb = () => { S.ui.modal = { tipo: 'copia', texto }; agenda(); };
    try { navigator.clipboard.writeText(texto).then(ok, fb); } catch (e) { fb(); }
  }

  /* ---------- gravação ---------- */
  const wq = {};
  function statusChange() {
    const el = $('#save'); if (!el) return;
    el.classList.toggle('err', !!S.saveErr);
    el.textContent = S.saveErr ? 'Erro ao salvar' : S.pend > 0 ? 'Salvando...' : 'Salvo';
    el.title = S.saveErr || '';
  }
  /* documentos com gravação em andamento (e por 2 s depois): nesse tempo a cópia da tela vale mais que o eco do banco,
     senão uma marcação recém-feita "volta" por um instante e o próximo toque desfaz o que a pessoa queria manter */
  const pp = {}, pt = {};
  const ocupado = path => pp[path] > 0 || (!!pt[path] && Date.now() - pt[path] < 2000);
  const TEMPO_GRAVA = (window.__TEST && window.__TEST.writeTimeout) || 20000;
  const comTempo = p => new Promise((ok, no) => { const t = setTimeout(() => no(Object.assign(new Error('a gravação demorou demais'), { code: 'timeout' })), TEMPO_GRAVA); Promise.resolve(p).then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
  /* Uma gravação que falha ou trava não pode prender o documento para sempre: tenta de novo uma vez (cura = segunda tentativa
     diferente, se houver), e se mesmo assim falhar a tela volta ao que está salvo de verdade (resincroniza), em vez de mostrar
     uma marcação que nunca foi gravada. */
  function grava(path, fn, cura, volta) {
    if (!S.rt.db) return Promise.resolve();
    S.pend++; pp[path] = (pp[path] || 0) + 1; statusChange();
    wq[path] = (wq[path] || Promise.resolve()).then(async () => {
      try { await comTempo(fn()); }
      catch (e1) { await wait(TEMPO_GRAVA > 5000 ? 1200 : 120); await comTempo(cura ? cura(e1) : fn()); }
    }).then(() => { S.saveErr = ''; }).catch(async e => {
      S.saveErr = (e && e.message) || 'não foi possível salvar';
      toast('Não consegui salvar a última alteração. ' + (e && e.code === 'invalid_argument' ? 'Seu acesso não permite esta ação.' : 'Verifique a conexão e tente de novo.'));
      try { if (volta) await comTempo(volta()); } catch (x) { /* a tela segue com o que tem */ }
      agenda();
    }).then(() => { S.pend--; pp[path]--; pt[path] = Date.now(); statusChange(); });
    return wq[path];
  }
  const setDoc = (col, id, obj) => grava(col + '/' + id, () => S.rt.db.collection(col).doc(id).set(clone(obj)), null, () => resincroniza(col, id));
  /* update de um mês: se o documento não existir no banco (ou o update falhar), regrava o documento inteiro que está na tela */
  const updDoc = (col, id, patch) => grava(col + '/' + id, () => S.rt.db.collection(col).doc(id).update(clone(patch)),
    col === 'acoes' ? () => { const loc = S.acoes[id]; return loc ? S.rt.db.collection(col).doc(id).set(clone(loc)) : S.rt.db.collection(col).doc(id).update(clone(patch)); } : null,
    () => resincroniza(col, id));
  const delDoc = (col, id) => grava(col + '/' + id, () => S.rt.db.collection(col).doc(id).delete());
  /* traz do banco a versão verdadeira do documento (usado depois de uma gravação que não deu certo) */
  async function resincroniza(col, id) {
    const sd = await S.rt.db.collection(col).doc(id).get(), alvo = col === 'acoes' ? S.acoes : null;
    if (col === 'acoes') { if (sd && sd.exists) alvo[id] = dados(sd); else delete alvo[id]; }
    else if (col === 'clientes') { const i = S.clientes.findIndex(x => x.id === id); if (sd && sd.exists) { const n = Object.assign({ id }, dados(sd)); if (i >= 0) S.clientes[i] = n; else S.clientes.push(n); } else if (i >= 0) S.clientes.splice(i, 1); }
  }
  function deepMerge(t, s) { Object.keys(s).forEach(k => { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && t[k] && typeof t[k] === 'object' && !Array.isArray(t[k])) deepMerge(t[k], s[k]); else t[k] = clone(s[k]); }); return t; }
  /* auditoria: cada pessoa grava só o próprio documento (auditoria/<id>) com as últimas 80 ações; só o Diretor lê todos */
  function audita(acao, det) {
    if (!S.rt.db || !S.me.id) return;
    S.minhaAud.unshift({ em: Date.now(), por: S.me.id, pessoa: S.perm.pessoa || '', papel: S.perm.papel || '', acao, det: String(det || '').slice(0, 300) });
    if (S.minhaAud.length > 80) S.minhaAud.length = 80;
    setDoc('auditoria', S.me.id, { por: S.me.id, ev: S.minhaAud });
  }
  /* mês: atualiza só os campos que mudaram (evita sobrescrever o trabalho de outra pessoa) */
  function gravaMes(cid, ym, patch) {
    const id = cid + '_' + ym;
    if (S.acoes[id]) { if (Object.isFrozen(S.acoes[id])) S.acoes[id] = clone(S.acoes[id]); deepMerge(S.acoes[id], patch); updDoc('acoes', id, patch); }
    else { const base = C.novoMes(); deepMerge(base, patch); S.acoes[id] = base; setDoc('acoes', id, base); }
    agenda();
  }
  function gravaCliente(c, patch) {
    const i = S.clientes.findIndex(x => x.id === c.id);
    if (i >= 0) Object.assign(S.clientes[i], patch);
    updDoc('clientes', c.id, patch); agenda();
  }

  /* ---------- itens e marcações ---------- */
  function itemInfo(c, ym, k) {
    if (k.startsWith('pj:')) { const it = C.itensProjetos(S, c).find(i => i.k === k); return { k, resp: it ? it.resp : '' }; }
    if (k.startsWith('ct:')) { const x = C.mesDoc(S, c.id, ym).conteudos[+k.slice(3)] || {}; return { k, resp: x.resp || C.cfg(c).resp.social || '' }; }
    const it = C.itens(S, c, ym).find(i => i.k === k); return { k, resp: it ? it.resp : '' };
  }
  function marcar(cid, ym, k, v) {
    const c = cliente(cid); if (!c) return;
    if (!C.podeMarcar(S.perm, c, itemInfo(c, ym, k))) { toast('Seu acesso não permite marcar este item.'); agenda(); return; }
    if (k.startsWith('pj:')) { const pa = k.split(':'); return editaProjeto(cid, pa[1], pa[2], 'feito', v); }
    const d = C.mesDoc(S, cid, ym); C.aplicaFeito(d, k, v);
    let patch;
    if (k.startsWith('o:')) patch = { otim: { [k.slice(2)]: v } };
    else if (k.startsWith('rs:')) patch = { relSem: { [k.slice(3)]: v } };
    else if (k === 'rm') patch = { relMes: v };
    else if (k === 'ru') patch = { reuniao: { feito: v } };
    else if (k === 'sz') patch = { sazonal: { feito: v } };
    else if (k.startsWith('x:')) patch = { extras: d.extras };
    else if (k.startsWith('ct:')) patch = { conteudos: d.conteudos };
    else if (k.startsWith('ou:')) patch = { outrosAcoes: d.outrosAcoes };
    else return;
    gravaMes(cid, ym, patch);
  }
  function editaConteudo(cid, ym, i, campo, valor) {
    const c = cliente(cid); if (!c) return;
    if (!C.podeMarcar(S.perm, c, { k: 'ct:' + i, resp: (C.mesDoc(S, cid, ym).conteudos[i] || {}).resp || C.cfg(c).resp.social })) { toast('Seu acesso não permite editar este conteúdo.'); agenda(); return; }
    if (campo === 'resp' && !S.perm.editarCliente) return;
    const d = C.mesDoc(S, cid, ym), x = d.conteudos[i]; if (!x) return;
    if (['r', 'a', 'g'].includes(campo)) C.aplicaEtapa(x, campo, !!valor); else x[campo] = valor;
    gravaMes(cid, ym, { conteudos: d.conteudos });
  }
  function gravaProjetos(c, ps) { gravaCliente(c, { projetos: ps }); }
  function editaProjeto(cid, pid, aid, campo, valor) {
    const c = cliente(cid); if (!c) return;
    const ps = JSON.parse(JSON.stringify(C.projetosDe(c))), p = ps.find(x => x.id === pid), a = p && (p.acoes || []).find(x => x.id === aid); if (!a) return;
    const resp = a.resp || p.resp || C.cfg(c).resp.gestao || '';
    if (!C.podeMarcar(S.perm, c, { k: 'pj:' + pid + ':' + aid, resp })) { toast('Seu acesso não permite editar esta ação.'); agenda(); return; }
    if (campo !== 'feito' && !S.perm.editarCliente) { agenda(); return; }
    a[campo] = campo === 'feito' ? !!valor : valor; gravaProjetos(c, ps);
  }
  function editaOutros(cid, ym, i, campo, valor) {
    const c = cliente(cid); if (!c) return;
    const d = C.mesDoc(S, cid, ym), x = d.outrosAcoes[i]; if (!x) return;
    const resp = x.resp || C.cfg(c).resp.outros || C.cfg(c).resp.gestao || '';
    if (!C.podeMarcar(S.perm, c, { k: 'ou:' + i, resp })) { toast('Seu acesso não permite editar esta ação.'); agenda(); return; }
    if (campo === 'resp' && !S.perm.editarCliente) return;
    if (campo === 'feito') x.feito = !!valor; else x[campo] = valor;
    gravaMes(cid, ym, { outrosAcoes: d.outrosAcoes });
  }
  function setPrazo(cid, ym, k, prazo) {
    if (!S.perm.editarCliente) return;
    const d = C.mesDoc(S, cid, ym);
    if (k === 'ru') return gravaMes(cid, ym, { reuniao: { prazo } });
    if (k === 'sz') return gravaMes(cid, ym, { sazonal: { prazo } });
    if (k.startsWith('x:')) { d.extras[+k.slice(2)].prazo = prazo; return gravaMes(cid, ym, { extras: d.extras }); }
    const ed = Object.assign({}, d.ed[k], { prazo }); gravaMes(cid, ym, { ed: { [k]: ed } });
  }

  /* ---------- rotas ---------- */
  function parseHash() {
    const h = (location.hash || '').replace(/^#/, '');
    if (h === 'hub') return { rota: 'hub', clienteId: null };
    if (h.startsWith('cliente-')) return { rota: 'clientes', clienteId: h.slice(8) };
    const n = NAV.find(x => x.h === h); return { rota: n ? n.k : null, clienteId: null };
  }
  /* quem só tem um aplicativo entra direto nele; quem tem vários começa pelo Hub */
  function rotaInicial() { const ms = C.modulosVisiveis(S.perm); return ms.length === 1 ? C.itensVisiveis(S.perm, ms[0])[0] : 'hub'; }
  function aplicaRota() {
    const r = parseHash(); S.ui.rota = r.rota; S.ui.clienteId = r.clienteId;
    if (!S.ui.clienteId) S.ui.cliTabDe = null;
    if (!S.perm.ativo) return;
    if (!S.ui.rota || (S.ui.rota !== 'hub' && !C.podeSecao(S.perm, S.ui.rota))) { S.ui.rota = rotaInicial(); S.ui.clienteId = null; }
    const ms = C.modulosVisiveis(S.perm), dona = C.modulosDaRota(S.ui.rota).filter(id => ms.some(m => m.id === id));
    if (dona.length === 1) S.ui.mod = dona[0]; else if (dona.length > 1 && !dona.includes(S.ui.mod)) S.ui.mod = dona[0];
  }
  function go(rota, id) {
    const n = NAV.find(x => x.k === rota); S.ui.mais = false; S.ui.apps = false;
    const h = rota === 'hub' ? 'hub' : id ? 'cliente-' + id : (n ? n.h : 'hub');
    if (location.hash === '#' + h) { aplicaRota(); agenda(); } else location.hash = h;
    window.scrollTo(0, 0);
  }
  function abreModulo(id) {
    const m = C.moduloPorId(id), it = m && C.itensVisiveis(S.perm, m)[0]; if (!it) return;
    S.ui.mod = id; go(it);
  }
  function irParaInicio() { const r = rotaInicial(); if (r === 'hub') go('hub'); else go(r); }

  /* ---------- desenho ---------- */
  let timer = 0, pend = false;
  /* tema claro/escuro: a escolha fica guardada neste aparelho; sem escolha, segue o do celular ou do computador */
  const TEMA_KEY = 'vizor-tema';
  function temaSalvo() { try { const t = localStorage.getItem(TEMA_KEY); return t === 'dark' || t === 'light' ? t : ''; } catch (e) { return ''; } }
  const sistemaEscuro = () => !!(typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  const temaAtual = () => S.ui.tema || temaSalvo() || (sistemaEscuro() ? 'dark' : 'light');
  function aplicaTema(t) { if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t); }
  function trocaTema() {
    const novo = temaAtual() === 'dark' ? 'light' : 'dark';
    S.ui.tema = novo; try { localStorage.setItem(TEMA_KEY, novo); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
    aplicaTema(novo); agenda();
  }
  aplicaTema(temaSalvo());
  function agenda() { clearTimeout(timer); timer = setTimeout(render, 20); }
  /* enquanto o dedo ou o mouse está pressionado a tela não é redesenhada: se um campo acabou de perder o foco e salvou,
     o redesenho trocava o botão sob o dedo e o toque se perdia */
  let downAt = 0;
  const soltou = () => { downAt = 0; setTimeout(() => { if (pend) render(); }, 90); };
  document.addEventListener('pointerdown', () => { downAt = Date.now(); }, true);
  document.addEventListener('pointerup', soltou, true); document.addEventListener('pointercancel', soltou, true);
  function render() {
    const a = document.activeElement;
    if (downAt && Date.now() - downAt < 800) { pend = true; return; }
    if (S.ui.modal && (S.ui.modal.tipo === 'lead' || S.ui.modal.tipo === 'lead-novo' || S.ui.modal.tipo === 'cliente-novo') && $('.veil')) { pend = true; return; }
    if (a && a !== document.body && a.matches && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select') && $('#app').contains(a)) { pend = true; return; }
    pend = false; draw();
  }
  document.addEventListener('focusout', () => { setTimeout(() => { if (pend) render(); }, 60); });
  /* redesenha mantendo o foco e o cursor do campo (busca, chat) */
  function redraw() {
    const a = document.activeElement, id = a && a.id, pos = a && a.selectionStart;
    draw();
    if (id) { const n = document.getElementById(id); if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) { } } }
  }
  /* rascunhos: o que a pessoa digitou e ainda não salvou sobrevive a um redesenho */
  function capturaRascunho() {
    const m = {};
    $$('#app [id]').forEach(el => {
      if (el.id === 'save' || el.id === 'view' || el.id === 'chat') return;
      if (el.tagName === 'INPUT' && el.type === 'checkbox') { if (el.checked !== el.defaultChecked) m[el.id] = { c: el.checked }; }
      else if (el.tagName === 'INPUT' && ['text', 'date', 'number', 'tel', 'email'].includes(el.type)) { if (el.value !== el.defaultValue) m[el.id] = { v: el.value }; }
      else if (el.tagName === 'TEXTAREA') { if (el.value !== el.defaultValue) m[el.id] = { v: el.value }; }
      else if (el.tagName === 'SELECT') { const d = Array.from(el.options).findIndex(o => o.defaultSelected); if (el.selectedIndex !== (d < 0 ? 0 : d)) m[el.id] = { v: el.value }; }
    });
    return m;
  }
  function restauraRascunho(m) {
    Object.keys(m).forEach(id => { const el = document.getElementById(id); if (!el) return; if ('c' in m[id]) el.checked = m[id].c; else el.value = m[id].v; });
  }

  function draw() {
    const root = $('#app'), y = window.scrollY, rasc = capturaRascunho();
    if (!S.rt.db) { root.innerHTML = '<div class="empty" style="padding-top:22vh"><h2>Não consegui abrir o banco de dados</h2><p class="hint">Entre com sua conta Claude e abra este link de novo. Se o erro continuar, avise o Kaique.</p></div>'; return; }
    if ((!S.loaded.config && !S.loaded.clientes) || (!S.isOwner && S.me.id && !S.loaded.acessoProprio)) { root.innerHTML = '<div class="empty" style="padding-top:30vh">Carregando o Vizor Hub...</div>'; return; }
    recalcPerm(); aplicaRota();
    let corpo;
    if (!S.perm.ativo) corpo = viewSemAcesso();
    else {
      const f = { hub: viewHub, meudia: viewMeuDia, clientes: S.ui.clienteId ? viewCliente : viewClientes, funil: viewFunil, prospeccao: viewProspeccao, indicadores: viewIndicadores, financeiro: viewFinanceiro, alertas: viewAlertas, ia: viewIA, equipe: viewEquipe, integracoes: viewIntegracoes, sistema: viewSistema }[S.ui.rota];
      corpo = f();
      if (S.perm.crm && ['funil', 'prospeccao', 'indicadores'].includes(S.ui.rota)) corpo += '<button class="fab" data-act="reg">+ Registrar</button>';
    }
    root.innerHTML = shell(corpo) + viewModal();
    restauraRascunho(rasc); statusChange(); resolveNomes();
    window.scrollTo(0, y);
  }
  function shell(corpo) {
    const ms = C.modulosVisiveis(S.perm), multi = ms.length > 1, hub = S.ui.rota === 'hub', mod = hub ? null : C.moduloPorId(S.ui.mod);
    const itens = mod ? C.itensVisiveis(S.perm, mod).map(k => NAV.find(n => n.k === k)) : [];
    const on = k => S.ui.rota === k ? 'on' : '';
    const nome = S.perm.pessoa || S.me.name || 'Você';
    const top = '<header class="top"><button class="brand" data-act="hub" aria-label="Início do Vizor Hub"><span class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M4 5l8 14 8-14" stroke="#F26A21" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="bt">Vizor Hub</span></button>' +
      (mod ? '<span class="crumb"><span class="sep" aria-hidden="true">&rsaquo;</span><b>' + esc(mod.nome) + '</b></span>' : '') +
      (multi && mod ? '<button class="appsbtn' + (S.ui.apps ? ' on' : '') + '" data-act="apps" aria-label="Trocar de aplicativo" aria-expanded="' + (S.ui.apps ? 'true' : 'false') + '">' + icon('grid') + '<span>Apps</span></button>' : '') +
      '<span class="sp"></span><button class="tema" data-act="tema" aria-label="' + (temaAtual() === 'dark' ? 'Usar tema claro' : 'Usar tema escuro') + '" title="' + (temaAtual() === 'dark' ? 'Tema claro' : 'Tema escuro') + '">' + icon(temaAtual() === 'dark' ? 'sun' : 'moon') + '</button><span class="who"><b>' + esc(nome) + '</b><span class="chip acc">' + esc(S.perm.ativo ? papelNome(S.perm.papel) : 'Sem acesso') + '</span></span><span class="save" id="save" role="status"></span></header>';
    const menuApps = S.ui.apps && multi ? '<div class="appsmenu" role="menu">' + ms.map(m => '<button role="menuitem" data-act="modulo" data-m="' + m.id + '" class="m-' + m.id + (mod && mod.id === m.id ? ' on' : '') + '"><span class="ti">' + icon(MODI[m.id]) + '</span><span><b>' + esc(m.nome) + '</b><i>' + esc(m.sub) + '</i></span></button>').join('') + '<button role="menuitem" data-act="hub" class="todos"><span class="ti">' + icon('grid') + '</span><span><b>Tela inicial</b><i>Todos os aplicativos</i></span></button></div>' : '';
    if (!mod || !itens.length) return '<div class="shell hub">' + top + '<main id="view">' + corpo + '</main></div>' + menuApps;
    const side = '<nav class="side" aria-label="Menu de ' + esc(mod.nome) + '">' + (multi ? '<a class="back" href="#hub" data-act="hub">' + icon('back') + '<span>Todos os aplicativos</span></a>' : '') + '<div class="modt"><span class="ti">' + icon(MODI[mod.id]) + '</span><span>' + esc(mod.nome) + '<i>' + esc(mod.sub) + '</i></span></div>' +
      itens.map(n => '<button data-act="go" data-r="' + n.k + '" class="' + on(n.k) + '">' + icon(n.i) + '<span>' + esc(n.n) + '</span></button>').join('') + '</nav>';
    const bar = itens.length > 1 ? '<nav class="bar" aria-label="Menu de ' + esc(mod.nome) + '">' + itens.map(n => '<button data-act="go" data-r="' + n.k + '" class="' + on(n.k) + '">' + icon(n.i) + '<span>' + esc(n.s || n.n) + '</span></button>').join('') + '</nav>' : '';
    return '<div class="shell m-' + mod.id + (bar ? '' : ' nobar') + '">' + top + side + '<main id="view">' + corpo + '</main></div>' + bar + menuApps;
  }
  function recalcPerm() { S.perm = C.permissoes(S.isOwner ? { pessoa: 'Kaique' } : S.acessoProprio, S.isOwner); }

  /* ---------- Sem acesso ---------- */
  function viewSemAcesso() {
    const motivo = S.perm.motivo === 'expirado' ? 'Seu acesso expirou.' : S.perm.motivo === 'desativado' ? 'Seu acesso foi desativado.' : 'Você ainda não tem acesso aos dados da Vizor.';
    return '<div class="card" style="max-width:560px;margin:8vh auto 0"><h2>' + esc(motivo) + '</h2><p>Envie o código abaixo para o Kaique. Ele libera seu acesso em Administração, Equipe e acessos, e esta tela passa a mostrar seus aplicativos.</p>' +
      '<div class="pre" id="meu-codigo">' + esc(S.me.id || 'Não consegui identificar sua conta. Entre com sua conta cadastrada no Vizor Hub.') + '</div>' +
      (S.me.id ? '<p><button class="btn pri" data-act="copiar-codigo">Copiar meu código</button></p>' : '') +
      '<p class="hint">Este código identifica você dentro do sistema. Ele não dá acesso a nada por si só.</p></div>';
  }

  /* ---------- Hub (tela inicial) ---------- */
  function statusModulo(m) {
    const v = vis(), out = [];
    if (m.id === 'operacao') {
      const t = S.perm.pessoa ? C.tarefas(S, S.perm.pessoa, v) : { atrasadas: [], hoje: [], proximas: [] };
      out.push({ t: t.hoje.length + ' para hoje', k: '' });
      if (S.perm.editarCliente) { const crit = C.alertasLista(S, v).filter(a => a.n === 'crit').length; if (crit) out.push({ t: crit + (crit > 1 ? ' alertas urgentes' : ' alerta urgente'), k: 'crit' }); }
      else if (t.atrasadas.length) out.push({ t: t.atrasadas.length + (t.atrasadas.length > 1 ? ' atrasadas' : ' atrasada'), k: 'late' });
    } else if (m.id === 'crm') {
      const r = C.crmResumo(S.crm), fu = C.crmFollowups(S, S.crm);
      out.push({ t: r.abertos + (r.abertos === 1 ? ' lead em andamento' : ' leads em andamento'), k: '' });
      if (fu.length) out.push({ t: fu.length + ' esperando retorno', k: 'warn' });
      out.push({ t: r.clientes + (r.clientes === 1 ? ' cliente ativo' : ' clientes ativos'), k: '' });
      const rh = regHoje(); out.push({ t: rh ? rh + (rh === 1 ? ' registro hoje' : ' registros hoje') : 'Nada registrado hoje', k: rh ? '' : 'warn' });
    } else if (m.id === 'financeiro') {
      const f = C.fatPrevisao(S.crm, S.clientes);
      out.push(f.total ? { t: 'Previsão ' + brl(f.total), k: '' } : { t: 'Sem valores ainda', k: 'warn' });
      const pend = f.semValor.length + f.conferir.length; if (pend) out.push({ t: pend + (pend === 1 ? ' valor para conferir' : ' valores para conferir'), k: 'warn' });
    }
    else if (m.id === 'admin') out.push({ t: S.acessos.length ? S.acessos.length + (S.acessos.length === 1 ? ' pessoa convidada' : ' pessoas convidadas') : 'Só você tem acesso', k: '' });
    return out;
  }
  function viewHub() {
    const ms = C.modulosVisiveis(S.perm), hr = new Date().getHours(), dia = C.parse(C.hoje()).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    let h = '<div class="head"><div><h1>' + C.saudacao(hr) + ', ' + esc(S.perm.pessoa || S.me.name || 'time') + '</h1><div class="hint">' + esc(cap(dia)) + '. Escolha um aplicativo para abrir.</div></div></div>';
    h += '<section class="tiles" aria-label="Aplicativos do Hub">' + ms.map(m =>
      '<button class="tile m-' + m.id + (m.breve ? ' breve' : '') + '" data-act="modulo" data-m="' + m.id + '"><span class="ti">' + icon(MODI[m.id]) + '</span><span class="tn">' + esc(m.nome) + '</span><span class="ts">' + esc(m.sub) + '</span><span class="td">' + esc(m.desc) + '</span><span class="tc">' +
      statusModulo(m).map(x => '<span class="chip ' + x.k + '">' + esc(x.t) + '</span>').join('') + '</span></button>').join('') + '</section>';
    return h;
  }
  const pct1 = n => n > 0 && n < 1 ? '<1%' : (n >= 10 || n === 0 ? Math.round(n) : Math.round(n * 10) / 10).toString().replace('.', ',') + '%';
  function fatLinha(l, max) {
    return '<div class="qp" data-act="lead" data-id="' + esc(l.id) + '" tabindex="0" role="button" aria-label="Editar o valor de ' + esc(l.nome) + '"><div class="qp1"><b>' + esc(l.nome) + '</b><span>' + brl(l.valor) + '</span></div>' +
      '<div class="qp2"><div class="fbar"><i style="width:' + Math.max(2, Math.round(l.valor / max * 100)) + '%"></i></div><em>' + pct1(l.pct) + '</em></div></div>';
  }
  /* lista que mostra as primeiras linhas e recolhe o resto */
  function listaCurta(chave, itens, linha, max) {
    max = max || 5;
    return itens.slice(0, max).map(linha).join('') + (itens.length > max ? abBtn(chave, 'Ver os outros ' + (itens.length - max)) + (aberto(chave) ? itens.slice(max).map(linha).join('') : '') : '');
  }
  function viewFinanceiro() {
    const f = C.fatPrevisao(S.crm, S.clientes), mes = cap(f.mes);
    let h = '<div class="head"><div><h1>Previsão do mês</h1><div class="hint">' + esc(mes) + '. Soma do valor mensal de cada cliente ativo no CRM. Não é o que já entrou na conta.</div></div></div>';
    if (!f.ativos) {
      return h + '<section class="card"><h2>Ainda não há clientes ativos</h2><p class="hint">No CRM, abra um cliente e preencha o campo "Valor por mês". A previsão aparece aqui sozinha.</p></section>';
    }
    const pend = f.semValor.length + f.conferir.length;
    h += '<section class="card fat-hero"><div class="l">Previsão de faturamento</div><div class="v">' + brl(f.total) + '</div><div class="s">' + f.comValor + (f.comValor === 1 ? ' cliente com valor' : ' clientes com valor') + ' em ' + esc(f.mes) + '</div></section>';
    if (f.proprias.length) h += '<p class="hint fat-nota" style="margin:-4px 2px 12px">Contas próprias, fora da soma: ' + esc(f.proprias.map(c => c.nome).join(', ')) + '.</p>';
    if (pend) h += '<div class="reg-hoje zero"><span><b>' + pend + '</b> ' + (pend === 1 ? 'valor para conferir' : 'valores para conferir') + '. Está no fim desta página.</span></div>';
    h += '<section class="kpis">' +
      kpi('Ticket médio', brl(f.ticket), 'por cliente, por mês', false) +
      kpi('Três maiores', pct1(f.top3), (f.linhas.length ? f.linhas[0].nome + ' lidera com ' + pct1(f.top1) : 'da receita prevista'), false) +
      kpi('Em negociação', brl(f.pipeline.negociacao), f.pipeline.nNegociacao === 0 ? 'Nenhum lead em negociação' : f.pipeline.nNegociacao + (f.pipeline.nNegociacao === 1 ? ' lead' : ' leads') + ' em negociação, ainda fora da soma', false) +
      kpi('Vendas no mês', f.vendasMes.n, brl(f.vendasMes.valor) + ' por mês, registradas no CRM', false) + '</section>';
    const max = f.linhas.length ? f.linhas[0].valor : 1;
    h += '<section class="card"><h2>Quem paga quanto</h2><p class="hint">Toque em um cliente para editar o valor.</p>' + listaCurta('fat-todos', f.linhas, l => fatLinha(l, max), 8) + '</section>';
    h += '<section class="card"><h2>Por serviço</h2><p class="hint">Quantos dos ' + f.ativos + (f.ativos === 1 ? ' cliente ativo tem' : ' clientes ativos têm') + ' cada serviço. Quem tem mais de um aparece em todos.</p>' +
      (f.porServico.length ? f.porServico.map(k => '<div class="qp"><div class="qp1"><b>' + esc(k.nome) + '</b><span>' + k.n + (k.n === 1 ? ' cliente' : ' clientes') + '</span></div><div class="qp2"><div class="fbar"><i style="width:' + Math.max(2, Math.round(k.pct)) + '%"></i></div><em>' + pct1(k.pct) + '</em></div><div class="hint">' + esc(k.clientes.slice(0, 8).join(', ') + (k.clientes.length > 8 ? ' e mais ' + (k.clientes.length - 8) : '')) + '</div></div>').join('') : '<p class="hint">Nenhum serviço marcado ainda. Abra um cliente no CRM e marque os serviços.</p>') +
      (f.semServico.length ? '<p class="hint">' + f.semServico.length + (f.semServico.length === 1 ? ' cliente ainda sem serviço marcado' : ' clientes ainda sem serviço marcado') + '. Estão em Para conferir, no fim da página.</p>' : '') + '</section>';
    h += '<section class="card"><h2>Por pacote de serviços</h2>' + f.pacotes.map(k =>
      '<div class="qp"><div class="qp1"><b>' + esc(k.nome) + '</b><span>' + brl(k.valor) + '</span></div><div class="qp2"><div class="fbar"><i style="width:' + Math.max(2, Math.round(k.pct)) + '%"></i></div><em>' + pct1(k.pct) + '</em></div><div class="hint">' + k.n + (k.n === 1 ? ' cliente' : ' clientes') + '</div></div>').join('') + '</section>';
    if (pend || f.foraDaPrevisao.length || f.semServico.length || f.servExtras.length) {
      h += '<section class="card"><h2>Para conferir</h2>';
      if (f.conferir.length) h += '<p class="hint">Valores abaixo de R$ ' + C.VALOR_BAIXO + ' entram na soma. É o valor real ou ainda falta preencher?</p>' + listaCurta('fat-conf', f.conferir, l => '<div class="row wrap"><span class="tt"><b>' + esc(l.nome) + '</b> <span class="n">' + brl(l.valor) + '</span></span><button class="btn sm" data-act="lead" data-id="' + esc(l.id) + '">Editar valor</button></div>');
      if (f.semValor.length) h += '<p class="hint">Clientes ativos sem valor por mês. Não entram na previsão.</p>' + listaCurta('fat-sem', f.semValor, l => '<div class="row wrap"><span class="tt"><b>' + esc(l.nome) + '</b></span><button class="btn sm" data-act="lead" data-id="' + esc(l.id) + '">Informar valor</button></div>');
      if (f.semServico.length) h += '<p class="hint">Clientes ativos sem nenhum serviço da lista marcado. Não entram na análise por serviço.</p>' + listaCurta('fat-semsrv', f.semServico, l => '<div class="row wrap"><span class="tt"><b>' + esc(l.nome) + '</b></span><button class="btn sm" data-act="lead" data-id="' + esc(l.id) + '">Marcar serviços</button></div>');
      if (f.servExtras.length) h += '<p class="hint">Serviços escritos fora da lista. Se for um dos 12, marque na ficha do cliente.</p>' + listaCurta('fat-extra', f.servExtras, l => '<div class="row wrap"><span class="tt"><b>' + esc(l.nome) + '</b><span class="hint">' + esc(l.texto) + '</span></span><button class="btn sm" data-act="lead" data-id="' + esc(l.id) + '">Abrir</button></div>');
      if (f.foraDaPrevisao.length) h += '<p class="hint">Estão na Operação, mas não como cliente ativo no CRM, então não entram na soma: ' + esc(f.foraDaPrevisao.slice(0, 6).map(c => c.nome).join(', ') + (f.foraDaPrevisao.length > 6 ? ' e mais ' + (f.foraDaPrevisao.length - 6) : '')) + '.</p>';
      h += '</section>';
    }
    h += '<p class="hint fat-nota">Ainda não entram aqui: projetos pontuais (como site), quanto já foi pago ou está atrasado, custos e lucro. O recebido vem junto com a ligação com o Asaas, na versão da Hostinger.</p>';
    return h;
  }

  /* ---------- CRM: Prospecção ---------- */
  const ORIGENS = ['Porta a porta', 'Indicação', 'Instagram', 'Google', 'Evento', 'Outro'];
  function prosRow(f) {
    const x = S.crm.find(l => l.id === f.id); if (!x) return '';
    const base = x.ultimoToque || (x.criado ? C.iso(new Date(+x.criado)) : ''), dias = base ? -C.diff(base) : null;
    const sel = '<label class="inl">Retornar em <select data-chg="lead-prox" data-id="' + esc(x.id) + '" aria-label="Retorno de ' + esc(x.nome) + '"><option value="">' + (x.proxData ? 'combinado ' + esc(C.fmt(x.proxData)) : 'escolher') + '</option>' + [2, 3, 5, 7, 15, 30].map(n => '<option value="' + n + '">' + n + ' dias</option>').join('') + '</select></label>';
    return '<div class="pros"><div class="row wrap" style="border:0;padding-bottom:2px"><span class="chip ' + (f.n === 'crit' ? 'crit' : 'warn') + '">' + (f.n === 'crit' ? 'Urgente' : 'Atenção') + '</span><span class="tt"><b>' + esc(x.nome) + '</b> · ' + esc(f.motivo) + '</span><span class="chip">' + esc(C.etapaNome(x.etapa)) + '</span></div>' +
      '<div class="hint">' + esc([x.servicos || 'Serviços a definir', x.origem, dias == null ? '' : dias === 0 ? 'contato hoje' : 'último contato há ' + dias + 'd', x.valor ? brl(x.valor) + ' por mês' : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="row wrap" style="border:0"><button class="btn sm pri" data-act="lead-toque" data-id="' + esc(x.id) + '">Falei agora</button>' + sel +
      (C.normalizaFone(x.fone) ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(C.waLink(x.fone, 'Olá, tudo bem? Aqui é o Kaique, da Vizor.')) + '">WhatsApp</a>' : '') +
      '<button class="btn sm" data-act="ia-pros" data-id="' + esc(x.id) + '">Sugerir mensagem</button><button class="btn sm ghost" data-act="lead" data-id="' + esc(x.id) + '">Abrir</button></div>' + iaBox('pros_' + x.id) + '</div>';
  }
  /* ---------- CRM: registrar e indicadores ---------- */
  const regHoje = () => C.ativIndicadores(S.crm, C.hoje(), C.hoje()).total;
  function faixaHoje() {
    const n = regHoje();
    return '<div class="reg-hoje ' + (n ? 'ok' : 'zero') + '"><span>' + (n ? '<b>' + n + '</b> registro' + (n === 1 ? '' : 's') + ' hoje. Continue assim.' : 'Nada registrado hoje. Falou com alguém ou visitou um lead? Registre agora.') + '</span></div>';
  }
  function converteLead(id, obj) {
    if (obj.etapa !== 'cliente' || cliente(id)) return;
    const nc = C.converterEmCliente(Object.assign({ id }, obj)); S.clientes.push(Object.assign({ id }, nc)); setDoc('clientes', id, nc);
    toast('Lead virou cliente e já aparece em Operação, Clientes.'); audita('lead_virou_cliente', obj.nome);
  }
  const TIPOS_REG = [['conversa', 'Conversa'], ['reuniao', 'Reunião'], ['proposta', 'Proposta enviada'], ['venda', 'Venda fechada'], ['perdido', 'Perdido']];
  function modalRegistro(m) {
    const abertos = S.crm.filter(x => C.ETAPAS_ABERTAS.includes(x.etapa)).sort((a, b) => String(b.ultimoToque || '').localeCompare(String(a.ultimoToque || '')) || a.nome.localeCompare(b.nome, 'pt-BR'));
    return '<h2>Registrar</h2><p class="hint">Escolha o lead e o que aconteceu. O Hub atualiza o funil e marca o retorno.</p>' +
      '<label class="f"><span>Com quem</span><select id="rg-lead" data-chg="rg-lead"><option value="">Escolher o lead</option><option value="__novo">+ Contato novo</option>' + abertos.map(x => '<option value="' + esc(x.id) + '"' + (x.id === m.leadId ? ' selected' : '') + '>' + esc(x.nome) + ' (' + esc(C.etapaNome(x.etapa)) + ')</option>').join('') + '</select></label>' +
      '<div id="rg-novo" class="cols" hidden><label class="f"><span>Nome do negócio ou da pessoa</span><input type="text" id="rg-nome" autocomplete="off"></label><label class="f"><span>WhatsApp (opcional)</span><input type="tel" id="rg-fone"></label></div>' +
      '<div class="f"><span>O que aconteceu</span><div class="pills rg" role="radiogroup" aria-label="O que aconteceu">' + TIPOS_REG.map((t, i) => '<label class="pill' + (i === 0 ? ' on' : '') + '"><input type="radio" name="rg-tipo" value="' + t[0] + '" data-chg="rg-tipo"' + (i === 0 ? ' checked' : '') + '><span>' + t[1] + '</span></label>').join('') + '</div></div>' +
      '<label class="f" id="rg-vbox" hidden><span>Valor por mês (R$)</span><input type="number" id="rg-valor" min="0" inputmode="decimal"></label>' +
      '<label class="f"><span>Anotação (opcional)</span><textarea id="rg-nota" rows="2" placeholder="O que foi dito ou combinado"></textarea></label>' +
      '<label class="f" id="rg-pbox"><span>Próximo passo em</span><select id="rg-prox">' + [1, 2, 3, 5, 7, 15, 30].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + (n === 1 ? 'amanhã' : n + ' dias') + '</option>').join('') + '<option value="0">Sem retorno marcado</option></select></label>' +
      '<div class="row wrap" style="border:0"><button class="btn pri" data-act="reg-salvar">Registrar</button><button class="btn ghost" data-act="fecha">Cancelar</button></div>';
  }
  function salvaRegistro() {
    const m = S.ui.modal; if (!m || m.tipo !== 'reg') return;
    let id = $('#rg-lead').value; const marcado = document.querySelector('input[name=rg-tipo]:checked'), tipo = marcado ? marcado.value : '';
    if (!id) { toast('Escolha com quem foi, ou crie um contato novo.'); return; }
    if (!tipo) { toast('Toque no que aconteceu.'); return; }
    const nota = $('#rg-nota').value.trim(), dias = +$('#rg-prox').value || 0, hj = C.hoje(); let x, novo = false;
    if (id === '__novo') {
      const nome = $('#rg-nome').value.trim(); if (!nome) { toast('Escreva o nome do contato novo.'); return; }
      id = C.novoId(); novo = true; x = { id, nome, fone: $('#rg-fone').value.trim(), servicos: '', valor: 0, origem: '', etapa: 'lead', proxData: '', criado: Date.now(), notas: [], ativ: [] };
    } else x = S.crm.find(l => l.id === id);
    if (!x) return;
    const ordem = C.ETAPAS_ABERTAS, ia = ordem.indexOf(x.etapa);
    const etapa = tipo === 'venda' ? 'cliente' : tipo === 'perdido' ? 'perdido' : tipo === 'proposta' ? (ia >= 0 && ia < ordem.indexOf('proposta') ? 'proposta' : x.etapa) : (x.etapa === 'lead' ? 'contato' : x.etapa);
    const valor = tipo === 'venda' ? (+$('#rg-valor').value || x.valor || 0) : (x.valor || 0);
    let at = C.ativLista(x); if (novo) at = C.ativAdd({ ativ: at }, 'contato');
    at = C.ativAdd({ ativ: at }, tipo, { v: tipo === 'venda' ? valor : 0, n: nota });
    const campos = { etapa, ativ: at, ultimoToque: hj, valor, proxData: tipo === 'venda' || tipo === 'perdido' ? '' : (dias ? C.somaDias(hj, dias) : '') };
    if (nota) campos.notas = (Array.isArray(x.notas) ? x.notas : []).concat([{ em: Date.now(), t: nota, por: S.perm.pessoa || '' }]);
    if (novo) { Object.assign(x, campos); S.crm.push(x); const { id: _i, ...doc } = x; setDoc('crm', id, doc); } else { Object.assign(x, campos); updDoc('crm', id, campos); }
    converteLead(id, x);
    audita('lead_registro', x.nome + ': ' + C.ativNome(tipo));
    S.ui.modal = null; toast('Registrado: ' + C.ativNome(tipo).toLowerCase() + ' com ' + x.nome + (campos.proxData ? '. Retorno em ' + C.fmt(campos.proxData) + '.' : '.')); agenda();
  }
  const DOWS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  function viewIndicadores() {
    const tipo = S.ui.indPer || 'semana', off = Math.min(0, S.ui.indOff || 0), hj = C.hoje();
    const ref = tipo === 'mes' ? C.somaMes(hj.slice(0, 7), off) + '-15' : C.somaDias(hj, off * 7);
    const p = C.periodoCrm(tipo, off === 0 ? hj : ref), r = C.ativIndicadores(S.crm, p.de, p.ate), a = C.ativIndicadores(S.crm, p.deAnt, p.ateAnt);
    const dif = k => { const d = r[k] - a[k]; return (d === 0 ? 'igual' : d > 0 ? 'subiu ' + d : 'caiu ' + (-d)) + ' (antes: ' + a[k] + ')'; };
    let h = '<div class="head"><div><h1>Indicadores comerciais</h1><div class="hint">Contados a partir dos seus registros no CRM. O que aconteceu antes de começar a registrar não entra.</div></div><span class="sp"></span><button class="btn pri solo-d" data-act="reg">Registrar</button></div>';
    h += faixaHoje();
    h += '<div class="ctabs" role="tablist" aria-label="Período">' + [['semana', 'Semana'], ['mes', 'Mês']].map(t => '<button role="tab" class="ctab' + (tipo === t[0] ? ' on' : '') + '" aria-selected="' + (tipo === t[0] ? 'true' : 'false') + '" data-act="ind-per" data-p="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="pernav"><button class="btn sm" data-act="ind-nav" data-n="-1" aria-label="Período anterior">&larr;</button><b>' + esc(cap(p.rotulo)) + (off === 0 ? ' (atual)' : '') + '</b><button class="btn sm" data-act="ind-nav" data-n="1" aria-label="Próximo período"' + (off >= 0 ? ' disabled' : '') + '>&rarr;</button></div>';
    h += '<section class="kpis">' + kpi('Novos contatos', r.contato, dif('contato'), false) + kpi('Conversas', r.conversa, dif('conversa'), false) + kpi('Reuniões', r.reuniao, dif('reuniao'), false) + kpi('Propostas enviadas', r.proposta, dif('proposta'), false) + kpi('Vendas', r.venda, (r.venda ? brl(r.vendaValor) + ' por mês. ' : '') + dif('venda'), false) + kpi('Perdidos', r.perdido, dif('perdido'), false) + '</section>';
    const mx = Math.max(1, r.contato, r.reuniao, r.proposta, r.venda);
    h += '<section class="card"><h2>Do contato à venda</h2>' + [['Novos contatos', r.contato], ['Reuniões', r.reuniao], ['Propostas', r.proposta], ['Vendas', r.venda]].map(f => '<div class="fb"><span>' + f[0] + '</span><div class="fbar"><i style="width:' + Math.round(f[1] / mx * 100) + '%"></i></div><b>' + f[1] + '</b></div>').join('') + '</section>';
    if (tipo === 'semana') {
      h += '<section class="card"><h2>Dias com registro</h2><div class="dias7">' + DOWS.map((n, i) => { const d = C.somaDias(p.de, i), q = r.dias[d] || 0, fut = d > hj; return '<div class="d' + (q ? ' on' : fut ? ' fut' : ' zero') + (d === hj ? ' today' : '') + '"><span>' + n + '</span><b>' + (fut ? '' : q) + '</b></div>'; }).join('') + '</div><div class="hint" style="margin-top:8px">Registrar todo dia é o que faz o número ser confiável.</div></section>';
    } else {
      const ate = p.ate < hj ? p.ate : hj, dd = Object.keys(r.dias).length;
      const dias = Math.round((C.parse(ate) - C.parse(p.de)) / 86400000) + 1;
      h += '<section class="card"><h2>Dias com registro</h2><p>Você registrou em <b>' + dd + '</b> de <b>' + dias + '</b> dias ' + (p.ate < hj ? 'do mês' : 'até hoje') + '.</p></section>';
    }
    const L = C.ativRecentes(S.crm, p.de, p.ate, 20);
    h += '<section class="card"><h2>O que foi registrado <span class="n">' + r.total + '</span></h2>' + (L.length ? L.map(x => '<div class="row wrap"><span class="chip">' + esc(C.fmt(x.d)) + '</span><span class="tt"><b>' + esc(x.nome) + '</b> · ' + esc(C.ativNome(x.t)) + (x.v ? ' · ' + brl(x.v) + ' por mês' : '') + (x.n ? '<div class="hint">' + esc(x.n) + '</div>' : '') + '</span><button class="btn sm ghost" data-act="ativ-del" data-id="' + esc(x.id) + '" data-i="' + x.i + '" aria-label="Apagar registro">Apagar</button></div>').join('') + (r.total > L.length ? '<div class="hint">Mostrando os ' + L.length + ' mais recentes.</div>' : '') : '<div class="hint">Nenhum registro neste período. Toque em Registrar quando falar com alguém.</div>') + '</section>';
    return h;
  }
  function viewProspeccao() {
    const p = C.crmProspeccao(S, S.crm), org = C.crmOrigens(S.crm);
    let h = '<div class="head"><div><h1>Prospecção</h1><div class="hint">Quem abordar hoje e quem espera retorno. Só o Diretor vê o CRM.</div></div><span class="sp"></span><button class="btn pri" data-act="lead">Novo lead</button><button class="btn pri solo-d" data-act="reg">Registrar</button></div>' + faixaHoje();
    h += '<section class="kpis">' + kpi('Para abordar hoje', p.fila.length, 'leads pedindo uma ação', p.fila.length > 0) + kpi('Novos contatos', C.ativIndicadores(S.crm, C.somaDias(C.hoje(), -6), C.hoje()).contato, 'registrados nos últimos 7 dias', false) + kpi('Conversas e reuniões', (() => { const q = C.ativIndicadores(S.crm, C.somaDias(C.hoje(), -6), C.hoje()); return q.conversa + q.reuniao; })(), 'registradas nos últimos 7 dias', false) + kpi('Sem próximo passo', p.semProximo, 'leads sem retorno combinado', p.semProximo > 0) + '</section>';
    h += '<section class="card"><h2>Novo lead</h2><p class="hint">Só nome e WhatsApp. O resto você preenche quando mover o lead no funil.</p><div class="cols"><label class="f"><span>Nome do negócio ou da pessoa</span><input type="text" id="pr-nome" autocomplete="off" autocapitalize="words"></label><label class="f"><span>WhatsApp</span><input type="tel" id="pr-fone" inputmode="tel" autocomplete="off"></label></div><button class="btn pri big" data-act="pros-add">Cadastrar lead</button></section>';
    h += '<section class="card"><h2>Fila de hoje <span class="n">' + p.fila.length + '</span></h2>' + (p.fila.length ? (S.ui.todas.fila ? p.fila : p.fila.slice(0, 12)).map(prosRow).join('') + (p.fila.length > 12 && !S.ui.todas.fila ? '<p><button class="btn sm" data-act="todas" data-b="fila">Mostrar os ' + p.fila.length + '</button></p>' : '') : '<div class="empty">' + (p.abertos ? 'Nenhum lead pede ação hoje. Tudo com retorno combinado.' : 'Nenhum lead em andamento. Use o contato rápido acima para começar a fila.') + '</div>') + '</section>';
    h += '<section class="card"><h2>De onde vêm os leads</h2>' + (org.length ? '<div class="scroll-x"><table class="t"><thead><tr><th>Como chegou</th><th>Leads</th><th>Viraram cliente</th></tr></thead><tbody>' + org.map(o => '<tr><td>' + esc(o.origem) + '</td><td>' + o.total + '</td><td>' + o.clientes + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">Preencha Como chegou nos leads e aqui aparece de onde vêm os melhores clientes.</div>') + '</section>';
    return h;
  }
  function iaProspeccao(id) {
    const x = S.crm.find(l => l.id === id); if (!x) return;
    const base = x.ultimoToque || (x.criado ? C.iso(new Date(+x.criado)) : ''), dias = base ? -C.diff(base) : 'não sei';
    const notas = (Array.isArray(x.notas) ? x.notas : []).slice(-3).map(n => n.t).join(' | ') || 'nenhuma';
    rodaIA('pros_' + id, ANTES + (S.perm.pessoa || 'o diretor') + '.\n' + REGRAS_TEXTO + '\n\nTarefa: escreva 2 opções curtas (até 4 linhas cada) de mensagem de WhatsApp para retomar a conversa com este lead. Tom próximo e sem pressão, terminando com uma pergunta simples que facilite a resposta. Não prometa resultados e não invente fatos sobre o negócio dele. Numere as opções.\n\nDados do lead:\nNome: ' + x.nome + '\nEtapa: ' + C.etapaNome(x.etapa) + '\nServiços de interesse: ' + (x.servicos || 'a definir') + '\nComo chegou: ' + (x.origem || 'não informado') + '\nDias sem contato: ' + dias + '\nÚltimas notas: ' + notas);
  }

  /* ---------- Meu dia ---------- */
  function taskRow(t) {
    const c = t.c, st = t.d < 0 ? ['late', 'Atrasada ' + (-t.d) + 'd'] : t.d === 0 ? ['today', 'Hoje'] : ['', 'Até ' + C.fmt(t.prazo)];
    const pode = C.podeMarcar(S.perm, c, { k: t.k, resp: t.resp });
    return '<label class="row"><input type="checkbox" data-chg="tog" data-c="' + esc(c.id) + '" data-ym="' + t.ym + '" data-k="' + esc(t.k) + '"' + (pode ? '' : ' disabled') + '><span class="tt"><a class="cli" href="#cliente-' + esc(c.id) + '" style="color:inherit;text-decoration:none">' + esc(c.nome) + '</a> · ' + esc(t.titulo) + '</span><span class="chip ' + st[0] + '">' + st[1] + '</span></label>';
  }
  function alertaRow(a) {
    return '<div class="row wrap"><span class="chip ' + (a.n === 'crit' ? 'crit' : 'warn') + '">' + (a.n === 'crit' ? 'Urgente' : 'Atenção') + '</span><span class="tt"><a class="cli" href="#cliente-' + esc(a.clienteId) + '" style="color:inherit;text-decoration:none">' + esc(a.cliente) + '</a> · ' + esc(a.texto) + '</span>' + (a.resp ? '<span class="chip">' + esc(a.resp) + '</span>' : '') + '</div>';
  }
  function viewMeuDia() {
    const v = vis(), pessoa = S.perm.pessoa, gestor = S.perm.editarCliente;
    const t = pessoa ? C.tarefas(S, pessoa, v) : { atrasadas: [], hoje: [], proximas: [] };
    const al = C.alertasLista(S, v), crit = al.filter(a => a.n === 'crit');
    const hr = new Date().getHours(), dia = C.parse(C.hoje()).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    let h = '<div class="head"><div><h1>' + C.saudacao(hr) + ', ' + esc(pessoa || S.me.name || 'time') + '</h1><div class="hint">' + esc(cap(dia)) + '</div></div></div>';
    const emRisco = v.filter(c => +c.temp >= 1 && +c.temp <= 2).length;
    let k = kpi('Atrasadas comigo', t.atrasadas.length, 'itens com prazo vencido', t.atrasadas.length > 0) + kpi('Para hoje', t.hoje.length, 'itens com prazo hoje', false) + kpi('Próximos 3 dias', t.proximas.length, 'itens chegando', false);
    if (gestor) k += kpi('Alertas urgentes', crit.length, 'na carteira inteira', crit.length > 0) + kpi('Clientes em risco', emRisco, 'temperatura crítica ou em risco', emRisco > 0);
    h += '<section class="kpis">' + k + '</section>';
    if (!pessoa) h += '<div class="card"><h2>Seu nome na equipe</h2><p class="hint">Seu acesso ainda não está ligado a um nome da equipe, por isso não aparecem tarefas só suas. Peça ao Kaique para ligar seu acesso a um nome.</p></div>';
    h += '<div class="grid"><section class="card"><h2>Minhas tarefas <span class="n">' + (t.atrasadas.length + t.hoje.length + t.proximas.length) + '</span></h2>';
    const velhas = t.atrasadas.filter(x => x.d < -7), recentes = t.atrasadas.filter(x => x.d >= -7);
    const bloco = (tt, l) => !l.length ? '' : '<div class="sec">' + tt + ' (' + l.length + ')</div>' + (S.ui.todas[tt] ? l : l.slice(0, 10)).map(taskRow).join('') + (l.length > 10 && !S.ui.todas[tt] ? '<p><button class="btn sm" data-act="todas" data-b="' + esc(tt) + '">Mostrar as ' + l.length + '</button></p>' : '');
    h += bloco('Atrasadas até 7 dias', recentes) + bloco('Hoje', t.hoje) + bloco('Próximos 3 dias', t.proximas);
    if (velhas.length) h += '<details class="sec-d"><summary class="sec" style="cursor:pointer">Atrasadas há mais de 7 dias (' + velhas.length + ')</summary><p class="hint">Se já foram feitas e só não foram marcadas, marque dentro do cliente. Para recomeçar do zero, mude a data de início da cobrança na área Alertas.</p>' + (S.ui.todas.velhas ? velhas : velhas.slice(0, 10)).map(taskRow).join('') + (velhas.length > 10 && !S.ui.todas.velhas ? '<p><button class="btn sm" data-act="todas" data-b="velhas">Mostrar as ' + velhas.length + '</button></p>' : '') + '</details>';
    if (!t.atrasadas.length && !t.hoje.length && !t.proximas.length) h += '<div class="empty">Nada pendente para você. Dia leve.</div>';
    h += '</section>';
    if (gestor) {
      h += '<section class="card"><h2>Carteira em atenção <span class="n">' + al.length + '</span></h2>' + (al.length ? al.slice(0, 8).map(alertaRow).join('') + (al.length > 8 ? '<p class="hint">E mais ' + (al.length - 8) + '. Veja todos em Alertas.</p>' : '') : '<div class="empty">Nenhum alerta. Carteira em dia.</div>') + '</section>';
      const carga = C.cargaEquipe(S, v, equipe()).filter(x => x.atrasadas || x.hoje);
      h += '<section class="card"><h2>Carga da equipe</h2>' + (carga.length ? carga.map(x => '<div class="row"><span class="tt">' + esc(x.pessoa) + '</span>' + (x.atrasadas ? '<span class="chip late">' + x.atrasadas + ' atrasada' + (x.atrasadas > 1 ? 's' : '') + '</span>' : '') + '<span class="chip">' + x.hoje + ' hoje</span></div>').join('') : '<div class="empty">Ninguém com atraso ou entrega hoje.</div>') + '</section>';
    }
    return h + '</div>';
  }

  /* ---------- Clientes (lista) ---------- */
  const FILTROS = [['todos', 'Todos'], ['atencao', 'Precisam de atenção'], ['atrasados', 'Atrasados'], ['esfriando', 'Esfriando'], ['social', 'Com social media'], ['trafego', 'Com tráfego']];
  function farol(c, editavel) {
    return '<span class="farol" role="group" aria-label="Temperatura">' + C.TEMPS.map(x => '<button class="lamp l' + x.k + (+c.temp === x.k ? ' on' : '') + (editavel ? '' : ' ro') + '" ' + (editavel ? 'data-act="temp" data-c="' + esc(c.id) + '" data-t="' + x.k + '"' : 'tabindex="-1"') + ' title="' + x.n + '" aria-label="' + x.n + '"></button>').join('') + '</span>';
  }
  function mini(l, a, b) { const p = b ? Math.round(a / b * 100) : 0; return '<div class="mini"><span>' + l + '</span><b>' + a + '/' + b + '</b><i class="pb' + (b && a === b ? ' full' : '') + '"><u style="width:' + p + '%"></u></i></div>'; }
  function viewClientes() {
    const v = vis(), ym = S.ui.ym, q = S.ui.busca.toLowerCase();
    let lista = v.map(c => ({ c, s: C.saude(S, c, ym), r: C.resumoCliente(S, c, ym) }));
    if (q) lista = lista.filter(x => x.c.nome.toLowerCase().includes(q));
    const f = S.ui.filtro, fr = S.ui.resp || '';
    if (fr) lista = lista.filter(x => C.clienteTemResp(S, x.c, ym, fr));
    lista = lista.filter(x => f === 'atencao' ? x.s.n !== 'ok' : f === 'atrasados' ? x.s.n === 'crit' : f === 'esfriando' ? (x.s.motivos.some(m => m.tipo === 'esfriando') || (+x.c.temp >= 1 && +x.c.temp <= 2)) : f === 'social' ? x.c.social : f === 'trafego' ? x.c.trafego : true);
    const ord = { crit: 0, warn: 1, ok: 2 };
    lista.sort((a, b) => ord[a.s.n] - ord[b.s.n] || ((+a.c.temp || 9) - (+b.c.temp || 9)) || a.c.nome.localeCompare(b.c.nome, 'pt-BR'));
    let h = '<div class="head"><div><h1>Clientes</h1><div class="hint">' + (lista.length !== v.length ? 'Mostrando ' + lista.length + ' de ' + v.length : v.length + ' na sua carteira') + '</div></div><span class="sp"></span>' + mesNav() + (S.perm.editarCliente ? '<button class="btn pri" data-act="cliente-novo">Novo cliente</button>' : '') + '</div>';
    h += '<input type="text" class="search" id="busca" data-inp="busca" placeholder="Buscar cliente" value="' + esc(S.ui.busca) + '" aria-label="Buscar cliente">';
    const nomesR = C.nomesResponsaveis(v, equipe()); if (fr && !nomesR.includes(fr)) nomesR.push(fr);
    h += '<div class="chips">' + FILTROS.map(x => '<button class="chip' + (f === x[0] ? ' on' : '') + '" data-act="filtro" data-f="' + x[0] + '">' + x[1] + '</button>').join('') +
      '<label class="chip chipsel' + (fr ? ' on' : '') + '"><span>Responsável</span><select id="f-resp" data-chg="filtro-resp" aria-label="Filtrar por responsável"><option value="">Todos</option>' + nomesR.map(n => '<option value="' + esc(n) + '"' + (n === fr ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label></div>';
    if (!v.length) return h + '<div class="card empty">' + (S.isOwner ? 'Nenhum cliente ainda. Use Novo cliente ou restaure um backup em Administração, Integrações.' : 'Nenhum cliente liberado para você ainda.') + '</div>';
    h += '<div class="clis">' + lista.map(x => {
      const c = x.c, r = x.r;
      return '<article class="card cli-card" data-act="abrir" data-c="' + esc(c.id) + '" tabindex="0"><div class="t"><b>' + esc(c.nome) + '</b>' + chipNivel(x.s.n) + '</div>' +
        '<div class="hint">' + esc(servicosTxt(c)) + '</div>' + farol(c, S.perm.editarCliente) +
        (x.s.motivos.length ? '<div class="hint">' + esc(x.s.motivos.slice(0, 2).map(m => m.t).join(' · ')) + '</div>' : '') +
        '<div class="minis">' + (r.cf.social ? mini('Realizado', r.r, r.n) + mini('Aprovado', r.a, r.n) + mini('Agendado', r.g, r.n) : '<span class="hint">Sem social media contratado</span>') + '</div>' +
        '<div class="hint">' + esc(['Gestão ' + (r.cf.resp.gestao || 'sem'), r.cf.social ? 'Social ' + (r.cf.resp.social || 'sem') : '', r.cf.trafego ? 'Tráfego ' + (r.cf.resp.trafego || 'sem') : ''].filter(Boolean).join(' · ')) + '</div></article>';
    }).join('') + '</div>';
    if (!lista.length) h += '<div class="card empty">Nenhum cliente neste filtro.</div>';
    return h;
  }
  /* campos do serviço Outros: nome do serviço, nome de cada ação e quantas por mês */
  function camposOutros(p, c) {
    return '<div id="' + p + '-obox"' + (c.outros ? '' : ' hidden') + ' class="obox"><div class="hint" style="margin-bottom:8px">Use para qualquer serviço que se repete todo mês, como cliente oculto. O Hub cria as ações de cada mês.</div><div class="cols">' +
      '<label class="f"><span>Nome do serviço</span><input type="text" id="' + p + '-outrostxt" value="' + esc(c.outrosTxt || '') + '" placeholder="Cliente oculto"></label>' +
      '<label class="f"><span>Nome de cada ação</span><input type="text" id="' + p + '-outrosacao" value="' + esc(c.outrosAcao || '') + '" placeholder="Visita"></label>' +
      '<label class="f"><span>Ações por mês</span><input type="number" min="1" max="60" id="' + p + '-outrosqtd" value="' + esc(c.outrosQtd == null ? '' : c.outrosQtd) + '" placeholder="15"></label>' +
      '<label class="f"><span>Responsável (vazio: a gestão)</span>' + selResp(p + '-ro', (c.resp && c.resp.outros) || '', false) + '</label></div></div>';
  }
  /* lê e confere os campos do serviço Outros; devolve null se faltar algo (já avisa na tela) */
  function leOutros(p) {
    const on = $('#' + p + '-outros').checked; if (!on) return { outros: false, outrosTxt: '', outrosAcao: '', outrosQtd: null, ro: '' };
    const nome = $('#' + p + '-outrostxt').value.trim(), acao = $('#' + p + '-outrosacao').value.trim(), q = $('#' + p + '-outrosqtd').value;
    if (!nome) { toast('Dê um nome ao serviço, por exemplo Cliente oculto.'); return null; }
    if (q === '' || !C.qtdOk(q) || +q < 1) { toast('Quantas ações por mês? Use um número de 1 a 60.'); return null; }
    return { outros: true, outrosTxt: nome, outrosAcao: acao, outrosQtd: Math.floor(+q), ro: $('#' + p + '-ro').value };
  }
  /* campos para criar um projeto: nome, ações (uma por linha) e responsável */
  function camposProjeto(p, hid) {
    return '<div id="' + p + '-pbox"' + (hid ? ' hidden' : '') + ' class="obox"><div class="hint" style="margin-bottom:8px">Para trabalhos que não se repetem todo mês, como fazer um site ou um CRM. Depois você coloca a data de cada ação.</div>' +
      '<label class="f"><span>Nome do projeto</span><input type="text" id="' + p + '-pnome" placeholder="Site institucional"></label>' +
      '<label class="f"><span>Ações do projeto (uma por linha)</span><textarea id="' + p + '-pacoes" rows="5" placeholder="Definir o layout&#10;Montar as páginas&#10;Publicar o site"></textarea></label>' +
      '<label class="f"><span>Responsável (vazio: a gestão)</span>' + selResp(p + '-pr', '', false) + '</label></div>';
  }
  /* lê o projeto digitado; devolve {projeto} ou {vazio:true} quando nada foi preenchido, ou null se faltar algo */
  function leProjeto(p, obrigatorio) {
    const nome = $('#' + p + '-pnome').value.trim(), linhas = $('#' + p + '-pacoes').value.split('\n').map(t => t.trim()).filter(Boolean);
    if (!nome && !linhas.length && !obrigatorio) return { vazio: true };
    if (!nome) { toast('Dê um nome ao projeto, por exemplo Site institucional.'); return null; }
    if (!linhas.length) { toast('Escreva pelo menos uma ação do projeto, uma por linha.'); return null; }
    if (linhas.length > 60) { toast('Use até 60 ações por projeto.'); return null; }
    return { projeto: { id: C.novoId(), nome: nome.slice(0, 80), resp: $('#' + p + '-pr').value, criado: Date.now(), acoes: linhas.map(t => ({ id: C.novoId(), t: t.slice(0, 160), prazo: '', resp: '', feito: false })) } };
  }
  /* cartão de projetos dentro do cliente */
  function cartaoProjetos(c, ed) {
    const ps = C.projetosDe(c); if (!ps.length && !ed) return '';
    let h = '<section class="card"><h2>Projetos <span class="hint">sem ser mensais</span></h2>';
    if (!ps.length) h += '<div class="hint">Nenhum projeto ainda. Use para site, CRM ou qualquer trabalho que acontece uma vez só.</div>';
    ps.forEach(p => {
      const ac = Array.isArray(p.acoes) ? p.acoes : [], f = ac.filter(x => x.feito).length, base = ' data-c="' + esc(c.id) + '" data-p="' + esc(p.id) + '"', kp = 'pjed:' + p.id, kn = 'pjnew:' + p.id;
      h += '<div class="pj"><div class="row wrap" style="border:0;padding:0 0 6px"><span class="tt"><b>' + esc(p.nome || 'Projeto') + '</b> <span class="n">' + f + '/' + ac.length + '</span></span>' + (ed ? abBtn(kp, 'Editar projeto') : '') + '</div>' + (ac.length ? '<div class="minis" style="margin-bottom:4px">' + mini('Andamento', f, ac.length) + '</div>' : '');
      if (ed && aberto(kp)) h += '<div class="cols"><label class="f" style="margin:0"><span>Nome do projeto</span><input type="text" value="' + esc(p.nome || '') + '" data-chg="pjp"' + base + ' data-f="nome"></label><label class="f" style="margin:0"><span>Responsável padrão</span><select data-chg="pjp"' + base + ' data-f="resp">' + respOpcoes(p.resp, C.cfg(c).resp.gestao || 'sem responsável') + '</select></label></div><p><button class="btn sm dng" data-act="pj-remover"' + base + '>Remover projeto</button></p>';
      ac.forEach((a, i) => {
        const resp = a.resp || p.resp || C.cfg(c).resp.gestao || '', pode = C.podeMarcar(S.perm, c, { k: 'pj:' + p.id + ':' + a.id, resp }), at = ' data-chg="pj"' + base + ' data-a="' + esc(a.id) + '"', ka = 'pja:' + p.id + ':' + a.id;
        h += '<div class="ou"><div class="ou1"><label class="ck"><input type="checkbox"' + at + ' data-f="feito"' + (a.feito ? ' checked' : '') + (pode ? '' : ' disabled') + '><b class="' + (a.feito ? 'done' : '') + '">' + esc(a.t) + '</b></label>' +
          '<input type="date" class="dt" value="' + esc(a.prazo || '') + '"' + at + ' data-f="prazo" aria-label="Data"' + (ed ? '' : ' disabled') + '>' + (ed ? abIc(ka, 'Responsável e opções') : '') + '</div>' +
          (resp && !(ed && aberto(ka)) ? '<div class="ou2 hint">' + esc(resp) + '</div>' : '') +
          (ed && aberto(ka) ? '<div class="cols"><label class="f" style="margin:0"><span>Responsável</span><select' + at + ' data-f="resp">' + respOpcoes(a.resp, p.resp || C.cfg(c).resp.gestao || 'sem responsável') + '</select></label><div class="f" style="margin:0"><span>&nbsp;</span><button class="btn sm" data-act="pj-acao-del"' + base + ' data-a="' + esc(a.id) + '">Tirar ação</button></div></div>' : '') + '</div>';
      });
      if (ed) h += aberto(kn) ? '<div class="cols" style="margin-top:8px"><label class="f" style="margin:0"><span>Nova ação neste projeto</span><input type="text" id="pa-t-' + esc(p.id) + '" placeholder="O que precisa ser feito"></label><label class="f" style="margin:0"><span>Data</span><input type="date" id="pa-d-' + esc(p.id) + '"></label><div class="f" style="margin:0"><span>&nbsp;</span><button class="btn sm pri" data-act="pj-acao-add"' + base + '>Adicionar ação</button></div></div>' : '<p style="margin:8px 0 0"><button class="btn sm" data-act="ab" data-k="' + kn + '">+ Nova ação</button></p>';
      h += '</div>';
    });
    if (ed) h += '<div class="sec">Novo projeto</div>' + (aberto('pjnovo') ? camposProjeto('np', false) + '<div class="row wrap" style="border:0;padding:0"><button class="btn pri" data-act="pj-criar" data-c="' + esc(c.id) + '">Criar projeto</button><button class="btn" data-act="ab" data-k="pjnovo">Fechar</button></div>' : '<button class="btn sm" data-act="ab" data-k="pjnovo">+ Novo projeto</button>');
    return h + '</section>';
  }
  function servicosTxt(c) { const l = [c.trafego ? 'Tráfego pago' : '', c.social ? 'Social media' : '', c.outros ? ((c.outrosTxt || 'Outros') + (C.qtdOutros(c) ? ' (' + C.qtdOutros(c) + ' por mês)' : '')) : ''].concat(C.projetosDe(c).map(p => 'Projeto ' + (p.nome || ''))).filter(Boolean); return l.length ? l.join(', ') : 'Serviços não definidos'; }
  function mesNav() {
    return '<span class="mnav"><button class="ic" data-act="mes" data-d="-1" aria-label="Mês anterior"' + (S.ui.ym <= C.mesMinimo(S) ? ' disabled' : '') + '>&larr;</button><b>' + esc(cap(C.nomeMes(S.ui.ym))) + '</b><button class="ic" data-act="mes" data-d="1" aria-label="Próximo mês">&rarr;</button></span>';
  }

  /* ---------- Cliente (detalhe) ---------- */
  function iaBox(chave) {
    const x = S.ui.ia[chave]; if (!x) return '';
    return '<div class="ia-out" id="ia-' + esc(chave) + '">' + (x.carregando && !x.texto ? 'Pensando...' : x.erro ? esc(x.erro) : esc(x.texto || '')) + '</div>' + (x.texto && !x.carregando ? '<p><button class="btn sm" data-act="copiar-ia" data-k="' + esc(chave) + '">Copiar texto</button></p>' : '');
  }
  function selResp(id, atual, dis) {
    const nomes = equipe().slice(); if (atual && !nomes.includes(atual)) nomes.push(atual);
    return '<select id="' + id + '"' + (dis ? ' disabled' : '') + '><option value="">Sem responsável</option>' + nomes.map(n => '<option' + (n === atual ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>';
  }
  /* ---------- Cliente (ficha em abas) ---------- */
  const aberto = k => !!(S.ui.ab && S.ui.ab[k]);
  const abBtn = (k, txt) => '<button class="lnk' + (aberto(k) ? ' on' : '') + '" data-act="ab" data-k="' + esc(k) + '" aria-expanded="' + (aberto(k) ? 'true' : 'false') + '">' + txt + '<i aria-hidden="true">' + (aberto(k) ? '&#9652;' : '&#9662;') + '</i></button>';
  const abIc = (k, rot) => '<button class="lnk ic' + (aberto(k) ? ' on' : '') + '" data-act="ab" data-k="' + esc(k) + '" aria-expanded="' + (aberto(k) ? 'true' : 'false') + '" aria-label="' + esc(rot) + '" title="' + esc(rot) + '">&middot;&middot;&middot;</button>';
  const chipSt = st => '<span class="chip ' + (st.n === 'late' ? 'late' : st.n === 'today' ? 'today' : st.n === 'ok' ? 'ok' : '') + '">' + esc(st.t) + '</span>';
  /* linha de ação: caixa, título e prazo; a data só aparece para quem edita e só nas ações que têm data livre */
  function acRow(c, ym, it, ed, ini, comArea) {
    const st = C.stItem(S, it, ini), pode = C.podeMarcar(S.perm, c, { k: it.k, resp: it.resp });
    const dataLivre = ed && !it.feito && (it.k === 'ru' || it.k === 'sz' || it.k.startsWith('x:'));
    const padrao = (C.cfg(c).resp || {})[it.ar] || '', meta = [comArea ? it.area : '', comArea || (it.resp && it.resp !== padrao) ? it.resp : ''].filter(Boolean).join(' · ');
    return '<div class="ac"><input type="checkbox" data-chg="tog" data-c="' + esc(c.id) + '" data-ym="' + ym + '" data-k="' + esc(it.k) + '"' + (it.feito ? ' checked' : '') + (pode ? '' : ' disabled') + ' aria-label="' + esc(it.titulo) + '">' +
      '<div class="tx"><span class="t' + (it.feito ? ' done' : '') + '">' + esc(it.titulo) + '</span>' + (meta ? '<span class="hint">' + esc(meta) + '</span>' : '') +
      (dataLivre ? '<input type="date" class="dt" value="' + esc(it.prazo || '') + '" data-chg="prazo" data-c="' + esc(c.id) + '" data-ym="' + ym + '" data-k="' + esc(it.k) + '" aria-label="Prazo de ' + esc(it.titulo) + '">' : '') + '</div>' + chipSt(st) + '</div>';
  }
  function respOpcoes(atual, padrao) {
    return '<option value="">' + esc(padrao ? 'Padrão: ' + padrao : 'Sem responsável') + '</option>' + equipe().map(n => '<option' + (n === atual ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
  }
  const ordemPrazo = (a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999');

  function cartaoEstrategia(c, ed) {
    const est = String(c.estrategia || '').trim(), edit = ed && S.ui.estEd === c.id;
    let h = '<section class="card est"><h2>Estratégia do momento</h2>';
    if (edit) {
      h += '<label class="f"><span class="sr">Estratégia do momento</span><textarea id="c-est" rows="6" placeholder="Qual é o foco agora? O que estamos testando? O que o cliente precisa ver nos próximos meses?">' + esc(c.estrategia || '') + '</textarea></label>' +
        '<div class="row wrap" style="border:0;padding:0"><button class="btn pri sm" data-act="est-salvar" data-c="' + esc(c.id) + '">Salvar estratégia</button><button class="btn sm" data-act="est-cancel">Cancelar</button></div>';
    } else {
      h += est ? '<div class="est-t">' + esc(est) + '</div>' : '<div class="hint">' + (ed ? 'Ainda não tem estratégia escrita. Registre aqui o foco do momento para o time e o assistente enxergarem.' : 'Nenhuma estratégia registrada ainda.') + '</div>';
      h += '<div class="row wrap" style="border:0;padding:8px 0 0"><span class="hint tt">' + (est && c.estrategiaEm ? 'Atualizada em ' + esc(C.fmtFull(c.estrategiaEm)) : '') + '</span>' + (ed ? '<button class="btn sm" data-act="est-ed" data-c="' + esc(c.id) + '">' + (est ? 'Editar' : 'Escrever estratégia') + '</button>' : '') + '</div>';
    }
    return h + '</section>';
  }

  function viewCliente() {
    const c = cliente(S.ui.clienteId);
    if (!c || !C.clienteVisivel(S.perm, c)) return '<div class="card empty">Cliente não encontrado ou fora da sua carteira.<p><button class="btn" data-act="go" data-r="clientes">Voltar</button></p></div>';
    if (S.ui.cliTabDe !== c.id) { S.ui.cliTabDe = c.id; S.ui.cliTab = 'resumo'; S.ui.ab = {}; S.ui.estEd = null; }
    const ym = S.ui.ym, r = C.resumoCliente(S, c, ym), s = C.saude(S, c, ym), ed = S.perm.editarCliente, its = C.itens(S, c, ym), cf = r.cf;
    const podeContato = S.perm.papel !== 'parceiro', ini = C.inicioCli(S, c), pjs = C.itensProjetos(S, c), temProj = C.projetosDe(c).length > 0;
    /* abas */
    const atrasada = i => !i.feito && i.prazo && i.prazo >= ini && C.diff(i.prazo) < 0;
    const lateMes = its.filter(i => i.ar !== 'outros' && atrasada(i)).length + (cf.social ? r.m.conteudos.filter(x => !x.r && x.prazo && x.prazo >= ini && C.diff(x.prazo) < 0).length : 0);
    const lateExtra = its.filter(i => i.ar === 'outros' && atrasada(i)).length + pjs.filter(atrasada).length;
    const tabs = [['resumo', 'Resumo', 0], ['mes', 'Mês', lateMes]];
    if (cf.outros || temProj || ed) tabs.push(['proj', cf.outros && (temProj || ed) ? 'Outros e projetos' : cf.outros ? cf.nomeOutros : 'Projetos', lateExtra]);
    if (podeContato) tabs.push(['notas', 'Notas', 0]);
    if (ed) tabs.push(['cad', 'Cadastro', 0]);
    if (!tabs.some(t => t[0] === S.ui.cliTab)) S.ui.cliTab = 'resumo';
    const tab = S.ui.cliTab;
    let h = '<div class="head"><button class="btn sm" data-act="go" data-r="clientes">&larr; Clientes</button><div class="who2"><h1>' + esc(c.nome) + '</h1><div class="hint">' + esc(servicosTxt(c)) + '</div></div><span class="sp"></span>' + (tab === 'notas' || tab === 'cad' ? '' : mesNav()) + '</div>';
    h += '<div class="ctabs" role="tablist" aria-label="Seções do cliente">' + tabs.map(t => '<button role="tab" class="ctab' + (t[0] === tab ? ' on' : '') + '" aria-selected="' + (t[0] === tab ? 'true' : 'false') + '" data-act="ctab" data-t="' + t[0] + '">' + esc(t[1]) + (t[2] ? ' <span class="bd" title="Atrasadas">' + t[2] + '</span>' : '') + '</button>').join('') + '</div>';

    if (tab === 'resumo') {
      /* o que precisa de atenção agora: atrasadas, de hoje e dos próximos 3 dias */
      const todas = its.concat(pjs).filter(i => !i.feito && i.prazo && i.prazo >= ini && C.diff(i.prazo) <= 3).sort(ordemPrazo);
      const velhas = todas.filter(i => C.diff(i.prazo) < -7), urg = todas.filter(i => C.diff(i.prazo) >= -7);
      const nLate = urg.filter(i => C.diff(i.prazo) < 0).length, nHoje = urg.filter(i => C.diff(i.prazo) === 0).length, nProx = urg.length - nLate - nHoje;
      const mm = [];
      if (cf.social) mm.push(mini('Realizado', r.r, r.n), mini('Aprovado', r.a, r.n), mini('Agendado', r.g, r.n));
      if (cf.trafego) mm.push(mini('Otimizações', r.o[0], r.o[1]), mini('Relatórios', r.rs[0], r.rs[1]));
      if (cf.outros) mm.push(mini(String(cf.nomeOutros).slice(0, 12), r.ou[0], r.ou[1]));
      const pr = C.projetoResumo(c); if (pr[1]) mm.push(mini('Projetos', pr[0], pr[1]));
      let esq = '<section class="card"><div class="row wrap" style="border:0;padding-top:0"><span class="tt"><b>Temperatura</b> · ' + esc(C.tnome(c.temp)) + '</span>' + farol(c, ed) + chipNivel(s.n) + '</div>' +
        (s.late.length || s.hoje.length || s.motivos.length ? '<div class="mot">' + (s.late.length ? '<span class="chip late">' + s.late.length + (s.late.length === 1 ? ' ação atrasada' : ' ações atrasadas') + '</span>' : '') + (s.hoje.length ? '<span class="chip today">' + s.hoje.length + ' para hoje</span>' : '') + s.motivos.map(m => '<span class="chip ' + (m.n === 'crit' ? 'late' : m.n === 'warn' ? 'today' : '') + '">' + esc(m.t) + '</span>').join('') + '</div>' : '<div class="hint">Sem alertas neste mês.</div>') + '</section>';
      if (podeContato) esq += cartaoEstrategia(c, ed);
      let dir = '<section class="card"><h2>Precisa de atenção agora' + (todas.length ? ' <span class="n">' + todas.length + '</span>' : '') + '</h2>';
      if (todas.length) {
        dir += '<div class="hint" style="margin-bottom:4px">' + [nLate ? nLate + ' atrasada' + (nLate === 1 ? '' : 's') + ' recente' + (nLate === 1 ? '' : 's') : '', nHoje ? nHoje + ' para hoje' : '', nProx ? nProx + ' nos próximos dias' : ''].filter(Boolean).join(' · ') + '</div>' +
          (urg.length ? urg.slice(0, 6).map(i => acRow(c, ym, i, false, ini, true)).join('') : '') +
          (urg.length > 6 ? '<button class="btn sm" data-act="ctab" data-t="mes" style="margin-top:8px">Ver as ' + urg.length + ' no mês</button>' : '') +
          (velhas.length ? '<div class="velhas"><span><b>' + velhas.length + '</b> atrasada' + (velhas.length === 1 ? '' : 's') + ' há mais de 7 dias</span><button class="btn sm" data-act="ver-velhas">Ver e resolver</button></div>' : '');
      } else dir += '<div class="vazio-ok">Tudo em dia por enquanto.</div>';
      dir += '</section>';
      if (mm.length) dir += '<section class="card"><h2>Andamento de ' + esc(C.nomeMes(ym)) + '</h2><div class="minis">' + mm.join('') + '</div></section>';
      if (podeContato) {
        const dias = C.diasSemContato(c);
        dir += '<section class="card"><h2>Relacionamento</h2><div class="row wrap" style="border:0;padding-top:0"><span class="tt">' + (c.ultimoContato ? 'Último contato em <b>' + C.fmtFull(c.ultimoContato) + '</b> (' + (dias === 0 ? 'hoje' : 'há ' + dias + ' dia' + (dias === 1 ? '' : 's')) + ')' : 'Nenhum contato registrado ainda') + '</span><button class="btn sm" data-act="falei" data-c="' + esc(c.id) + '">Falei com o cliente hoje</button></div>' +
          '<div class="row wrap" style="border:0"><button class="btn sm" data-act="ia-pres" data-c="' + esc(c.id) + '"' + (S.rt.sample ? '' : ' disabled') + '>Ideias de mensagem para o grupo</button>' + (ed ? '<button class="btn sm" data-act="ia-resumo" data-c="' + esc(c.id) + '"' + (S.rt.sample ? '' : ' disabled') + '>Resumo do mês e pauta da reunião</button>' : '') + '</div>' + iaBox('pres_' + c.id) + iaBox('resumo_' + c.id) + '</section>';
      }
      h += '<div class="grid2"><div class="stack">' + esq + '</div><div class="stack">' + dir + '</div></div>';
    }

    if (tab === 'mes') {
      const base = its.filter(i => i.ar !== 'outros'), lim = C.somaDias(C.hoje(), 7);
      const antes = base.filter(i => !i.feito && i.prazo && i.prazo < ini);
      const feitas = base.filter(i => i.feito).concat(antes).sort(ordemPrazo);
      const pend = base.filter(i => !i.feito && !(i.prazo && i.prazo < ini));
      const velhas = pend.filter(i => i.prazo && C.diff(i.prazo) < -7).sort(ordemPrazo);
      const agora = pend.filter(i => (!i.prazo || i.prazo <= lim) && !velhas.includes(i)).sort(ordemPrazo), adiante = pend.filter(i => i.prazo && i.prazo > lim).sort(ordemPrazo);
      const nFeitas = base.filter(i => i.feito).length;
      h += '<section class="card"><h2>Ações de ' + esc(C.nomeMes(ym)) + ' <span class="n">' + nFeitas + '/' + base.length + '</span></h2>' + (base.length ? '<div class="minis" style="margin-bottom:6px">' + mini('Feitas', nFeitas, base.length) + '</div>' : '');
      h += '<div class="sec">Para fazer agora (' + agora.length + ')</div>' + (agora.length ? agora.map(i => acRow(c, ym, i, ed, ini, false)).join('') : '<div class="vazio-ok">Nada para os próximos 7 dias.</div>');
      if (velhas.length) h += abBtn('velhas', 'Atrasadas há mais de 7 dias (' + velhas.length + ')') + (aberto('velhas') ? '<p class="hint">Se já foram feitas e só não foram marcadas, marque aqui. Para recomeçar do zero, mude a data de início da cobrança na área Alertas.</p>' + velhas.map(i => acRow(c, ym, i, ed, ini, false)).join('') : '');
      if (adiante.length) h += abBtn('adiante', 'Mais adiante (' + adiante.length + ')') + (aberto('adiante') ? adiante.map(i => acRow(c, ym, i, ed, ini, false)).join('') : '');
      if (feitas.length) h += '<div></div>' + abBtn('feitas', 'Feitas ou anteriores ao início (' + feitas.length + ')') + (aberto('feitas') ? feitas.map(i => acRow(c, ym, i, ed, ini, false)).join('') : '');
      h += '</section>';
      if (cf.social) {
        const ct = r.m.conteudos.map((x, i) => ({ x, i })), abertos = ct.filter(o => !o.x.g), fechados = ct.filter(o => o.x.g);
        const linha = o => {
          const x = o.x, i = o.i, resp = x.resp || cf.resp.social || '', pode = C.podeMarcar(S.perm, c, { k: 'ct:' + i, resp }), at = ' data-chg="ct" data-c="' + esc(c.id) + '" data-i="' + i + '"', kk = 'ct:' + i;
          const st = x.prazo && !x.r ? C.stItem(S, { prazo: x.prazo, feito: false }, ini) : null;
          return '<div class="cc"><div class="cc1"><span class="nb">' + (i + 1) + '</span><input type="text" value="' + esc(x.t) + '" placeholder="Tema do conteúdo"' + at + ' data-f="t"' + (pode ? '' : ' disabled') + '></div>' +
            '<div class="pills">' + [['r', 'Realizado'], ['a', 'Aprovado'], ['g', 'Agendado']].map(p => '<label class="pill' + (x[p[0]] ? ' on' : '') + '"><input type="checkbox"' + at + ' data-f="' + p[0] + '"' + (x[p[0]] ? ' checked' : '') + (pode ? '' : ' disabled') + ' aria-label="' + p[1] + ' do conteúdo ' + (i + 1) + '"><span>' + p[1] + '</span></label>').join('') + '</div>' +
            '<div class="cc3">' + abBtn(kk, (x.prazo ? 'Entrega ' + C.fmt(x.prazo) : 'Definir entrega') + (resp ? ' · ' + esc(resp) : '')) + (st && st.n !== 'pend' ? chipSt(st) : '') + '</div>' +
            (aberto(kk) ? '<div class="cols"><label class="f" style="margin:0"><span>Entrega</span><input type="date" value="' + esc(x.prazo || '') + '"' + at + ' data-f="prazo"' + (pode ? '' : ' disabled') + '></label><label class="f" style="margin:0"><span>Responsável</span><select' + at + ' data-f="resp"' + (ed ? '' : ' disabled') + '>' + respOpcoes(x.resp, cf.resp.social) + '</select></label></div>' : '') + '</div>';
        };
        h += '<section class="card"><h2>Conteúdos de ' + esc(C.nomeMes(ym)) + ' <span class="n">' + r.g + '/' + r.n + '</span></h2><div class="hint" style="margin-bottom:6px">Conclui quando estiver Agendado. Os concluídos ficam recolhidos.</div>' +
          (ed ? '<label class="f qt"><span>Quantidade neste mês</span><input type="number" min="0" max="60" id="qtd-mes" data-chg="qtd" value="' + r.n + '"></label>' : '');
        h += abertos.map(linha).join('') + (r.n ? (abertos.length ? '' : '<div class="vazio-ok">Todos os conteúdos do mês estão agendados.</div>') : '<div class="empty">Nenhum conteúdo previsto neste mês.</div>');
        if (fechados.length) h += abBtn('ct-ok', 'Concluídos (' + fechados.length + ')') + (aberto('ct-ok') ? fechados.map(linha).join('') : '');
        h += '</section>';
      }
      if (ed) {
        h += '<section class="card" id="nova-acao-card"><h2>Registrar nova ação em ' + esc(C.nomeMes(ym)) + '</h2><div class="hint" style="margin-bottom:8px">' + (cf.social ? 'Conteúdo de social media entra na lista de Conteúdos, com Realizado, Aprovado e Agendado. ' : '') + 'Outra ação entra em Ações do mês.</div>' +
          '<div class="cols"><label class="f"><span>Tipo</span><select id="na-tipo">' + (cf.social ? '<option value="ct">Conteúdo de social media</option>' : '') + '<option value="x">Outra ação</option></select></label>' +
          '<label class="f"><span>Tema ou o que fazer</span><input type="text" id="na-t" autocomplete="off" enterkeyhint="done"></label></div>' +
          '<div class="cols"><label class="f"><span>Entrega ou prazo</span><input type="date" id="na-p"></label><label class="f"><span>Responsável</span><select id="na-r"><option value="">Padrão do cliente</option>' + equipe().map(n => '<option>' + esc(n) + '</option>').join('') + '</select></label></div>' +
          '<button class="btn pri" data-act="nova-acao">Registrar ação</button></section>';
      }
    }

    if (tab === 'proj') {
      if (cf.outros) {
        const arr = r.m.outrosAcoes, feitas = arr.filter(x => x.feito).length;
        h += '<section class="card"><h2>' + esc(cf.nomeOutros) + ' de ' + esc(C.nomeMes(ym)) + ' <span class="n">' + feitas + '/' + arr.length + '</span></h2><div class="hint" style="margin-bottom:6px">Coloque a data de cada ' + esc(cf.acaoOutros.toLowerCase()) + '. Só as que têm data entram nos alertas e no Meu dia.</div><div class="minis" style="margin-bottom:6px">' + mini('Feitas', feitas, arr.length) + '</div>';
        h += arr.map((x, i) => {
          const resp = x.resp || cf.resp.outros || cf.resp.gestao || '', pode = C.podeMarcar(S.perm, c, { k: 'ou:' + i, resp }), at = ' data-chg="ou" data-c="' + esc(c.id) + '" data-i="' + i + '"', kk = 'ou:' + i;
          return '<div class="ou"><div class="ou1"><label class="ck"><input type="checkbox"' + at + ' data-f="feito"' + (x.feito ? ' checked' : '') + (pode ? '' : ' disabled') + '><b class="' + (x.feito ? 'done' : '') + '">' + esc(cf.acaoOutros) + ' ' + (i + 1) + '</b></label>' +
            '<input type="date" class="dt" value="' + esc(x.prazo || '') + '"' + at + ' data-f="prazo" aria-label="Data"' + (pode ? '' : ' disabled') + '>' + abIc(kk, 'Responsável e anotação') + '</div>' +
            (x.t && !aberto(kk) ? '<div class="ou2 hint">' + esc(x.t) + '</div>' : '') +
            (aberto(kk) ? '<div class="cols"><label class="f" style="margin:0"><span>Responsável</span><select' + at + ' data-f="resp"' + (ed ? '' : ' disabled') + '>' + respOpcoes(x.resp, cf.resp.outros || cf.resp.gestao) + '</select></label><label class="f" style="margin:0"><span>Anotação</span><input type="text" value="' + esc(x.t) + '" placeholder="Local, observação"' + at + ' data-f="t"' + (pode ? '' : ' disabled') + '></label></div>' : '') + '</div>';
        }).join('') + '</section>';
      }
      h += cartaoProjetos(c, ed);
    }

    if (tab === 'notas' && podeContato) {
      const notas = Array.isArray(c.notas) ? c.notas : [];
      h += '<section class="card"><h2>Notas</h2>' + (notas.length ? notas.slice().reverse().map(n => '<div class="note"><div class="hint">' + esc(C.fmtFull(C.iso(new Date(n.em || Date.now()))) + (n.por ? ' · ' + n.por : '')) + '</div>' + esc(n.t) + '</div>').join('') : '<div class="hint">Nenhuma nota ainda.</div>') + '<label class="f" style="margin-top:10px"><span>Nova nota</span><textarea id="nota-t" placeholder="O que combinou, o que o cliente disse, o que fazer depois"></textarea></label><button class="btn sm" data-act="nota-add" data-c="' + esc(c.id) + '">Salvar nota</button></section>';
    }

    if (tab === 'cad' && ed) {
      h += '<section class="card"><h2>Cadastro do cliente</h2><label class="f"><span>Nome</span><input type="text" id="c-nome" value="' + esc(c.nome) + '"></label>' +
        '<div class="row wrap" style="border:0"><label class="row" style="border:0;padding:0"><input type="checkbox" id="c-trafego"' + (c.trafego ? ' checked' : '') + '><span>Tráfego pago</span></label><label class="row" style="border:0;padding:0"><input type="checkbox" id="c-social"' + (c.social ? ' checked' : '') + '><span>Social media</span></label><label class="row" style="border:0;padding:0"><input type="checkbox" id="c-outros" data-chg="outros-box" data-p="c"' + (c.outros ? ' checked' : '') + '><span>Outros</span></label></div>' + camposOutros('c', c) +
        '<div class="cols"><label class="f"><span>Conteúdos por mês (padrão)</span><input type="number" min="0" max="60" id="c-qtd" value="' + esc(c.qtdSocial == null ? '' : c.qtdSocial) + '" placeholder="12"></label></div>' +
        '<div class="cols"><label class="f"><span>Gestão</span>' + selResp('c-rg', cf.resp.gestao || '', false) + '</label><label class="f"><span>Social media</span>' + selResp('c-rs', cf.resp.social || '', false) + '</label><label class="f"><span>Tráfego</span>' + selResp('c-rt', cf.resp.trafego || '', false) + '</label></div>' +
        '<button class="btn pri" data-act="cliente-salvar" data-c="' + esc(c.id) + '">Salvar cadastro</button> ' + (S.isOwner ? '<button class="btn dng" data-act="cliente-remover" data-c="' + esc(c.id) + '">Remover cliente</button>' : '') + '</section>';
    }
    return h;
  }

  /* ---------- Funil comercial (somente Diretor) ---------- */
  const brl = n => 'R$ ' + (+n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  /* celular (até 620px): funil por abas de etapa e resumo compacto. Redesenha ao cruzar o limite. */
  const MQ = typeof matchMedia === 'function' ? matchMedia('(max-width:620px)') : null;
  const mobile = () => !!(MQ && MQ.matches);
  if (MQ && MQ.addEventListener) MQ.addEventListener('change', () => agenda());
  const ETAPA_CURTA = { lead: 'Lead', contato: 'Contato', proposta: 'Proposta', negociacao: 'Negociação' };
  /* o que pedir ao mover o lead para cada etapa: o=como chegou, v=valor, s=serviços, p=próximo passo */
  const MV = { lead: { p: 1 }, contato: { o: 1, p: 1 }, proposta: { v: 1, s: 1, p: 1 }, negociacao: { v: 1, p: 1 }, cliente: { v: 1, s: 1 }, perdido: { nl: 'Motivo (opcional)' }, saiu: { nl: 'Motivo (opcional)' } };
  const MOVER = ['lead', 'contato', 'proposta', 'negociacao', 'cliente', 'perdido'];
  function cadastraLead(nome, fone) {
    const id = C.novoId(), obj = { nome, fone, servicos: '', valor: 0, origem: '', etapa: 'lead', proxData: '', criado: Date.now(), notas: [], ativ: C.ativAdd({}, 'contato') };
    S.crm.push(Object.assign({ id }, obj)); setDoc('crm', id, obj); audita('lead_criado', nome); S.ui.funilEt = 'lead';
    return id;
  }
  function modalLeadNovo() {
    return '<h2>Novo lead</h2><label class="f"><span>Nome do negócio ou da pessoa</span><input type="text" id="ln-nome" autocomplete="off" autocapitalize="words" enterkeyhint="next"></label>' +
      '<label class="f"><span>WhatsApp</span><input type="tel" id="ln-fone" inputmode="tel" autocomplete="off" placeholder="(38) 9 0000-0000" enterkeyhint="done"></label>' +
      '<button class="btn pri big" data-act="lead-novo-salvar">Cadastrar lead</button><button class="btn ghost big2" data-act="fecha">Cancelar</button>' +
      '<p class="hint">O resto (valor, serviços, retorno) você preenche quando mover o lead de etapa.</p>';
  }
  function salvaLeadNovo() {
    const nome = ($('#ln-nome') || {}).value, fone = ($('#ln-fone') || {}).value;
    if (!String(nome || '').trim()) { toast('Escreva o nome do lead.'); const i = $('#ln-nome'); if (i) i.focus(); return; }
    cadastraLead(nome.trim(), String(fone || '').trim());
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    S.ui.modal = null; toast('Lead cadastrado: ' + nome.trim() + '.'); agenda();
  }
  /* serviços: lista para marcar (os 12 da Vizor) + um campo para o que não estiver na lista */
  function servPicker(p, texto, rotulo) {
    const d = C.servicosDe(texto);
    return '<div class="serv" id="' + p + '-sv"><span>' + esc(rotulo || 'Serviços') + '</span><div class="pills sv">' + C.SERVICOS.map(sv => {
      const on = d.itens.includes(sv);
      return '<label class="pill' + (on ? ' on' : '') + '"><input type="checkbox" name="' + p + '-sv" value="' + esc(sv) + '" data-chg="sv-tog"' + (on ? ' checked' : '') + '><span>' + esc(sv) + '</span></label>';
    }).join('') + '</div><label class="f" style="margin:8px 0 0"><span>Outro serviço (se não estiver na lista)</span><input type="text" id="' + p + '-sv-extra" value="' + esc(d.extras.join(', ')) + '" placeholder="Opcional"></label></div>';
  }
  function lerServicos(p) {
    const marc = Array.from(document.querySelectorAll('input[name="' + p + '-sv"]:checked')).map(e => e.value), ex = $('#' + p + '-sv-extra');
    return C.servicosTexto(C.SERVICOS.filter(sv => marc.includes(sv)), ((ex && ex.value) || '').split(',').map(t => t.trim()).filter(Boolean));
  }
  function esperaHtml(x) {
    const on = C.esperaAtiva(x), dias = C.esperaDias(x);
    return '<div class="espera' + (on ? ' on' : '') + '" id="esp-wrap"><label class="row" style="border:0;padding:0"><input type="checkbox" id="esp-on" data-chg="esp-on" data-id="' + esc(x.id) + '"' + (on ? ' checked' : '') + '><span><b>Está esperando uma ação minha</b></span></label>' +
      '<div id="esp-box"' + (on ? '' : ' hidden') + '><label class="f" style="margin:8px 0 2px"><span>O que ele espera? (opcional)</span><input type="text" id="esp-o" data-chg="esp-o" data-id="' + esc(x.id) + '" maxlength="120" placeholder="Ex.: enviar a proposta" value="' + esc(x.esperaO || '') + '"></label>' +
      '<div class="hint" id="esp-desde">' + (on ? (x.esperaDesde ? 'Desde ' + esc(C.fmt(x.esperaDesde)) + (dias ? ', há ' + dias + (dias === 1 ? ' dia' : ' dias') : ', hoje') : '') : '') + '</div></div></div>';
  }
  function moverHtml(x, pre) {
    const pc = pre ? (MV[pre] || {}) : null, oc = k => (pc && pc[k] ? '' : ' hidden');
    const alvos = MOVER.filter(k => k !== x.etapa).concat(x.etapa === 'cliente' ? ['saiu'] : []);
    return '<div class="f"><span>Mover para</span><div class="pills mv" role="radiogroup" aria-label="Mover para">' + alvos.map(k => '<label class="pill' + (k === pre ? ' on' : '') + '"><input type="radio" name="mv-et" value="' + k + '" data-chg="mv-et"' + (k === pre ? ' checked' : '') + '><span>' + esc(C.etapaNome(k)) + '</span></label>').join('') + '</div></div>' +
      '<div id="mv-form"' + (pre ? '' : ' hidden') + '>' +
      '<label class="f mv-o"' + oc('o') + '><span>Como chegou</span><select id="mv-origem"><option value="">Não informar</option>' + ORIGENS.map(o => '<option' + (x.origem === o ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></label>' +
      '<label class="f mv-v"' + oc('v') + '><span>Valor por mês (R$)</span><input type="number" id="mv-valor" min="0" inputmode="decimal" value="' + esc(x.valor || '') + '"></label>' +
      '<div class="mv-s"' + oc('s') + '>' + servPicker('mv', x.servicos, 'Serviços') + '</div>' +
      '<label class="f mv-p"' + oc('p') + '><span>Próximo passo em</span><select id="mv-prox">' + [1, 2, 3, 5, 7, 15, 30].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + (n === 1 ? 'amanhã' : n + ' dias') + '</option>').join('') + '<option value="0">Sem retorno marcado</option></select></label>' +
      '<label class="f"><span id="mv-nl">Anotação (opcional)</span><textarea id="mv-nota" rows="2"></textarea></label>' +
      (x.propria ? '' : '<p class="hint" id="mv-dica"' + (pre === 'cliente' ? '' : ' hidden') + '>Sem valor por mês, este cliente não entra na previsão de faturamento. Marque também os serviços, para a análise por serviço.</p>') +
      '<button class="btn pri big" id="mv-btn" data-act="mover-salvar" data-id="' + esc(x.id) + '">' + (pre ? 'Mover para ' + esc(C.etapaNome(pre)) : 'Mover') + '</button></div>';
  }
  function aplicaMover(et) {
    const c = MV[et] || {}, f = $('#mv-form'); if (!f) return;
    f.hidden = false;
    [['o', '.mv-o'], ['v', '.mv-v'], ['s', '.mv-s'], ['p', '.mv-p']].forEach(a => { const b = f.querySelector(a[1]); if (b) b.hidden = !c[a[0]]; });
    const nl = $('#mv-nl'); if (nl) nl.textContent = c.nl || 'Anotação (opcional)';
    const dica = $('#mv-dica'); if (dica) dica.hidden = et !== 'cliente';
    const btn = $('#mv-btn'); if (btn) btn.textContent = 'Mover para ' + C.etapaNome(et);
    document.querySelectorAll('.pills.mv .pill').forEach(l => l.classList.toggle('on', !!l.querySelector('input:checked')));
  }
  function moverLead(id) {
    const x = S.crm.find(l => l.id === id), marcado = document.querySelector('input[name=mv-et]:checked');
    if (!x) return; if (!marcado) { toast('Toque para qual etapa o lead vai.'); return; }
    const et = marcado.value, c = MV[et] || {}, hj = C.hoje(), nota = ($('#mv-nota') || {}).value.trim(), antes = x.etapa;
    const campos = { etapa: et, proxData: '' };
    if (['contato', 'proposta', 'negociacao', 'cliente'].includes(et)) campos.ultimoToque = hj;
    if (c.v) campos.valor = +$('#mv-valor').value || 0;
    if (c.s) campos.servicos = lerServicos('mv');
    if (c.o && $('#mv-origem').value) campos.origem = $('#mv-origem').value;
    if (c.p) { const dias = +$('#mv-prox').value || 0; campos.proxData = dias ? C.somaDias(hj, dias) : ''; }
    const tp = C.ativDaEtapa(antes, et); let at = C.ativLista(x);
    if (tp) at = C.ativAdd({ ativ: at }, tp, { v: tp === 'venda' ? (campos.valor != null ? campos.valor : x.valor || 0) : 0, n: nota });
    campos.ativ = at;
    if (nota) campos.notas = (Array.isArray(x.notas) ? x.notas : []).concat([{ em: Date.now(), t: nota, por: S.perm.pessoa || '' }]);
    Object.assign(x, campos); updDoc('crm', id, campos); converteLead(id, x);
    audita('lead_movido', x.nome + ': ' + C.etapaNome(antes) + ' para ' + C.etapaNome(et));
    if (C.ETAPAS_ABERTAS.includes(et)) S.ui.funilEt = et;
    S.ui.modal = null; toast(x.nome + ' foi para ' + C.etapaNome(et) + (campos.proxData ? '. Retorno em ' + C.fmt(campos.proxData) + '.' : '.')); agenda();
  }
  /* setinha do cartão: avança uma etapa sem abrir a ficha, com Desfazer. Para virar cliente abre a ficha, que pede valor e serviços */
  function avancaLead(id) {
    const x = S.crm.find(l => l.id === id), para = x && C.proxEtapa(x.etapa); if (!para) return;
    if (para === 'cliente') { S.ui.modal = { tipo: 'lead', id, pre: 'cliente' }; agenda(); return; }
    const antes = { etapa: x.etapa, proxData: x.proxData || '', ultimoToque: x.ultimoToque || '', ativ: C.ativLista(x).slice() };
    const campos = C.leadAvanca(x, para, C.hoje());
    Object.assign(x, campos); updDoc('crm', id, campos);
    audita('lead_movido', x.nome + ': ' + C.etapaNome(antes.etapa) + ' para ' + C.etapaNome(para));
    toast(x.nome + ' foi para ' + C.etapaNome(para) + '.', { t: 'Desfazer', f: () => {
      const l = S.crm.find(k => k.id === id); if (!l) return;
      Object.assign(l, antes); updDoc('crm', id, antes);
      audita('lead_movido', l.nome + ': voltou para ' + C.etapaNome(antes.etapa));
      toast(l.nome + ' voltou para ' + C.etapaNome(antes.etapa) + '.'); agenda();
    } });
    agenda();
  }
  const porEspera = (a, b) => (C.esperaAtiva(b) - C.esperaAtiva(a)) || (b.valor || 0) - (a.valor || 0);
  /* quem está esperando uma ação sua: lista curta no topo do funil, com "Já fiz" */
  function blocoEspera() {
    const l = C.crmFollowups(S, S.crm).filter(f => f.tipo === 'espera'); if (!l.length) return '';
    return '<section class="card espera-lista"><h2>Esperando você (' + l.length + ')</h2>' + l.slice(0, 3).map(f => '<div class="row"><span class="tt"><b>' + esc(f.cliente) + '</b><span class="hint">' + esc((f.o || 'Sem detalhe') + ' · ' + (f.dias ? 'há ' + f.dias + (f.dias === 1 ? ' dia' : ' dias') : 'desde hoje')) + '</span></span><button class="btn sm" data-act="lead" data-id="' + esc(f.contatoId) + '">Abrir</button><button class="btn sm pri" data-act="espera-ok" data-id="' + esc(f.contatoId) + '">Já fiz</button></div>').join('') + (l.length > 3 ? '<div class="hint">e mais ' + (l.length - 3) + '. Veja todos na Prospecção.</div>' : '') + '</section>';
  }
  function leadCard(x) {
    const base = x.ultimoToque || (x.criado ? C.iso(new Date(+x.criado)) : ''), dias = base ? -C.diff(base) : null;
    const f = C.crmFollowups(S, [x])[0];
    const prox = C.proxEtapa(x.etapa), seta = !prox ? '' : prox === 'cliente'
      ? '<button type="button" class="lead-next fecha" data-act="lead-next" data-id="' + esc(x.id) + '" aria-label="Fechar ' + esc(x.nome) + ' como cliente" title="Virou cliente">' + icon('check') + '</button>'
      : '<button type="button" class="lead-next" data-act="lead-next" data-id="' + esc(x.id) + '" aria-label="Mover ' + esc(x.nome) + ' para ' + esc(C.etapaNome(prox)) + '" title="Mover para ' + esc(C.etapaNome(prox)) + '">' + icon('arrow') + '</button>';
    return '<div class="lead" data-act="lead" data-id="' + esc(x.id) + '" tabindex="0">' + seta + '<b>' + esc(x.nome) + '</b>' + (x.valor && !x.propria ? '<div>' + brl(x.valor) + ' por mês</div>' : '') + '<div class="hint">' + esc(x.servicos || 'Serviços a definir') + '</div>' + (C.esperaAtiva(x) && x.esperaO ? '<div class="espera-o">Espera: ' + esc(x.esperaO) + '</div>' : '') +
      '<div class="row wrap" style="border:0;padding:6px 0 0"><span class="hint">' + (dias == null ? 'Sem registro de contato' : dias === 0 ? 'Contato hoje' : 'Último contato há ' + dias + 'd') + '</span>' + (f ? '<span class="chip ' + (f.n === 'crit' ? 'crit' : 'warn') + '">' + (f.tipo === 'espera' ? 'Esperando você' : 'Retornar') + '</span>' : '') + (x.proxData ? '<span class="chip">Retorno ' + C.fmt(x.proxData) + '</span>' : '') + (x.propria ? '<span class="chip acc">Conta própria</span>' : '') + '</div></div>';
  }
  function viewFunil() {
    const r = C.crmResumo(S.crm), fu = C.crmFollowups(S, S.crm), mob = mobile();
    const resumo = '<div class="fu-resumo"><span><b>' + r.abertos + '</b> em andamento</span><span><b>' + brl(r.valorAberto) + '</b> em aberto</span><span' + (fu.length ? ' class="al"' : '') + '><b>' + fu.length + '</b> esperando você</span></div>';
    let h = '<div class="head fu-head"><div><h1>Funil comercial</h1><div class="hint solo-d">Só o Diretor vê o CRM. O Head de Projetos não tem acesso.</div></div>' + resumo + '<span class="sp"></span><button class="btn pri" data-act="lead">Novo lead</button><button class="btn solo-d" data-act="reg">Registrar</button></div>' + faixaHoje() + blocoEspera();
    if (mob) {
      h += '<section class="kpis mini">' + kpi('Em andamento', r.abertos, '', false) + kpi('Em negociação', brl(r.valorNegociacao), '', false) + kpi('Esperando você', fu.length, '', fu.length > 0) + '</section>';
      const ab = C.ETAPAS_ABERTAS; let et = S.ui.funilEt; if (!ab.includes(et)) et = ab.find(k => S.crm.some(x => x.etapa === k)) || 'lead';
      const l = S.crm.filter(x => x.etapa === et).sort(porEspera);
      h += '<div class="etabs" role="tablist" aria-label="Etapas do funil">' + ab.map(k => '<button role="tab" class="etab' + (k === et ? ' on' : '') + '" aria-selected="' + (k === et ? 'true' : 'false') + '" data-act="fu-et" data-et="' + k + '"><span>' + ETAPA_CURTA[k] + '</span><b>' + S.crm.filter(x => x.etapa === k).length + '</b></button>').join('') + '</div>' +
        '<div class="deite hint">Deite o celular para ver todas as colunas lado a lado.</div>' +
        '<section class="colm" aria-label="' + esc(C.etapaNome(et)) + '">' + (l.length ? l.map(leadCard).join('') : '<div class="empty">Nenhum lead em ' + esc(C.etapaNome(et)) + '. Toque em Novo lead ou mova um lead para cá.</div>') + '</section>';
    } else {
      h += '<section class="kpis">' + kpi('Leads em andamento', r.abertos, 'do primeiro contato à negociação', false) + kpi('Valor em aberto', brl(r.valorAberto), 'por mês, se todos fecharem', false) + kpi('Valor em negociação', brl(r.valorNegociacao), (r.porEtapa.negociacao || 0) + ((r.porEtapa.negociacao || 0) === 1 ? ' lead' : ' leads') + ', por mês se fecharem', false) + kpi('Esperando retorno seu', fu.length, 'follow-ups vencidos ou parados', fu.length > 0) + kpi('Clientes ativos', r.clientes, 'no funil como cliente', false) + '</section>';
      h += '<div class="kan">' + C.ETAPAS_ABERTAS.map(k => {
        const l = S.crm.filter(x => x.etapa === k).sort(porEspera);
        return '<section class="col"><h3><span><span class="nl">' + esc(C.etapaNome(k)) + '</span><span class="nc">' + esc(ETAPA_CURTA[k]) + '</span></span><span class="chip">' + l.length + '</span></h3>' + (l.length ? l.map(leadCard).join('') : '<div class="hint" style="padding:8px">Nenhum lead aqui.</div>') + '</section>';
      }).join('') + '</div>';
    }
    const cl = S.crm.filter(x => x.etapa === 'cliente').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const pe = S.crm.filter(x => x.etapa === 'perdido' || x.etapa === 'saiu'), nProp = cl.filter(x => x.propria).length;
    h += '<details class="card" style="margin-top:14px"><summary><b>Clientes ativos (' + (cl.length - nProp) + (nProp ? ' e ' + nProp + (nProp === 1 ? ' conta própria' : ' contas próprias') : '') + ')</b></summary><div style="margin-top:10px">' + (cl.length ? cl.map(x => '<div class="row"><span class="tt">' + esc(x.nome) + '</span>' + (x.propria ? '<span class="chip acc">Conta própria</span>' : '') + (C.esperaAtiva(x) ? '<span class="chip crit">Esperando você</span>' : '') + '<span class="hint">' + esc(x.servicos || '') + '</span><button class="btn sm" data-act="lead" data-id="' + esc(x.id) + '">Abrir</button></div>').join('') : '<div class="hint">Nenhum.</div>') + '</div></details>';
    h += '<details class="card"><summary><b>Perdidos e que saíram (' + pe.length + ')</b></summary><div style="margin-top:10px">' + (pe.length ? pe.map(x => '<div class="row"><span class="tt">' + esc(x.nome) + '</span><span class="chip">' + esc(C.etapaNome(x.etapa)) + '</span><button class="btn sm" data-act="lead" data-id="' + esc(x.id) + '">Abrir</button></div>').join('') : '<div class="hint">Nenhum.</div>') + '</div></details>';
    return h;
  }
  function salvaLead() {
    const m = S.ui.modal, id = m.id || C.novoId(), old = S.crm.find(x => x.id === id) || { criado: Date.now(), notas: [] };
    const nome = $('#l-nome').value.trim(); if (!nome) { toast('Dê um nome para o lead.'); return; }
    const obj = Object.assign({}, old, { nome, fone: $('#l-fone').value.trim(), servicos: lerServicos('l'), valor: +$('#l-valor').value || 0, origem: $('#l-origem').value.trim(), etapa: $('#l-etapa').value, proxData: $('#l-prox').value || '' });
    if ($('#l-propria').checked) obj.propria = true; else delete obj.propria;
    const nota = $('#l-nota').value.trim();
    if (nota) obj.notas = (Array.isArray(old.notas) ? old.notas : []).concat([{ em: Date.now(), t: nota, por: S.perm.pessoa || '' }]);
    if (obj.etapa !== old.etapa && !S.crm.find(x => x.id === id)) obj.ultimoToque = C.hoje();
    const existia = S.crm.find(x => x.id === id); let at = C.ativLista(old);
    if (!existia) at = C.ativAdd({ ativ: at }, 'contato');
    const tp = C.ativDaEtapa(existia ? old.etapa : 'lead', obj.etapa); if (tp) at = C.ativAdd({ ativ: at }, tp, { v: tp === 'venda' ? obj.valor : 0 });
    obj.ativ = at;
    const i = S.crm.findIndex(x => x.id === id); if (i >= 0) S.crm[i] = obj; else S.crm.push(obj);
    const { id: _i, ...doc } = obj; setDoc('crm', id, doc);
    converteLead(id, obj);
    S.ui.modal = null; agenda();
  }

  /* ---------- Alertas ---------- */
  function outboxVisivel() {
    return S.alertas.filter(a => a.canal && (S.perm.editarCliente)).sort((a, b) => (a.status === 'pendente' ? 0 : 1) - (b.status === 'pendente' ? 0 : 1) || (b.criadoEm || 0) - (a.criadoEm || 0)).slice(0, 40);
  }
  function viewAlertas() {
    const v = vis(), al = C.alertasLista(S, v), box = outboxVisivel(), reg = C.regrasDe(S);
    let h = '<div class="head"><div><h1>Alertas</h1><div class="hint">O sistema vigia prazos, ritmo de conteúdo, relatórios e clientes esfriando.</div></div><span class="sp"></span><button class="btn pri" data-act="montar-msgs">Montar mensagens do dia</button></div>';
    h += '<section class="card"><h2>Agora <span class="n">' + al.length + '</span></h2>' + (al.length ? al.slice(0, 40).map(a => {
      const fone = contatoDe(a.resp).whatsapp, tem = C.normalizaFone(fone);
      return '<div class="row wrap"><span class="chip ' + (a.n === 'crit' ? 'crit' : 'warn') + '">' + (a.n === 'crit' ? 'Urgente' : 'Atenção') + '</span><span class="tt"><a class="cli" href="#cliente-' + esc(a.clienteId) + '" style="color:inherit;text-decoration:none">' + esc(a.cliente) + '</a> · ' + esc(a.texto) + '</span><span class="chip">' + esc(a.resp || 'sem responsável') + '</span>' +
        (tem ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(C.waLink(fone, C.msgAlertaUnico(a))) + '">Avisar no WhatsApp</a>' : '') + '<button class="btn sm ghost" data-act="copiar-alerta" data-id="' + esc(a.id) + '">Copiar</button></div>';
    }).join('') : '<div class="empty">Nenhum alerta agora. Carteira em dia.</div>') + '</section>';
    h += '<section class="card"><h2>Fila de envio <span class="n">' + box.filter(x => x.status === 'pendente').length + '</span></h2><p class="hint">Cada pessoa recebe um resumo só, em vez de várias mensagens soltas. Toque em Abrir no WhatsApp, envie, e marque como enviado.</p>';
    h += box.length ? box.map(x => {
      const wa = x.canal === 'whatsapp', ok = x.status !== 'pendente';
      return '<div class="card" style="box-shadow:none;margin-top:10px"><div class="row wrap" style="border:0;padding-top:0"><span class="chip acc">' + (wa ? 'WhatsApp' : 'E-mail') + '</span><span class="tt"><b>' + esc(x.destinatario) + '</b> · ' + esc(C.fmtFull(x.dia || '')) + '</span><span class="chip ' + (x.status === 'enviado' ? 'ok' : x.status === 'dispensado' ? '' : 'warn') + '">' + (x.status === 'enviado' ? 'Enviado' : x.status === 'dispensado' ? 'Dispensado' : 'Pendente') + '</span></div>' +
        '<details><summary class="hint">Ver mensagem</summary><div class="ia-out">' + esc((x.assunto ? x.assunto + '\n\n' : '') + x.texto) + '</div></details>' +
        '<div class="row wrap" style="border:0">' + (!ok ? (wa ? (C.normalizaFone(x.fone) ? '<a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(C.waLink(x.fone, x.texto)) + '">Abrir no WhatsApp</a>' : '<span class="hint">Cadastre o WhatsApp de ' + esc(x.destinatario) + ' em Administração, Equipe e acessos.</span>') : (x.email ? '<a class="btn sm pri" target="_blank" rel="noopener" href="mailto:' + esc(x.email) + '?subject=' + encodeURIComponent(x.assunto || '') + '&body=' + encodeURIComponent(x.texto) + '">Abrir no e-mail</a>' : '<span class="hint">Cadastre o e-mail de ' + esc(x.destinatario) + ' em Administração, Equipe e acessos.</span>')) : '') +
        '<button class="btn sm" data-act="copiar-msg" data-id="' + esc(x.id) + '">Copiar</button>' + (!ok ? '<button class="btn sm" data-act="msg-status" data-id="' + esc(x.id) + '" data-s="enviado">Marcar como enviado</button><button class="btn sm ghost" data-act="msg-status" data-id="' + esc(x.id) + '" data-s="dispensado">Dispensar</button>' : '') + '</div></div>';
    }).join('') : '<div class="empty">Ninguém na fila. Toque em Montar mensagens do dia.</div>';
    h += '<p class="hint">Abrir no e-mail e no WhatsApp depende do aparelho. Se não abrir, use Copiar. O envio automático, sem você tocar em nada, entra na versão da Hostinger.</p></section>';
    if (S.isOwner) {
      h += '<section class="card"><h2>Regras dos alertas</h2><div class="cols">' + [['diasSemContato', 'Avisar cliente esfriando após (dias)'], ['diasSemContatoCrit', 'Marcar urgente após (dias)'], ['relatorioAntecedencia', 'Avisar relatório mensal (dias antes)'], ['diasFollowup', 'Lead parado vira alerta após (dias)']].map(p => '<label class="f"><span>' + p[1] + '</span><input type="number" min="1" max="60" id="rg-' + p[0] + '" value="' + reg[p[0]] + '"></label>').join('') + '<label class="f"><span>Cobrar prazos a partir de</span><input type="date" id="rg-inicio" value="' + esc(C.inicioOp(S) || '') + '"></label></div><p class="hint">Nada com prazo antes desta data é cobrado. Para recomeçar do zero, coloque a data de hoje.</p><button class="btn" data-act="regras-salvar">Salvar regras</button></section>';
    }
    return h;
  }
  async function montarMensagens() {
    const v = vis(), al = C.alertasLista(S, v), hora = new Date().getHours(), nomes = new Set(), dia = C.hoje();
    al.forEach(a => { if (a.resp) nomes.add(a.resp); });
    equipe().forEach(n => { const t = C.tarefas(S, n, v, 0); if (t.atrasadas.length || t.hoje.length) nomes.add(n); });
    let n = 0;
    for (const pessoa of nomes) {
      const tf = C.tarefas(S, pessoa, v, 0);
      if (!tf.atrasadas.length && !tf.hoje.length && !al.some(a => a.resp === pessoa)) continue;
      const texto = C.msgDigest(pessoa, al, tf, hora), ct = contatoDe(pessoa), nAt = tf.atrasadas.length;
      const canais = [['whatsapp', { fone: ct.whatsapp || '' }], ['email', { email: ct.email || '', assunto: C.assuntoEmail(pessoa, nAt) }]];
      for (const [canal, extra] of canais) {
        const id = dia + '_' + C.slug(pessoa) + '_' + canal, ja = S.alertas.find(x => x.id === id);
        if (ja && ja.status !== 'pendente') continue;
        const doc = Object.assign({ canal, destinatario: pessoa, texto, dia, status: 'pendente', criadoEm: Date.now(), por: S.perm.pessoa || '' }, extra);
        const i = S.alertas.findIndex(x => x.id === id); if (i >= 0) S.alertas[i] = Object.assign({ id }, doc); else S.alertas.push(Object.assign({ id }, doc));
        setDoc('alertas', id, doc); n++;
      }
    }
    toast(n ? n + ' mensagens montadas na fila de envio.' : 'Nada para enviar hoje.'); audita('montar_mensagens', n + ' mensagens'); agenda();
  }

  /* ---------- Assistente de IA ---------- */
  const REGRAS_TEXTO = 'Escreva em português do Brasil, em tom próximo e profissional. Nunca use traços: nem travessão, nem hífen separando frases. Use vírgulas e pontos. Não prometa resultados ao cliente. Nunca invente números, datas ou fatos que não estejam nos dados recebidos. Se faltar informação, diga o que falta.';
  const ANTES = 'Você é o assistente interno da Vizor Consultoria, agência de marketing de Três Marias, MG. Quem pergunta é ';
  function erroIA(e) {
    const c = e && e.code;
    return c === 'not_granted' ? 'A IA não foi liberada. Aceite o pedido de permissão quando ele aparecer.' : c === 'rate_limited' ? 'Muitas perguntas seguidas. Espere um minuto e tente de novo.' : 'Não consegui falar com a IA agora. Tente de novo em instantes.';
  }
  async function rodaIA(chave, prompt) {
    if (!S.rt.sample) { toast('A IA não está disponível nesta visualização.'); return; }
    S.ui.ia[chave] = { carregando: true, texto: '' }; agenda();
    try {
      const r = await S.rt.sample(prompt, { cache: false, onText: ({ text }) => { S.ui.ia[chave].texto = C.semTracos(text); const el = document.getElementById('ia-' + chave); if (el) el.textContent = S.ui.ia[chave].texto; } });
      S.ui.ia[chave] = { texto: C.semTracos(r.text || '') };
    } catch (e) { S.ui.ia[chave] = { erro: erroIA(e), texto: '' }; }
    agenda();
  }
  function iaPresenca(cid) {
    const c = cliente(cid); if (!c) return;
    rodaIA('pres_' + cid, ANTES + (S.perm.pessoa || 'alguém da equipe') + '.\n' + REGRAS_TEXTO + '\n\nTarefa: escreva 3 opções curtas (até 3 linhas cada) de mensagem para mandar hoje no grupo de WhatsApp do cliente. O objetivo é manter presença e confiança: pode ser uma referência de conteúdo, um dado útil do setor, um lembrete do que está em andamento ou uma pergunta simples. Numere as opções. Não use nenhum traço.\n\nDados do cliente:\n' + C.contextoCliente(S, c, S.ui.ym));
  }
  function iaResumo(cid) {
    const c = cliente(cid); if (!c) return;
    rodaIA('resumo_' + cid, ANTES + (S.perm.pessoa || 'o gestor') + '.\n' + REGRAS_TEXTO + '\n\nTarefa: com base só nos dados abaixo, escreva (1) um resumo de 5 linhas do que foi entregue e do que ficou pendente no mês, (2) uma pauta de reunião de resultados com 5 tópicos, (3) 3 perguntas que vale fazer ao cliente. Não invente métricas de tráfego, como cliques ou conversões, porque elas não estão nos dados. Diga que esses números precisam vir do gerenciador de anúncios.\n\nDados:\n' + C.contextoCliente(S, c, S.ui.ym));
  }
  function acha(nome) {
    const q = C.slug(nome).toLowerCase(); if (!q) return null;
    const l = vis(); return l.find(c => C.slug(c.nome).toLowerCase() === q) || l.find(c => C.slug(c.nome).toLowerCase().includes(q)) || null;
  }
  function ferramentas() {
    const v = () => vis(), t = [
      { name: 'visao_geral', description: 'Resumo da carteira do usuário: quantos clientes, quantos alertas urgentes, e os principais alertas de hoje.', inputSchema: { type: 'object', properties: {} }, execute: () => { const al = C.alertasLista(S, v()); return { data: C.hoje(), clientes: v().length, alertas_total: al.length, urgentes: al.filter(a => a.n === 'crit').length, principais: al.slice(0, 12).map(a => ({ cliente: a.cliente, aviso: a.texto, responsavel: a.resp, urgente: a.n === 'crit' })) }; } },
      { name: 'listar_clientes', description: 'Lista os clientes visíveis ao usuário com serviços, temperatura e situação.', inputSchema: { type: 'object', properties: {} }, execute: () => v().map(c => { const s = C.saude(S, c, S.ui.ym); return { nome: c.nome, servicos: servicosTxt(c), temperatura: C.tnome(c.temp), situacao: s.n === 'crit' ? 'urgente' : s.n === 'warn' ? 'atenção' : 'em dia', gestao: C.cfg(c).resp.gestao || '' }; }) },
      { name: 'detalhe_cliente', description: 'Detalhes do mês de um cliente pelo nome (ou parte do nome).', inputSchema: { type: 'object', properties: { nome: { type: 'string' } }, required: ['nome'] }, execute: i => { const c = acha(i && i.nome); return c ? C.contextoCliente(S, c, S.ui.ym) : 'Cliente não encontrado na carteira deste usuário.'; } },
      { name: 'tarefas_da_pessoa', description: 'Tarefas atrasadas, de hoje e dos próximos 3 dias de uma pessoa da equipe. Quem não é gestor só consulta as próprias.', inputSchema: { type: 'object', properties: { pessoa: { type: 'string' } }, required: ['pessoa'] }, execute: i => { const p = S.perm.editarCliente ? (i && i.pessoa) : S.perm.pessoa; const x = C.tarefas(S, p, v()); const m = l => l.map(z => ({ cliente: z.c.nome, tarefa: z.titulo, prazo: z.prazo })); return { pessoa: p, atrasadas: m(x.atrasadas), hoje: m(x.hoje), proximas: m(x.proximas) }; } }
    ];
    if (S.isOwner) t.push({ name: 'funil', description: 'Resumo do funil comercial e leads esperando retorno. Só o Diretor.', inputSchema: { type: 'object', properties: {} }, execute: () => ({ resumo: C.crmResumo(S.crm), retornos: C.crmFollowups(S, S.crm).slice(0, 10).map(f => ({ lead: f.cliente, aviso: f.texto })) }) });
    return t;
  }
  const SUGESTOES = ['O que está atrasado hoje?', 'Quais clientes estão esfriando?', 'Como está a carga da equipe?', 'Monte a pauta da reunião de um cliente', 'Escreva uma mensagem de presença para um cliente'];
  function viewIA() {
    let h = '<div class="head"><div><h1>Assistente</h1><div class="hint">Ele lê os dados que você pode ver e responde em linguagem simples. Não envia nada sozinho.</div></div></div>';
    if (!S.rt.sample) h += '<div class="card empty">A IA não está disponível nesta visualização. Abra o sistema pelo claude.ai.</div>';
    h += '<section class="card"><div class="chips">' + SUGESTOES.map(s => '<button class="chip" data-act="sug" data-t="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div><div class="chat" id="chat" aria-live="polite">' +
      (S.ui.chat.length ? S.ui.chat.map(m => '<div class="msg ' + (m.role === 'user' ? 'u' : 'a') + '">' + esc(m.content || (S.ui.chatBusy ? 'Pensando...' : '')) + '</div>').join('') : '<div class="hint">Pergunte alguma coisa, por exemplo: o que está atrasado com a Camilly?</div>') + '</div>' +
      '<div class="compose"><input type="text" id="chat-in" placeholder="Pergunte ao assistente" aria-label="Pergunta"' + (S.rt.sample ? '' : ' disabled') + '><button class="btn pri" data-act="chat-enviar"' + (S.rt.sample && !S.ui.chatBusy ? '' : ' disabled') + '>Enviar</button></div>' +
      (S.ui.chat.length ? '<p><button class="btn sm ghost" data-act="chat-limpar">Limpar conversa</button></p>' : '') + '</section>';
    return h;
  }
  async function enviaChat(texto) {
    texto = String(texto || '').trim(); if (!texto || S.ui.chatBusy || !S.rt.sample) return;
    S.ui.chat.push({ role: 'user', content: texto }); S.ui.chat.push({ role: 'assistant', content: '' }); S.ui.chatBusy = true; redraw(); const cx = $('#chat'); if (cx) cx.scrollTop = cx.scrollHeight;
    let hist = S.ui.chat.slice(0, -1).slice(-12); while (hist.length && hist[0].role !== 'user') hist.shift();
    const msgs = hist.map((m, i) => i === 0 ? { role: 'user', content: ANTES + (S.perm.pessoa || 'alguém da equipe') + ' (papel: ' + papelNome(S.perm.papel) + ').\n' + REGRAS_TEXTO + '\nUse as ferramentas para consultar os dados antes de responder. Hoje é ' + C.fmtFull(C.hoje()) + '. Seja direto e use listas curtas só quando ajudarem.\n\nPergunta: ' + m.content } : m);
    const ult = S.ui.chat[S.ui.chat.length - 1];
    try {
      const r = await S.rt.sample(msgs, { cache: false, tools: ferramentas(), onText: ({ text }) => { ult.content = C.semTracos(text); const nodes = $$('#chat .msg.a'); if (nodes.length) nodes[nodes.length - 1].textContent = ult.content; } });
      ult.content = C.semTracos(r.text || '');
    } catch (e) { ult.content = erroIA(e); }
    S.ui.chatBusy = false; redraw(); const cy = $('#chat'); if (cy) cy.scrollTop = cy.scrollHeight;
  }

  /* ---------- Equipe e acessos (somente Diretor) ---------- */
  function viewEquipe() {
    const nomes = equipe(), ct = contatos();
    let h = '<div class="head"><div><h1>Equipe e acessos</h1><div class="hint">Quem entra, o que vê e como avisar cada pessoa.</div></div></div>';
    h += '<section class="card"><h2>Pessoas da equipe</h2><p class="hint">Estes nomes aparecem como responsáveis nos clientes. O WhatsApp e o e-mail são usados para montar os avisos.</p>' + nomes.map(n => {
      const a = S.acessos.find(x => x.pessoa === n && x.ativo !== false), c = ct[n] || {};
      return '<div class="card" style="box-shadow:none;margin-top:10px"><div class="row wrap" style="border:0;padding-top:0"><b class="tt">' + esc(n) + '</b>' + (a ? '<span class="chip ok">' + esc(papelNome(a.papel)) + '</span>' : n === 'Kaique' ? '<span class="chip acc">Diretor</span>' : '<span class="chip">Sem acesso ao sistema</span>') + (n !== 'Kaique' ? '<button class="btn sm ghost" data-act="pessoa-remover" data-p="' + esc(n) + '">Remover da lista</button>' : '') + '</div>' +
        '<div class="cols"><label class="f"><span>WhatsApp</span><input type="tel" inputmode="tel" placeholder="(38) 99999-9999" value="' + esc(c.whatsapp || '') + '" data-chg="contato" data-p="' + esc(n) + '" data-campo="whatsapp"></label><label class="f"><span>E-mail</span><input type="email" placeholder="nome@empresa.com" value="' + esc(c.email || '') + '" data-chg="contato" data-p="' + esc(n) + '" data-campo="email"></label></div></div>';
    }).join('') + '<div class="row wrap" style="border:0"><input type="text" id="p-nova" placeholder="Nome de uma nova pessoa" style="max-width:280px"><button class="btn" data-act="pessoa-add">Adicionar pessoa</button></div></section>';
    const roles = ['head', 'designer', 'parceiro'];
    h += '<section class="card"><h2>Acessos liberados <span class="n">' + S.acessos.length + '</span></h2>' + (S.acessos.length ? S.acessos.map(a =>
      '<div class="card" style="box-shadow:none;margin-top:10px"><div class="row wrap" style="border:0;padding-top:0"><span class="tt"><b data-uid="' + esc(a.id) + '">' + esc(a.id.slice(0, 8)) + '</b> · ligado a <b>' + esc(a.pessoa || 'ninguém') + '</b></span><span class="chip ' + (a.ativo === false ? '' : 'ok') + '">' + (a.ativo === false ? 'Desativado' : 'Ativo') + '</span></div>' +
      '<div class="cols"><label class="f"><span>Papel</span><select data-chg="acesso-papel" data-id="' + esc(a.id) + '">' + roles.map(r => '<option value="' + r + '"' + (a.papel === r ? ' selected' : '') + '>' + esc(papelNome(r)) + '</option>').join('') + '</select></label><label class="f"><span>Expira em</span><input type="date" value="' + esc(a.expira || '') + '" data-chg="acesso-exp" data-id="' + esc(a.id) + '"></label></div>' +
      (a.papel === 'head' ? '<div class="hint">Vê todos os clientes. Não vê o funil, a equipe nem o sistema.</div>' : '<div class="hint">Clientes liberados: ' + esc(((a.clientes || []).map(id => nomeCli(cliente(id))).filter(Boolean).join(', ')) || (a.papel === 'designer' ? 'os que têm o nome dele como social media' : 'nenhum')) + '</div>') +
      '<div class="row wrap" style="border:0"><button class="btn sm" data-act="acesso-toggle" data-id="' + esc(a.id) + '">' + (a.ativo === false ? 'Reativar' : 'Desativar') + '</button><button class="btn sm dng" data-act="acesso-revogar" data-id="' + esc(a.id) + '">Revogar</button></div></div>').join('') : '<div class="empty">Ninguém além de você tem acesso ainda.</div>') + '</section>';
    h += '<section class="card"><h2>Liberar uma pessoa</h2><ol class="hint" style="padding-left:18px"><li>Cadastre a pessoa em Authentication, Users, no projeto Supabase, usando o e-mail dela.</li><li>A pessoa entra no Vizor Hub com o e-mail e a senha cadastrados e envia o código de usuário que aparece na tela.</li><li>Ela manda o código para você. Cole abaixo e escolha o papel.</li></ol>' +
      (S.rt.user && S.rt.user.search ? '<label class="f"><span>Ou procure pelo nome (colegas da sua organização)</span><input type="text" id="f-busca" data-inp="buscapessoa" placeholder="Digite o nome"></label><div id="res-busca" class="chips"></div>' : '') +
      '<label class="f"><span>Código da pessoa</span><input type="text" id="f-code" autocomplete="off" placeholder="cole aqui o código"></label>' +
      '<div class="cols"><label class="f"><span>Ligar ao nome da equipe</span><select id="f-pessoa"><option value="">Escolha</option>' + nomes.filter(n => n !== 'Kaique').map(n => '<option>' + esc(n) + '</option>').join('') + '</select></label><label class="f"><span>Papel</span><select id="f-papel">' + roles.map(r => '<option value="' + r + '">' + esc(papelNome(r)) + '</option>').join('') + '</select></label><label class="f"><span>Expira em (opcional)</span><input type="date" id="f-exp"></label></div>' +
      '<div class="sec">Clientes liberados (para Designer e Parceiro)</div><div class="cols">' + S.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(c => '<label class="row" style="border:0;padding:2px 0"><input type="checkbox" class="f-cli" value="' + esc(c.id) + '"><span>' + esc(c.nome) + '</span></label>').join('') + '</div>' +
      '<p><button class="btn pri" data-act="acesso-add">Liberar acesso</button></p></section>';
    h += '<section class="card"><h2>Como a segurança funciona</h2><div class="hint"><p><b>Garantido pela plataforma:</b> o funil comercial, a lista de acessos e a auditoria só podem ser lidos pelo dono do sistema, mesmo que alguém tente abrir pelo código. Quem não é convidado não abre nada.</p><p><b>Garantido pelo sistema:</b> cada papel só vê as abas e os clientes dele. Designer e Parceiro só enxergam os clientes liberados. Parceiro pode ter data para expirar.</p><p><b>Limite desta versão:</b> os dados de clientes ficam no mesmo banco e a separação por cliente é feita pela tela. Para isolamento total entre pessoas de fora e para senhas próprias, a versão da Hostinger resolve.</p><p><b>Nunca guarde aqui:</b> senhas de clientes. Use acesso de parceiro no Gerenciador de Negócios da Meta e convite de usuário no Google.</p></div></section>';
    return h;
  }
  async function resolveNomes() {
    const els = $$('[data-uid]'); if (!els.length || !S.rt.user || !S.rt.user.profiles) return;
    try { const ps = await S.rt.user.profiles(els.map(e => e.dataset.uid)); els.forEach(e => { const p = ps[e.dataset.uid]; if (p && p.name && e.isConnected) e.textContent = p.name; }); } catch (e) { /* mantém o código curto */ }
  }
  function salvaContato(p, campo, valor) {
    const ct = clone(contatos()); ct[p] = Object.assign({}, ct[p], { [campo]: valor.trim() });
    S.config.contatos = ct; setDoc('config', 'contatos', ct);
  }
  function liberaAcesso() {
    const code = $('#f-code').value.trim(), pessoa = $('#f-pessoa').value, papel = $('#f-papel').value, exp = $('#f-exp').value;
    if (!/^[A-Za-z0-9_@+.~:-]{3,190}$/.test(code)) { toast('Código inválido. Cole exatamente o que a pessoa enviou.'); return; }
    if (code === S.me.id) { toast('Este é o seu próprio código. Você já é o Diretor.'); return; }
    if (!pessoa) { toast('Escolha a que nome da equipe esta pessoa está ligada.'); return; }
    const clientes = $$('.f-cli').filter(x => x.checked).map(x => x.value);
    if (papel === 'parceiro' && !clientes.length) { toast('Parceiro precisa de pelo menos um cliente liberado.'); return; }
    const doc = { pessoa, papel, clientes, ativo: true, expira: exp || '', criado: Date.now(), por: S.me.id || '' };
    S.acessos = S.acessos.filter(a => a.id !== code).concat([Object.assign({ id: code }, doc)]);
    $('#f-code').value = ''; $('#f-exp').value = ''; $$('.f-cli').forEach(x => { x.checked = false; });
    setDoc('acessos', code, doc); audita('acesso_liberado', pessoa + ' como ' + papel); toast('Acesso liberado para ' + pessoa + '.'); agenda();
  }

  /* ---------- Integrações (somente Diretor) ---------- */
  const INTEGRACOES = [
    { n: 'Claude (IA)', st: 'ativo', t: 'Assistente, ideias de mensagem e resumo do mês já funcionam dentro do sistema.' },
    { n: 'Backup e planilhas', st: 'ativo', t: 'Exporta tudo em JSON (com restauração) e a carteira em planilha CSV que abre no Excel.' },
    { n: 'WhatsApp do agente', st: 'planejado', t: 'Número próprio dentro de cada grupo de cliente: ler, registrar a temperatura e sugerir mensagens, sem envio em massa. Precisa do servidor da Hostinger.' },
    { n: 'Envio automático de e-mail', st: 'planejado', t: 'Resumo diário e alertas urgentes por e-mail, disparados por agendador no servidor.' },
    { n: 'Asaas (cobranças)', st: 'planejado', t: 'Boletos, inadimplência e previsão de caixa. Só o Diretor verá.' },
    { n: 'Meta Ads e Google Ads', st: 'planejado', t: 'Resultados de tráfego puxados direto para o relatório mensal e para a pauta da reunião.' },
    { n: 'Google Meu Negócio', st: 'planejado', t: 'Avaliações e posição no Google dos clientes locais.' },
    { n: 'Reuniões com ata automática', st: 'planejado', t: 'Gravação, ata e tarefas criadas sozinhas depois de cada reunião.' }
  ];
  const API = [['GET /api/clientes', 'Lista de clientes e responsáveis'], ['GET /api/alertas?pessoa=', 'Alertas abertos de uma pessoa'], ['POST /api/alertas/{id}/enviado', 'Marca um aviso como enviado'], ['POST /webhook/whatsapp', 'Mensagens dos grupos, vindas do agente'], ['POST /webhook/asaas', 'Pagamentos confirmados pelo Asaas']];
  function viewIntegracoes() {
    let h = '<div class="head"><div><h1>Integrações</h1><div class="hint">O que já funciona e o que entra na versão da Hostinger.</div></div></div>';
    h += '<section class="card"><h2>Conectores</h2>' + INTEGRACOES.map(i => '<div class="row wrap"><span class="tt"><b>' + esc(i.n) + '</b><div class="hint">' + esc(i.t) + '</div></span><span class="chip ' + (i.st === 'ativo' ? 'ok' : '') + '">' + (i.st === 'ativo' ? 'Ativo' : 'Planejado') + '</span></div>').join('') + '<p class="hint">Por regra da plataforma, esta página não faz chamadas a outros sites nem roda sozinha em segundo plano. Por isso os conectores externos moram no servidor, e este sistema continua sendo a tela e o cérebro dos dados.</p></section>';
    h += '<section class="card"><h2>Backup e exportação</h2><div class="row wrap" style="border:0;padding-top:0"><button class="btn pri" data-act="exp-json"' + (S.rt.downloads ? '' : ' disabled') + '>Baixar backup completo (JSON)</button><button class="btn" data-act="exp-csv"' + (S.rt.downloads ? '' : ' disabled') + '>Baixar carteira (CSV)</button></div>' + (S.rt.downloads ? '' : '<p class="hint">O download não está disponível nesta visualização.</p>') +
      '<label class="f" style="margin-top:12px"><span>Restaurar de um backup (JSON)</span><input type="file" accept=".json,application/json" data-chg="arquivo-backup"></label>' + previewImport() + '</section>';
    h += '<section class="card"><h2>API do sistema (versão Hostinger)</h2><p class="hint">Este é o desenho das portas de entrada que o servidor vai expor. Os dados já saem do Hub no formato que o servidor vai importar.</p><div class="scroll-x"><table class="t"><tbody>' + API.map(a => '<tr><td><code>' + esc(a[0]) + '</code></td><td>' + esc(a[1]) + '</td></tr>').join('') + '</tbody></table></div><p class="hint">Chaves e senhas de qualquer serviço ficam só no servidor. Nunca digite chaves neste sistema.</p></section>';
    return h;
  }
  function previewImport() {
    const p = S.ui.importPrev; if (!p) return '';
    return '<div class="ia-out"><b>' + esc(p.nome) + '</b>\n' + (p.erros.length ? 'Problemas encontrados:\n' + p.erros.slice(0, 8).map(e => '• ' + e).join('\n') : 'Contém ' + p.o.clientes.length + ' clientes, ' + p.o.acoes.length + ' registros mensais e ' + p.o.crm.length + ' contatos do funil. Restaurar vai sobrescrever os registros com o mesmo código.') + '</div>' + (p.erros.length ? '' : '<p><button class="btn pri" data-act="restaurar">Restaurar agora</button> <button class="btn ghost" data-act="restaurar-cancela">Cancelar</button></p>');
  }
  async function baixa(nome, dados, msg) {
    if (!S.rt.downloads) return toast('Download indisponível aqui.');
    try { await S.rt.downloads.save({ filename: nome, data: dados }); toast(msg || 'Arquivo pronto.'); } catch (e) { if (!e || e.code !== 'declined') toast('Não consegui baixar o arquivo.'); }
  }
  async function restaurar() {
    const p = S.ui.importPrev; if (!p || p.erros.length) return; const o = p.o; let n = 0;
    S.ui.importPrev = { nome: 'Restaurando...', erros: [], o: { clientes: [], acoes: [], crm: [] }, busy: true }; agenda();
    const lote = async (col, arr) => { for (const x of arr) { const { id, ...doc } = x; await setDoc(col, id, doc); n++; if (n % 20 === 0) await wait(300); } };
    await lote('clientes', o.clientes); await lote('acoes', o.acoes); await lote('crm', o.crm);
    for (const id of Object.keys(o.config || {})) { await setDoc('config', id, o.config[id]); n++; }
    S.ui.importPrev = null; audita('backup_restaurado', n + ' registros'); toast(n + ' registros restaurados.'); agenda();
  }

  /* ---------- Sistema (somente Diretor) ---------- */
  const COLECOES = ['clientes', 'acoes', 'config', 'alertas', 'crm', 'acessos', 'auditoria'];
  async function rodaTestes() {
    S.ui.tests = { carregando: true }; agenda();
    const core = window.VizorTests ? window.VizorTests(C).rodar() : [], rt = [];
    const chk = (nome, ok, det) => rt.push({ nome, ok: !!ok, erro: ok ? '' : det || '' });
    chk('Banco de dados disponível', S.rt.db, 'sem banco');
    chk('Identidade da pessoa reconhecida', S.me.id, 'sem id de usuário');
    chk('IA disponível', S.rt.sample, 'sem IA nesta visualização');
    chk('Download disponível', S.rt.downloads, 'sem download nesta visualização');
    chk('Você é o dono (Diretor)', S.isOwner && S.perm.papel === 'diretor', 'quem roda os testes precisa ser o Diretor');
    try {
      const ref = S.rt.db.doc('alertas/_teste'); await ref.set({ t: 1, em: Date.now() });
      const g = await ref.get(); chk('Gravar e ler no banco', g.exists && g.data().t === 1, 'não leu o que gravou');
      await ref.delete(); const g2 = await ref.get(); chk('Apagar no banco', !g2.exists, 'documento de teste ficou');
    } catch (e) { chk('Gravar e ler no banco', false, (e && e.code) || String(e)); }
    chk('Regras de acesso: Designer não vê o funil', !C.podeSecao(C.permissoes({ papel: 'designer', pessoa: 'x' }, false), 'funil'), 'designer viu o funil');
    S.ui.tests = { core, rt, em: Date.now() }; agenda();
  }
  function viewSistema() {
    const t = S.ui.tests, cont = { clientes: S.clientes.length, acoes: Object.keys(S.acoes).length, config: Object.keys(S.config).length, alertas: S.alertas.length, crm: S.crm.length, acessos: S.acessos.length, auditoria: S.auditoria.length };
    let h = '<div class="head"><div><h1>Sistema</h1><div class="hint">Versão ' + esc(C.VERSAO) + ' · conferência e histórico</div></div><span class="sp"></span><button class="btn pri" data-act="testes">Rodar autoteste</button></div>';
    h += '<section class="card"><h2>Banco de dados</h2><div class="scroll-x"><table class="t"><tbody>' + COLECOES.map(c => '<tr><td>' + c + '</td><td>' + cont[c] + ' registros</td><td class="hint">' + ({ crm: 'só o Diretor lê e escreve', acessos: 'só o Diretor escreve; cada pessoa lê o próprio', auditoria: 'só o Diretor lê', config: 'só o Diretor escreve' }[c] || 'quem tem acesso') + '</td></tr>').join('') + '</tbody></table></div></section>';
    if (t && t.carregando) h += '<section class="card">Rodando testes...</section>';
    else if (t) {
      const todos = t.core.concat(t.rt), falhas = todos.filter(x => !x.ok);
      h += '<section class="card"><h2>Autoteste <span class="n">' + (todos.length - falhas.length) + '/' + todos.length + '</span></h2><p class="' + (falhas.length ? 'bad-t' : 'ok-t') + '"><b>' + (falhas.length ? falhas.length + ' falha(s). Veja abaixo.' : 'Tudo certo.') + '</b></p>' + todos.map(x => '<div class="row wrap"><span class="chip ' + (x.ok ? 'ok' : 'crit') + '">' + (x.ok ? 'OK' : 'Falhou') + '</span><span class="tt">' + esc(x.nome) + (x.ok ? '' : '<div class="hint">' + esc(x.erro) + '</div>') + '</span></div>').join('') + '</section>';
    }
    h += '<section class="card"><h2>Últimas ações</h2>' + (S.auditoria.length ? S.auditoria.slice(0, 30).map(a => '<div class="row wrap"><span class="hint" style="min-width:110px">' + esc(new Date(a.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</span><span class="tt"><b>' + esc(a.pessoa || 'alguém') + '</b> · ' + esc(a.acao) + (a.det ? ' · ' + esc(a.det) : '') + '</span></div>').join('') : '<div class="empty">Nada registrado ainda.</div>') + '</section>';
    return h;
  }

  /* ---------- Janelas ---------- */
  function viewModal() {
    const m = S.ui.modal; if (!m) return '';
    let c = '';
    if (m.tipo === 'cliente-novo') {
      c = '<h2>Novo cliente</h2><label class="f"><span>Nome</span><input type="text" id="n-nome"></label><div class="row wrap" style="border:0"><label class="row" style="border:0;padding:0"><input type="checkbox" id="n-trafego"><span>Tráfego pago</span></label><label class="row" style="border:0;padding:0"><input type="checkbox" id="n-social"><span>Social media</span></label><label class="row" style="border:0;padding:0"><input type="checkbox" id="n-outros" data-chg="outros-box" data-p="n"><span>Outros</span></label><label class="row" style="border:0;padding:0"><input type="checkbox" id="n-proj" data-chg="proj-box" data-p="n"><span>Projeto (sem ser mensal)</span></label></div>' + camposOutros('n', {}) + camposProjeto('n', true) + '<div class="cols"><label class="f"><span>Conteúdos por mês</span><input type="number" min="0" max="60" id="n-qtd" placeholder="12"></label><label class="f"><span>Gestão</span>' + selResp('n-rg', S.perm.pessoa || 'Kaique', false) + '</label></div><div class="row wrap" style="border:0"><button class="btn pri" data-act="cliente-criar">Criar cliente</button><button class="btn ghost" data-act="fecha">Cancelar</button></div>';
    } else if (m.tipo === 'lead-novo') {
      c = modalLeadNovo();
    } else if (m.tipo === 'lead') {
      const x = S.crm.find(l => l.id === m.id);
      if (!x) { c = modalLeadNovo(); } else {
        const d = x;
        c = '<h2>' + esc(x.nome) + (x.propria ? ' <span class="chip acc">Conta própria</span>' : '') + '</h2><div class="hint">' + esc(C.etapaNome(x.etapa)) + (x.fone ? '. ' + esc(x.fone) : '') + '</div>' +
          '<div class="row wrap" style="border:0;padding:8px 0 4px"><button class="btn" data-act="lead-toque" data-id="' + esc(x.id) + '">Falei com ele agora</button>' + (C.normalizaFone(x.fone) ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(C.waLink(x.fone, 'Olá ' + x.nome + ', tudo bem?')) + '">WhatsApp</a>' : '') + '</div>' +
          esperaHtml(x) +
          moverHtml(x, m.pre) +
          (Array.isArray(x.notas) && x.notas.length ? x.notas.slice(-3).map(n => '<div class="note">' + esc(n.t) + '</div>').join('') : '') +
          '<details class="ficha"' + (x.etapa === 'cliente' ? ' open' : '') + '><summary>Editar ficha completa</summary><label class="f"><span>Nome</span><input type="text" id="l-nome" value="' + esc(d.nome || '') + '"></label><div class="cols"><label class="f"><span>WhatsApp</span><input type="tel" id="l-fone" value="' + esc(d.fone || '') + '"></label><label class="f"><span>Valor por mês (R$)</span><input type="number" min="0" id="l-valor" value="' + esc(d.valor || '') + '"></label></div>' + servPicker('l', d.servicos, x.etapa === 'cliente' ? 'Serviços contratados' : 'Serviços de interesse') + '<div class="cols"><label class="f"><span>Etapa</span><select id="l-etapa">' + C.ETAPAS.map(e => '<option value="' + e.k + '"' + (d.etapa === e.k ? ' selected' : '') + '>' + e.n + '</option>').join('') + '</select></label><label class="f"><span>Retorno combinado</span><input type="date" id="l-prox" value="' + esc(d.proxData || '') + '"></label></div><label class="f"><span>Como chegou</span><input type="text" id="l-origem" value="' + esc(d.origem || '') + '" placeholder="Porta a porta, indicação, Instagram"></label>' +
          '<label class="row" style="border:0;padding:0"><input type="checkbox" id="l-propria"' + (d.propria ? ' checked' : '') + '><span>Conta própria</span></label><p class="hint" style="margin:2px 0 10px">Você gerencia como cliente na Operação, mas ela não entra em faturamento, ticket médio, contagem de clientes nem indicadores.</p>' +
          '<label class="f"><span>Nova nota</span><textarea id="l-nota"></textarea></label><button class="btn pri" data-act="lead-salvar">Salvar ficha</button></details>' +
          '<div class="row wrap" style="border:0"><button class="btn dng" data-act="lead-excluir" data-id="' + esc(x.id) + '">Excluir</button><button class="btn ghost" data-act="fecha">Fechar</button></div>';
      }
    } else if (m.tipo === 'reg') {
      c = modalRegistro(m);
    } else if (m.tipo === 'confirma') {
      c = '<h2>' + esc(m.titulo) + '</h2><p>' + esc(m.texto) + '</p><div class="row wrap" style="border:0"><button class="btn dng" data-act="confirma-sim">' + esc(m.botao || 'Confirmar') + '</button><button class="btn ghost" data-act="fecha">Cancelar</button></div>';
    } else if (m.tipo === 'copia') {
      c = '<h2>Copie o texto</h2><p class="hint">O navegador não deixou copiar sozinho. Selecione tudo e copie.</p><textarea id="copia-t" rows="8" readonly>' + esc(m.texto) + '</textarea><p><button class="btn" data-act="fecha">Fechar</button></p>';
    }
    return '<div class="veil' + (['lead', 'lead-novo', 'reg'].includes(m.tipo) ? ' vtop' : '') + '" data-act="veil" role="dialog" aria-modal="true"><div class="sheet">' + c + '</div></div>';
  }
  function confirma(titulo, texto, botao, fn) { S.ui.modal = { tipo: 'confirma', titulo, texto, botao, fn }; agenda(); }

  /* ---------- eventos ---------- */
  function onClick(e) {
    if (S.ui.apps && !e.target.closest('.appsmenu,.appsbtn')) { S.ui.apps = false; agenda(); }
    const el = e.target.closest('[data-act]'); if (!el) return;
    if (el.matches('input,select,textarea')) return;
    const a = el.dataset.act;
    if (a === 'veil') { if (e.target !== el) return; S.ui.modal = null; agenda(); return; }
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur && document.activeElement !== el) document.activeElement.blur();
    const d = el.dataset;
    switch (a) {
      case 'go': go(d.r); break;
      case 'tema': trocaTema(); break;
      case 'hub': if (el.tagName === 'A') e.preventDefault(); irParaInicio(); break;
      case 'modulo': abreModulo(d.m); break;
      case 'apps': S.ui.apps = !S.ui.apps; agenda(); break;
      case 'ia-pros': iaProspeccao(d.id); break;
      case 'pros-add': {
        const nome = $('#pr-nome').value.trim(); if (!nome) { toast('Escreva o nome do lead.'); break; }
        cadastraLead(nome, $('#pr-fone').value.trim());
        $('#pr-nome').value = ''; $('#pr-fone').value = ''; toast('Lead cadastrado: ' + nome + '.'); agenda(); break;
      }
      case 'todas': S.ui.todas[d.b] = true; agenda(); break;
      case 'reg': S.ui.modal = { tipo: 'reg', leadId: d.id || '' }; agenda(); break;
      case 'reg-salvar': salvaRegistro(); break;
      case 'ind-per': S.ui.indPer = d.p; S.ui.indOff = 0; agenda(); break;
      case 'ind-nav': S.ui.indOff = Math.min(0, (S.ui.indOff || 0) + (+d.n || 0)); agenda(); break;
      case 'ativ-del': { const x = S.crm.find(l => l.id === d.id), i = +d.i; if (x && Array.isArray(x.ativ) && x.ativ[i]) confirma('Apagar este registro?', C.ativNome(x.ativ[i].t) + ' com ' + x.nome + ' em ' + C.fmtFull(x.ativ[i].d) + '. O número nos indicadores diminui. A etapa do lead não muda.', 'Apagar', () => { x.ativ = x.ativ.filter((_, k) => k !== i); updDoc('crm', x.id, { ativ: x.ativ }); audita('registro_apagado', x.nome); }); break; }
      case 'ctab': S.ui.cliTab = d.t; agenda(); break;
      case 'ver-velhas': S.ui.cliTab = 'mes'; S.ui.ab.velhas = true; agenda(); break;
      case 'ab': S.ui.ab[d.k] = !S.ui.ab[d.k]; agenda(); break;
      case 'est-ed': S.ui.estEd = d.c; agenda(); break;
      case 'est-cancel': S.ui.estEd = null; agenda(); break;
      case 'est-salvar': { const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const v = String(($('#c-est') || {}).value || '').trim(); gravaCliente(c, { estrategia: v, estrategiaEm: C.hoje() }); S.ui.estEd = null; audita('estrategia_editada', c.nome); toast('Estratégia salva.'); break; }
      case 'mais': S.ui.mais = !S.ui.mais; agenda(); break;
      case 'abrir': go('clientes', d.c); break;
      case 'filtro': S.ui.filtro = d.f; agenda(); break;
      case 'mes': S.ui.ym = C.mesPermitido(S, C.somaMes(S.ui.ym, +d.d)); agenda(); break;
      case 'temp': { const c = cliente(d.c); if (c && S.perm.editarCliente) { gravaCliente(c, { temp: +d.t }); audita('temperatura', c.nome + ' para ' + C.tnome(d.t)); } break; }
      case 'falei': { const c = cliente(d.c); if (c) { gravaCliente(c, { ultimoContato: C.hoje() }); toast('Contato de hoje registrado.'); } break; }
      case 'nota-add': { const c = cliente(d.c), t = ($('#nota-t') || {}).value; if (c && t && t.trim()) { $('#nota-t').value = ''; const notas = (Array.isArray(c.notas) ? c.notas : []).concat([{ em: Date.now(), t: t.trim(), por: S.perm.pessoa || '' }]); gravaCliente(c, { notas }); toast('Nota salva.'); } break; }
      case 'nova-acao': {
        const c = cliente(S.ui.clienteId); if (!c || !S.perm.editarCliente) break;
        const ym = S.ui.ym, tipo = $('#na-tipo').value, t = $('#na-t').value.trim(), prazo = $('#na-p').value || '', resp = $('#na-r').value;
        if (!t) { toast('Escreva o tema ou o que precisa ser feito.'); $('#na-t').focus(); break; }
        const dm = C.mesDoc(S, c.id, ym);
        if (tipo === 'ct') {
          if (dm.conteudos.length >= 60) { toast('O máximo é 60 conteúdos por mês.'); break; }
          dm.conteudos.push({ t, r: false, a: false, g: false, prazo, resp });
          gravaMes(c.id, ym, { qtd: dm.conteudos.length, conteudos: dm.conteudos });
          toast('Conteúdo ' + dm.conteudos.length + ' registrado em ' + C.nomeMes(ym) + '.');
        } else {
          dm.extras.push({ t, prazo, resp: resp || C.cfg(c).resp.gestao || '', feito: false });
          gravaMes(c.id, ym, { extras: dm.extras });
          toast('Ação registrada em ' + C.nomeMes(ym) + '.');
        }
        ['#na-t', '#na-p'].forEach(q => { const e = $(q); if (e) e.value = ''; });
        audita('acao_registrada', c.nome + ' ' + ym + ' ' + (tipo === 'ct' ? 'conteúdo' : 'ação'));
        break;
      }
      case 'cliente-novo': S.ui.modal = { tipo: 'cliente-novo' }; agenda(); break;
      case 'cliente-criar': {
        const nome = $('#n-nome').value.trim(); if (!nome) { toast('Dê um nome ao cliente.'); break; }
        const id = C.novoId(), social = $('#n-social').checked, trafego = $('#n-trafego').checked, q = $('#n-qtd').value, rg = $('#n-rg').value, ou = leOutros('n'); if (!ou) break;
        const pj = $('#n-proj').checked ? leProjeto('n', true) : { vazio: true }; if (!pj) break;
        const doc = { nome, criado: Date.now(), temp: 4, trafego, social, outros: ou.outros, outrosTxt: ou.outrosTxt, outrosAcao: ou.outrosAcao, outrosQtd: ou.outrosQtd, qtdSocial: C.qtdOk(q) && q !== '' ? Math.floor(+q) : null, resp: { gestao: rg, social: '', trafego: trafego ? rg : '', outros: ou.outros ? (ou.ro || rg) : '' } };
        if (pj.projeto) { pj.projeto.resp = pj.projeto.resp || rg; doc.projetos = [pj.projeto]; }
        S.clientes.push(Object.assign({ id }, doc)); setDoc('clientes', id, doc); audita('cliente_criado', nome); S.ui.modal = null; go('clientes', id); break;
      }
      case 'cliente-salvar': {
        const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const nome = $('#c-nome').value.trim(); if (!nome) { toast('O nome não pode ficar vazio.'); break; }
        const q = $('#c-qtd').value, ou = leOutros('c'); if (!ou) break;
        gravaCliente(c, { nome, trafego: $('#c-trafego').checked, social: $('#c-social').checked, outros: ou.outros, outrosTxt: ou.outrosTxt, outrosAcao: ou.outrosAcao, outrosQtd: ou.outrosQtd, qtdSocial: q !== '' && C.qtdOk(q) ? Math.floor(+q) : null, resp: { gestao: $('#c-rg').value, social: $('#c-rs').value, trafego: $('#c-rt').value, outros: ou.ro } });
        audita('cliente_editado', nome); toast('Cadastro salvo.'); break;
      }
      case 'pj-criar': {
        const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const pj = leProjeto('np', true); if (!pj) break;
        pj.projeto.resp = pj.projeto.resp || ''; gravaProjetos(c, C.projetosDe(c).concat([pj.projeto])); audita('projeto_criado', c.nome + ': ' + pj.projeto.nome); toast('Projeto criado.'); break;
      }
      case 'pj-acao-add': {
        const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const t = ($('#pa-t-' + d.p) || {}).value || '', dt = ($('#pa-d-' + d.p) || {}).value || '';
        if (!t.trim()) { toast('Escreva o que precisa ser feito.'); break; }
        const ps = JSON.parse(JSON.stringify(C.projetosDe(c))), p = ps.find(x => x.id === d.p); if (!p) break;
        p.acoes = (p.acoes || []).concat([{ id: C.novoId(), t: t.trim().slice(0, 160), prazo: dt, resp: '', feito: false }]); gravaProjetos(c, ps); break;
      }
      case 'pj-acao-del': { const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const ps = JSON.parse(JSON.stringify(C.projetosDe(c))), p = ps.find(x => x.id === d.p); if (!p) break; p.acoes = (p.acoes || []).filter(x => x.id !== d.a); gravaProjetos(c, ps); break; }
      case 'pj-remover': { const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const p = C.projetosDe(c).find(x => x.id === d.p); if (!p) break; confirma('Remover o projeto ' + (p.nome || '') + '?', 'Isso apaga o projeto e todas as ações dele. Não dá para desfazer.', 'Remover projeto', () => { gravaProjetos(c, C.projetosDe(c).filter(x => x.id !== d.p)); audita('projeto_removido', c.nome + ': ' + (p.nome || '')); }); break; }
      case 'cliente-remover': { const c = cliente(d.c); if (!c) break; confirma('Remover ' + c.nome + '?', 'Isso apaga o cliente e todo o histórico mensal dele. Não dá para desfazer. Faça um backup antes se tiver dúvida.', 'Remover de vez', () => removeCliente(c.id)); break; }
      case 'lead': S.ui.modal = d.id ? { tipo: 'lead', id: d.id } : { tipo: 'lead-novo' }; agenda(); break;
      case 'lead-next': avancaLead(d.id); break;
      case 'espera-ok': {
        const x = S.crm.find(l => l.id === d.id); if (!x) break;
        const antes = { espera: x.espera === true, esperaDesde: x.esperaDesde || '', esperaO: x.esperaO || '' }, novo = { espera: false, esperaDesde: '', esperaO: '' };
        Object.assign(x, novo); updDoc('crm', x.id, novo); audita('lead_espera', x.nome + ': não espera mais');
        toast(x.nome + ' saiu de Esperando você.', { t: 'Desfazer', f: () => { const l = S.crm.find(k => k.id === d.id); if (!l) return; Object.assign(l, antes); updDoc('crm', l.id, antes); agenda(); } });
        agenda(); break;
      }
      case 'lead-novo-salvar': salvaLeadNovo(); break;
      case 'mover-salvar': moverLead(d.id); break;
      case 'fu-et': S.ui.funilEt = d.et; agenda(); break;
      case 'lead-salvar': salvaLead(); break;
      case 'lead-toque': { const x = S.crm.find(l => l.id === d.id); if (x) { x.ultimoToque = C.hoje(); x.ativ = C.ativAdd(x, 'conversa'); updDoc('crm', x.id, { ultimoToque: x.ultimoToque, ativ: x.ativ }); toast('Conversa registrada.'); S.ui.modal = null; agenda(); } break; }
      case 'lead-excluir': { const x = S.crm.find(l => l.id === d.id); if (x) confirma('Excluir o lead ' + x.nome + '?', 'Ele some do funil e os registros dele saem dos indicadores. Não dá para desfazer.', 'Excluir', () => { S.crm = S.crm.filter(l => l.id !== x.id); delDoc('crm', x.id); audita('lead_excluido', x.nome); }); break; }
      case 'fecha': S.ui.modal = null; agenda(); break;
      case 'confirma-sim': { const f = S.ui.modal && S.ui.modal.fn; S.ui.modal = null; if (f) f(); agenda(); break; }
      case 'montar-msgs': montarMensagens(); break;
      case 'copiar-alerta': { const al = C.alertasLista(S, vis()).find(x => x.id === d.id); if (al) copiar(C.msgAlertaUnico(al)); break; }
      case 'copiar-msg': { const x = S.alertas.find(m => m.id === d.id); if (x) copiar((x.assunto ? x.assunto + '\n\n' : '') + x.texto); break; }
      case 'msg-status': { const x = S.alertas.find(m => m.id === d.id); if (x) { x.status = d.s; x.em = Date.now(); updDoc('alertas', x.id, { status: d.s, em: x.em, por: S.perm.pessoa || '' }); audita('mensagem_' + d.s, x.destinatario + ' ' + x.canal); agenda(); } break; }
      case 'regras-salvar': { const r = {}; ['diasSemContato', 'diasSemContatoCrit', 'relatorioAntecedencia', 'diasFollowup'].forEach(k => { const v = Math.floor(+$('#rg-' + k).value); r[k] = v >= 1 && v <= 60 ? v : C.REGRAS_PADRAO[k]; }); S.config.regras = r; setDoc('config', 'regras', r); const ini = $('#rg-inicio').value; if (ini && ini !== C.inicioOp(S)) { S.config.inicio = { data: ini }; setDoc('config', 'inicio', { data: ini }); } audita('regras_alterada', JSON.stringify(r) + (ini ? ' inicio ' + ini : '')); toast('Regras salvas.'); agenda(); break; }
      case 'ia-pres': iaPresenca(d.c); break;
      case 'ia-resumo': iaResumo(d.c); break;
      case 'copiar-ia': { const x = S.ui.ia[d.k]; if (x && x.texto) copiar(x.texto); break; }
      case 'sug': { const i = $('#chat-in'); if (/um cliente/.test(d.t)) { if (i) { i.value = d.t.replace('um cliente', ''); i.focus(); } } else enviaChat(d.t); break; }
      case 'chat-enviar': { const i = $('#chat-in'); if (i && i.value.trim()) { const t = i.value; i.value = ''; enviaChat(t); } break; }
      case 'chat-limpar': S.ui.chat = []; agenda(); break;
      case 'copiar-codigo': copiar(S.me.id || '', 'Código copiado. Mande para o Kaique.'); break;
      case 'pessoa-add': { const n = ($('#p-nova').value || '').trim().replace(/[.\/]/g, ''); if (!n) break; if (equipe().includes(n)) { toast('Essa pessoa já está na lista.'); break; } $('#p-nova').value = ''; const nomes = equipe().concat([n]); S.config.equipe = Object.assign({}, S.config.equipe, { nomes }); setDoc('config', 'equipe', S.config.equipe); audita('pessoa_adicionada', n); agenda(); break; }
      case 'pessoa-remover': confirma('Remover ' + d.p + ' da lista?', 'O nome continua nos clientes que já o usam, mas deixa de aparecer nas escolhas novas.', 'Remover', () => { const nomes = equipe().filter(n => n !== d.p); S.config.equipe = Object.assign({}, S.config.equipe, { nomes }); setDoc('config', 'equipe', S.config.equipe); audita('pessoa_removida', d.p); }); break;
      case 'acesso-add': liberaAcesso(); break;
      case 'acesso-toggle': { const a2 = S.acessos.find(x => x.id === d.id); if (a2) { a2.ativo = a2.ativo === false; updDoc('acessos', a2.id, { ativo: a2.ativo }); audita(a2.ativo ? 'acesso_reativado' : 'acesso_desativado', a2.pessoa); agenda(); } break; }
      case 'acesso-revogar': { const a2 = S.acessos.find(x => x.id === d.id); if (a2) confirma('Revogar o acesso de ' + (a2.pessoa || 'esta pessoa') + '?', 'Na próxima abertura ela só vê a tela de convite. Você pode liberar de novo quando quiser.', 'Revogar', () => { S.acessos = S.acessos.filter(x => x.id !== a2.id); delDoc('acessos', a2.id); audita('acesso_revogado', a2.pessoa); }); break; }
      case 'usa-codigo': { const i = $('#f-code'); if (i) i.value = d.id; toast('Código preenchido para ' + d.nome + '.'); break; }
      case 'exp-json': { const o = C.exportarTudo({ clientes: S.clientes, acoes: S.acoes, config: S.config, crm: S.crm }); audita('exportacao', 'json'); baixa('vizor-hub-backup-' + C.hoje() + '.json', JSON.stringify(o, null, 1), 'Backup pronto.'); break; }
      case 'exp-csv': audita('exportacao', 'csv'); baixa('vizor-carteira-' + C.hoje() + '.csv', C.csvClientes(S, S.ui.ym), 'Planilha pronta.'); break;
      case 'restaurar': restaurar(); break;
      case 'restaurar-cancela': S.ui.importPrev = null; agenda(); break;
      case 'testes': rodaTestes(); break;
    }
  }
  function removeCliente(id) {
    const c = cliente(id); S.clientes = S.clientes.filter(x => x.id !== id); delDoc('clientes', id);
    Object.keys(S.acoes).filter(k => k.startsWith(id + '_')).forEach(k => { delete S.acoes[k]; delDoc('acoes', k); });
    audita('cliente_removido', c ? c.nome : id); go('clientes');
  }
  function onChange(e) {
    const el = e.target.closest('[data-chg]'); if (!el) return; const d = el.dataset;
    switch (d.chg) {
      case 'tog': marcar(d.c, d.ym, d.k, el.checked); break;
      case 'lead-prox': { const x = S.crm.find(l => l.id === d.id), n = +el.value; if (x && n) { x.proxData = C.somaDias(C.hoje(), n); updDoc('crm', x.id, { proxData: x.proxData }); toast('Retorno marcado para ' + C.fmt(x.proxData) + '.'); agenda(); } break; }
      case 'ct': editaConteudo(d.c, S.ui.ym, +d.i, d.f, el.type === 'checkbox' ? el.checked : el.value); break;
      case 'ou': editaOutros(d.c, S.ui.ym, +d.i, d.f, el.type === 'checkbox' ? el.checked : el.value); break;
      case 'pj': editaProjeto(d.c, d.p, d.a, d.f, el.type === 'checkbox' ? el.checked : el.value); break;
      case 'pjp': { const c = cliente(d.c); if (!c || !S.perm.editarCliente) break; const ps = JSON.parse(JSON.stringify(C.projetosDe(c))), p = ps.find(x => x.id === d.p); if (!p) break; if (d.f === 'nome') { const v = el.value.trim(); if (!v) { toast('O projeto precisa de um nome.'); agenda(); break; } p.nome = v.slice(0, 80); } else p.resp = el.value; gravaProjetos(c, ps); break; }
      case 'proj-box': { const b = $('#' + d.p + '-pbox'); if (b) b.hidden = !el.checked; break; }
      case 'outros-box': { const b = $('#' + d.p + '-obox'); if (b) b.hidden = !el.checked; break; }
      case 'mv-et': aplicaMover(el.value); break;
      case 'sv-tog': { const pl = el.closest('.pill'); if (pl) pl.classList.toggle('on', el.checked); break; }
      case 'esp-on': {
        const x = S.crm.find(l => l.id === d.id); if (!x) break;
        const on = el.checked, novo = on ? { espera: true, esperaDesde: x.esperaDesde || C.hoje(), esperaO: x.esperaO || '' } : { espera: false, esperaDesde: '', esperaO: '' };
        Object.assign(x, novo); updDoc('crm', x.id, novo);
        const b = $('#esp-box'), t = $('#esp-desde'), w = $('#esp-wrap'); if (b) b.hidden = !on; if (w) w.classList.toggle('on', on); if (t) t.textContent = on ? 'Marcado hoje.' : '';
        audita('lead_espera', x.nome + (on ? ': esperando uma ação do Diretor' : ': não espera mais')); toast(on ? x.nome + ' entrou em Esperando você.' : x.nome + ' não está mais esperando você.'); break;
      }
      case 'esp-o': { const x = S.crm.find(l => l.id === d.id); if (!x) break; const v = el.value.trim().slice(0, 120); x.esperaO = v; updDoc('crm', x.id, { esperaO: v }); break; }
      case 'rg-lead': { const b = $('#rg-novo'); if (b) b.hidden = el.value !== '__novo'; break; }
      case 'rg-tipo': { document.querySelectorAll('.pills.rg .pill').forEach(l => l.classList.toggle('on', l.contains(el) ? true : false)); const vb = $('#rg-vbox'), pb = $('#rg-pbox'); if (vb) vb.hidden = el.value !== 'venda'; if (pb) pb.hidden = el.value === 'venda' || el.value === 'perdido'; break; }
      case 'filtro-resp': S.ui.resp = el.value || ''; el.blur(); agenda(); break;
      case 'qtd': { if (!S.perm.editarCliente) break; const v = el.value; if (v === '' || !C.qtdOk(v)) { toast('Use um número de 0 a 60.'); break; } const n = Math.floor(+v), dm = C.mesDoc(S, S.ui.clienteId, S.ui.ym); dm.conteudos = dm.conteudos.slice(0, n); while (dm.conteudos.length < n) dm.conteudos.push({ t: '', r: false, a: false, g: false }); gravaMes(S.ui.clienteId, S.ui.ym, { qtd: n, conteudos: dm.conteudos }); break; }
      case 'prazo': setPrazo(d.c, d.ym, d.k, el.value); break;
      case 'contato': salvaContato(d.p, d.campo, el.value); break;
      case 'acesso-papel': { const a = S.acessos.find(x => x.id === d.id); if (a) { a.papel = el.value; updDoc('acessos', a.id, { papel: a.papel }); audita('acesso_papel', a.pessoa + ' para ' + a.papel); agenda(); } break; }
      case 'acesso-exp': { const a = S.acessos.find(x => x.id === d.id); if (a) { a.expira = el.value; updDoc('acessos', a.id, { expira: a.expira }); agenda(); } break; }
      case 'arquivo-backup': {
        const f = el.files && el.files[0]; if (!f) break;
        const rd = new FileReader(); rd.onload = () => { try { const o = JSON.parse(rd.result); S.ui.importPrev = { nome: f.name, erros: C.validarBackup(o), o }; } catch (x) { S.ui.importPrev = { nome: f.name, erros: ['O arquivo não é um JSON válido'], o: { clientes: [], acoes: [], crm: [] } }; } agenda(); };
        rd.readAsText(f); break;
      }
    }
  }
  function onInput(e) {
    const el = e.target.closest('[data-inp]'); if (!el) return;
    if (el.dataset.inp === 'busca') { S.ui.busca = el.value; redraw(); }
    if (el.dataset.inp === 'buscapessoa' && S.rt.user && S.rt.user.search) {
      S.rt.user.search(el.value).then(hits => { const box = $('#res-busca'); if (!box) return; box.textContent = ''; (hits || []).forEach(h => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.act = 'usa-codigo'; b.dataset.id = h.id; b.dataset.nome = h.name; b.textContent = h.name; box.appendChild(b); }); });
    }
  }
  function onKey(e) {
    if (e.key === 'Enter' && e.target.id === 'chat-in') { e.preventDefault(); const t = e.target.value; e.target.value = ''; enviaChat(t); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.cli-card,.lead,.qp[data-act]')) { e.preventDefault(); e.target.click(); }
    if (e.key === 'Enter' && e.target.id === 'ln-nome') { e.preventDefault(); const f = $('#ln-fone'); if (f) f.focus(); }
    if (e.key === 'Enter' && e.target.id === 'ln-fone') { e.preventDefault(); salvaLeadNovo(); }
    if (e.key === 'Escape' && S.ui.apps) { S.ui.apps = false; agenda(); }
    if (e.key === 'Escape' && S.ui.modal) { S.ui.modal = null; agenda(); }
  }

  /* ---------- inicialização ---------- */
  function sub(ref, key, onSnap) {
    return ref.onSnapshot(snap => { onSnap(snap); S.loaded[key] = true; agenda(); }, err => { S.erro = 'Não consegui ler ' + key + ' (' + ((err && err.code) || 'erro') + ')'; S.loaded[key] = true; agenda(); });
  }
  const docsDe = snap => snap.docs.map(d => Object.assign({ id: d.id }, dados(d)));
  async function boot() {
    if (window.VizorRuntime && window.VizorRuntime.ready) { try { await window.VizorRuntime.ready; } catch (e) { return; } }
    const use = n => { try { return window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } };
    const lim = (p, ms) => Promise.race([p, wait(ms).then(() => null)]);
    const [db, user, sample, downloads] = await Promise.all([lim(use('db'), 20000), lim(use('user'), 20000), lim(use('sample'), 20000), lim(use('downloads'), 20000)]);
    S.rt = { db, user, sample, downloads };
    if (!db) { draw(); return; }
    try { const me = user ? await user.me() : null; S.me = { id: me && me.id, name: (me && me.name) || '' }; S.isOwner = user ? !!(await user.isOwner()) : false; } catch (e) { /* segue sem identidade */ }
    if (!S.isOwner && S.me.id) { try { const sd = await lim(db.doc('auditoria/' + S.me.id).get(), 5000); if (sd && sd.exists) S.minhaAud = (dados(sd).ev || []).slice(); } catch (e) { /* segue sem histórico anterior */ } }
    window.addEventListener('hashchange', () => { aplicaRota(); agenda(); });
    document.addEventListener('click', onClick); document.addEventListener('change', onChange); document.addEventListener('input', onInput); document.addEventListener('keydown', onKey);
    sub(db.collection('clientes'), 'clientes', s => {
      const loc = {}; S.clientes.forEach(x => { loc[x.id] = x; });
      const lista = docsDe(s).map(d => ocupado('clientes/' + d.id) ? loc[d.id] : d).filter(Boolean), tem = {}; lista.forEach(x => { tem[x.id] = 1; });
      S.clientes.forEach(x => { if (!tem[x.id] && ocupado('clientes/' + x.id)) lista.push(x); });
      S.clientes = lista;
    });
    sub(db.collection('acoes'), 'acoes', s => {
      const o = {}; s.docs.forEach(d => { if (!ocupado('acoes/' + d.id)) o[d.id] = dados(d); else if (S.acoes[d.id]) o[d.id] = S.acoes[d.id]; });
      Object.keys(S.acoes).forEach(k => { if (!(k in o) && ocupado('acoes/' + k) && !s.docs.some(d => d.id === k) ) o[k] = S.acoes[k]; });
      S.acoes = o;
    });
    sub(db.collection('config'), 'config', s => { const o = {}; s.docs.forEach(d => { o[d.id] = dados(d); }); S.config = o; S.ui.ym = C.mesPermitido(S, S.ui.ym); });
    sub(db.collection('alertas'), 'alertas', s => { S.alertas = docsDe(s); });
    if (S.isOwner) {
      sub(db.collection('crm'), 'crm', s => { S.crm = docsDe(s); });
      sub(db.collection('acessos'), 'acessos', s => { S.acessos = docsDe(s); });
      sub(db.collection('auditoria'), 'auditoria', s => {
        const todos = []; s.docs.forEach(d => { const x = dados(d) || {}; (x.ev || []).forEach(e => todos.push(e)); if (d.id === S.me.id && !S.audSemeado) { S.minhaAud = (x.ev || []).slice(); } });
        S.audSemeado = true; todos.sort((a, b) => b.em - a.em); S.auditoria = todos.slice(0, 60);
      });
    } else if (S.me.id) {
      sub(db.doc('acessos/' + S.me.id), 'acessoProprio', s => { S.acessoProprio = s.exists ? dados(s) : null; });
    } else { S.loaded.acessoProprio = true; }
    setTimeout(() => { if (!S.loaded.config) { S.loaded.config = true; S.erro = 'A leitura dos dados demorou mais que o normal.'; agenda(); } }, 12000);
    aplicaRota(); agenda();
  }
  boot();
})();
