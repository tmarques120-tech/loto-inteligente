const $ = s => document.querySelector(s);
const state = {page:'dashboard', mode:'mega', draws:load('li_draws',[]), games:load('li_games',[]), spend:load('li_spend',[]), wins:load('li_wins',[]), pools:load('li_pools',[]), selected:[], lastGenerated:[]};
function load(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
function save(){
  localStorage.setItem('li_draws',JSON.stringify(state.draws));
  localStorage.setItem('li_games',JSON.stringify(state.games));
  localStorage.setItem('li_spend',JSON.stringify(state.spend));
  localStorage.setItem('li_wins',JSON.stringify(state.wins));
  localStorage.setItem('li_pools',JSON.stringify(state.pools || []));
}
const cfg={mega:{name:'Mega-Sena',max:60,pick:6,price:6},loto:{name:'Lotofácil',max:25,pick:15,price:3.5}};
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setPage(p){state.page=p;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('#pageTitle').textContent=({dashboard:'Dashboard',history:'Histórico de concursos',analysis:'Análise estatística',generator:'Gerador de combinações',closures:'Desdobramentos',backtest:'Backtest',checker:'Conferência',bolao:'Simulador de bolões',finance:'Financeiro',settings:'Configurações'})[p];render();$('.sidebar').classList.remove('open')}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)setPage(b.dataset.page)});
$('#menuToggle').onclick=()=>$('.sidebar').classList.toggle('open');
function modeTabs(){return `<div class="tabs"><button data-mode="mega" class="${state.mode==='mega'?'active':''}">Mega-Sena</button><button data-mode="loto" class="${state.mode==='loto'?'active':''}">Lotofácil</button></div>`}
function bindModes(){document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{state.mode=b.dataset.mode;state.selected=[];render()})}
function pageDashboard(){const spent=state.spend.reduce((a,x)=>a+Number(x.amount),0),wins=state.wins.reduce((a,x)=>a+Number(x.amount),0);return `<div class="hero"><div class="eyebrow">CENTRAL DE ANÁLISE ESTATÍSTICA</div><h2>Matemática, histórico e transparência.</h2><p>Organize resultados, explore frequências históricas, teste combinações e acompanhe seus registros. O sistema não prevê sorteios: cada concurso é independente.</p><div class="actions"><button class="primary" onclick="setPage('history')">Cadastrar resultado</button><button class="secondary" onclick="setPage('generator')">Abrir gerador</button></div></div><div class="grid"><div class="card"><div class="metric-label">Concursos cadastrados</div><div class="metric">${state.draws.length}</div><div class="muted">Dados inseridos/importados por você</div></div><div class="card"><div class="metric-label">Jogos salvos</div><div class="metric">${state.games.length}</div><div class="muted">Combinações registradas</div></div><div class="card"><div class="metric-label">Investimentos registrados</div><div class="metric">${money(spent)}</div><div class="muted">Lançamentos locais</div></div><div class="card"><div class="metric-label">Premiações registradas</div><div class="metric">${money(wins)}</div><div class="muted">Lançamentos manuais</div></div></div><div class="section-head"><h2>Modalidades</h2></div><div class="grid two"><div class="card"><div class="eyebrow">01 — 60</div><h3>Mega-Sena</h3><div class="muted">6 dezenas sorteadas entre 60.</div><div class="metric">50.063.860</div><div class="small">Combinações simples possíveis</div><div class="actions"><button class="secondary" onclick="state.mode='mega';setPage('analysis')">Analisar Mega-Sena</button></div></div><div class="card"><div class="eyebrow">01 — 25</div><h3>Lotofácil</h3><div class="muted">15 dezenas sorteadas entre 25.</div><div class="metric">3.268.760</div><div class="small">Combinações simples possíveis</div><div class="actions"><button class="secondary" onclick="state.mode='loto';setPage('analysis')">Analisar Lotofácil</button></div></div></div><div class="notice">Aposta simples: probabilidades teóricas de 1 em 50.063.860 na Mega-Sena e 1 em 3.268.760 na Lotofácil. Confirme preços e regras vigentes nos canais oficiais da Caixa.</div>`}
function pageHistory() {
  return `
    ${modeTabs()}

    <div class="grid two">
      <div class="card">
        <h3>Cadastrar concurso manualmente</h3>

        <div class="field">
          <label>Número do concurso</label>
          <input id="drawNo" type="number" min="1" placeholder="Ex.: 2900">
        </div>

        <div class="field">
          <label>Data do sorteio</label>
          <input id="drawDate" type="date">
        </div>

        <div class="field">
          <label>Dezenas sorteadas (separadas por espaço ou vírgula)</label>
          <input id="drawNums" placeholder="${Array.from({length:cfg[state.mode].pick},(_,i)=>String(i+1).padStart(2,'0')).join(' ')}">
        </div>

        <button class="primary" id="addDraw">Salvar concurso</button>

        <p class="small">O resultado será identificado como cadastro manual, não como verificado pela Caixa.</p>
      </div>

      <div class="card">
        <h3>Importar CSV</h3>
        <p class="muted">Formato: modalidade, concurso, data, dezenas. Use uma linha por concurso; dezenas separadas por espaço.</p>

        <input id="csvFile" type="file" accept=".csv,text/csv">

        <div class="actions">
          <button class="secondary" id="importCsv">Importar arquivo</button>
        </div>

        <div class="notice">
          Resultados consultados pela LOTOQUANT.
          <a href="https://lotoquant.com.br/desenvolvedores" target="_blank" rel="noopener">Conheça a fonte dos dados.</a>
        </div>
      </div>
    </div>

    <div class="section-head">
      <h2>Histórico ${cfg[state.mode].name}</h2>

      <div class="actions">
        <button class="primary" id="updateResults">Atualizar resultados</button>
        <button class="secondary" id="clearHistory">Limpar modalidade</button>
      </div>
    </div>

    ${drawTable()}
  `;
}
function drawTable(){const rows=state.draws.filter(d=>d.mode===state.mode).sort((a,b)=>b.no-a.no);return rows.length?`<div class="card table-wrap"><table><thead><tr><th>Concurso</th><th>Data</th><th>Dezenas</th><th>Origem</th><th></th></tr></thead><tbody>${rows.map(d=>`<tr><td>${d.no}</td><td>${esc(d.date||'—')}</td><td>${d.nums.map(n=>String(n).padStart(2,'0')).join(' · ')}</td><td>${esc(d.source)}</td><td><button class="danger" onclick="deleteDraw('${d.id}')">Excluir</button></td></tr>`).join('')}</tbody></table></div>`:`<div class="empty">Nenhum concurso cadastrado para esta modalidade. Importe um CSV ou cadastre um resultado.</div>`}
function bindHistory(){
  bindModes();
bindOfficialResults();
  $('#addDraw').onclick=()=>{
    const c=cfg[state.mode],
    no=Number($('#drawNo').value),
    nums=$('#drawNums').value.split(/[ ,;]+/).map(Number).filter(Boolean),
    date=$('#drawDate').value;

    if(!no||nums.length!==c.pick||new Set(nums).size!==c.pick||nums.some(n=>n<1||n>c.max)){
      alert(`Informe concurso e exatamente ${c.pick} dezenas únicas entre 1 e ${c.max}.`);
      return;
    }

    if(state.draws.some(d=>d.mode===state.mode&&d.no===no)){
      alert('Este concurso já está cadastrado.');
      return;
    }

    state.draws.push({
      id:crypto.randomUUID(),
      mode:state.mode,
      no,
      date,
      nums:nums.sort((a,b)=>a-b),
      source:'Manual — não verificado'
    });

    save();
    render();
  };

  $('#clearHistory').onclick=async()=>{
    const drawsToDelete=state.draws.filter(d=>d.mode===state.mode);

    if(!drawsToDelete.length){
      alert('Não há concursos nesta modalidade.');
      return;
    }

    if(!confirm('Excluir todos os concursos desta modalidade apenas da sua conta?')){
      return;
    }

    try{
      for(const d of drawsToDelete){
        await window.deleteSyncedRecord('draw',d.id);
      }

      state.draws=state.draws.filter(d=>d.mode!==state.mode);

      save();
      render();

      alert('Histórico excluído desta conta e sincronizado.');
    }catch(err){
      alert('Erro ao sincronizar exclusões: '+err.message);
    }
  };

  $('#importCsv').onclick=async()=>{
    const f=$('#csvFile').files[0];

    if(!f){
      alert('Escolha um CSV.');
      return;
    }

    const lines=(await f.text()).split(/\r?\n/).filter(Boolean);
    let count=0;

    for(const line of lines){
      const p=line.split(',');
      if(p.length<4)continue;

      const mode=p[0].trim().toLowerCase().includes('loto')?'loto':'mega';
      const no=Number(p[1]),
      date=p[2].trim(),
      nums=p.slice(3).join(',').split(/[ ;|]+/).map(Number).filter(Boolean),
      c=cfg[mode];

      if(no&&nums.length===c.pick&&new Set(nums).size===c.pick&&nums.every(n=>n>=1&&n<=c.max)&&!state.draws.some(d=>d.mode===mode&&d.no===no)){
        state.draws.push({
          id:crypto.randomUUID(),
          mode,
          no,
          date,
          nums:nums.sort((a,b)=>a-b),
          source:'CSV — não verificado'
        });
        count++;
      }
    }

    save();
    alert(`${count} concurso(s) importado(s).`);
    render();
  };
}
function bindOfficialResults() {
  const button = $('#updateResults');
  if (!button) return;

  button.onclick = async () => {
    const modalidade = state.mode;

    button.disabled = true;
    button.textContent = 'Consultando...';

    try {
      const response = await fetch(
        `/.netlify/functions/resultados?modalidade=${modalidade}`
      );

      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.erro || 'Não foi possível consultar os resultados.');
      }

      const r = data.resultado;
      const c = cfg[modalidade];

      if (
        !r ||
        !r.concurso ||
        !Array.isArray(r.dezenas) ||
        r.dezenas.length !== c.pick ||
        new Set(r.dezenas).size !== c.pick ||
        r.dezenas.some(n => !Number.isInteger(n) || n < 1 || n > c.max)
      ) {
        throw new Error('O resultado recebido não passou na validação.');
      }

      const jaExiste = state.draws.some(
        d => d.mode === modalidade && Number(d.no) === Number(r.concurso)
      );

      if (jaExiste) {
        alert(`O concurso ${r.concurso} já está cadastrado.`);
        return;
      }

      state.draws.push({
        id: crypto.randomUUID(),
        mode: modalidade,
        no: Number(r.concurso),
        date: r.data,
        nums: r.dezenas.map(Number).sort((a, b) => a - b),
        source: 'LOTOQUANT — conferir resultado oficial',
        verified: false
      });

      save();
      render();

      alert(`Concurso ${r.concurso} adicionado ao histórico!`);

    } catch (error) {
      alert('Erro ao atualizar resultados: ' + error.message);
    } finally {
      const currentButton = $('#updateResults');
      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = 'Atualizar resultados';
      }
    }
  };
}
window.deleteDraw = async function(id){
  if(!confirm('Deseja ocultar este concurso da sua conta?'))return;

  try{
    await window.deleteSyncedRecord('draw',id);

    state.draws=state.draws.filter(d=>d.id!==id);

    save();
    render();

    alert('Concurso excluído da sua conta.');
  }catch(err){
    alert('Não foi possível sincronizar a exclusão: '+err.message);
  }
};
function stats(){const c=cfg[state.mode],draws=state.draws.filter(d=>d.mode===state.mode),freq=Array(c.max).fill(0),last=Array(c.max).fill(null);draws.forEach((d,i)=>d.nums.forEach(n=>{freq[n-1]++;last[n-1]=Math.max(last[n-1]??0,d.no)}));const maxNo=Math.max(0,...draws.map(d=>d.no));return {draws,freq,last,delay:last.map(x=>x===null?null:maxNo-x)}}
function pageAnalysis(){const s=stats(),c=cfg[state.mode],rank=Array.from({length:c.max},(_,i)=>({n:i+1,f:s.freq[i],d:s.delay[i]})).sort((a,b)=>b.f-a.f);return `${modeTabs()}<div class="notice">A frequência e o atraso descrevem somente o histórico cadastrado. Não alteram a probabilidade de uma dezena em um sorteio futuro.</div><div class="grid"><div class="card"><div class="metric-label">Concursos analisados</div><div class="metric">${s.draws.length}</div></div><div class="card"><div class="metric-label">Dezenas possíveis</div><div class="metric">${c.max}</div></div><div class="card"><div class="metric-label">Mais frequente</div><div class="metric">${rank[0].n.toString().padStart(2,'0')}</div><div class="small">${rank[0].f} aparições</div></div><div class="card"><div class="metric-label">Menos frequente</div><div class="metric">${rank.slice().sort((a,b)=>a.f-b.f)[0].n.toString().padStart(2,'0')}</div><div class="small">${rank.slice().sort((a,b)=>a.f-b.f)[0].f} aparições</div></div></div><div class="section-head"><h2>Frequência por dezena</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Dezena</th><th>Frequência</th><th>Atraso em concursos cadastrados</th></tr></thead><tbody>${rank.map(x=>`<tr><td>${String(x.n).padStart(2,'0')}</td><td>${x.f}</td><td>${x.d===null?'Sem dado':x.d}</td></tr>`).join('')}</tbody></table></div></div>`}
function bindAnalysis(){bindModes()}
function pageGenerator(){const c=cfg[state.mode];return `${modeTabs()}<div class="grid two"><div class="card"><h3>Configurar combinações</h3><div class="field"><label>Quantidade de jogos</label><input id="gameCount" type="number" min="1" max="500" value="5"></div><div class="field"><label>Dezenas por jogo</label><select id="pickCount">${Array.from({length:c.max-c.pick+1},(_,i)=>c.pick+i).map(n=>`<option value="${n}">${n} dezenas</option>`).join('')}</select></div><div class="field"><label>Orçamento máximo (R$)</label><input id="budget" type="number" min="0" step="0.01" placeholder="Ex.: 50"></div><div class="field"><label>Critério</label><select id="strategy"><option value="balanced">Distribuição equilibrada</option><option value="random">Aleatório</option><option value="frequency">Frequência histórica (descritiva)</option></select></div><button class="primary" id="generate">Gerar combinações</button><p class="small">Preço unitário de referência configurado: ${money(c.price)}. Confirme o preço oficial vigente antes de qualquer compra.</p></div><div class="card"><h3>Probabilidade de Sena / 15 pontos</h3><div class="metric">1 em ${c.max===60?'50.063.860':'3.268.760'}</div><p class="muted">Probabilidade de uma aposta simples. Estratégias de seleção não alteram a chance matemática de uma combinação específica.</p><div class="notice">O gerador cria combinações para estudo e organização. Ele não prevê resultados nem garante premiações.</div></div></div><div class="section-head"><h2>Jogos gerados</h2><button class="secondary" id="saveGenerated">Salvar conjunto</button></div><div id="generated">${state.lastGenerated.length?renderGenerated():'<div class="empty">Configure os parâmetros e gere combinações.</div>'}</div>`}
function renderGenerated(){return `<div class="card">${state.lastGenerated.map((g,i)=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="small">JOGO ${i+1}</div><div class="balls">${g.map(n=>`<span class="ball">${String(n).padStart(2,'0')}</span>`).join('')}</div></div>`).join('')}</div>`}
function bindGenerator(){bindModes();$('#generate').onclick=()=>{const c=cfg[state.mode],count=Math.max(1,Math.min(500,Number($('#gameCount').value)||1)),pick=Number($('#pickCount').value),budget=Number($('#budget').value),cost=comb(pick,c.pick)*c.price;if(!pick||pick>c.max){alert('Quantidade de dezenas inválida.');return}if(Number.isFinite(budget)&&budget>=0&&count*cost>budget){alert(`O custo estimado (${money(count*cost)}) ultrapassa o orçamento informado.`);return}const s=stats(),pool=Array.from({length:c.max},(_,i)=>i+1);let made=new Set(),tries=0;while(made.size<count&&tries<count*100){tries++;let arr=pool.slice();if($('#strategy').value==='frequency'&&s.draws.length){arr.sort((a,b)=>s.freq[b-1]-s.freq[a-1]||Math.random()-.5);arr=arr.slice(0,Math.max(pick,Math.min(c.max,pick+8))).sort(()=>Math.random()-.5)}else if($('#strategy').value==='balanced'){arr.sort(()=>Math.random()-.5)}else arr.sort(()=>Math.random()-.5);const g=arr.slice(0,pick).sort((a,b)=>a-b);made.add(g.join('-'))}state.lastGenerated=[...made].map(x=>x.split('-').map(Number));$('#generated').innerHTML=renderGenerated()};$('#saveGenerated').onclick=()=>{if(!state.lastGenerated.length){alert('Gere jogos primeiro.');return}const c=cfg[state.mode],pick=Number($('#pickCount').value),unit=comb(pick,c.pick)*c.price;state.lastGenerated.forEach(nums=>state.games.push({id:crypto.randomUUID(),mode:state.mode,nums,cost:unit,date:new Date().toISOString().slice(0,10)}));state.spend.push({id:crypto.randomUUID(),amount:state.lastGenerated.length*unit,desc:`${state.lastGenerated.length} combinações — ${c.name}`,date:new Date().toISOString().slice(0,10)});save();alert('Jogos e investimento registrados neste aparelho.');}}
function comb(n,k){if(k<0||k>n)return 0;k=Math.min(k,n-k);let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return Math.round(r)}
function pageClosures(){const c=cfg[state.mode];return `${modeTabs()}<div class="card"><h3>Calculadora de combinações completas</h3><p class="muted">Calcule quantas apostas simples estão contidas em um jogo com mais dezenas.</p><div class="field"><label>Quantidade de dezenas selecionadas</label><select id="closurePick">${Array.from({length:c.max-c.pick+1},(_,i)=>c.pick+i).map(n=>`<option value="${n}">${n} dezenas</option>`).join('')}</select></div><div class="field"><label>Preço de referência por aposta simples (R$)</label><input id="unitPrice" type="number" step=".01" value="${c.price}"></div><div class="actions"><button class="primary" id="calculateClosure">Calcular</button></div><div id="closureResult" class="notice">O cálculo mostrará combinações completas, não um fechamento reduzido com garantia.</div></div>`}
function bindClosures(){bindModes();$('#calculateClosure').onclick=()=>{const c=cfg[state.mode],n=Number($('#closurePick').value),k=c.pick,total=comb(n,k),price=Number($('#unitPrice').value)||0;$('#closureResult').innerHTML=`<b>${total.toLocaleString('pt-BR')} combinações simples</b><br>Custo estimado: <b>${money(total*price)}</b><br>Este cálculo representa cobertura completa de todas as combinações dentro das ${n} dezenas selecionadas.`}}
function pageBacktest(){return `${modeTabs()}<div class="notice">O backtest exige uma série histórica confiável. Cadastre ou importe concursos na área Histórico. A simulação abaixo compara jogos salvos com concursos cadastrados, sem usar informação futura para escolher dezenas.</div><div class="card"><h3>Executar teste histórico simples</h3><p class="muted">Compara os jogos salvos desta modalidade com os concursos que você cadastrou.</p><button class="primary" id="runBacktest">Executar comparação</button><div id="backtestResult"></div></div>`}
function bindBacktest(){bindModes();$('#runBacktest').onclick=()=>{const draws=state.draws.filter(d=>d.mode===state.mode),games=state.games.filter(g=>g.mode===state.mode);if(!draws.length||!games.length){$('#backtestResult').innerHTML='<div class="empty">Cadastre concursos e salve jogos para realizar a comparação.</div>';return}const rows=[];games.forEach(g=>draws.forEach(d=>rows.push({hits:g.nums.filter(n=>d.nums.includes(n)).length,draw:d.no})));const dist={};rows.forEach(r=>dist[r.hits]=(dist[r.hits]||0)+1);$('#backtestResult').innerHTML=`<div class="section-head"><h3>Comparações: ${rows.length}</h3></div><div class="table-wrap"><table><thead><tr><th>Acertos</th><th>Comparações</th></tr></thead><tbody>${Object.keys(dist).sort((a,b)=>b-a).map(k=>`<tr><td>${k}</td><td>${dist[k]}</td></tr>`).join('')}</tbody></table></div><p class="small">Teste exploratório: estes jogos não foram necessariamente gerados antes dos concursos comparados. Portanto, não representa um backtest preditivo válido.</p>`}}
function pageChecker(){
  return `${modeTabs()}
  <div class="card">
    <h3>Conferir jogo manualmente</h3>
    <div class="field">
      <label>Dezenas do jogo</label>
      <input id="ticketNums" placeholder="Ex.: 01 05 12 18 33 50">
    </div>
    <div class="field">
      <label>Concurso cadastrado</label>
      <select id="drawSelect">
        <option value="">Selecione um concurso</option>
        ${state.draws.filter(d=>d.mode===state.mode).map(d=>`
          <option value="${d.id}">Concurso ${d.no} — ${d.date||'sem data'}</option>
        `).join('')}
      </select>
    </div>
    <button class="primary" id="checkTicket">Conferir</button>
    <div id="checkResult"></div>
  </div>

  <div class="section-head"><h2>Jogos salvos</h2></div>

  ${state.games.filter(g=>g.mode===state.mode).length
    ? `<div class="card">
      ${state.games.filter(g=>g.mode===state.mode).map(g=>`
        <div style="padding:10px 0;border-bottom:1px solid var(--line)">
          <div class="small">${g.date} • ${money(g.cost)}</div>
          <div class="balls">
            ${g.nums.map(n=>`<span class="ball">${String(n).padStart(2,'0')}</span>`).join('')}
          </div>
          <button class="secondary" onclick="deleteGame('${g.id}')">
            Excluir jogo
          </button>
        </div>
      `).join('')}
    </div>`
    : '<div class="empty">Nenhum jogo salvo.</div>'
  }`;
}
window.deleteGame = async function(id) {
  if (!confirm('Deseja realmente excluir este jogo?')) return;

  try {
    await window.deleteSyncedRecord('game', id);

    state.games = state.games.filter(g => g.id !== id);

    save();
    render();

    alert('Jogo excluído com sucesso.');
  } catch (err) {
    alert('Não foi possível registrar a exclusão: ' + err.message);
  }
};
function bindChecker(){bindModes();$('#checkTicket').onclick=()=>{const d=state.draws.find(x=>x.id===$('#drawSelect').value),nums=$('#ticketNums').value.split(/[ ,;]+/).map(Number).filter(Boolean);if(!d||!nums.length){alert('Informe as dezenas e selecione um concurso.');return}const hits=nums.filter(n=>d.nums.includes(n));$('#checkResult').innerHTML=`<div class="notice">Resultado: <b>${hits.length} acerto(s)</b><br>Dezenas acertadas: ${hits.map(n=>String(n).padStart(2,'0')).join(' · ')||'Nenhuma'}.<br>Conferência feita com resultado cadastrado como: ${esc(d.source)}.</div>`}}
function pageBolao(){
  state.pools = state.pools || [];

  return `
  <div class="card">
    <h3>Simulador de divisão de cotas</h3>

    <div class="grid two">
      <div class="field">
        <label>Valor total do bolão (R$)</label>
        <input id="poolTotal" type="number" min="0" step=".01" placeholder="100">
      </div>

      <div class="field">
        <label>Número de cotas</label>
        <input id="poolShares" type="number" min="1" value="10">
      </div>

      <div class="field">
        <label>Premiação hipotética (R$)</label>
        <input id="poolPrize" type="number" min="0" step=".01" placeholder="0">
      </div>

      <div class="field">
        <label>Participantes</label>
        <input id="poolPeople" type="number" min="1" value="10">
      </div>
    </div>

    <button class="primary" id="calcPool">Calcular divisão</button>

    <div id="poolResult"></div>

    <button class="primary" id="savePool" disabled>
      Salvar simulação
    </button>

    <p class="small">
      Simulação matemática de divisão. Não registra nem comercializa bolões oficiais.
    </p>
  </div>

  <div class="card">
    <h3>Histórico de simulações</h3>

    <div id="poolHistory">
      ${
        state.pools.length
        ? [...state.pools].reverse().map(p => `
          <div class="notice" style="margin-bottom:10px">
            <b>Simulação</b><br>
            Valor total: ${money(p.total)}<br>
            Cotas: ${p.shares}<br>
            Participantes: ${p.people}<br>
            Premiação: ${money(p.prize)}<br>
            Custo por cota: ${money(p.total / p.shares)}<br>
            Prêmio por participante: ${money(p.prize / p.people)}<br>
            <small>${p.created_at ? new Date(p.created_at).toLocaleString('pt-BR') : ''}</small>
            <br><br>
            <button class="secondary" onclick="deletePool('${p.id}')">
              Excluir simulação
            </button>
          </div>
        `).join('')
        : '<p class="muted">Nenhuma simulação salva ainda.</p>'
      }
    </div>
  </div>`;
}
window.deletePool = async function(id) {
  if (!confirm('Deseja realmente excluir esta simulação?')) return;

  try {
    await window.deleteSyncedRecord('pool', id);

    state.pools = state.pools.filter(p => p.id !== id);

    save();
    render();

    alert('Simulação excluída com sucesso.');
  } catch (err) {
    alert('Não foi possível registrar a exclusão: ' + err.message);
  }
};
function bindBolao(){
  state.pools = state.pools || [];

  let pendingPool = null;

  $('#calcPool').onclick = () => {
    const total = Number($('#poolTotal').value) || 0;
    const shares = Number($('#poolShares').value);
    const prize = Number($('#poolPrize').value) || 0;
    const people = Number($('#poolPeople').value);

    if (total <= 0 || shares < 1 || people < 1 ||
        !Number.isInteger(shares) || !Number.isInteger(people)) {
      alert('Informe valores válidos para o bolão, cotas e participantes.');
      return;
    }

    pendingPool = {total, shares, prize, people};

    $('#poolResult').innerHTML = `
      <div class="notice">
        Custo por cota: <b>${money(total/shares)}</b><br>
        Premiação por cota: <b>${money(prize/shares)}</b><br>
        Participantes: <b>${people}</b><br>
        Cada participante recebe: <b>${money(prize/people)}</b>.
      </div>
    `;

    $('#savePool').disabled = false;
  };

  $('#savePool').onclick = () => {
    if (!pendingPool) return;

    const simulation = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : 'pool_' + Date.now() + '_' + Math.random().toString(36).slice(2),
      ...pendingPool,
      created_at: new Date().toISOString()
    };

    state.pools.push(simulation);

    save();
    render();
  };
}
function pageFinance(){
  const total=state.spend.reduce((a,x)=>a+Number(x.amount),0);
  const wins=state.wins.reduce((a,x)=>a+Number(x.amount),0);

  const transactions = [
    ...state.spend.map(x=>({...x,type:'Despesa'})),
    ...state.wins.map(x=>({...x,type:'Premiação'}))
  ];

  return `
  <div class="grid two">
    <div class="card">
      <div class="metric-label">Total investido</div>
      <div class="metric">${money(total)}</div>
    </div>
    <div class="card">
      <div class="metric-label">Premiações registradas</div>
      <div class="metric">${money(wins)}</div>
    </div>
  </div>

  <div class="grid two" style="margin-top:14px">
    <div class="card">
      <h3>Registrar investimento</h3>
      <div class="field">
        <label>Descrição</label>
        <input id="spendDesc" placeholder="Ex.: concurso Mega-Sena">
      </div>
      <div class="field">
        <label>Valor (R$)</label>
        <input id="spendAmount" type="number" min="0" step=".01">
      </div>
      <button class="primary" id="addSpend">Registrar despesa</button>
    </div>

    <div class="card">
      <h3>Registrar premiação</h3>
      <div class="field">
        <label>Descrição</label>
        <input id="winDesc" placeholder="Ex.: prêmio conferido">
      </div>
      <div class="field">
        <label>Valor (R$)</label>
        <input id="winAmount" type="number" min="0" step=".01">
      </div>
      <button class="primary" id="addWin">Registrar recebimento</button>
    </div>
  </div>

  <div class="section-head">
    <h2>Movimentações</h2>
  </div>

  <div class="card table-wrap">
    <table>
      <thead>
        <tr>
          <th>Tipo</th>
          <th>Descrição</th>
          <th>Data</th>
          <th>Valor</th>
          <th>Ação</th>
        </tr>
      </thead>
      <tbody>
        ${transactions.map(x=>`
          <tr>
            <td>${x.type}</td>
            <td>${esc(x.desc)}</td>
            <td>${x.date}</td>
            <td>${money(x.amount)}</td>
            <td>
              <button class="secondary" onclick="deleteFinance('${x.id}')">
                Excluir
              </button>
            </td>
          </tr>
        `).join('') || '<tr><td colspan="5">Nenhuma movimentação.</td></tr>'}
      </tbody>
    </table>
  </div>`;
}
window.deleteFinance = async function(id) {
  if (!confirm('Deseja realmente excluir esta movimentação?')) return;

  try {
    await window.deleteSyncedRecord('finance', id);

    state.spend = state.spend.filter(x => x.id !== id);
    state.wins = state.wins.filter(x => x.id !== id);

    save();
    render();

    alert('Movimentação excluída com sucesso.');
  } catch (err) {
    alert('Não foi possível registrar a exclusão: ' + err.message);
  }
};
function bindFinance(){$('#addSpend').onclick=()=>{const amount=Number($('#spendAmount').value);if(!(amount>0)){alert('Informe um valor válido.');return}state.spend.push({id:crypto.randomUUID(),desc:$('#spendDesc').value||'Investimento',amount,date:new Date().toISOString().slice(0,10)});save();render()};$('#addWin').onclick=()=>{const amount=Number($('#winAmount').value);if(!(amount>0)){alert('Informe um valor válido.');return}state.wins.push({id:crypto.randomUUID(),desc:$('#winDesc').value||'Premiação registrada manualmente',amount,date:new Date().toISOString().slice(0,10)});save();render()}}
function pageSettings(){return `<div class="card"><h3>Configurações e dados</h3><p class="muted">Esta primeira versão salva os dados neste navegador/aparelho. A sincronização em nuvem e o login serão adicionados após configurar o projeto Supabase.</p><div class="actions"><button class="secondary" id="exportData">Exportar backup JSON</button><label class="secondary" style="display:inline-flex;align-items:center;cursor:pointer">Restaurar backup <input id="restoreData" type="file" accept=".json" style="display:none"></label><button class="danger" id="wipeData">Apagar todos os dados locais</button></div><div class="notice">Integração automática com resultados oficiais, autenticação e sincronização em nuvem ainda não estão conectadas nesta versão.</div></div>`}
function bindSettings(){

  $('#exportData').onclick=()=>{
    const backup={
      version: 2,
      exportDate: new Date().toISOString(),
      draws: state.draws,
      games: state.games,
      spend: state.spend,
      wins: state.wins,
      pools: state.pools || []
    };

    const blob=new Blob(
      [JSON.stringify(backup,null,2)],
      {type:'application/json'}
    );

    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='loto-inteligente-backup.json';
    a.click();

    URL.revokeObjectURL(a.href);
  };

  $('#restoreData').onchange=async e=>{
    try{
      const file=e.target.files[0];
      if(!file)return;

      const x=JSON.parse(await file.text());

      if(!x || typeof x!=='object' ||
         !Array.isArray(x.draws) ||
         !Array.isArray(x.games)){
        throw new Error('Backup inválido');
      }

      if(!confirm('Deseja restaurar este backup? Os dados locais atuais serão substituídos.')){
        e.target.value='';
        return;
      }

      state.draws=x.draws||[];
      state.games=x.games||[];
      state.spend=x.spend||[];
      state.wins=x.wins||[];
      state.pools=x.pools||[];

      save();
      render();

      alert('Backup restaurado com sucesso!');

    }catch(err){
      alert('Arquivo de backup inválido ou danificado.');
    }

    e.target.value='';
  };

  $('#wipeData').onclick=()=>{
    if(confirm('Apagar permanentemente todos os dados locais deste navegador?')){
      state.draws=[];
      state.games=[];
      state.spend=[];
      state.wins=[];
      state.pools=[];
      state.lastGenerated=[];

      save();
      render();
    }
  };
}
function render(){const map={dashboard:pageDashboard,history:pageHistory,analysis:pageAnalysis,generator:pageGenerator,closures:pageClosures,backtest:pageBacktest,checker:pageChecker,bolao:pageBolao,finance:pageFinance,settings:pageSettings};$('#page').innerHTML=map[state.page]();({history:bindHistory,analysis:bindAnalysis,generator:bindGenerator,closures:bindClosures,backtest:bindBacktest,checker:bindChecker,bolao:bindBolao,finance:bindFinance,settings:bindSettings}[state.page]||(()=>{}))()}
render();
