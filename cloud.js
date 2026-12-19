/* Loto Inteligente — integração opcional com Supabase
   Mantém o app.js original e acrescenta login/sincronização.
   Use somente Project URL e Publishable key (nunca service_role/secret).
*/
(() => {
  const $cloud = (s) => document.querySelector(s);
  const cloudState = { client: null, user: null, ready: false, busy: false };

  const localSaveOriginal = save;
  const localLoad = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const getConfig = () => ({
    url: localStorage.getItem('li_supabase_url') || '',
    key: localStorage.getItem('li_supabase_key') || ''
  });
  const setCloudMessage = (message, isError = false) => {
    const el = $cloud('#cloudMessage');
    if (el) {
      el.textContent = message;
      el.style.color = isError ? '#e28d82' : '#72c69a';
    }
  };
  const today = () => new Date().toISOString().slice(0, 10);

  async function connectClient() {
    const config = getConfig();
    if (!config.url || !config.key) throw new Error('Informe o Project URL e a Publishable key.');
    if (!/^https:\/\/.+\.supabase\.co\/?$/.test(config.url)) {
      throw new Error('O Project URL parece inválido. Copie o endereço completo do Supabase.');
    }
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    cloudState.client = createClient(
  config.url.replace(/\/$/, ''),
  config.key,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  }
);
    cloudState.ready = true;
    const { data, error } = await cloudState.client.auth.getSession();
    if (error) throw error;
    cloudState.user = data.session?.user || null;
    return cloudState.client;
  }

  function normalizeDraw(row) {
    return {
      id: row.id, mode: row.modality, no: Number(row.contest_number),
      date: row.draw_date || '', nums: Array.isArray(row.numbers) ? row.numbers.map(Number) : [],
      source: row.source || 'Supabase', verified: !!row.verified
    };
  }
  function normalizeGame(row) {
    return {
      id: row.id, mode: row.modality, nums: Array.isArray(row.numbers) ? row.numbers.map(Number) : [],
      cost: Number(row.estimated_cost || 0), date: (row.created_at || '').slice(0, 10)
    };
  }
  function normalizeFinance(row) {
    const item = {
      id: row.id, desc: row.description || '', amount: Number(row.amount || 0),
      date: row.entry_date || (row.created_at || '').slice(0, 10)
    };
    return row.entry_type === 'prize' ? { ...item, kind: 'win' } : { ...item, kind: 'spend' };
  }
  // Controle de registros excluídos
  function getDeletedRecords() {
    const uid = cloudState.user?.id || 'local';
    return localLoad('li_deleted_records_' + uid, []);
  }

  function saveDeletedRecords(records) {
    const uid = cloudState.user?.id || 'local';
    localStorage.setItem('li_deleted_records_' + uid, JSON.stringify(records));
  }

  function isDeleted(type, id) {
    return getDeletedRecords().some(
      item => item.record_type === type && item.record_id === String(id)
    );
  }

  window.deleteSyncedRecord = async function(type, id) {
    if (!id) return;

    const records = getDeletedRecords();
    const exists = records.some(
      item => item.record_type === type && item.record_id === String(id)
    );

    if (!exists) {
      records.push({
        record_type: type,
        record_id: String(id)
      });
      saveDeletedRecords(records);
    }

    if (cloudState.client && cloudState.user) {
      const { error } = await cloudState.client
        .from('user_deleted_records')
        .upsert({
          user_id: cloudState.user.id,
          record_type: type,
          record_id: String(id)
        }, {
          onConflict: 'user_id,record_type,record_id'
        });

      if (error) {
        console.error('Erro ao registrar exclusão:', error);
        throw error;
      }
    }
  };
   async function syncLocalToCloud() {
  if (!cloudState.client || !cloudState.user || cloudState.busy) return;

  cloudState.busy = true;

  try {
    const uid = cloudState.user.id;
    const deleted = getDeletedRecords();

    const wasDeleted = (type, id) => deleted.some(
      item => item.record_type === type &&
              item.record_id === String(id)
    );

    // Jogos
    const games = state.games
      .filter(g => !wasDeleted('game', g.id))
      .map(g => ({
        id: g.id,
        user_id: uid,
        modality: g.mode,
        numbers: g.nums,
        estimated_cost: Number(g.cost || 0)
      }));

    if (games.length) {
      const { error } = await cloudState.client
        .from('user_games')
        .upsert(games, { onConflict: 'id' });
      if (error) throw error;
    }

    // Financeiro
    const finance = [
      ...state.spend
        .filter(x => !wasDeleted('finance', x.id))
        .map(x => ({
          id: x.id,
          user_id: uid,
          entry_type: 'expense',
          description: x.desc || 'Investimento',
          amount: Number(x.amount || 0),
          entry_date: x.date || today()
        })),

      ...state.wins
        .filter(x => !wasDeleted('finance', x.id))
        .map(x => ({
          id: x.id,
          user_id: uid,
          entry_type: 'prize',
          description: x.desc || 'Premiação',
          amount: Number(x.amount || 0),
          entry_date: x.date || today()
        }))
    ];

    if (finance.length) {
      const { error } = await cloudState.client
        .from('finance_entries')
        .upsert(finance, { onConflict: 'id' });
      if (error) throw error;
    }

    // Bolões
    const pools = (state.pools || [])
      .filter(p => !wasDeleted('pool', p.id))
      .map(p => ({
        id: p.id,
        user_id: uid,
        total_amount: Number(p.total || 0),
        share_count: Number(p.shares || 1),
        hypothetical_prize: Number(p.prize || 0),
        people_count: Number(p.people || 1)
      }));

    if (pools.length) {
      const { error } = await cloudState.client
        .from('pool_simulations')
        .upsert(pools, { onConflict: 'id' });
      if (error) throw error;
    }

    // Histórico de concursos
    const draws = (state.draws || [])
      .filter(d => !wasDeleted('draw', d.id))
      .map(d => ({
        id: d.id,
        user_id: uid,
        modality: d.mode,
        contest_number: Number(d.no),
        draw_date: d.date || null,
        numbers: d.nums,
        source: d.source || 'Cadastro manual',
        verified: !!d.verified
      }));

    if (draws.length) {
      const { error } = await cloudState.client
        .from('user_draws')
        .upsert(draws, { onConflict: 'id' });

      if (error) throw error;
    }

    setCloudMessage('Sincronização concluída. Histórico, jogos, financeiro e bolões estão na nuvem.');

  } catch (err) {
    console.error('Falha na sincronização:', err);
    setCloudMessage('Não foi possível sincronizar: ' + (err.message || 'verifique as permissões RLS.'), true);
  } finally {
    cloudState.busy = false;
  }
}
    async function loadCloudData() {
    if (!cloudState.client || !cloudState.user) return;

    const uid = cloudState.user.id;

    const [
      gamesRes,
      financeRes,
      drawsRes,
      userDrawsRes,
      poolsRes,
      deletedRes
    ] = await Promise.all([
      cloudState.client.from('user_games').select('*').eq('user_id', uid),
      cloudState.client.from('finance_entries').select('*').eq('user_id', uid),
      cloudState.client.from('lottery_draws').select('*'),
      cloudState.client.from('user_draws').select('*').eq('user_id', uid),
      cloudState.client.from('pool_simulations').select('*').eq('user_id', uid),
      cloudState.client.from('user_deleted_records').select('*').eq('user_id', uid)
    ]);

    if (gamesRes.error) throw gamesRes.error;
    if (financeRes.error) throw financeRes.error;
    if (drawsRes.error) throw drawsRes.error;
    if (userDrawsRes.error) throw userDrawsRes.error;
    if (poolsRes.error) throw poolsRes.error;
    if (deletedRes.error) throw deletedRes.error;

    const localDeleted = getDeletedRecords();
    const remoteDeleted = deletedRes.data || [];

    const deletedMap = new Map();

    [...localDeleted, ...remoteDeleted].forEach(item => {
      deletedMap.set(
        item.record_type + ':' + item.record_id,
        {
          record_type: item.record_type,
          record_id: String(item.record_id)
        }
      );
    });

    const deleted = [...deletedMap.values()];
    saveDeletedRecords(deleted);

    const wasDeleted = (type, id) =>
      deletedMap.has(type + ':' + String(id));

    const remoteGames = (gamesRes.data || [])
      .map(normalizeGame)
      .filter(x => !wasDeleted('game', x.id));

    const remoteFinance = (financeRes.data || [])
      .map(normalizeFinance)
      .filter(x => !wasDeleted('finance', x.id));

    const userDraws = (userDrawsRes.data || []).map(row => ({
      id: row.id,
      mode: row.modality,
      no: Number(row.contest_number),
      date: row.draw_date || '',
      nums: Array.isArray(row.numbers) ? row.numbers.map(Number) : [],
      source: row.source || 'Supabase',
      verified: !!row.verified
    }));

    const remoteDraws = [
      ...(drawsRes.data || []).map(normalizeDraw),
      ...userDraws
    ].filter(x => !wasDeleted('draw', x.id));

    const remotePools = (poolsRes.data || [])
      .map(p => ({
        id: p.id,
        total: Number(p.total_amount || 0),
        shares: Number(p.share_count || 1),
        prize: Number(p.hypothetical_prize || 0),
        people: Number(p.people_count || 1),
        created_at: p.created_at
      }))
      .filter(x => !wasDeleted('pool', x.id));

    const mergeById = (local, remote) => {
      const map = new Map();
      [...remote, ...local].forEach(x => map.set(x.id, x));
      return [...map.values()];
    };

    state.games = mergeById(
      state.games.filter(x => !wasDeleted('game', x.id)),
      remoteGames
    );

    state.spend = mergeById(
      state.spend.filter(x => !wasDeleted('finance', x.id)),
      remoteFinance.filter(x => x.kind === 'spend')
    );

    state.wins = mergeById(
      state.wins.filter(x => !wasDeleted('finance', x.id)),
      remoteFinance.filter(x => x.kind === 'win')
    );

    state.draws = mergeById(
      state.draws.filter(x => !wasDeleted('draw', x.id)),
      remoteDraws
    );

    state.pools = mergeById(
      (state.pools || []).filter(x => !wasDeleted('pool', x.id)),
      remotePools
    );

    localSaveOriginal();
    await syncLocalToCloud();
    render();
}
// Intercepta os salvamentos existentes sem remover o armazenamento local.
save = function () {
    localSaveOriginal();
    if (cloudState.user) syncLocalToCloud();
};

  const originalPageSettings = pageSettings;
  pageSettings = function () {
    const c = getConfig();
    const signed = cloudState.user
      ? `<p class="success">Conectado como <b>${cloudState.user.email || 'usuário autenticado'}</b>.</p>
         <button class="secondary" id="cloudSignOut">Sair da conta</button>`
      : `<div class="field"><label>E-mail</label><input id="cloudEmail" type="email" autocomplete="email" placeholder="seuemail@exemplo.com"></div>
         <div class="field"><label>Senha</label><input id="cloudPassword" type="password" autocomplete="current-password" placeholder="Mínimo de 6 caracteres"></div>
         <div class="actions"><button class="primary" id="cloudSignIn">Entrar</button><button class="secondary" id="cloudSignUp">Criar conta</button></div>`;
    return `${originalPageSettings()}
      <div class="section-head"><h2>Conta e sincronização na nuvem</h2></div>
      <div class="card">
        <h3>Conectar Supabase</h3>
        <p class="muted">Use os dados do seu próprio projeto. A Publishable key pode ficar no navegador com RLS habilitada. Nunca use a chave Secret ou service_role aqui.</p>
        <div class="field"><label>Project URL</label><input id="cloudUrl" type="url" placeholder="https://seuprojeto.supabase.co" value="${c.url.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}"></div>
        <div class="field"><label>Publishable key</label><input id="cloudKey" type="password" autocomplete="off" placeholder="sb_publishable_..."></div>
        <button class="secondary" id="cloudSaveConfig">Salvar configuração neste aparelho</button>
        <div class="divider"></div>
        <h3>Acesso à sua conta</h3>
        ${signed}
        <p id="cloudMessage" class="small" aria-live="polite">Os dados locais continuam salvos neste aparelho.</p>
      </div>`;
  };

  const originalBindSettings = bindSettings;
  bindSettings = function () {
    originalBindSettings();
    const url = $cloud('#cloudUrl');
    const key = $cloud('#cloudKey');
    const savedKey = localStorage.getItem('li_supabase_key') || '';
    if (key && savedKey) key.value = savedKey;

    $cloud('#cloudSaveConfig')?.addEventListener('click', async () => {
      const u = url.value.trim();
      const k = key.value.trim() || localStorage.getItem('li_supabase_key') || '';
      if (!u || !k) return setCloudMessage('Preencha o Project URL e a Publishable key.', true);
      localStorage.setItem('li_supabase_url', u);
      localStorage.setItem('li_supabase_key', k);
      try {
        await connectClient();
        setCloudMessage('Configuração salva e conexão estabelecida. Agora entre ou crie sua conta.');
        render();
      } catch (err) { setCloudMessage(err.message || 'Não foi possível conectar.', true); }
    });

    $cloud('#cloudSignUp')?.addEventListener('click', async () => {
      try {
        if (!cloudState.client) await connectClient();
        const email = $cloud('#cloudEmail').value.trim();
        const password = $cloud('#cloudPassword').value;
        if (!email || password.length < 6) throw new Error('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
        const { data, error } = await cloudState.client.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: window.location.origin + '/'
  }
});
        if (error) throw error;
        cloudState.user = data.user && data.session ? data.user : null;
        setCloudMessage(data.session
          ? 'Conta criada e conectada. Carregando seus dados...'
          : 'Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre.');
        if (cloudState.user) { await loadCloudData(); }
        else render();
      } catch (err) { setCloudMessage(err.message || 'Erro ao criar conta.', true); }
    });

    $cloud('#cloudSignIn')?.addEventListener('click', async () => {
      try {
        if (!cloudState.client) await connectClient();
        const email = $cloud('#cloudEmail').value.trim();
        const password = $cloud('#cloudPassword').value;
        const { data, error } = await cloudState.client.auth.signInWithPassword({
  email,
  password
});
        if (error) throw error;
        cloudState.user = data.user;
        setCloudMessage('Login realizado. Carregando seus dados...');
        await loadCloudData();
      } catch (err) { setCloudMessage(err.message || 'Erro ao entrar.', true); }
    });

    $cloud('#cloudSignOut')?.addEventListener('click', async () => {
      try {
        const { error } = await cloudState.client.auth.signOut();
        if (error) throw error;
        cloudState.user = null;
        setCloudMessage('Você saiu da conta. Os dados deste aparelho continuam salvos.');
        render();
      } catch (err) { setCloudMessage(err.message || 'Não foi possível sair.', true); }
    });
  };

  async function initializeCloud() {
    const c = getConfig();
    if (!c.url || !c.key) return;
    try {
      await connectClient();
      if (cloudState.user) await loadCloudData();
    } catch (err) {
      console.warn('Supabase ainda não configurado ou indisponível:', err.message);
    }
  }

  // Atualiza o texto de status do cabeçalho e mantém a tela original.
  const originalRender = render;
  render = function () {
    originalRender();
    const status = document.querySelector('.top-right');
    if (status) status.innerHTML = cloudState.user
      ? '<span class="status-dot"></span><span>Sincronização ativa</span>'
      : '<span class="status-dot"></span><span>Dados locais</span>';
  };

  render();
  initializeCloud();
})();
