// StudyPro — App (Vanilla JS)

let state = loadData();

// ---------- UI helpers ----------
const el = (sel, root=document)=>root.querySelector(sel);
const els = (sel, root=document)=>Array.from(root.querySelectorAll(sel));

function toast(msg){
  const t = el('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._tm);
  toast._tm = setTimeout(()=>t.classList.remove('show'), 1800);
}

function setSaving(flag, kind='saving'){
  const dot = el('#saveDot');
  const txt = el('#saveText');
  dot.classList.remove('saving','error');
  if(flag){
    dot.classList.add(kind);
    txt.textContent = kind==='error' ? 'Erro ao salvar' : 'Salvando...';
  }else{
    txt.textContent = 'Salvo';
  }
}

function persist(){
  try{
    setSaving(true);
    saveData(state);
    setTimeout(()=>setSaving(false), 350);
  }catch(e){
    console.error(e);
    setSaving(true,'error');
    toast('Falha ao salvar');
  }
}

function applyTheme(){
  document.documentElement.dataset.theme = state.config.theme === 'light' ? 'light' : 'dark';
}

function weekRange(d = new Date()){
  const date = new Date(d);
  const day = (date.getDay()+6)%7; // monday=0
  const start = new Date(date);
  start.setDate(date.getDate()-day);
  start.setHours(0,0,0,0);
  const end = new Date(start);
  end.setDate(start.getDate()+6);
  end.setHours(23,59,59,999);
  return {start,end};
}

function fmtDate(d){
  if(!d) return '';
  const dt = new Date(d);
  if(Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('pt-BR');
}

function fmtNum(n, digits=1){
  const x = Number(n||0);
  return x.toLocaleString('pt-BR',{minimumFractionDigits:digits, maximumFractionDigits:digits});
}

function clamp01(x){
  x = Number(x||0);
  if(x<0) return 0;
  if(x>1) return 1;
  return x;
}

function materias(){
  return state.materias.map(m=>m.name);
}

function disciplinasByMateria(materia){
  const m = state.materias.find(x=>x.name===materia);
  return m ? m.discs : [];
}

function topicsBy(materia, disciplina){
  return state.topics
    .filter(t=>t.materia===materia && t.disciplina===disciplina)
    .map(t=>t.topic)
    .sort((a,b)=>a.localeCompare(b,'pt-BR'));
}

function route(){
  const hash = location.hash || '#/dashboard';
  const name = hash.replace('#/','').split('?')[0];
  return name || 'dashboard';
}

function setActiveNav(name){
  els('.nav-item').forEach(a=>a.classList.toggle('active', a.dataset.route===name));
}

function setTitle(name){
  const map = {
    dashboard:'Dashboard',
    plano:'Plano',
    cronograma:'Cronograma',
    pendencias:'Pendências',
    diario:'Diário',
    questoes:'Questões',
    config:'Config'
  };
  el('#pageTitle').textContent = map[name] || 'StudyPro';
}

function render(){
  const name = route();
  setActiveNav(name);
  setTitle(name);

  const view = el('#view');
  const tpl = el(`#tpl-${name}`);
  view.innerHTML = '';
  view.appendChild(tpl.content.cloneNode(true));

  if(name==='dashboard') renderDashboard();
  if(name==='plano') renderPlan();
  if(name==='cronograma') renderSchedule();
  if(name==='pendencias') renderTodos();
  if(name==='diario') renderLogs();
  if(name==='questoes') renderQuestions();
  if(name==='config') renderConfig();
}

// ---------- Dashboard ----------
function calcWeekHours(){
  const {start,end} = weekRange(new Date());
  let sum=0;
  state.logs.forEach(l=>{
    const d = new Date(l.date);
    if(d>=start && d<=end){
      sum += calcLogDurationHours(l);
    }
  });
  return {sum, start, end};
}

function calcLogDurationHours(l){
  if(!l.start || !l.end) return 0;
  const s = new Date(`1970-01-01T${l.start}:00`);
  const e = new Date(`1970-01-01T${l.end}:00`);
  const ms = e - s;
  return ms>0 ? (ms/3600000) : 0;
}

function calcProgress(){
  const planned = state.plan.reduce((a,p)=>a + Number(p.hoursPlanned||0), 0);
  const done = state.plan.reduce((a,p)=>a + Number(p.hoursDone||0), 0);
  return planned>0 ? done/planned : 0;
}

function calcOverdue(){
  const today = new Date(); today.setHours(0,0,0,0);
  return state.todos.filter(t=>!isDoneStatus(t.status) && t.due && new Date(t.due) < today).length;
}

function isDoneStatus(status){
  return (status||'')==='Concluído';
}

function nextTaskText(){
  const pending = state.todos
    .filter(t=>!isDoneStatus(t.status) && t.due)
    .sort((a,b)=>new Date(a.due)-new Date(b.due));
  if(!pending.length) return '—';
  const t = pending[0];
  return `📌 ${t.title} • ${t.materia||'—'} / ${t.disciplina||'—'} • Prazo: ${fmtDate(t.due)} • Prioridade: ${t.priority||'—'}`;
}

function weeklySeries(n=8){
  const now = new Date();
  const series=[];
  for(let i=n-1;i>=0;i--){
    const d = new Date(now);
    d.setDate(now.getDate() - i*7);
    const {start,end} = weekRange(d);
    let sum=0;
    state.logs.forEach(l=>{
      const ld = new Date(l.date);
      if(ld>=start && ld<=end) sum += calcLogDurationHours(l);
    });
    const label = `${start.getDate()}/${start.getMonth()+1}`;
    series.push({label, value: Math.round(sum*10)/10});
  }
  return series;
}

function perfByDisciplina(topN=10){
  const map = new Map();
  state.questions.forEach(q=>{
    if(!q.disciplina) return;
    const key = q.disciplina;
    const cur = map.get(key) || {total:0, correct:0};
    cur.total += Number(q.total||0);
    cur.correct += Number(q.correct||0);
    map.set(key, cur);
  });
  const arr = Array.from(map.entries()).map(([disc, v])=>({disc, pct: v.total>0 ? v.correct/v.total : 0}));
  arr.sort((a,b)=>b.pct - a.pct);
  return arr.slice(0, topN);
}

function renderDashboard(){
  const wk = calcWeekHours();
  el('#kpiWeekHours').textContent = fmtNum(wk.sum,1);
  el('#kpiWeekRange').textContent = `${fmtDate(wk.start)} – ${fmtDate(wk.end)}`;

  el('#kpiGoal').textContent = fmtNum(state.config.weeklyGoalHours,0);
  const goalOk = wk.sum >= Number(state.config.weeklyGoalHours||0);
  el('#kpiGoalStatus').innerHTML = goalOk ? `<span class="badge neon">✅ Dentro da meta</span>` : `<span class="badge yellow">⚠️ Abaixo da meta</span>`;

  const prog = clamp01(calcProgress());
  el('#kpiProgress').textContent = `${Math.round(prog*100)}%`;
  el('#kpiProgressBar').style.width = `${Math.round(prog*100)}%`;

  el('#kpiTodos').textContent = String(state.todos.filter(t=>!isDoneStatus(t.status)).length);
  el('#kpiOverdue').textContent = `${calcOverdue()} atrasadas`;

  el('#nextTask').textContent = nextTaskText();

  // charts
  const weeks = weeklySeries(8);
  const cw = el('#chartWeeks');
  chartLine(cw, weeks.map(x=>x.label), weeks.map(x=>x.value));

  const perf = perfByDisciplina(10);
  const cp = el('#chartPerf');
  chartBars(cp, perf.map(x=>x.disc), perf.map(x=>Math.round(x.pct*100)));
}

// ---------- Plan ----------
const STATUS = ['Não iniciado','Em andamento','Revisando','Concluído'];
const DIFF = ['Fácil','Média','Difícil'];

function planRow(p){
  const tr = document.createElement('tr');
  tr.dataset.id = p.id;

  tr.innerHTML = `
    <td>${selectHTML('materia', materias(), p.materia)}</td>
    <td>${selectHTML('disciplina', disciplinasByMateria(p.materia), p.disciplina, !p.materia)}</td>
    <td>${selectHTML('topic', topicsBy(p.materia, p.disciplina), p.topic, !(p.materia && p.disciplina))}</td>
    <td><input class="input" data-k="weight" value="${esc(p.weight)}" placeholder="ex.: 2" /></td>
    <td>${selectHTML('difficulty', DIFF, p.difficulty)}</td>
    <td>${selectHTML('status', STATUS, p.status || 'Em andamento')}</td>
    <td><input class="input" data-k="start" type="date" value="${esc(p.start)}" /></td>
    <td><input class="input" data-k="due" type="date" value="${esc(p.due)}" /></td>
    <td><input class="input" data-k="hoursPlanned" type="number" min="0" step="0.5" value="${esc(p.hoursPlanned)}" /></td>
    <td><input class="input" data-k="hoursDone" type="number" min="0" step="0.5" value="${esc(p.hoursDone)}" /></td>
    <td><span class="badge ${progressBadge(p)}">${progressPct(p)}%</span></td>
    <td><button class="btn btn-ghost" data-del>Excluir</button></td>
  `;

  // wiring
  tr.addEventListener('change', (ev)=>{
    const t = ev.target;
    const id = tr.dataset.id;
    const item = state.plan.find(x=>x.id===id);

    if(t.matches('select[data-k="materia"]')){
      item.materia = t.value || '';
      item.disciplina = '';
      item.topic = '';
      persist();
      renderPlan();
      return;
    }
    if(t.matches('select[data-k="disciplina"]')){
      item.disciplina = t.value || '';
      item.topic = '';
      persist();
      renderPlan();
      return;
    }
    if(t.matches('select[data-k="topic"]')){
      item.topic = t.value || '';
      persist();
      renderPlan();
      return;
    }

    const k = t.dataset.k;
    if(!k) return;
    item[k] = t.value;
    persist();
    renderDashboardIfVisible();
    // keep badge updated
    renderPlan();
  });

  el('[data-del]', tr).addEventListener('click', ()=>{
    state.plan = state.plan.filter(x=>x.id!==p.id);
    persist();
    renderPlan();
    renderDashboardIfVisible();
  });

  return tr;
}

function progressPct(p){
  const planned = Number(p.hoursPlanned||0);
  const done = Number(p.hoursDone||0);
  return planned>0 ? Math.round((done/planned)*100) : 0;
}

function progressBadge(p){
  const pct = progressPct(p);
  if(pct>=85) return 'neon';
  if(pct>=60) return 'yellow';
  return 'red';
}

function renderPlan(){
  el('#planAdd').onclick = ()=>{
    state.plan.unshift({
      id: crypto.randomUUID(),
      materia:'', disciplina:'', topic:'',
      weight:'', difficulty:'Média', status:'Em andamento',
      start:'', due:'',
      hoursPlanned:0, hoursDone:0
    });
    persist();
    renderPlan();
    renderDashboardIfVisible();
  };

  el('#planClear').onclick = ()=>{
    confirmModal('Limpar Plano', 'Isso apagará todos os itens do Plano. Continuar?', ()=>{
      state.plan = [];
      persist();
      renderPlan();
      renderDashboardIfVisible();
    });
  };

  const tb = el('#planTable tbody');
  tb.innerHTML = '';
  state.plan.forEach(p=>tb.appendChild(planRow(p)));
}

// ---------- Schedule ----------
const DAYS = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];

function buildGrid(){
  const grid = el('#schedGrid');
  grid.innerHTML = '';
  for(let h=6; h<=22; h++){
    // time column
    const t = document.createElement('div');
    t.className = 'cell time';
    t.textContent = `${String(h).padStart(2,'0')}:00`;
    grid.appendChild(t);
    for(let d=0; d<7; d++){
      const c = document.createElement('div');
      c.className = 'cell slot';
      c.dataset.day = d;
      c.dataset.hour = h;
      c.addEventListener('dragover', (ev)=>ev.preventDefault());
      c.addEventListener('drop', (ev)=>{
        ev.preventDefault();
        const id = ev.dataTransfer.getData('text/plain');
        const b = state.schedule.blocks.find(x=>x.id===id);
        if(!b) return;
        b.day = Number(c.dataset.day);
        b.hour = Number(c.dataset.hour);
        persist();
        renderSchedule();
      });
      c.addEventListener('click', ()=>{
        const b = findBlockAt(d,h);
        if(b) editScheduleBlock(b);
      });
      grid.appendChild(c);
    }
  }
}

function findBlockAt(day,hour){
  return state.schedule.blocks.find(b=>b.day===day && b.hour===hour);
}

function renderSchedule(){
  buildGrid();
  // place blocks
  state.schedule.blocks.forEach(b=>{
    const cell = el(`.slot[data-day="${b.day}"][data-hour="${b.hour}"]`);
    if(!cell) return;
    const div = document.createElement('div');
    div.className = 'block';
    div.draggable = true;
    div.dataset.id = b.id;
    div.dataset.type = b.type || 'Teoria';
    div.innerHTML = `<div class="t">${escTxt(b.disciplina||'—')}</div><div class="s">${escTxt(b.type||'Teoria')} • ${escTxt(b.note||'')}</div>`;
    div.addEventListener('dragstart', (ev)=>{
      ev.dataTransfer.setData('text/plain', b.id);
      ev.dataTransfer.effectAllowed = 'move';
    });
    div.addEventListener('dblclick', ()=>editScheduleBlock(b));
    cell.appendChild(div);
  });

  el('#schedAdd').onclick = ()=>{
    const b = {id:crypto.randomUUID(), day:0, hour:6, materia:'', disciplina:'', type:'Teoria', note:'', duration:1};
    state.schedule.blocks.push(b);
    persist();
    renderSchedule();
  };

  el('#schedClear').onclick = ()=>{
    confirmModal('Limpar Cronograma', 'Isso apagará todos os blocos da semana. Continuar?', ()=>{
      state.schedule.blocks = [];
      persist();
      renderSchedule();
    });
  };
}

function editScheduleBlock(b){
  const body = document.createElement('div');
  body.className = 'form';

  body.innerHTML = `
    <label class="label">Dia</label>
    <select class="input" id="mDay">${DAYS.map((d,i)=>`<option value="${i}" ${i===b.day?'selected':''}>${d}</option>`).join('')}</select>
    <label class="label">Hora</label>
    <select class="input" id="mHour">${Array.from({length:17},(_,i)=>6+i).map(h=>`<option value="${h}" ${h===b.hour?'selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('')}</select>

    <label class="label">Matéria</label>
    <select class="input" id="mMat">${optList(materias(), b.materia, true)}</select>

    <label class="label">Disciplina</label>
    <select class="input" id="mDisc">${optList(disciplinasByMateria(b.materia), b.disciplina, true)}</select>

    <label class="label">Tipo</label>
    <select class="input" id="mType">${optList(['Teoria','Revisão','Questões','Simulado'], b.type, false)}</select>

    <label class="label">Observação</label>
    <input class="input" id="mNote" value="${esc(b.note)}" placeholder="ex.: Cap. 1-3" />

    <div class="sep"></div>
    <button class="btn btn-ghost" id="mDel" type="button">Excluir bloco</button>
  `;

  openModal('Editar bloco', body, ()=>{
    b.day = Number(el('#mDay', body).value);
    b.hour = Number(el('#mHour', body).value);
    b.materia = el('#mMat', body).value;
    b.disciplina = el('#mDisc', body).value;
    b.type = el('#mType', body).value;
    b.note = el('#mNote', body).value;
    persist();
    renderSchedule();
  });

  // cascading
  el('#mMat', body).addEventListener('change', ()=>{
    const m = el('#mMat', body).value;
    const discSel = el('#mDisc', body);
    discSel.innerHTML = optList(disciplinasByMateria(m), '', true);
  });

  el('#mDel', body).addEventListener('click', ()=>{
    state.schedule.blocks = state.schedule.blocks.filter(x=>x.id!==b.id);
    persist();
    closeModal();
    renderSchedule();
  });
}

// ---------- Todos ----------
function todoRow(t){
  const tr = document.createElement('tr');
  tr.dataset.id=t.id;

  const overdue = t.due && !isDoneStatus(t.status) && new Date(t.due) < startOfToday();
  const priBadge = t.priority==='Alta' ? 'yellow' : t.priority==='Média' ? 'neon' : '';

  tr.innerHTML = `
    <td>${inputHTML('title', t.title, 'Atividade...')}</td>
    <td>${selectHTML('materia', materias(), t.materia)}</td>
    <td>${selectHTML('disciplina', disciplinasByMateria(t.materia), t.disciplina, !t.materia)}</td>
    <td>${selectHTML('priority', ['Alta','Média','Baixa'], t.priority)} ${t.priority?`<span class="badge ${priBadge}">${t.priority}</span>`:''}</td>
    <td><input class="input" data-k="due" type="date" value="${esc(t.due)}" /></td>
    <td>${selectHTML('status', STATUS, t.status || 'Não iniciado')}</td>
    <td style="text-align:center"><input type="checkbox" ${isDoneStatus(t.status)?'checked':''} data-done /></td>
    <td>${overdue?'<span class="badge red">Atrasada</span>':''} <button class="btn btn-ghost" data-del>Excluir</button></td>
  `;

  tr.addEventListener('change', (ev)=>{
    const target=ev.target;
    const item = state.todos.find(x=>x.id===tr.dataset.id);

    if(target.matches('select[data-k="materia"]')){
      item.materia = target.value;
      item.disciplina = '';
      persist();
      renderTodos();
      renderDashboardIfVisible();
      return;
    }
    if(target.matches('select[data-k="disciplina"]')){
      item.disciplina = target.value;
      persist();
      renderTodos();
      renderDashboardIfVisible();
      return;
    }

    if(target.matches('[data-done]')){
      item.status = target.checked ? 'Concluído' : (item.status==='Concluído' ? 'Não iniciado' : item.status);
      persist();
      renderTodos();
      renderDashboardIfVisible();
      return;
    }

    const k = target.dataset.k;
    if(!k) return;
    item[k]=target.value;
    persist();
    renderDashboardIfVisible();
  });

  el('[data-del]', tr).addEventListener('click', ()=>{
    state.todos = state.todos.filter(x=>x.id!==t.id);
    persist();
    renderTodos();
    renderDashboardIfVisible();
  });

  return tr;
}

function startOfToday(){
  const d=new Date(); d.setHours(0,0,0,0); return d;
}

function renderTodos(){
  el('#todoAdd').onclick = ()=>{
    state.todos.unshift({id:crypto.randomUUID(), title:'', materia:'', disciplina:'', priority:'Média', due:'', status:'Não iniciado', done:false});
    persist();
    renderTodos();
    renderDashboardIfVisible();
  };

  el('#todoClear').onclick = ()=>{
    confirmModal('Limpar Pendências', 'Isso apagará todas as pendências. Continuar?', ()=>{
      state.todos=[];
      persist();
      renderTodos();
      renderDashboardIfVisible();
    });
  };

  const fPri = el('#todoFilterPriority').value;
  const fSt = el('#todoFilterStatus').value;
  const q = (el('#todoSearch').value||'').toLowerCase();

  const list = state.todos.filter(t=>{
    if(fPri && t.priority!==fPri) return false;
    if(fSt && t.status!==fSt) return false;
    if(q){
      const hay = `${t.title} ${t.materia} ${t.disciplina}`.toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });

  ['#todoFilterPriority','#todoFilterStatus','#todoSearch'].forEach(id=>{
    el(id).oninput = ()=>renderTodos();
  });

  const tb = el('#todoTable tbody');
  tb.innerHTML='';
  list.forEach(t=>tb.appendChild(todoRow(t)));
}

// ---------- Logs ----------
function logRow(l){
  const tr=document.createElement('tr');
  tr.dataset.id=l.id;

  tr.innerHTML = `
    <td><input class="input" data-k="date" type="date" value="${esc(l.date)}" /></td>
    <td>${selectHTML('materia', materias(), l.materia)}</td>
    <td>${selectHTML('disciplina', disciplinasByMateria(l.materia), l.disciplina, !l.materia)}</td>
    <td>${selectHTML('type', ['Teoria','Revisão','Questões','Simulado'], l.type)}</td>
    <td><input class="input" data-k="start" type="time" value="${esc(l.start)}" /></td>
    <td><input class="input" data-k="end" type="time" value="${esc(l.end)}" /></td>
    <td><span class="badge neon">${fmtNum(calcLogDurationHours(l),1)}h</span></td>
    <td><input class="input" data-k="content" value="${esc(l.content)}" placeholder="Conteúdo..." /></td>
    <td><input class="input" data-k="productivity" type="number" min="0" max="10" step="1" value="${esc(l.productivity)}" /></td>
    <td><button class="btn btn-ghost" data-del>Excluir</button></td>
  `;

  tr.addEventListener('change', (ev)=>{
    const t=ev.target;
    const item = state.logs.find(x=>x.id===tr.dataset.id);

    if(t.matches('select[data-k="materia"]')){
      item.materia=t.value; item.disciplina='';
      persist();
      renderLogs();
      renderDashboardIfVisible();
      return;
    }
    if(t.matches('select[data-k="disciplina"]')){
      item.disciplina=t.value;
      persist();
      renderLogs();
      renderDashboardIfVisible();
      return;
    }

    const k=t.dataset.k;
    if(!k) return;
    item[k]=t.value;
    persist();
    renderLogs();
    renderDashboardIfVisible();
  });

  el('[data-del]', tr).addEventListener('click', ()=>{
    state.logs = state.logs.filter(x=>x.id!==l.id);
    persist();
    renderLogs();
    renderDashboardIfVisible();
  });

  return tr;
}

function renderLogs(){
  el('#logAdd').onclick = ()=>{
    const today = new Date().toISOString().slice(0,10);
    state.logs.unshift({id:crypto.randomUUID(), date:today, materia:'', disciplina:'', type:'Teoria', start:'', end:'', content:'', productivity:8});
    persist();
    renderLogs();
    renderDashboardIfVisible();
  };

  el('#logClear').onclick = ()=>{
    confirmModal('Limpar Diário', 'Isso apagará todos os registros do Diário. Continuar?', ()=>{
      state.logs=[];
      persist();
      renderLogs();
      renderDashboardIfVisible();
    });
  };

  const tb=el('#logTable tbody');
  tb.innerHTML='';
  state.logs.forEach(l=>tb.appendChild(logRow(l)));
}

// ---------- Questions ----------
function qRow(q){
  const tr=document.createElement('tr');
  tr.dataset.id=q.id;

  const pct = (Number(q.total||0)>0) ? (Number(q.correct||0)/Number(q.total||0)) : 0;
  const badge = pct>=0.85 ? 'neon' : pct>=0.7 ? 'yellow' : 'red';

  tr.innerHTML = `
    <td><input class="input" data-k="date" type="date" value="${esc(q.date)}" /></td>
    <td>${selectHTML('materia', materias(), q.materia)}</td>
    <td>${selectHTML('disciplina', disciplinasByMateria(q.materia), q.disciplina, !q.materia)}</td>
    <td>${selectHTML('board', ['CESPE/Cebraspe','FGV','FCC','VUNESP','IBFC','Instituto AOCP','Quadrix','Outras'], q.board)}</td>
    <td><input class="input" data-k="total" type="number" min="0" step="1" value="${esc(q.total)}" /></td>
    <td><input class="input" data-k="correct" type="number" min="0" step="1" value="${esc(q.correct)}" /></td>
    <td><span class="badge ${badge}">${Math.round(pct*100)}%</span></td>
    <td><button class="btn btn-ghost" data-del>Excluir</button></td>
  `;

  tr.addEventListener('change', (ev)=>{
    const t=ev.target;
    const item=state.questions.find(x=>x.id===tr.dataset.id);

    if(t.matches('select[data-k="materia"]')){
      item.materia=t.value; item.disciplina='';
      persist();
      renderQuestions();
      renderDashboardIfVisible();
      return;
    }
    if(t.matches('select[data-k="disciplina"]')){
      item.disciplina=t.value;
      persist();
      renderQuestions();
      renderDashboardIfVisible();
      return;
    }

    const k=t.dataset.k;
    if(!k) return;
    item[k]=t.value;
    persist();
    renderQuestions();
    renderDashboardIfVisible();
  });

  el('[data-del]', tr).addEventListener('click', ()=>{
    state.questions = state.questions.filter(x=>x.id!==q.id);
    persist();
    renderQuestions();
    renderDashboardIfVisible();
  });

  return tr;
}

function renderQuestions(){
  el('#qAdd').onclick = ()=>{
    const today = new Date().toISOString().slice(0,10);
    state.questions.unshift({id:crypto.randomUUID(), date:today, materia:'', disciplina:'', board:'CESPE/Cebraspe', total:0, correct:0});
    persist();
    renderQuestions();
    renderDashboardIfVisible();
  };

  el('#qClear').onclick = ()=>{
    confirmModal('Limpar Questões', 'Isso apagará todos os registros de questões. Continuar?', ()=>{
      state.questions=[];
      persist();
      renderQuestions();
      renderDashboardIfVisible();
    });
  };

  const tb=el('#qTable tbody');
  tb.innerHTML='';
  state.questions.forEach(q=>tb.appendChild(qRow(q)));
}

// ---------- Config (materias/discs/topics) ----------
function renderConfig(){
  // goal
  el('#cfgGoal').value = state.config.weeklyGoalHours;
  el('#cfgSave').onclick = ()=>{
    state.config.weeklyGoalHours = Number(el('#cfgGoal').value||0);
    persist();
    toast('Configurações salvas');
    renderDashboardIfVisible();
  };

  // materias/discs
  const wrap = el('#cfgMaterias');
  wrap.innerHTML='';

  state.materias.forEach(m=>{
    const box = document.createElement('div');
    box.className='materia';
    box.innerHTML = `
      <div class="materia-head">
        <div>
          <div class="materia-title">${escTxt(m.name)}</div>
          <div class="muted small">${m.discs.length} disciplina(s)</div>
        </div>
        <div class="card-actions">
          <button class="btn btn-ghost" data-adddisc>＋ Disc</button>
          <button class="btn btn-ghost" data-rename>Renomear</button>
          <button class="btn btn-ghost" data-del>Excluir</button>
        </div>
      </div>
      <div class="discs" data-discs></div>
    `;

    const discsWrap = el('[data-discs]', box);
    m.discs.forEach((d,idx)=>{
      const row = document.createElement('div');
      row.className='disc';
      row.innerHTML = `
        <input class="input" value="${esc(d)}" data-idx="${idx}" />
        <button class="btn btn-ghost" data-x>✕</button>
      `;
      el('[data-x]', row).onclick = ()=>{
        const discName = m.discs[idx];
        m.discs.splice(idx,1);
        // limpar referencias
        state.plan.forEach(p=>{ if(p.materia===m.name && p.disciplina===discName) p.disciplina=''; if(p.materia===m.name && p.disciplina===discName) p.topic=''; });
        state.todos.forEach(t=>{ if(t.materia===m.name && t.disciplina===discName) t.disciplina=''; });
        state.logs.forEach(l=>{ if(l.materia===m.name && l.disciplina===discName) l.disciplina=''; });
        state.questions.forEach(q=>{ if(q.materia===m.name && q.disciplina===discName) q.disciplina=''; });
        state.topics = state.topics.filter(tp=>!(tp.materia===m.name && tp.disciplina===discName));
        persist();
        renderConfig();
      };
      el('input', row).onchange = (ev)=>{
        const old = m.discs[idx];
        const val = ev.target.value.trim();
        if(!val) return;
        m.discs[idx]=val;
        // atualizar referencias
        state.plan.forEach(p=>{ if(p.materia===m.name && p.disciplina===old) p.disciplina=val; });
        state.todos.forEach(t=>{ if(t.materia===m.name && t.disciplina===old) t.disciplina=val; });
        state.logs.forEach(l=>{ if(l.materia===m.name && l.disciplina===old) l.disciplina=val; });
        state.questions.forEach(q=>{ if(q.materia===m.name && q.disciplina===old) q.disciplina=val; });
        state.topics.forEach(tp=>{ if(tp.materia===m.name && tp.disciplina===old) tp.disciplina=val; });
        persist();
        toast('Disciplina atualizada');
        renderDashboardIfVisible();
      };
      discsWrap.appendChild(row);
    });

    el('[data-adddisc]', box).onclick = ()=>{
      openPrompt('Nova disciplina', 'Nome da disciplina:', '', (val)=>{
        if(!val) return;
        m.discs.push(val);
        persist();
        renderConfig();
      });
    };

    el('[data-rename]', box).onclick = ()=>{
      openPrompt('Renomear matéria', 'Novo nome:', m.name, (val)=>{
        if(!val) return;
        const old = m.name;
        m.name = val;
        // atualizar referencias
        state.plan.forEach(p=>{ if(p.materia===old) p.materia=val; });
        state.todos.forEach(t=>{ if(t.materia===old) t.materia=val; });
        state.logs.forEach(l=>{ if(l.materia===old) l.materia=val; });
        state.questions.forEach(q=>{ if(q.materia===old) q.materia=val; });
        state.topics.forEach(tp=>{ if(tp.materia===old) tp.materia=val; });
        persist();
        renderConfig();
        renderDashboardIfVisible();
      });
    };

    el('[data-del]', box).onclick = ()=>{
      confirmModal('Excluir matéria', `Excluir "${m.name}" e suas disciplinas?`, ()=>{
        const name = m.name;
        state.materias = state.materias.filter(x=>x.id!==m.id);
        // limpar refs
        state.plan = state.plan.filter(p=>p.materia!==name);
        state.todos = state.todos.filter(t=>t.materia!==name);
        state.logs = state.logs.filter(l=>l.materia!==name);
        state.questions = state.questions.filter(q=>q.materia!==name);
        state.topics = state.topics.filter(tp=>tp.materia!==name);
        persist();
        renderConfig();
        renderDashboardIfVisible();
      });
    };

    wrap.appendChild(box);
  });

  el('#addMateria').onclick = ()=>{
    openPrompt('Nova matéria', 'Nome da matéria:', '', (val)=>{
      if(!val) return;
      state.materias.push({id:crypto.randomUUID(), name:val, discs:[]});
      persist();
      renderConfig();
    });
  };

  // topics table
  renderTopicsConfig();
}

function renderTopicsConfig(){
  const selM = el('#topicFilterMateria');
  const selD = el('#topicFilterDisc');

  selM.innerHTML = `<option value="">Matéria (todas)</option>` + materias().map(m=>`<option>${escTxt(m)}</option>`).join('');
  const curM = selM.value;
  const discs = curM ? disciplinasByMateria(curM) : Array.from(new Set(state.materias.flatMap(m=>m.discs)));
  selD.innerHTML = `<option value="">Disciplina (todas)</option>` + discs.map(d=>`<option>${escTxt(d)}</option>`).join('');

  const q = (el('#topicSearch').value||'').toLowerCase();
  const fm = selM.value;
  const fd = selD.value;

  const list = state.topics.filter(t=>{
    if(fm && t.materia!==fm) return false;
    if(fd && t.disciplina!==fd) return false;
    if(q && !t.topic.toLowerCase().includes(q)) return false;
    return true;
  });

  ['#topicFilterMateria','#topicFilterDisc','#topicSearch'].forEach(id=>{
    el(id).oninput = ()=>renderTopicsConfig();
  });

  const tb = el('#topicTable tbody');
  tb.innerHTML='';
  list.forEach(t=>{
    const tr=document.createElement('tr');
    tr.dataset.id=t.id;
    tr.innerHTML = `
      <td>${escTxt(t.materia)}</td>
      <td>${escTxt(t.disciplina)}</td>
      <td>${escTxt(t.topic)}</td>
      <td><button class="btn btn-ghost" data-del>Excluir</button></td>
    `;
    el('[data-del]', tr).onclick = ()=>{
      state.topics = state.topics.filter(x=>x.id!==t.id);
      persist();
      renderTopicsConfig();
      // se topic removido, limpar no plano
      state.plan.forEach(p=>{ if(p.materia===t.materia && p.disciplina===t.disciplina && p.topic===t.topic) p.topic=''; });
      persist();
    };
    tb.appendChild(tr);
  });

  el('#topicAdd').onclick = ()=>{
    const body=document.createElement('div');
    body.className='form';
    body.innerHTML = `
      <label class="label">Matéria</label>
      <select class="input" id="tm">${optList(materias(), '', true)}</select>
      <label class="label">Disciplina</label>
      <select class="input" id="td"></select>
      <label class="label">Tópico</label>
      <input class="input" id="tt" placeholder="ex.: Direitos fundamentais" />
    `;

    const td = ()=>{
      const m = el('#tm', body).value;
      el('#td', body).innerHTML = optList(disciplinasByMateria(m), '', true);
    };
    td();
    el('#tm', body).onchange = td;

    openModal('Adicionar tópico', body, ()=>{
      const m = el('#tm', body).value;
      const d = el('#td', body).value;
      const t = el('#tt', body).value.trim();
      if(!m || !d || !t){ toast('Preencha matéria, disciplina e tópico'); return; }
      state.topics.push({id:crypto.randomUUID(), materia:m, disciplina:d, topic:t});
      persist();
      renderTopicsConfig();
      toast('Tópico adicionado');
    });
  };

  el('#topicClear').onclick = ()=>{
    confirmModal('Limpar Banco de Tópicos', 'Isso apagará TODOS os tópicos cadastrados. Continuar?', ()=>{
      state.topics=[];
      state.plan.forEach(p=>p.topic='');
      persist();
      renderTopicsConfig();
      renderPlanIfVisible();
    });
  };
}

// ---------- Export/Import ----------
function setupExportImport(){
  el('#exportBtn').onclick = ()=>{
    // export JSON + option to export CSVs
    exportJSON(state);
    toast('Backup baixado (JSON)');
  };

  el('#importBtn').onclick = ()=> el('#importFile').click();
  el('#importFile').onchange = async (ev)=>{
    const f = ev.target.files?.[0];
    if(!f) return;
    try{
      const imported = await importJSON(f);
      state = imported;
      applyTheme();
      persist();
      render();
      toast('Backup importado');
    }catch(e){
      console.error(e);
      toast('Falha ao importar');
    }finally{
      ev.target.value='';
    }
  };
}

// ---------- Modal helpers ----------
function openModal(title, bodyNode, onOk){
  closeModal();
  const t = el('#tpl-modal').content.cloneNode(true);
  const back = t.querySelector('.modal-backdrop');
  const body = t.querySelector('#modalBody');
  t.querySelector('#modalTitle').textContent = title;
  body.appendChild(bodyNode);
  document.body.appendChild(back);

  const close = ()=>closeModal();
  back.addEventListener('click', (ev)=>{ if(ev.target===back) close(); });
  back.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click', close));
  back.querySelector('#modalOk').addEventListener('click', ()=>{
    onOk?.();
    close();
  });
}

function closeModal(){
  const m = document.querySelector('.modal-backdrop');
  if(m) m.remove();
}

function confirmModal(title, msg, onOk){
  const body = document.createElement('div');
  body.className = 'form';
  body.innerHTML = `<div>${escTxt(msg)}</div>`;
  openModal(title, body, onOk);
}

function openPrompt(title, label, initial, onOk){
  const body = document.createElement('div');
  body.className='form';
  body.innerHTML = `
    <label class="label">${escTxt(label)}</label>
    <input class="input" id="p" value="${esc(initial)}" />
  `;
  openModal(title, body, ()=>{
    const v = el('#p', body).value.trim();
    onOk?.(v);
  });
}

// ---------- Small HTML helpers ----------
function esc(v){
  if(v==null) return '';
  return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escTxt(v){
  return esc(v);
}

function optList(list, selected, allowEmpty){
  const opts = [];
  if(allowEmpty) opts.push(`<option value="">—</option>`);
  list.forEach(v=>{
    const sel = (v===selected) ? 'selected' : '';
    opts.push(`<option ${sel}>${escTxt(v)}</option>`);
  });
  return opts.join('');
}

function selectHTML(key, options, selected, disabled=false){
  return `<select class="input" data-k="${key}" ${disabled?'disabled':''}>${optList(options, selected, true)}</select>`;
}

function inputHTML(key, value, placeholder=''){
  return `<input class="input" data-k="${key}" value="${esc(value)}" placeholder="${esc(placeholder)}" />`;
}

function renderDashboardIfVisible(){
  if(route()==='dashboard') renderDashboard();
}
function renderPlanIfVisible(){
  if(route()==='plano') renderPlan();
}

// ---------- Boot ----------
function boot(){
  applyTheme();

  window.addEventListener('hashchange', render);
  if(!location.hash) location.hash = '#/dashboard';

  // sidebar mobile
  el('#menuBtn').onclick = ()=>{
    document.querySelector('.sidebar').classList.toggle('open');
  };
  els('.nav-item').forEach(a=>a.addEventListener('click', ()=>{
    document.querySelector('.sidebar').classList.remove('open');
  }));

  // theme toggle
  el('#themeToggle').onclick = ()=>{
    state.config.theme = (state.config.theme==='light') ? 'dark' : 'light';
    applyTheme();
    persist();
    // redraw charts
    if(route()==='dashboard') renderDashboard();
  };

  setupExportImport();

  // service worker
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }

  render();
}

boot();
