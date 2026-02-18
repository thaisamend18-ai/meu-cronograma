// StudyPro Storage (LocalStorage)
// Tudo fica salvo no seu navegador. Sem login.

const STORAGE_KEY = 'studypro:v1';

const DEFAULT_DATA = {
  config: {
    weeklyGoalHours: 20,
    theme: 'dark'
  },
  // Hierarquia: matérias -> disciplinas
  materias: [
    { id: crypto.randomUUID(), name: 'Direito', discs: ['Direito Constitucional','Direito Administrativo'] },
    { id: crypto.randomUUID(), name: 'Exatas', discs: ['Raciocínio Lógico'] },
  ],
  // Banco de tópicos (para dropdown do Plano)
  topics: [
    // { id, materia, disciplina, topic }
  ],
  plan: [
    // { id, materia, disciplina, topic, weight, difficulty, status, start, due, hoursPlanned, hoursDone }
  ],
  schedule: {
    // blocks: { id, day(0-6), hour(6-22), materia, disciplina, type, note, duration }
    blocks: []
  },
  todos: [
    // { id, title, materia, disciplina, priority, due, status, done }
  ],
  logs: [
    // { id, date, materia, disciplina, type, start, end, content, productivity }
  ],
  questions: [
    // { id, date, materia, disciplina, board, total, correct }
  ]
};

function loadData(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    return migrate(parsed);
  }catch(err){
    console.warn('Falha ao carregar dados', err);
    return structuredClone(DEFAULT_DATA);
  }
}

function saveData(data){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function migrate(data){
  // pontos de migração futura
  if(!data.config) data.config = structuredClone(DEFAULT_DATA.config);
  if(!Array.isArray(data.materias)) data.materias = [];
  if(!Array.isArray(data.topics)) data.topics = [];
  if(!Array.isArray(data.plan)) data.plan = [];
  if(!data.schedule) data.schedule = { blocks: [] };
  if(!Array.isArray(data.schedule.blocks)) data.schedule.blocks = [];
  if(!Array.isArray(data.todos)) data.todos = [];
  if(!Array.isArray(data.logs)) data.logs = [];
  if(!Array.isArray(data.questions)) data.questions = [];
  return data;
}

function exportJSON(data){
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `studypro-backup-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function importJSON(file){
  const text = await file.text();
  const parsed = JSON.parse(text);
  return migrate(parsed);
}

function downloadCSV(filename, rows){
  const escape = (v)=>{
    if(v==null) return '';
    const s=String(v).replace(/\r?\n/g,' ');
    if(/[",;]/.test(s)) return '"'+s.replace(/"/g,'""')+'"';
    return s;
  };
  const csv = rows.map(r=>r.map(escape).join(';')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
