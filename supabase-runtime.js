/* Adaptador do Vizor Hub: Supabase Auth + tabela de documentos. */
(function () {
  'use strict';
  const cfg = window.VIZOR_CONFIG || {};
  const app = document.getElementById('app');
  const configured = /^https:\/\//.test(cfg.SUPABASE_URL || '') && cfg.SUPABASE_ANON_KEY && !String(cfg.SUPABASE_ANON_KEY).includes('COLE_');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
  const merge = (a, b) => { const out = clone(a || {}); Object.keys(b || {}).forEach(k => { const x = b[k]; out[k] = x && typeof x === 'object' && !Array.isArray(x) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) ? merge(out[k], x) : clone(x); }); return out; };
  const fail = (message, code) => Object.assign(new Error(message), { code: code || 'error' });

  function tela(mensagem, form) {
    if (!app) return;
    app.innerHTML = '<main style="max-width:440px;margin:10vh auto;padding:28px;background:var(--card,#fff);border:1px solid var(--line,#ddd);border-radius:16px;font-family:Poppins,Arial,sans-serif;color:var(--text,#15202f)"><h1 style="margin-top:0">Vizor Hub</h1><p id="auth-msg">' + mensagem + '</p>' + (form || '') + '</main>';
  }
  function iniciar() {
    if (!configured) {
      tela('Configure a conexão com o Supabase antes de abrir o sistema.', '<p>Edite o arquivo <b>config.js</b> e informe a URL, a chave pública anon e o e-mail do Diretor.</p>');
      return Promise.reject(fail('Configure o arquivo config.js.'));
    }
    if (!window.supabase || !window.supabase.createClient) {
      tela('Não foi possível carregar a biblioteca do Supabase. Verifique sua conexão.');
      return Promise.reject(fail('Biblioteca Supabase indisponível.'));
    }
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    window.VizorSupabase = sb;
    const gate = new Promise((resolve, reject) => {
      const show = () => {
        tela('Entre com seu e-mail e senha cadastrados no Supabase.', '<form id="vizor-login"><label style="display:block;margin:14px 0">E-mail<input required type="email" id="vizor-email" autocomplete="username" style="box-sizing:border-box;width:100%;padding:12px;margin-top:5px"></label><label style="display:block;margin:14px 0">Senha<input required type="password" id="vizor-password" autocomplete="current-password" style="box-sizing:border-box;width:100%;padding:12px;margin-top:5px"></label><button style="width:100%;padding:13px;background:#15202f;color:white;border:0;border-radius:8px;font-weight:600;cursor:pointer">Entrar</button></form>');
        document.getElementById('vizor-login').addEventListener('submit', async e => {
          e.preventDefault(); const b = e.currentTarget.querySelector('button'); b.disabled = true; b.textContent = 'Entrando...';
          const email = document.getElementById('vizor-email').value.trim(), password = document.getElementById('vizor-password').value;
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) { document.getElementById('auth-msg').textContent = 'Não foi possível entrar: ' + error.message; b.disabled = false; b.textContent = 'Entrar'; return; }
          const { data } = await sb.auth.getSession(); resolve({ sb, session: data.session });
        });
      };
      sb.auth.getSession().then(({ data, error }) => { if (error) reject(error); else if (data.session) resolve({ sb, session: data.session }); else show(); });
    });
    return gate;
  }

  function makeDb(sb) {
    const table = 'vizor_documents';
    const docSnap = (path, row) => ({ id: path.split('/').pop(), exists: !!row, data: () => row ? clone(row.data) : undefined });
    function doc(path) {
      return {
        id: path.split('/').pop(), path,
        async get() { const { data, error } = await sb.from(table).select('path,data').eq('path', path).maybeSingle(); if (error) throw error; return docSnap(path, data); },
        async set(value) { const { error } = await sb.from(table).upsert({ path, data: clone(value) }, { onConflict: 'path' }); if (error) throw error; },
        async update(patch) { const cur = await this.get(); if (!cur.exists) throw fail('Documento não existe.', 'invalid_argument'); const { error } = await sb.from(table).update({ data: merge(cur.data(), patch) }).eq('path', path); if (error) throw error; },
        async delete() { const { error } = await sb.from(table).delete().eq('path', path); if (error) throw error; },
        onSnapshot(next, errorCb) { let alive = true; const load = async () => { try { const snap = await this.get(); if (alive) next(snap); } catch (e) { if (alive && errorCb) errorCb(e); } }; const ch = sb.channel('vizor-doc-' + path).on('postgres_changes', { event: '*', schema: 'public', table, filter: 'path=eq.' + path }, load).subscribe(); load(); return () => { alive = false; sb.removeChannel(ch); }; }
      };
    }
    function collection(name, query) {
      query = query || {};
      const prefix = name + '/';
      const self = {
        path: name,
        doc: id => doc(prefix + (id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)))),
        async add(value) { const r = self.doc(); await r.set(value); return r; },
        orderBy(field, direction) { return collection(name, Object.assign({}, query, { order: { field, direction } })); },
        limit(n) { return collection(name, Object.assign({}, query, { limit: n })); },
        where() { return self; },
        async get() {
          const { data, error } = await sb.from(table).select('path,data').like('path', prefix + '%'); if (error) throw error;
          let rows = (data || []).filter(r => !r.path.slice(prefix.length).includes('/'));
          if (query.order) { const { field, direction } = query.order; rows.sort((a, b) => { const x = a.data && a.data[field], y = b.data && b.data[field]; return (x < y ? -1 : x > y ? 1 : 0) * (direction === 'desc' ? -1 : 1); }); }
          if (query.limit) rows = rows.slice(0, query.limit);
          const docs = rows.map(r => docSnap(r.path, r)); return { docs, size: docs.length, empty: !docs.length };
        },
        onSnapshot(next, errorCb) { let alive = true; const load = async () => { try { const snap = await self.get(); if (alive) next(snap); } catch (e) { if (alive && errorCb) errorCb(e); } }; const ch = sb.channel('vizor-col-' + name).on('postgres_changes', { event: '*', schema: 'public', table }, payload => { const p = (payload.new && payload.new.path) || (payload.old && payload.old.path) || ''; if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/')) load(); }).subscribe(); load(); return () => { alive = false; sb.removeChannel(ch); }; }
      };
      return self;
    }
    return { doc, collection };
  }

  function makeUser(sb, profile) {
    return {
      me: async () => ({ id: profile.id, name: profile.name || '', email: profile.email || '' }),
      isOwner: async () => !!profile.owner,
      canEdit: async () => !!profile.owner || profile.role === 'head',
      can: async () => null,
      id: async () => profile.id,
      async profiles(ids) { const { data, error } = await sb.from('vizor_profiles').select('id,name').in('id', ids); if (error) throw error; return Object.fromEntries((data || []).map(p => [p.id, { id: p.id, name: p.name }])); },
      async search(q) { if (!q || q.trim().length < 2) return []; const { data, error } = await sb.from('vizor_profiles').select('id,name').ilike('name', '%' + q.trim() + '%').limit(10); if (error) throw error; return (data || []).map(p => ({ id: p.id, name: p.name })); }
    };
  }

  const downloads = { async save({ filename, data }) { const blob = new Blob([data], { type: filename.endsWith('.json') ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); } };

  window.VizorRuntime = { ready: iniciar().then(async ({ sb, session }) => {
    const { data, error } = await sb.from('vizor_profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error) throw error;
    const profile = data || { id: session.user.id, name: session.user.user_metadata && session.user.user_metadata.name || session.user.email, email: session.user.email, role: 'pending', active: false, owner: false };
    if (!data) tela('Sua conta foi criada, mas ainda não foi configurada. Peça ao Diretor para cadastrar seu perfil no Supabase.');
    const db = makeDb(sb), user = makeUser(sb, profile);
    window.claude = { use: async name => ({ db, user, downloads, sample: null }) };
    return { sb, profile };
  }) };
  window.VizorRuntime.ready.catch(e => { if (app) { const p = app.querySelector('p'); if (p) p.textContent = e.message || 'Falha ao iniciar o Vizor Hub.'; } });
})();
