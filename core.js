/* Vizor Hub: regras de negócio puras (sem tela, sem banco). Testadas em Node e no navegador. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VizorCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSAO = '1.0.0';

  /* ---------- datas ---------- */
  let _hoje = null;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoje = () => _hoje || iso(new Date());
  const setHoje = s => { _hoje = s || null; };
  const parse = s => { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const diff = (s, ref) => Math.round((parse(s) - parse(ref || hoje())) / 864e5);
  const somaDias = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const somaMes = (ym, n) => iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).slice(0, 7);
  const fmt = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
  const fmtFull = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = ym => MESES[+ym.slice(5, 7) - 1] + ' de ' + ym.slice(0, 4);
  const DOW = { 1: 'segunda', 3: 'quarta', 5: 'sexta' };

  /* ---------- textos ---------- */
  const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const novoId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  /* Regra do Kaique: nenhum traço em textos escritos. Troca por vírgula. */
  function semTracos(s) {
    return String(s == null ? '' : s)
      .replace(/^[ \t]*[-*\u2022][ \t]+/gm, '\u2022 ')
      .replace(/[ \t]*[\u2012\u2013\u2014\u2015][ \t]*/g, ', ')
      .replace(/[ \t]+-[ \t]+/g, ', ')
      .replace(/,[ \t]*,/g, ',')
      .replace(/,[ \t]*([.!?])/g, '$1');
  }
  function normalizaFone(s) {
    let d = String(s || '').replace(/\D/g, '');
    if (d.startsWith('55') && (d.length === 12 || d.length === 13)) return d;
    if (d.length === 10 || d.length === 11) return '55' + d;
    return '';
  }
  function waLink(fone, texto) {
    const n = normalizaFone(fone);
    return 'https://wa.me/' + (n || '') + '?text=' + encodeURIComponent(texto || '');
  }
  function csv(linhas) {
    const q = v => { v = v == null ? '' : String(v); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\ufeff' + linhas.map(l => l.map(q).join(';')).join('\r\n');
  }

  /* ---------- constantes do negócio ---------- */
  const TEMPS = [{ k: 1, n: 'Crítico' }, { k: 2, n: 'Em risco' }, { k: 3, n: 'Atenção' }, { k: 4, n: 'Saudável' }, { k: 5, n: 'Excelente' }];
  const tnome = k => (TEMPS.find(t => t.k === +k) || {}).n || 'Sem avaliação';
  const QTD_PADRAO = 12;
  const REGRAS_PADRAO = { diasSemContato: 7, diasSemContatoCrit: 14, relatorioAntecedencia: 5, diasFollowup: 3 };
  const ETAPAS = [
    { k: 'lead', n: 'Lead', p: 10 }, { k: 'contato', n: 'Em contato', p: 25 },
    { k: 'proposta', n: 'Proposta enviada', p: 50 }, { k: 'negociacao', n: 'Negociação', p: 75 },
    { k: 'cliente', n: 'Cliente', p: 100 }, { k: 'perdido', n: 'Perdido', p: 0 }, { k: 'saiu', n: 'Saiu', p: 0 }
  ];
  const ETAPAS_ABERTAS = ['lead', 'contato', 'proposta', 'negociacao'];

  /* ---------- acessos ---------- */
  const SECOES_TODAS = ['meudia', 'clientes', 'alertas', 'ia', 'funil', 'prospeccao', 'indicadores', 'financeiro', 'equipe', 'integracoes', 'sistema'];
  const PAPEIS = {
    diretor: { nome: 'Diretor', secoes: SECOES_TODAS, clientes: 'todos', editarCliente: true, crm: true, acessos: true, exportar: true },
    head: { nome: 'Head de Projetos', secoes: ['meudia', 'clientes', 'alertas', 'ia'], clientes: 'todos', editarCliente: true, crm: false, acessos: false, exportar: false },
    designer: { nome: 'Designer de Conteúdo', secoes: ['meudia', 'clientes', 'ia'], clientes: 'atribuidos', editarCliente: false, crm: false, acessos: false, exportar: false },
    parceiro: { nome: 'Parceiro (freelancer)', secoes: ['meudia', 'clientes'], clientes: 'explicitos', editarCliente: false, crm: false, acessos: false, exportar: false }
  };
  const SEM_ACESSO = { papel: null, nome: 'Sem acesso', secoes: [], clientes: 'nenhum', editarCliente: false, crm: false, acessos: false, exportar: false, ativo: false, pessoa: '', atribuidos: [] };
  function permissoes(acesso, isOwner) {
    if (isOwner) return Object.assign({ papel: 'diretor', pessoa: (acesso && acesso.pessoa) || 'Kaique', atribuidos: [], ativo: true }, PAPEIS.diretor);
    if (!acesso || acesso.ativo === false) return Object.assign({}, SEM_ACESSO, { motivo: acesso ? 'desativado' : 'sem_convite' });
    if (acesso.expira && acesso.expira < hoje()) return Object.assign({}, SEM_ACESSO, { motivo: 'expirado' });
    let papel = acesso.papel === 'diretor' ? 'head' : acesso.papel; /* só o dono do artefato é Diretor */
    const p = PAPEIS[papel];
    if (!p) return Object.assign({}, SEM_ACESSO, { motivo: 'papel_invalido' });
    return Object.assign({ papel, pessoa: acesso.pessoa || '', atribuidos: Array.isArray(acesso.clientes) ? acesso.clientes : [], ativo: true }, p);
  }
  const respSocial = c => (c.resp && c.resp.social) || '';
  function clienteVisivel(perm, c) {
    if (!perm || !perm.ativo || !c) return false;
    if (perm.clientes === 'todos') return true;
    if (perm.clientes === 'atribuidos') return perm.atribuidos.includes(c.id) || (!!perm.pessoa && respSocial(c) === perm.pessoa);
    if (perm.clientes === 'explicitos') return perm.atribuidos.includes(c.id);
    return false;
  }
  const clientesVisiveis = (clientes, perm) => (clientes || []).filter(c => clienteVisivel(perm, c));
  /* a pessoa é responsável do cliente: em alguma área, em projeto ou ação de projeto, ou em algum item do mês mostrado */
  function clienteTemResp(S, c, ym, nome) {
    if (!c || !nome) return false;
    const r = c.resp || {};
    if (['gestao', 'social', 'trafego', 'outros'].some(k => r[k] === nome)) return true;
    if (projetosDe(c).some(p => p.resp === nome || (Array.isArray(p.acoes) && p.acoes.some(a => a && a.resp === nome)))) return true;
    const m = ((S && S.acoes) || {})[c.id + '_' + ym];
    if (!m) return false;
    const lista = x => Array.isArray(x) ? x : [];
    if ([m.conteudos, m.extras, m.outrosAcoes].some(l => lista(l).some(x => x && x.resp === nome))) return true;
    return !!m.ed && typeof m.ed === 'object' && Object.keys(m.ed).some(k => m.ed[k] && m.ed[k].resp === nome);
  }
  /* nomes para o filtro por responsável: a equipe e quem já aparece nos clientes, em ordem alfabética */
  function nomesResponsaveis(clientes, equipe) {
    const set = new Set((equipe || []).filter(Boolean));
    (clientes || []).forEach(c => { const r = (c && c.resp) || {}; ['gestao', 'social', 'trafego', 'outros'].forEach(k => { if (r[k]) set.add(r[k]); }); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  const podeSecao = (perm, s) => !!perm && perm.ativo && perm.secoes.includes(s);

  /* ---------- módulos do Hub: cada módulo é um aplicativo com o próprio menu. Para criar outro, basta uma entrada aqui. ---------- */
  const MODULOS = [
    { id: 'operacao', nome: 'Operação', sub: 'Gestão de clientes', desc: 'Tarefas do dia, clientes, entregas e alertas da equipe.', itens: ['meudia', 'clientes', 'alertas', 'ia'] },
    { id: 'crm', nome: 'CRM', sub: 'Vendas e prospecção', desc: 'Funil comercial, retornos que esperam por você e indicadores de vendas.', itens: ['funil', 'prospeccao', 'indicadores', 'ia'] },
    { id: 'financeiro', nome: 'Financeiro', sub: 'Receita do mês', desc: 'Quanto você deve faturar no mês, por cliente e por pacote de serviços.', itens: ['financeiro'] },
    { id: 'admin', nome: 'Administração', sub: 'Equipe e sistema', desc: 'Pessoas, acessos, integrações e testes do sistema.', itens: ['equipe', 'integracoes', 'sistema'] }
  ];
  const modulosDaRota = k => MODULOS.filter(m => m.itens.includes(k)).map(m => m.id);
  /* seção usada por mais de um módulo (o assistente) não basta para abrir um módulo */
  const modulosVisiveis = perm => MODULOS.filter(m => m.itens.some(k => podeSecao(perm, k) && modulosDaRota(k).length === 1));
  const itensVisiveis = (perm, m) => (modulosVisiveis(perm).some(x => x.id === m.id) ? m.itens.filter(k => podeSecao(perm, k)) : []);
  const moduloPorId = id => MODULOS.find(m => m.id === id) || null;
  function podeMarcar(perm, c, item) {
    if (!clienteVisivel(perm, c)) return false;
    if (perm.editarCliente) return true;
    const k = (item && item.k) || '', resp = (item && item.resp) || '';
    if (perm.papel === 'designer') return k.startsWith('ct:') || (!!resp && resp === perm.pessoa);
    return !!resp && resp === perm.pessoa;
  }

  /* ---------- operação mensal ---------- */
  const cfg = c => ({ trafego: !!c.trafego, social: !!c.social, resp: c.resp || {}, outros: qtdOutros(c) > 0, qtdOutros: qtdOutros(c), nomeOutros: (c.outrosTxt || '').trim() || 'Outros', acaoOutros: (c.outrosAcao || '').trim() || 'Ação' });
  const regrasDe = S => Object.assign({}, REGRAS_PADRAO, (S.config && S.config.regras) || {});
  const inicioOp = S => (S.config && S.config.inicio && S.config.inicio.data) || null;
  /* só cobra o que tem prazo depois do cadastro do cliente e depois do início do sistema */
  function inicioCli(S, c) {
    const i = inicioOp(S) || hoje(), cr = c && c.criado ? iso(new Date(+c.criado)) : '';
    return cr && cr > i ? cr : i;
  }
  const qtdOk = v => v !== '' && v != null && Number.isFinite(+v) && +v >= 0 && +v <= 60;
  /* serviço Outros (ex: cliente oculto): quantas ações por mês o cliente tem */
  const qtdOutros = c => (c && c.outros && qtdOk(c.outrosQtd) ? Math.floor(+c.outrosQtd) : 0);
  function qtdCont(S, cid, ym) {
    const raw = (S.acoes || {})[cid + '_' + ym];
    if (raw && qtdOk(raw.qtd)) return Math.floor(+raw.qtd);
    const c = (S.clientes || []).find(x => x.id === cid);
    return c && qtdOk(c.qtdSocial) ? Math.floor(+c.qtdSocial) : QTD_PADRAO;
  }
  /* projetos (site, CRM...): ações que não se repetem todo mês, guardadas no próprio cliente */
  const projetosDe = c => (c && Array.isArray(c.projetos) ? c.projetos.filter(p => p && p.id) : []);
  function itensProjetos(S, c) {
    const out = [], gest = cfg(c).resp.gestao || '';
    projetosDe(c).forEach(p => (Array.isArray(p.acoes) ? p.acoes : []).forEach((a, i) => {
      if (!a || !a.id) return;
      out.push({ k: 'pj:' + p.id + ':' + a.id, area: p.nome || 'Projeto', ar: 'projeto', grupo: 'projeto:' + p.id, titulo: (p.nome ? p.nome + ': ' : '') + (a.t || 'Ação ' + (i + 1)), prazo: a.prazo || '', feito: !!a.feito, resp: a.resp || p.resp || gest, pid: p.id, aid: a.id });
    }));
    return out;
  }
  const projetoResumo = c => { const l = itensProjetos(null, c); return [l.filter(i => i.feito).length, l.length]; };
  const novoMes = () => ({ otim: {}, relSem: {}, relMes: false, conteudos: [], outrosAcoes: [], reuniao: { feito: false, prazo: '' }, sazonal: { feito: false, prazo: '', notas: '' }, extras: [], ed: {} });
  function mesDoc(S, cid, ym) {
    const d = Object.assign(novoMes(), JSON.parse(JSON.stringify((S.acoes || {})[cid + '_' + ym] || {})));
    const n = qtdCont(S, cid, ym), cont = (Array.isArray(d.conteudos) ? d.conteudos : []).slice(0, n);
    while (cont.length < n) cont.push({ t: '', r: false, a: false, g: false });
    d.conteudos = cont; d.n = n; d.otim = d.otim || {}; d.relSem = d.relSem || {};
    const no = qtdOutros((S.clientes || []).find(x => x.id === cid)), ou = (Array.isArray(d.outrosAcoes) ? d.outrosAcoes : []).slice(0, no);
    while (ou.length < no) ou.push({ t: '', prazo: '', resp: '', feito: false });
    d.outrosAcoes = ou;
    d.extras = Array.isArray(d.extras) ? d.extras : [];
    d.ed = (d.ed && typeof d.ed === 'object') ? d.ed : {};
    d.reuniao = Object.assign({ feito: false, prazo: '' }, d.reuniao);
    d.sazonal = Object.assign({ feito: false, prazo: '', notas: '' }, d.sazonal);
    return d;
  }
  function itens(S, c, ym) {
    const cf = cfg(c), m = mesDoc(S, c.id, ym), out = [];
    const Y = +ym.slice(0, 4), M = +ym.slice(5, 7), n = new Date(Y, M, 0).getDate();
    if (cf.trafego) {
      for (let d = 1; d <= n; d++) {
        const dt = new Date(Y, M - 1, d), w = dt.getDay();
        if (w !== 1 && w !== 3 && w !== 5) continue;
        const key = iso(dt), g = iso(new Date(Y, M - 1, d - (w - 1)));
        out.push({ k: 'o:' + key, area: 'Tráfego pago', ar: 'trafego', grupo: g, titulo: 'Otimizar campanhas (' + DOW[w] + ')', prazo: key, feito: !!m.otim[key] });
        if (w === 5) out.push({ k: 'rs:' + key, area: 'Tráfego pago', ar: 'trafego', grupo: g, titulo: 'Relatório semanal', prazo: key, feito: !!m.relSem[key] });
      }
      out.push({ k: 'rm', area: 'Tráfego pago', ar: 'trafego', grupo: 'mes', titulo: 'Relatório mensal', prazo: iso(new Date(Y, M - 1, n)), feito: !!m.relMes });
    }
    const soProjeto = !cf.trafego && !cf.social && !cf.outros && projetosDe(c).length > 0;
    if (!soProjeto) out.push({ k: 'ru', area: 'Gestão', ar: 'gestao', grupo: 'gestao', titulo: 'Reunião de resultados', prazo: m.reuniao.prazo || '', feito: !!m.reuniao.feito });
    if (!soProjeto) out.push({ k: 'sz', area: 'Gestão', ar: 'gestao', grupo: 'gestao', titulo: 'Checar datas sazonais do negócio', prazo: m.sazonal.prazo || '', feito: !!m.sazonal.feito });
    m.extras.forEach((x, i) => out.push({ k: 'x:' + i, area: 'Ações extras', ar: 'x', grupo: 'extras', titulo: x.t, prazo: x.prazo || '', feito: !!x.feito, resp: x.resp || '' }));
    if (cf.outros) m.outrosAcoes.forEach((x, i) => out.push({ k: 'ou:' + i, area: cf.nomeOutros, ar: 'outros', grupo: 'outros', titulo: cf.acaoOutros + ' ' + (i + 1) + (x.t ? ': ' + x.t : ''), prazo: x.prazo || '', feito: !!x.feito, resp: x.resp || undefined }));
    out.forEach(it => { const o = m.ed[it.k]; if (o && it.k.indexOf('x:') !== 0) { it.editado = true; if (o.t) it.titulo = o.t; if (o.prazo) it.prazo = o.prazo; if (o.resp !== undefined) it.resp = o.resp; } });
    out.forEach(it => { if (it.resp === undefined) it.resp = cf.resp[it.ar] || (it.ar === 'outros' ? cf.resp.gestao : '') || ''; });
    return out;
  }
  /* aplica uma marcação num documento do mês (sem tocar no banco) */
  function aplicaFeito(d, k, v) {
    if (k.startsWith('o:')) d.otim[k.slice(2)] = v;
    else if (k.startsWith('rs:')) d.relSem[k.slice(3)] = v;
    else if (k === 'rm') d.relMes = v;
    else if (k === 'ru') d.reuniao.feito = v;
    else if (k === 'sz') d.sazonal.feito = v;
    else if (k.startsWith('x:')) { if (d.extras[+k.slice(2)]) d.extras[+k.slice(2)].feito = v; }
    else if (k.startsWith('ou:')) { const x = d.outrosAcoes[+k.slice(3)]; if (x) x.feito = v; }
    else if (k.startsWith('ct:')) { const x = d.conteudos[+k.slice(3)]; if (x) { x.r = v; if (!v) { x.a = false; x.g = false; } } }
    return d;
  }
  /* Realizado, Aprovado, Agendado: marcar uma etapa marca as anteriores; desmarcar desmarca as seguintes */
  function aplicaEtapa(x, f, v) {
    if (f === 'r') { x.r = v; if (!v) { x.a = false; x.g = false; } }
    if (f === 'a') { x.a = v; if (v) x.r = true; else x.g = false; }
    if (f === 'g') { x.g = v; if (v) { x.r = true; x.a = true; } }
    return x;
  }
  function stItem(S, it, ini) {
    if (it.feito) return { n: 'ok', t: 'Feito' };
    if (!it.prazo) return { n: 'pend', t: 'Sem prazo' };
    ini = ini || inicioOp(S) || hoje();
    if (it.prazo < ini) return { n: 'pend', t: 'Antes do início' };
    const d = diff(it.prazo);
    if (d < 0) return { n: 'late', t: 'Atrasada ' + (-d) + 'd' };
    if (d === 0) return { n: 'today', t: 'Hoje' };
    return { n: 'pend', t: 'Até ' + fmt(it.prazo) };
  }
  function nivel(S, c, ym, semProjeto) {
    const its = itens(S, c, ym), cf = cfg(c), reg = regrasDe(S), r = { late: [], hoje: [], motivos: [], n: 'ok' }, ini = inicioCli(S, c);
    its.forEach(it => {
      if (it.feito || !it.prazo || it.prazo < ini) return;
      const d = diff(it.prazo);
      if (d < 0) r.late.push(it); else if (d === 0) r.hoje.push(it);
      else if (it.k === 'rm' && d <= reg.relatorioAntecedencia) r.motivos.push({ n: 'warn', tipo: 'relatorio', t: 'Relatório mensal vence em ' + d + ' dia' + (d === 1 ? '' : 's') });
    });
    if (!semProjeto) itensProjetos(S, c).forEach(it => {
      if (it.feito || !it.prazo || it.prazo < ini) return;
      const d = diff(it.prazo); if (d < 0) r.late.push(it); else if (d === 0) r.hoje.push(it);
    });
    if (cf.social) {
      const m = mesDoc(S, c.id, ym), real = m.conteudos.filter(x => x.r).length, cur = hoje().slice(0, 7);
      let lc = 0, hc = 0;
      m.conteudos.forEach(x => { if (x.r || !x.prazo || x.prazo < ini) return; const d = diff(x.prazo); if (d < 0) lc++; else if (d === 0) hc++; });
      if (lc) r.motivos.push({ n: 'crit', tipo: 'conteudo_atraso', t: lc + ' conteúdo' + (lc === 1 ? '' : 's') + ' com entrega atrasada' });
      if (hc) r.motivos.push({ n: 'warn', tipo: 'conteudo_hoje', t: hc + ' conteúdo' + (hc === 1 ? '' : 's') + ' para entregar hoje' });
      if (ym < ini.slice(0, 7)) { /* mês anterior ao início do sistema: não cobra */ }
      else if (ym < cur) { const q = qtdCont(S, c.id, ym); if (real < q) r.motivos.push({ n: 'crit', tipo: 'faltou', t: 'Faltaram ' + (q - real) + ' conteúdo' + (q - real === 1 ? '' : 's') + ' no mês' }); }
      else if (ym === cur) {
        const d0 = ini.slice(0, 7) === ym ? +ini.slice(8, 10) : 1, dia = +hoje().slice(8, 10), n = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
        const f = Math.floor(qtdCont(S, c.id, ym) * (dia - d0) / (n - d0 + 1)) - real;
        if (f >= 4) r.motivos.push({ n: 'crit', tipo: 'ritmo', t: 'Conteúdos ' + f + ' abaixo do ritmo do mês' });
        else if (f >= 2) r.motivos.push({ n: 'warn', tipo: 'ritmo', t: 'Conteúdos ' + f + ' abaixo do ritmo do mês' });
      }
    }
    if (cf.outros && ym >= ini.slice(0, 7) && ym < hoje().slice(0, 7)) {
      const ou = mesDoc(S, c.id, ym).outrosAcoes, falta = ou.filter(x => !x.feito).length;
      if (falta) r.motivos.push({ n: 'crit', tipo: 'outros_faltou', t: 'Faltaram ' + falta + ' de ' + ou.length + ' ações de ' + cf.nomeOutros + ' no mês' });
    }
    r.n = (r.late.length || r.motivos.some(x => x.n === 'crit')) ? 'crit' : (r.hoje.length || r.motivos.length) ? 'warn' : 'ok';
    return r;
  }
  const diasSemContato = c => c && c.ultimoContato ? -diff(c.ultimoContato) : null;
  /* saúde do cliente: operação + temperatura + sumiço */
  function saude(S, c, ym) {
    ym = ym || hoje().slice(0, 7);
    const v = nivel(S, c, ym), reg = regrasDe(S), motivos = v.motivos.map(m => Object.assign({}, m));
    const t = +c.temp || 0;
    if (t === 1 || t === 2) motivos.push({ n: 'crit', tipo: 'temp', t: 'Temperatura ' + tnome(t).toLowerCase() });
    const dias = diasSemContato(c);
    if (dias != null && dias >= reg.diasSemContatoCrit) motivos.push({ n: 'crit', tipo: 'esfriando', t: 'Sem contato com o cliente há ' + dias + ' dias' });
    else if (dias != null && dias >= reg.diasSemContato) motivos.push({ n: 'warn', tipo: 'esfriando', t: 'Sem contato com o cliente há ' + dias + ' dias' });
    const n = (v.late.length || motivos.some(x => x.n === 'crit')) ? 'crit' : (v.hoje.length || motivos.length) ? 'warn' : 'ok';
    return { n, motivos, late: v.late, hoje: v.hoje, dias };
  }
  /* primeiro mês que o sistema considera (tudo antes disso fica guardado, mas escondido e sem cobrança) */
  const mesMinimo = S => { const i = inicioOp(S); return i ? i.slice(0, 7) : ''; };
  const mesPermitido = (S, ym) => { const m = mesMinimo(S); return m && ym < m ? m : ym; };
  function mesesAlerta(S) {
    const cur = hoje().slice(0, 7), ini = (inicioOp(S) || hoje()).slice(0, 7);
    return [somaMes(cur, -1), cur, somaMes(cur, 1)].filter(m => m >= ini);
  }
  const gestor = c => (c.resp && (c.resp.gestao || c.resp.social || c.resp.trafego)) || 'Kaique';
  const chaveAlerta = a => hoje() + '_' + slug(a.tipo + '_' + a.clienteId + '_' + (a.k || a.ym || ''));
  /* lista de alertas da carteira (somente clientes visíveis) */
  function alertasLista(S, vis) {
    const out = [], cur = hoje().slice(0, 7);
    const resumoItens = (l, quando) => {
      if (l.length === 1) return quando === 'atraso' ? l[0].titulo + ' de ' + fmt(l[0].prazo) + ' está atrasado há ' + (-diff(l[0].prazo)) + ' dia' + (-diff(l[0].prazo) === 1 ? '' : 's') : l[0].titulo + ' é para hoje';
      const ord = l.slice().sort((a, b) => a.prazo.localeCompare(b.prazo));
      return quando === 'atraso' ? l.length + ' ações atrasadas, a mais antiga: ' + ord[0].titulo + ' de ' + fmt(ord[0].prazo) : l.length + ' ações para hoje, como ' + ord[0].titulo;
    };
    vis.forEach(c => {
      const atr = {}, hj = {};
      mesesAlerta(S).forEach((ym, idx) => {
        const v = nivel(S, c, ym, idx > 0);
        v.late.forEach(it => { const r = it.resp || gestor(c); (atr[r] = atr[r] || []).push(it); });
        v.hoje.forEach(it => { const r = it.resp || gestor(c); (hj[r] = hj[r] || []).push(it); });
        v.motivos.forEach(m => out.push({ tipo: m.tipo || 'info', n: m.n, clienteId: c.id, cliente: c.nome, ym, k: m.tipo, texto: m.t, resp: m.tipo === 'relatorio' ? ((c.resp && c.resp.trafego) || gestor(c)) : (m.tipo === 'conteudo_atraso' || m.tipo === 'conteudo_hoje' || m.tipo === 'ritmo' || m.tipo === 'faltou') ? ((c.resp && c.resp.social) || gestor(c)) : gestor(c), d: m.n === 'crit' ? -1 : 1 }));
      });
      Object.keys(atr).forEach(r => { const l = atr[r]; out.push({ tipo: 'atraso', n: 'crit', clienteId: c.id, cliente: c.nome, ym: cur, k: slug(r), texto: resumoItens(l, 'atraso'), resp: r, qtd: l.length, d: Math.min.apply(null, l.map(i => diff(i.prazo))) }); });
      Object.keys(hj).forEach(r => { const l = hj[r]; out.push({ tipo: 'hoje', n: 'warn', clienteId: c.id, cliente: c.nome, ym: cur, k: slug(r), texto: resumoItens(l, 'hoje'), resp: r, qtd: l.length, d: 0 }); });
      const s = saude(S, c, cur);
      s.motivos.filter(m => m.tipo === 'temp' || m.tipo === 'esfriando').forEach(m => out.push({ tipo: m.tipo, n: m.n, clienteId: c.id, cliente: c.nome, ym: cur, k: m.tipo, texto: m.t, resp: gestor(c), d: m.n === 'crit' ? -1 : 1 }));
    });
    out.sort((a, b) => (a.n === b.n ? 0 : a.n === 'crit' ? -1 : 1) || a.d - b.d || a.cliente.localeCompare(b.cliente, 'pt-BR'));
    out.forEach(a => { a.id = chaveAlerta(a); });
    return out;
  }
  /* tarefas de uma pessoa: atrasadas, hoje e próximos 3 dias */
  function tarefas(S, pessoa, vis, janela) {
    janela = janela == null ? 3 : janela;
    const out = { atrasadas: [], hoje: [], proximas: [] };
    vis.forEach(c => {
      const ini = inicioCli(S, c);
      mesesAlerta(S).forEach(ym => {
        const cf = cfg(c);
        itens(S, c, ym).forEach(it => {
          if (it.feito || !it.prazo || it.prazo < ini || it.resp !== pessoa) return;
          put(out, { tipo: 'item', c, ym, k: it.k, titulo: it.titulo, prazo: it.prazo, resp: it.resp, area: it.area });
        });
        if (cf.social) mesDoc(S, c.id, ym).conteudos.forEach((x, i) => {
          const resp = x.resp || cf.resp.social || '';
          if (x.r || !x.prazo || x.prazo < ini || resp !== pessoa) return;
          put(out, { tipo: 'conteudo', c, ym, k: 'ct:' + i, titulo: 'Conteúdo ' + (i + 1) + (x.t ? ': ' + x.t : ''), prazo: x.prazo, resp, area: 'Social media' });
        });
      });
    });
    vis.forEach(c => {
      const ini = inicioCli(S, c);
      itensProjetos(S, c).forEach(it => {
        if (it.feito || !it.prazo || it.prazo < ini || it.resp !== pessoa) return;
        put(out, { tipo: 'item', c, ym: hoje().slice(0, 7), k: it.k, titulo: it.titulo, prazo: it.prazo, resp: it.resp, area: it.area });
      });
    });
    function put(o, t) {
      t.d = diff(t.prazo);
      if (t.d < 0) o.atrasadas.push(t); else if (t.d === 0) o.hoje.push(t); else if (t.d <= janela) o.proximas.push(t);
    }
    const ord = (a, b) => a.d - b.d || a.c.nome.localeCompare(b.c.nome, 'pt-BR');
    out.atrasadas.sort(ord); out.hoje.sort(ord); out.proximas.sort(ord);
    return out;
  }
  function cargaEquipe(S, vis, nomes) {
    const map = {};
    (nomes || []).forEach(n => { map[n] = { pessoa: n, atrasadas: 0, hoje: 0 }; });
    (nomes || []).forEach(n => { const t = tarefas(S, n, vis, 0); map[n].atrasadas = t.atrasadas.length; map[n].hoje = t.hoje.length; });
    return Object.values(map).sort((a, b) => b.atrasadas - a.atrasadas || b.hoje - a.hoje);
  }
  function resumoCliente(S, c, ym) {
    const cf = cfg(c), m = mesDoc(S, c.id, ym), its = itens(S, c, ym);
    const f = p => { const l = its.filter(i => i.k.startsWith(p)); return [l.filter(i => i.feito).length, l.length]; };
    const co = m.conteudos;
    return { cf, m, o: f('o:'), rs: f('rs:'), ou: f('ou:'), rm: its.find(i => i.k === 'rm'), ru: its.find(i => i.k === 'ru'), sz: its.find(i => i.k === 'sz'), r: co.filter(x => x.r).length, a: co.filter(x => x.a).length, g: co.filter(x => x.g).length, n: m.n };
  }

  /* ---------- funil comercial ---------- */
  const etapaNome = k => (ETAPAS.find(e => e.k === k) || {}).n || k;
  /* conta própria (do dono): continua como cliente na Operação, mas não entra em faturamento, ticket médio, contagens nem indicadores */
  const contaPropria = x => !!(x && x.propria === true);
  function crmResumo(lista) {
    const r = { abertos: 0, valorAberto: 0, valorNegociacao: 0, porEtapa: {}, clientes: 0, perdidos: 0 };
    ETAPAS.forEach(e => { r.porEtapa[e.k] = 0; });
    (lista || []).filter(x => !contaPropria(x)).forEach(x => {
      r.porEtapa[x.etapa] = (r.porEtapa[x.etapa] || 0) + 1;
      if (ETAPAS_ABERTAS.includes(x.etapa)) { r.abertos++; r.valorAberto += +x.valor || 0; }
      if (x.etapa === 'negociacao') r.valorNegociacao += +x.valor || 0;
      if (x.etapa === 'cliente') r.clientes++;
      if (x.etapa === 'perdido' || x.etapa === 'saiu') r.perdidos++;
    });
    return r;
  }
  /* ---------- CRM: atividades e indicadores ---------- */
  const ATIV = [
    { k: 'contato', n: 'Novo contato', pl: 'Novos contatos' },
    { k: 'conversa', n: 'Conversa', pl: 'Conversas' },
    { k: 'reuniao', n: 'Reunião', pl: 'Reuniões' },
    { k: 'proposta', n: 'Proposta enviada', pl: 'Propostas' },
    { k: 'venda', n: 'Venda fechada', pl: 'Vendas' },
    { k: 'perdido', n: 'Perdido', pl: 'Perdidos' }
  ];
  const ativNome = k => (ATIV.find(a => a.k === k) || {}).n || k;
  const ativLista = x => (x && Array.isArray(x.ativ) ? x.ativ.filter(a => a && ATIV.some(t => t.k === a.t) && /^\d{4}-\d{2}-\d{2}$/.test(a.d || '')) : []);
  /* devolve a lista nova de atividades do lead, sem mexer no lead */
  const ativAdd = (x, tipo, o) => { o = o || {}; return ativLista(x).concat([{ d: o.d || hoje(), t: tipo, v: Math.max(0, +o.v || 0), n: String(o.n || '').slice(0, 200) }]).slice(-500); };
  /* o que cada mudança de etapa significa para os indicadores */
  const ativDaEtapa = (de, para) => (de === para ? null : para === 'cliente' ? 'venda' : para === 'proposta' ? 'proposta' : para === 'perdido' ? 'perdido' : para === 'contato' || para === 'negociacao' ? 'conversa' : null);
  /* setinha do cartão: a próxima etapa do funil (de negociação o próximo passo é virar cliente) */
  const PROX_ETAPA = { lead: 'contato', contato: 'proposta', proposta: 'negociacao', negociacao: 'cliente' };
  const proxEtapa = et => PROX_ETAPA[et] || null;
  /* campos que mudam quando o lead avança pela setinha, sem abrir a ficha: registra a atividade e zera o retorno marcado */
  function leadAvanca(x, para, hj) {
    const tp = ativDaEtapa(x.etapa, para);
    return { etapa: para, proxData: '', ultimoToque: hj || hoje(), ativ: tp ? ativAdd(x, tp) : ativLista(x) };
  }
  function periodoCrm(tipo, ref) {
    ref = ref || hoje();
    if (tipo === 'mes') {
      const ym = ref.slice(0, 7), ant = somaMes(ym, -1), fim = m => iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
      return { tipo: 'mes', de: ym + '-01', ate: fim(ym), deAnt: ant + '-01', ateAnt: fim(ant), rotulo: nomeMes(ym) };
    }
    const dow = (parse(ref).getDay() + 6) % 7, de = somaDias(ref, -dow);
    return { tipo: 'semana', de, ate: somaDias(de, 6), deAnt: somaDias(de, -7), ateAnt: somaDias(de, -1), rotulo: fmt(de) + ' a ' + fmt(somaDias(de, 6)) };
  }
  /* ---------- Financeiro: previsão de receita do mês (vem do valor mensal de cada cliente no CRM) ---------- */
  const VALOR_BAIXO = 100;
  const normNome = t => String(t || '').trim().toLowerCase();
  const valorDe = x => { const v = +x.valor; return isFinite(v) && v > 0 ? v : 0; };
  /* serviços que a Vizor vende (mesma lista do site). O cadastro guarda o texto separado por vírgula, sempre na ordem desta lista */
  const SERVICOS = ['Estratégia de marketing', 'Gestão de marca', 'Tráfego pago', 'Gestão de redes sociais', 'Microinfluenciadores', 'Produção de vídeos', 'Imagens com drone', 'Desenvolvimento de sites', 'Desenvolvimento de CRM', 'Cliente oculto', 'Treinamentos', 'Projetos sob medida'];
  const SERV_ALIAS = [[/tr[aá]fego/i, 'Tráfego pago'], [/soci(al|ais)/i, 'Gestão de redes sociais'], [/micro/i, 'Microinfluenciadores'], [/v[ií]deo/i, 'Produção de vídeos'], [/drone/i, 'Imagens com drone'], [/\bsites?\b|website/i, 'Desenvolvimento de sites'], [/\bcrm\b/i, 'Desenvolvimento de CRM'], [/oculto/i, 'Cliente oculto'], [/treinament/i, 'Treinamentos'], [/sob medida|projeto/i, 'Projetos sob medida'], [/estrat[eé]gia/i, 'Estratégia de marketing'], [/marca|branding/i, 'Gestão de marca']];
  /* texto livre antigo ou novo -> { itens: serviços da lista, extras: o que não encaixou } */
  function servicosDe(texto) {
    const marc = new Set(), extras = [];
    String(texto || '').split(/[,;+\/]/).map(t => t.trim()).filter(Boolean).forEach(t => {
      const exato = SERVICOS.find(s => s.toLowerCase() === t.toLowerCase());
      const a = exato ? [null, exato] : SERV_ALIAS.find(p => p[0].test(t));
      if (a) marc.add(a[1]); else if (!extras.some(e => e.toLowerCase() === t.toLowerCase())) extras.push(t);
    });
    return { itens: SERVICOS.filter(s => marc.has(s)), extras };
  }
  const servicosTexto = (itens, extras) => (itens || []).concat(extras || []).join(', ');
  const pacoteNome = t => { const d = servicosDe(t), k = d.itens.concat(d.extras); return k.length ? k.join(' + ') : 'Serviços a definir'; };
  function fatPrevisao(crm, clientes, ref) {
    const lista = (Array.isArray(crm) ? crm : []).filter(x => x && typeof x === 'object');
    const clientesCrm = lista.filter(x => x.etapa === 'cliente');
    const ativos = clientesCrm.filter(x => !contaPropria(x));
    const per = periodoCrm('mes', ref);
    const linhas = ativos.filter(x => valorDe(x) > 0).map(x => ({ id: x.id, nome: x.nome || 'Sem nome', valor: valorDe(x), servicos: x.servicos || '' }))
      .sort((a, b) => b.valor - a.valor || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
    const total = linhas.reduce((s, l) => s + l.valor, 0);
    linhas.forEach(l => { l.pct = total ? l.valor / total * 100 : 0; });
    const porSrv = SERVICOS.map(nome => ({ nome, n: 0, clientes: [] })), semServico = [], servExtras = [];
    ativos.forEach(x => {
      const dd = servicosDe(x.servicos), nome = x.nome || 'Sem nome';
      dd.itens.forEach(s => { const e = porSrv.find(k => k.nome === s); e.n++; e.clientes.push(nome); });
      if (!dd.itens.length) semServico.push({ id: x.id, nome });
      if (dd.extras.length) servExtras.push({ id: x.id, nome, texto: dd.extras.join(', ') });
    });
    const porServico = porSrv.filter(e => e.n > 0).map(e => Object.assign(e, { clientes: e.clientes.sort((a, b) => a.localeCompare(b, 'pt-BR')), pct: ativos.length ? e.n / ativos.length * 100 : 0 })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'pt-BR'));
    const pk = {};
    linhas.forEach(l => { const n = pacoteNome(l.servicos); const e = pk[n] || (pk[n] = { nome: n, n: 0, valor: 0 }); e.n++; e.valor += l.valor; });
    const pacotes = Object.keys(pk).map(k => Object.assign(pk[k], { pct: total ? pk[k].valor / total * 100 : 0 })).sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, 'pt-BR'));
    const idsAtivos = new Set(clientesCrm.map(x => x.id)), nomesAtivos = new Set(clientesCrm.map(x => normNome(x.nome)));
    const foraDaPrevisao = (Array.isArray(clientes) ? clientes : []).filter(c => c && !idsAtivos.has(c.id) && !nomesAtivos.has(normNome(c.nome))).map(c => ({ id: c.id, nome: c.nome }));
    let vendasN = 0, vendasValor = 0;
    lista.filter(x => !contaPropria(x)).forEach(x => ativLista(x).forEach(a => { if (a.t === 'venda' && a.d >= per.de && a.d <= per.ate) { vendasN++; vendasValor += +a.v || 0; } }));
    const r = crmResumo(lista);
    return {
      mes: per.rotulo, de: per.de, ate: per.ate,
      ativos: ativos.length, comValor: linhas.length, total, ticket: linhas.length ? total / linhas.length : 0,
      linhas, pacotes, porServico, semServico, servExtras,
      semValor: ativos.filter(x => valorDe(x) === 0).map(x => ({ id: x.id, nome: x.nome || 'Sem nome' })),
      conferir: linhas.filter(l => l.valor < VALOR_BAIXO),
      foraDaPrevisao, proprias: clientesCrm.filter(contaPropria).map(x => ({ id: x.id, nome: x.nome || 'Sem nome' })),
      top1: linhas.length ? linhas[0].pct : 0, top3: linhas.slice(0, 3).reduce((s, l) => s + l.pct, 0),
      vendasMes: { n: vendasN, valor: vendasValor },
      pipeline: { abertos: r.abertos, valor: r.valorAberto, negociacao: r.valorNegociacao, nNegociacao: r.porEtapa.negociacao || 0 }
    };
  }
  function ativIndicadores(lista, de, ate) {
    const r = { total: 0, vendaValor: 0, dias: {} }; ATIV.forEach(a => { r[a.k] = 0; });
    (lista || []).filter(x => !contaPropria(x)).forEach(x => ativLista(x).forEach(a => {
      if (a.d < de || a.d > ate) return;
      r[a.t]++; r.total++; r.dias[a.d] = (r.dias[a.d] || 0) + 1; if (a.t === 'venda') r.vendaValor += +a.v || 0;
    }));
    return r;
  }
  /* últimos registros do período, do mais novo para o mais antigo, com o lugar de cada um para poder apagar */
  function ativRecentes(lista, de, ate, max) {
    const out = [];
    (lista || []).filter(x => !contaPropria(x)).forEach(x => (Array.isArray(x.ativ) ? x.ativ : []).forEach((a, i) => { if (a && ATIV.some(t => t.k === a.t) && a.d >= de && a.d <= ate) out.push({ id: x.id, i, nome: x.nome, d: a.d, t: a.t, v: +a.v || 0, n: a.n || '' }); }));
    return out.sort((p, q) => q.d.localeCompare(p.d) || q.i - p.i).slice(0, max || 20);
  }
  /* cliente ou lead esperando uma ação do dono: marcado na ficha, vale em qualquer etapa menos perdido e saiu */
  const esperaAtiva = x => !!(x && x.espera === true && x.etapa !== 'perdido' && x.etapa !== 'saiu');
  const esperaDias = x => (x && x.esperaDesde) ? Math.max(0, -diff(x.esperaDesde)) : 0;
  function crmFollowups(S, lista) {
    const reg = regrasDe(S), out = [];
    (lista || []).forEach(x => {
      if (esperaAtiva(x)) {
        const dias = esperaDias(x), o = String(x.esperaO || '').trim();
        out.push({ tipo: 'espera', n: dias >= 2 ? 'crit' : 'warn', contatoId: x.id, cliente: x.nome, o, dias, texto: 'Esperando você' + (o ? ': ' + o : '') + (dias ? ' (há ' + dias + (dias === 1 ? ' dia' : ' dias') + ')' : ''), d: -dias });
        return;
      }
      if (!ETAPAS_ABERTAS.includes(x.etapa)) return;
      const base = x.ultimoToque || (x.criado ? iso(new Date(+x.criado)) : null);
      const dias = base ? -diff(base) : null;
      if (x.proxData && x.proxData <= hoje()) out.push({ tipo: 'followup', n: x.proxData < hoje() ? 'crit' : 'warn', contatoId: x.id, cliente: x.nome, texto: x.proxData < hoje() ? 'Retorno combinado venceu em ' + fmt(x.proxData) : 'Retorno combinado é hoje', d: diff(x.proxData) });
      else if (dias != null && dias >= reg.diasFollowup) out.push({ tipo: 'followup', n: dias >= reg.diasFollowup * 2 ? 'crit' : 'warn', contatoId: x.id, cliente: x.nome, texto: 'Sem contato há ' + dias + ' dias (' + etapaNome(x.etapa).toLowerCase() + ')', d: -dias });
    });
    out.sort((a, b) => ((b.tipo === 'espera') - (a.tipo === 'espera')) || (a.n === b.n ? 0 : a.n === 'crit' ? -1 : 1) || a.d - b.d);
    return out;
  }
  /* prospecção: quem abordar hoje, e o ritmo da semana */
  function crmProspeccao(S, lista) {
    const abertos = (lista || []).filter(x => ETAPAS_ABERTAS.includes(x.etapa)), vistos = new Set(), fila = [];
    crmFollowups(S, (lista || []).filter(x => ETAPAS_ABERTAS.includes(x.etapa) || esperaAtiva(x))).forEach(f => { if (!vistos.has(f.contatoId)) { vistos.add(f.contatoId); fila.push({ id: f.contatoId, n: f.n, motivo: f.texto }); } });
    abertos.forEach(x => { if (!vistos.has(x.id) && x.etapa === 'lead' && !x.ultimoToque) { vistos.add(x.id); fila.push({ id: x.id, n: 'warn', motivo: 'Ainda não foi abordado' }); } });
    abertos.forEach(x => { if (!vistos.has(x.id) && !x.proxData) { vistos.add(x.id); fila.push({ id: x.id, n: 'warn', motivo: 'Sem próximo passo combinado' }); } });
    return { fila, abertos: abertos.length, semProximo: abertos.filter(x => !x.proxData).length };
  }
  /* origem dos leads: de onde vêm e quantos viraram cliente */
  function crmOrigens(lista) {
    const m = {};
    (lista || []).filter(x => !contaPropria(x)).forEach(x => {
      const o = String(x.origem || '').trim(); if (!o) return;
      const k = o.toLowerCase(); m[k] = m[k] || { origem: o, total: 0, clientes: 0 };
      m[k].total++; if (x.etapa === 'cliente') m[k].clientes++;
    });
    return Object.keys(m).map(k => m[k]).sort((a, b) => b.total - a.total || a.origem.localeCompare(b.origem, 'pt-BR'));
  }
  function converterEmCliente(x) {
    const s = String(x.servicos || '').toLowerCase();
    const trafego = /tr[aá]fego/.test(s), social = /soci(al|ais)/.test(s);
    const resto = String(x.servicos || '').split(',').map(t => t.trim()).filter(t => t && !/tr[aá]fego|soci(al|ais)/i.test(t));
    return { nome: x.nome, criado: Date.now(), temp: 4, trafego, social, outros: resto.length > 0, outrosTxt: resto.join(', '), qtdSocial: x.qtd != null ? x.qtd : null, resp: { gestao: 'Kaique', social: '', trafego: trafego ? 'Kaique' : '' }, origemCrm: x.id };
  }

  /* ---------- mensagens (WhatsApp e e-mail) ---------- */
  function saudacao(h) { return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
  function msgDigest(pessoa, alertas, tarefasP, hora) {
    const d = hoje(), linhas = [];
    linhas.push(saudacao(hora == null ? 8 : hora) + ', ' + pessoa + '! Resumo do dia ' + fmtFull(d) + ' da Vizor.');
    const at = (tarefasP && tarefasP.atrasadas) || [], hj = (tarefasP && tarefasP.hoje) || [];
    if (at.length) { linhas.push(''); linhas.push('Atrasado (' + at.length + '):'); at.slice(0, 8).forEach((t, i) => linhas.push((i + 1) + '. ' + t.c.nome + ': ' + t.titulo + ' (prazo ' + fmt(t.prazo) + ')')); if (at.length > 8) linhas.push('E mais ' + (at.length - 8) + ' atrasadas no sistema.'); }
    if (hj.length) { linhas.push(''); linhas.push('Para hoje (' + hj.length + '):'); hj.slice(0, 8).forEach((t, i) => linhas.push((i + 1) + '. ' + t.c.nome + ': ' + t.titulo)); if (hj.length > 8) linhas.push('E mais ' + (hj.length - 8) + ' para hoje.'); }
    const av = (alertas || []).filter(a => a.resp === pessoa && a.tipo !== 'atraso' && a.tipo !== 'hoje');
    if (av.length) { linhas.push(''); linhas.push('Atenção:'); av.slice(0, 6).forEach((a, i) => linhas.push((i + 1) + '. ' + a.cliente + ': ' + a.texto)); }
    if (!at.length && !hj.length && !av.length) { linhas.push(''); linhas.push('Nada atrasado nem para hoje. Dia leve, aproveite para adiantar o que vem aí.'); }
    return semTracos(linhas.join('\n'));
  }
  function msgAlertaUnico(a) {
    return semTracos('Alerta Vizor · ' + a.cliente + '\n' + a.texto + '\nResponsável: ' + (a.resp || 'a definir'));
  }
  function assuntoEmail(pessoa, nAtr) { return semTracos('Vizor: resumo do dia para ' + pessoa + (nAtr ? ' (' + nAtr + ' atrasado' + (nAtr === 1 ? '' : 's') + ')' : '')); }

  /* ---------- contexto para a IA (somente o que a pessoa pode ver) ---------- */
  function contextoCliente(S, c, ym) {
    ym = ym || hoje().slice(0, 7);
    const r = resumoCliente(S, c, ym), s = saude(S, c, ym), cf = r.cf;
    const L = [];
    L.push('Cliente: ' + c.nome);
    L.push('Serviços: ' + [cf.trafego ? 'tráfego pago' : '', cf.social ? 'social media (' + r.n + ' conteúdos no mês)' : '', c.outros ? (cf.nomeOutros + (cf.outros ? ' (' + cf.qtdOutros + ' ações por mês)' : '')) : ''].filter(Boolean).join(', '));
    L.push('Temperatura: ' + tnome(c.temp));
    L.push('Responsáveis: gestão ' + (cf.resp.gestao || 'sem'), 'social ' + (cf.resp.social || 'sem'), 'tráfego ' + (cf.resp.trafego || 'sem'));
    L.push('Último contato registrado: ' + (c.ultimoContato ? fmtFull(c.ultimoContato) + ' (' + s.dias + ' dias)' : 'nunca registrado'));
    L.push('Mês ' + nomeMes(ym) + ': conteúdos realizados ' + r.r + '/' + r.n + ', aprovados ' + r.a + '/' + r.n + ', agendados ' + r.g + '/' + r.n);
    if (cf.trafego) L.push('Otimizações feitas ' + r.o[0] + '/' + r.o[1] + ', relatórios semanais ' + r.rs[0] + '/' + r.rs[1] + ', relatório mensal ' + (r.rm && r.rm.feito ? 'feito' : 'pendente'));
    if (cf.outros) L.push(cf.nomeOutros + ': ' + r.ou[0] + ' de ' + r.ou[1] + ' ações feitas no mês (' + cf.acaoOutros.toLowerCase() + ')');
    projetosDe(c).forEach(p => { const a = Array.isArray(p.acoes) ? p.acoes : []; L.push('Projeto ' + (p.nome || 'sem nome') + ': ' + a.filter(x => x.feito).length + ' de ' + a.length + ' ações feitas'); });
    if (r.ru) L.push('Reunião de resultados: ' + (r.ru.feito ? 'feita' : 'pendente'));
    if (s.motivos.length) L.push('Pontos de atenção: ' + s.motivos.map(m => m.t).join('; '));
    const temas = r.m.conteudos.map(x => x.t).filter(Boolean);
    if (temas.length) L.push('Temas dos conteúdos do mês: ' + temas.slice(0, 16).join('; '));
    if (c.estrategia) L.push('Estratégia registrada: ' + String(c.estrategia).replace(/\n+/g, '; '));
    const ns = Array.isArray(c.notas) ? c.notas.slice(-3).map(n => n.t).join(' | ') : '';
    if (ns) L.push('Notas recentes: ' + ns);
    return L.join('\n');
  }

  /* ---------- backup ---------- */
  function exportarTudo(S, extra) {
    return Object.assign({
      sistema: 'Vizor Hub', versaoSistema: VERSAO, esquema: 1, geradoEm: new Date().toISOString(),
      clientes: (S.clientes || []).map(c => Object.assign({}, c)),
      acoes: Object.keys(S.acoes || {}).sort().map(id => Object.assign({ id }, S.acoes[id])),
      config: JSON.parse(JSON.stringify(S.config || {})),
      crm: (S.crm || []).map(x => Object.assign({}, x))
    }, extra || {});
  }
  function validarBackup(o) {
    const erros = [];
    if (!o || typeof o !== 'object') return ['Arquivo não é um backup do Vizor Hub'];
    if (o.sistema !== 'Vizor Hub') erros.push('Arquivo não veio do Vizor Hub');
    if (o.esquema !== 1) erros.push('Versão de esquema desconhecida: ' + o.esquema);
    ['clientes', 'acoes', 'crm'].forEach(k => { if (!Array.isArray(o[k])) erros.push('Faltou a lista: ' + k); });
    if (Array.isArray(o.clientes)) o.clientes.forEach((c, i) => { if (!c.id || !c.nome) erros.push('Cliente ' + (i + 1) + ' sem id ou nome'); });
    if (Array.isArray(o.acoes)) { const ids = new Set((o.clientes || []).map(c => c.id)); o.acoes.forEach(a => { if (!a.id || !ids.has(String(a.id).split('_')[0])) erros.push('Registro mensal sem cliente: ' + a.id); }); }
    return erros;
  }
  function csvClientes(S, ym) {
    const linhas = [['Cliente', 'Tráfego', 'Social media', 'Outros', 'Temperatura', 'Gestão', 'Social', 'Tráfego resp.', 'Conteúdos feitos', 'Conteúdos do mês', 'Último contato']];
    (S.clientes || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).forEach(c => {
      const r = resumoCliente(S, c, ym);
      linhas.push([c.nome, c.trafego ? 'Sim' : '', c.social ? 'Sim' : '', c.outros ? (c.outrosTxt || 'Sim') : '', tnome(c.temp), r.cf.resp.gestao || '', r.cf.resp.social || '', r.cf.resp.trafego || '', r.r, r.n, c.ultimoContato ? fmtFull(c.ultimoContato) : '']);
    });
    return csv(linhas);
  }

  return {
    VERSAO, iso, hoje, setHoje, parse, diff, somaDias, somaMes, fmt, fmtFull, nomeMes, MESES, DOW,
    slug, novoId, semTracos, normalizaFone, waLink, csv,
    TEMPS, tnome, QTD_PADRAO, REGRAS_PADRAO, ETAPAS, ETAPAS_ABERTAS, etapaNome,
    PAPEIS, SECOES_TODAS, MODULOS, modulosVisiveis, itensVisiveis, modulosDaRota, moduloPorId, permissoes, clienteVisivel, clientesVisiveis, clienteTemResp, nomesResponsaveis, podeSecao, podeMarcar,
    cfg, regrasDe, inicioOp, inicioCli, qtdOk, qtdCont, novoMes, mesDoc, itens, aplicaFeito, aplicaEtapa, stItem, nivel, saude, diasSemContato,
    mesMinimo, mesPermitido, mesesAlerta, gestor, chaveAlerta, alertasLista, tarefas, cargaEquipe, resumoCliente,
    SERVICOS, servicosDe, servicosTexto, crmResumo, crmFollowups, crmProspeccao, crmOrigens, VALOR_BAIXO, fatPrevisao, contaPropria, ATIV, ativNome, ativLista, ativAdd, ativDaEtapa, proxEtapa, leadAvanca, esperaAtiva, esperaDias, periodoCrm, ativIndicadores, ativRecentes, converterEmCliente,
    saudacao, msgDigest, msgAlertaUnico, assuntoEmail, contextoCliente,
    qtdOutros, projetosDe, itensProjetos, projetoResumo, exportarTudo, validarBackup, csvClientes
  };
});
