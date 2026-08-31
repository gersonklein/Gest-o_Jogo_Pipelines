'use strict';
/* ===================== DATA: ERA METADATA ===================== */
var ERA_ORDER = ['waterfall','spiral','scrum','xp','agile','lean','devops','agentic'];
var ERA_META = {
  waterfall:{name:'WATERFALL',year:'1970',accent:'#d32f2f',accent2:'#8c9ba8',board:'#8c9ba8'},
  spiral:   {name:'SPIRAL',   year:'1986',accent:'#1e88e5',accent2:'#6fa8c9',board:'#7e97a8'},
  scrum:    {name:'SCRUM',    year:'1995',accent:'#f57c00',accent2:'#c98a4f',board:'#a8917e'},
  xp:       {name:'XP',       year:'1996',accent:'#2e7d32',accent2:'#4f8c5a',board:'#4a5a4d'},
  agile:    {name:'AGILE',    year:'2001',accent:'#8e24aa',accent2:'#9c6fb0',board:'#7e7e97'},
  lean:     {name:'LEAN',     year:'2003',accent:'#c0a000',accent2:'#b0a870',board:'#9a9578'},
  devops:   {name:'DEVOPS',   year:'2009',accent:'#0097a7',accent2:'#4fa8b0',board:'#5a7e8c'},
  agentic:  {name:'AGENTIC',  year:'2020s+',accent:'#00e5c8',accent2:'#2f3b52',board:'#1c2333'}
};

var COMPARISON_TABLE = [
  ['Waterfall','Fase','Baixo','Baixa','Planejado','Baixa','Previsibilidade'],
  ['Spiral','Ciclo','Médio','Média','Explícito','Baixa','Risco'],
  ['Scrum','Sprint','Alto','Alta','Iterativo','Média','Entrega'],
  ['XP','Prática técnica','Muito alto','Muito alta','Técnico','Alta','Qualidade'],
  ['Agile','Valor','Alto','Alta','Adaptativo','Média','Pessoas/valor'],
  ['Lean','Fluxo','Alto','Alta','Sistema','Alta','Desperdício'],
  ['DevOps','Pipeline','Contínuo','Muito alta','Operacional','Muito alta','Entrega'],
  ['Agentic','Orquestração','Contínuo','Dinâmica','Probabilístico','Extrema','Sistemas inteligentes']
];
var COMPARISON_HEADERS = ['Abordagem','Unidade','Feedback','Mudança','Risco','Automação','Foco'];
var COMPARISON_CELL_EXPLAIN = {
  'Unidade':'A menor unidade de planejamento/entrega usada pela abordagem.',
  'Feedback':'Com que velocidade o time descobre se algo está certo ou errado.',
  'Mudança':'Quão bem a abordagem absorve mudanças de requisitos.',
  'Risco':'Como o risco é tratado: ignorado, planejado, explícito, técnico, sistêmico ou probabilístico.',
  'Automação':'Quanto do processo é automatizado (testes, build, deploy, agentes).',
  'Foco':'O valor central que a abordagem tenta maximizar.'
};

var CINEMATIC_SLIDES = [
  ['1970','We tried to control complexity','through planning.'],
  ['1986','We learned to manage risk.',''],
  ['1995','We shortened feedback cycles.',''],
  ['1996','We strengthened engineering practices.',''],
  ['2001','We changed our values.',''],
  ['2003','We optimized flow.',''],
  ['2009','We connected development and operations.',''],
  ['TODAY','We are orchestrating systems','that can reason, act and adapt.']
];

/* ===================== GAME STATE ===================== */
var gameState = {
  eraIndex: 0,
  professorMode: false,
  completedEras: [],
  seenTutorial: {},
  seenEventsOnce: {},
  score: {value:0,quality:0,speed:0,adaptability:0,risk:0,reliability:0,cost:0},
  eraLocal: {},
  finished: false
};

function currentEraId(){ return ERA_ORDER[gameState.eraIndex]; }
function currentModule(){ return ERA_MODULES[currentEraId()]; }
function currentState(){ return gameState.eraLocal[currentEraId()]; }
function addScore(delta){
  for (var k in delta){ if (gameState.score.hasOwnProperty(k)) gameState.score[k]+=delta[k]; }
}

/* ===================== AUDIO (optional, no assets) ===================== */
var audioCtx = null;
function beep(freq, dur){
  try{
    if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    var o = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    o.frequency.value = freq||440;
    o.type = 'square';
    g.gain.value = 0.04;
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (dur||0.12));
    o.stop(audioCtx.currentTime + (dur||0.12));
  }catch(e){ /* audio not critical */ }
}
function sfx(name){
  var map = {click:520, place:660, success:880, warning:220, deploy:990, notify:740};
  beep(map[name]||500, 0.1);
}

/* ===================== MODAL SYSTEM ===================== */
var modalOnClose = null;
function showModal(title, bodyHtml, primaryLabel, onPrimary, extraButtonsHtml){
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  var actions = document.getElementById('modal-actions');
  actions.innerHTML = (extraButtonsHtml||'') + '<button class="action-btn pixel-font primary" id="modal-primary-btn">['+(primaryLabel||'OK')+']</button>';
  document.getElementById('modal-primary-btn').onclick = function(){ closeModal(); if(onPrimary) onPrimary(); };
  document.getElementById('modal-overlay').classList.remove('hidden');
  modalOnClose = onPrimary;
}
function closeModal(){
  document.getElementById('modal-overlay').classList.add('hidden');
}
function showText(title, text, onClose){
  showModal(title, '<p>'+text.replace(/\n/g,'<br>')+'</p>', 'OK', onClose);
}

/* ===================== WHY / CONCEPT POPUPS ===================== */
function explainConcept(title, what, why, how, history){
  var html = '<p><b>O QUE É?</b><br>'+what+'</p>' +
             '<p><b>POR QUE EXISTE?</b><br>'+why+'</p>' +
             '<p><b>COMO FUNCIONA AQUI?</b><br>'+how+'</p>' +
             '<p><b>CONTEXTO HISTÓRICO:</b><br>'+history+'</p>';
  showModal(title, html, 'ENTENDI');
}

/* ===================== EVENTS ENGINE ===================== */
function checkEvents(){
  var mod = currentModule(); var st = currentState();
  if(!mod.events) return false;
  for (var i=0;i<mod.events.length;i++){
    var ev = mod.events[i];
    var key = currentEraId()+':'+ev.id;
    if (ev.once && gameState.seenEventsOnce[key]) continue;
    if (ev.cond(st)){
      gameState.seenEventsOnce[key] = true;
      sfx('warning');
      showModal(ev.title, '<p>'+ev.text+'</p>', 'CONTINUAR', function(){
        if(ev.effect) ev.effect(st);
        renderAll();
        checkCompletion();
      });
      return true;
    }
  }
  return false;
}

/* ===================== RENDER ===================== */
function renderTimeline(){
  var el = document.getElementById('timeline-strip');
  var html = '';
  ERA_ORDER.forEach(function(id, idx){
    var meta = ERA_META[id];
    var cls = 'tl-node';
    if (gameState.completedEras.indexOf(id)>=0) cls += ' done';
    else if (idx===gameState.eraIndex) cls += ' active';
    var clickable = gameState.professorMode && (gameState.completedEras.indexOf(id)>=0 || idx<=gameState.eraIndex || true);
    if (clickable) cls += ' profnav';
    html += '<div class="'+cls+'" '+(clickable?('onclick="profJumpTo(\''+id+'\')"'):'')+'>' +
              '<div class="tl-line"></div><div class="tl-dot"></div><div>'+meta.year+'</div><div>'+meta.name+'</div>' +
            '</div>';
  });
  el.innerHTML = html;
}

function renderHUD(){
  var mod = currentModule(); var st = currentState();
  var res = mod.hud(st);
  var el = document.getElementById('top-hud');
  el.innerHTML = res.map(function(r){
    return '<div class="resource-box '+(r.cls||'')+'">'+r.icon+' ['+r.label+': '+r.value+']</div>';
  }).join('');
}

function renderBoard(){
  var mod = currentModule(); var st = currentState();
  var meta = ERA_META[currentEraId()];
  document.getElementById('board-subtitle').textContent = meta.name + ' METHODOLOGY';
  document.getElementById('board-content').innerHTML = mod.board(st);
  document.getElementById('console-frame').style.setProperty('--accent', meta.accent);
  document.getElementById('console-frame').style.setProperty('--accent2', meta.accent2);
  document.getElementById('console-frame').style.setProperty('--board-bg', meta.board);
}

function renderPanels(){
  var mod = currentModule(); var st = currentState();
  document.getElementById('radar-content').innerHTML = mod.radar ? mod.radar(st) : defaultRadar(st);
  document.getElementById('center-panel').innerHTML = mod.centerPanel(st);
  var goal = mod.goal ? mod.goal(st) : null;
  var goalHtml = goal ? ('<div class="goal-strip"><b>OBJETIVO:</b> '+goal.goal+'<br><b>PRÓXIMA AÇÃO:</b> '+goal.next+'<br><b>POR QUÊ?</b> '+goal.why+'</div>') : '';
  document.getElementById('worker-panel-box').innerHTML =
    '<div class="panel-title pixel-font" style="background:#555;">'+(mod.panelTitle||'EQUIPE')+'</div>' + goalHtml + mod.workerPanel(st);
}
function defaultRadar(st){
  return '<div class="radar-blip" style="top:30%;left:20%;"></div><div class="radar-blip" style="top:55%;left:55%;"></div><div class="radar-blip" style="top:70%;left:30%;"></div>';
}

function renderAll(){
  renderTimeline();
  renderHUD();
  renderBoard();
  renderPanels();
}

/* ===================== FLOW CONTROL ===================== */
function afterAction(){
  var fired = checkEvents();
  renderAll();
  if (!fired) checkCompletion();
}

function checkCompletion(){
  var mod = currentModule(); var st = currentState();
  if (mod.isComplete(st) && !gameState.finished){
    completeEra();
  }
}

function completeEra(){
  var id = currentEraId();
  if (gameState.completedEras.indexOf(id) < 0) gameState.completedEras.push(id);
  renderTimeline();
  var mod = currentModule();
  sfx('success');
  var isLast = gameState.eraIndex === ERA_ORDER.length - 1;
  var body = '<div class="cinematic-slide"><p><b>O QUE FUNCIONOU?</b><br>'+mod.transition.worked+'</p>' +
             '<p><b>O QUE QUEBROU?</b><br>'+mod.transition.broke+'</p></div>';
  if (!isLast){
    var nextId = ERA_ORDER[gameState.eraIndex+1];
    body += '<div class="cinematic-slide" style="margin-top:10px;border-top:2px dashed #999;padding-top:10px;">' +
      '<p style="color:#900;"><b>PROBLEMA HISTÓRICO:</b><br>'+mod.transition.problem+'</p>' +
      '<p>↓</p>' +
      '<p><b>NOVA NECESSIDADE:</b><br>'+mod.transition.need+'</p>' +
      '<p>↓</p>' +
      '<p style="color:#060;"><b>NOVA ABORDAGEM: '+ERA_META[nextId].name+'</b><br>'+mod.transition.response+'</p></div>';
    showModal('ERA CONCLUÍDA: '+ERA_META[id].name, body, 'AVANÇAR PARA '+ERA_META[nextId].name, function(){
      loadEra(gameState.eraIndex+1);
    });
  } else {
    showModal('ERA CONCLUÍDA: '+ERA_META[id].name, body, 'VER CONCLUSÃO', function(){
      startFinalSequence();
    });
  }
}

function loadEra(index){
  gameState.eraIndex = index;
  var id = currentEraId();
  if (!gameState.eraLocal[id]) gameState.eraLocal[id] = currentModule().initState();
  renderAll();
  if (!gameState.seenTutorial[id]){
    gameState.seenTutorial[id] = true;
    runTutorial(currentModule().tutorial.slice(), 0);
  }
}

/* ===================== TUTORIAL ===================== */
function runTutorial(steps, i){
  if (i >= steps.length) return;
  var s = steps[i];
  var isLast = i === steps.length - 1;
  showModal(s.title, '<p>'+s.text+'</p>', isLast ? 'COMEÇAR' : 'PRÓXIMO', function(){
    runTutorial(steps, i+1);
  });
}

/* ===================== PROFESSOR MODE ===================== */
function toggleProfessorMode(){
  gameState.professorMode = !gameState.professorMode;
  document.getElementById('prof-toolbar').classList.toggle('hidden', !gameState.professorMode);
  renderTimeline();
}
function profSkipEra(){
  var mod = currentModule(); var st = currentState();
  addScore({value:5,quality:5,speed:5,adaptability:5,reliability:5});
  showText('PROFESSOR: ERA PULADA', 'A era '+ERA_META[currentEraId()].name+' foi marcada como concluída pelo Modo Professor, com pontuação neutra atribuída para fins de demonstração.', function(){
    completeEra();
  });
}
function profRestartEra(){
  var id = currentEraId();
  gameState.eraLocal[id] = currentModule().initState();
  renderAll();
  showText('PROFESSOR: ERA REINICIADA', 'O estado de '+ERA_META[id].name+' foi reiniciado.');
}
function profJumpTo(id){
  if (!gameState.professorMode) return;
  var idx = ERA_ORDER.indexOf(id);
  if (idx<0) return;
  gameState.finished = false;
  loadEra(idx);
}
function showProfessorExplain(){
  var mod = currentModule();
  explainConcept('MODO PROFESSOR: '+ERA_META[currentEraId()].name, mod.professor.what, mod.professor.why, mod.professor.how, mod.professor.history);
}

/* ===================== COMPARISON MATRIX ===================== */
function openComparisonMatrix(){
  var html = '<div style="overflow-x:auto;"><table class="comparison-table"><thead><tr>';
  COMPARISON_HEADERS.forEach(function(h){ html += '<th>'+h+'</th>'; });
  html += '</tr></thead><tbody>';
  COMPARISON_TABLE.forEach(function(row){
    html += '<tr>';
    row.forEach(function(cell, ci){
      var title = ci>0 ? (COMPARISON_HEADERS[ci]+': '+COMPARISON_CELL_EXPLAIN[COMPARISON_HEADERS[ci]]) : '';
      html += '<td title="'+title+'">'+cell+'</td>';
    });
    html += '</tr>';
  });
  html += '</tbody></table></div><p style="font-size:11px;">Passe o mouse sobre uma célula para ver a explicação da dimensão.</p>';
  showModal('MATRIZ COMPARATIVA DE METODOLOGIAS', html, 'FECHAR');
}

/* ===================== FINAL SEQUENCE ===================== */
function startFinalSequence(){
  gameState.finished = true;
  showCinematicSlide(0);
}
function showCinematicSlide(i){
  if (i >= CINEMATIC_SLIDES.length){
    showFinalSummary();
    return;
  }
  var s = CINEMATIC_SLIDES[i];
  var html = '<div class="cinematic-slide"><div class="cinematic-year pixel-font">'+s[0]+'</div><p>'+s[1]+(s[2]?('<br>'+s[2]):'')+'</p></div>';
  showModal('EVOLUÇÃO DO SOFTWARE', html, i===CINEMATIC_SLIDES.length-1 ? 'CONTINUAR' : 'PRÓXIMO', function(){
    showCinematicSlide(i+1);
  });
}
function showFinalSummary(){
  var sc = gameState.score;
  var html = '<p style="text-align:center;font-weight:bold;">THE PROBLEM NEVER DISAPPEARED.<br>THE SYSTEM FOR MANAGING IT EVOLVED.</p>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;margin-top:10px;">' +
      '<div>VALUE: '+sc.value+'</div><div>QUALITY: '+sc.quality+'</div>' +
      '<div>SPEED: '+sc.speed+'</div><div>ADAPTABILITY: '+sc.adaptability+'</div>' +
      '<div>RISK EXPOSURE: '+sc.risk+'</div><div>RELIABILITY: '+sc.reliability+'</div>' +
    '</div>' +
    '<p style="margin-top:10px;">Você completou todas as 8 eras da evolução do desenvolvimento de software. Nenhuma abordagem é "melhor" isoladamente — cada uma respondeu a um problema histórico concreto.</p>';
  var extra = '<button class="action-btn pixel-font small" id="btn-compare">[COMPARAR]</button><button class="action-btn pixel-font small" id="btn-sandbox">[SANDBOX]</button>';
  showModal('FIM DE JOGO: SOFTWARE EVOLUTION', html, 'FECHAR');
  document.getElementById('modal-actions').insertAdjacentHTML('afterbegin', extra);
  document.getElementById('btn-compare').onclick = openComparisonMatrix;
  document.getElementById('btn-sandbox').onclick = function(){ closeModal(); openSandbox(); };
}

/* ===================== SANDBOX MODE ===================== */
var SANDBOX_PRACTICES = [
  {id:'scrum', label:'SCRUM (Sprints curtos)', effect:{value:8,adaptability:8,speed:6}},
  {id:'xp', label:'XP (TDD + Pair + Refactor)', effect:{quality:10,reliability:4,speed:-2}},
  {id:'lean', label:'LEAN (Fluxo, sem desperdício)', effect:{speed:8,cost:-4,value:4}},
  {id:'devops', label:'DEVOPS (CI/CD + Observabilidade)', effect:{reliability:10,speed:6,risk:-6}},
  {id:'agentic', label:'AGENTIC (Orquestração de agentes)', effect:{speed:12,adaptability:10,risk:6,cost:-8}}
];
var sandboxSelection = {};
function openSandbox(){
  renderSandbox();
}
function renderSandbox(){
  var html = '<p>Combine práticas de diferentes eras. Organizações reais raramente usam uma metodologia pura — clique para ativar/desativar.</p><div>';
  SANDBOX_PRACTICES.forEach(function(p){
    var on = sandboxSelection[p.id];
    html += '<span class="sandbox-chip '+(on?'on':'')+'" onclick="toggleSandbox(\''+p.id+'\')">'+(on?'✔ ':'')+p.label+'</span>';
  });
  html += '</div><div id="sandbox-result" style="margin-top:10px;font-size:12px;"></div>';
  showModal('SANDBOX: MONTE SUA ARQUITETURA HÍBRIDA', html, 'FECHAR');
  updateSandboxResult();
}
function toggleSandbox(id){
  sandboxSelection[id] = !sandboxSelection[id];
  renderSandbox();
}
function updateSandboxResult(){
  var totals = {value:0,quality:0,speed:0,adaptability:0,risk:0,reliability:0,cost:0};
  var active = [];
  SANDBOX_PRACTICES.forEach(function(p){
    if (sandboxSelection[p.id]){
      active.push(p.label);
      for (var k in p.effect) totals[k]+=p.effect[k];
    }
  });
  var el = document.getElementById('sandbox-result');
  if (!el) return;
  if (!active.length){ el.innerHTML = '<i>Nenhuma prática selecionada ainda.</i>'; return; }
  var summary = 'HÍBRIDO: ' + active.join(' + ');
  var dims = Object.keys(totals).map(function(k){ return k.toUpperCase()+': '+(totals[k]>=0?'+':'')+totals[k]; }).join(' | ');
  el.innerHTML = '<b>'+summary+'</b><br>'+dims+
    '<br><br><i>Lição: cada prática adicionada resolve uma limitação, mas nenhuma combinação zera todos os riscos ao mesmo tempo. Times reais escolhem o mix conforme o contexto do projeto.</i>';
}

/* ===================== ERA MODULES REGISTRY ===================== */
var ERA_MODULES = {};

/* ===================== MODULE: WATERFALL (1970) ===================== */
(function(){
var WF_WORKERS = {
  analyst:  {icon:'👔', role:'REQUIREMENTS ANALYST', vel:10, cost:500},
  architect:{icon:'📐', role:'SYSTEM ARCHITECT',      vel:12, cost:700},
  dev:      {icon:'💻', role:'SOFTWARE ENGINEER',     vel:16, cost:900},
  tester:   {icon:'🔍', role:'QA TESTER',             vel:14, cost:600},
  maint:    {icon:'🛠️', role:'MAINTENANCE ENGINEER',  vel:12, cost:550}
};
var WF_FLOW = ['requirements','design','implementation','verification','maintenance'];
var WF_POS = {requirements:{top:'28%',left:'6%'},design:{top:'50%',left:'25%'},implementation:{top:'68%',left:'44%'},verification:{top:'50%',left:'63%'},maintenance:{top:'28%',left:'82%'}};
var WF_WORKERFOR = {requirements:'analyst',design:'architect',implementation:'dev',verification:'tester',maintenance:'maint'};

ERA_MODULES.waterfall = {
  panelTitle: 'RECURSOS HUMANOS',
  initState: function(){
    var phases = {};
    WF_FLOW.forEach(function(p,i){
      phases[p] = {progress:0, required:[24,30,50,26,18][i], status: i===0?'WORKING':'TODO', unlocked: i===0};
    });
    return {phases:phases, active:null, budget:12000, code:0, cafe:100, turn:1, maxTurns:26, lateChangeFired:false};
  },
  hud: function(st){
    var prazos = Math.max(0, Math.round(100 - (st.turn/st.maxTurns)*100));
    return [
      {icon:'💾', label:'CÓDIGO', value:st.code, cls:''},
      {icon:'☕', label:'CAFE', value:st.cafe, cls: st.cafe<30?'alert':''},
      {icon:'⏰', label:'PRAZOS', value:prazos+'%', cls: prazos<30?'alert':(prazos<70?'good':'ok')},
      {icon:'💲', label:'ORÇAMENTO', value:'$'+st.budget, cls: st.budget<1500?'alert':'good'}
    ];
  },
  board: function(st){
    var html = '';
    WF_FLOW.forEach(function(p,i){
      var ph = st.phases[p];
      var pos = WF_POS[p];
      var cls = 'work-station' + (!ph.unlocked?' locked':'') + (ph.status==='DONE'?' complete':'');
      var pct = Math.min(100,(ph.progress/ph.required)*100);
      var worker = (st.active===p) ? '<div class="worker">'+WF_WORKERS[WF_WORKERFOR[p]].icon+'</div>' : '';
      html += '<div class="'+cls+'" style="top:'+pos.top+';left:'+pos.left+';" onclick="wfSelect(\''+p+'\')">' +
        '<div class="station-title pixel-font">'+(i+1)+'. '+p.toUpperCase()+'</div>' +
        '<div class="worker-slot">'+worker+'</div>' +
        '<div class="progress-bar"><div class="progress-fill" style="width:'+pct+'%;"></div></div>' +
      '</div>';
      if (i < WF_FLOW.length-1) html += '<div class="flow-arrow" style="top:'+(45+ (i%2===0?10:-10))+'%;left:'+(18+i*18)+'%;">↘</div>';
    });
    return html;
  },
  centerPanel: function(st){
    var html = '<div class="panel-title pixel-font">FASES DO PROJETO ▾ WATERFALL</div><ul class="phase-list pixel-font">';
    WF_FLOW.forEach(function(p,i){
      var ph = st.phases[p];
      var stCls = ph.status==='DONE' ? 'status-done' : (ph.status==='WORKING'?'status-working':'status-done');
      html += '<li class="phase-item'+(st.active===p?' active':'')+'" onclick="wfSelect(\''+p+'\')">'+(i+1)+'. '+p.toUpperCase()+' <span class="'+stCls+'" style="'+(ph.status==='TODO'?'color:#888;':'')+'">['+ph.status+']</span></li>';
    });
    html += '</ul>';
    return html;
  },
  workerPanel: function(st){
    var wtype = st.active ? WF_WORKERFOR[st.active] : 'analyst';
    var w = WF_WORKERS[wtype];
    return '<div class="worker-portrait pixel-font">'+w.icon+'</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">'+w.role+'</div>' +
      '<div>[VEL: '+w.vel+'] [CUSTO: $'+w.cost+']</div>' +
      '<button class="action-btn primary" onclick="wfExecute()">[EXECUTAR CICLO DE TRABALHO]</button>' +
      '<button class="action-btn" onclick="wfHire()">[REFORÇAR EQUIPE (+$800)]</button>' +
      '<button class="why-btn" onclick="wfWhyHandoff()">POR QUÊ?</button>';
  },
  goal: function(st){
    if (!st.active) return {goal:'Selecione REQUIREMENTS para começar.', next:'Clique na estação 1. REQUIREMENTS.', why:'No Waterfall nada avança sem terminar a fase atual.'};
    var ph = st.phases[st.active];
    if (ph.status==='DONE'){
      var idx = WF_FLOW.indexOf(st.active);
      var nxt = WF_FLOW[idx+1];
      return {goal: nxt? ('Avançar para '+nxt.toUpperCase()) : 'Projeto entregue!', next: nxt?('Clique em '+nxt.toUpperCase()):'—', why:'Cada fase só libera a próxima após aprovação total (handoff).'};
    }
    return {goal:'Concluir '+st.active.toUpperCase()+' ('+ph.progress+'/'+ph.required+')', next:'Clique em [EXECUTAR CICLO DE TRABALHO]', why:'O documento desta fase precisa estar 100% pronto antes do handoff.'};
  },
  radar: function(st){
    var done = WF_FLOW.filter(function(p){return st.phases[p].status==='DONE';}).length;
    var blips = '';
    for (var i=0;i<done;i++) blips += '<div class="radar-blip" style="top:'+(20+i*15)+'%;left:'+(15+i*12)+'%;"></div>';
    return blips || '<div class="radar-blip" style="top:30%;left:20%;"></div>';
  },
  isComplete: function(st){ return st.phases.maintenance.status==='DONE'; },
  events: [
    {id:'late-change', once:true, cond:function(st){ return st.phases.implementation.progress > st.phases.implementation.required*0.5; },
     title:'EVENTO: REQUISITO MUDOU APÓS IMPLEMENTAÇÃO',
     text:'O cliente pede uma mudança agora que a Implementação já começou. Como estamos na Cascata, a mudança exige reabrir Requirements e Design, retrabalhar documentos aprovados e atrasar o cronograma.',
     effect:function(st){ st.budget = Math.max(0, st.budget-1800); st.maxTurns += 3; addScore({risk:8,adaptability:-6,cost:-8}); }},
    {id:'low-budget', once:true, cond:function(st){ return st.budget<=200; },
     title:'ORÇAMENTO CRÍTICO', text:'O orçamento quase acabou. A diretoria libera uma verba emergencial, mas isso mancha a reputação de previsibilidade do projeto — a maior promessa do Waterfall.',
     effect:function(st){ st.budget += 3000; addScore({cost:-10,risk:5}); }}
  ],
  professor: {
    what:'Waterfall (Cascata) organiza o desenvolvimento em fases sequenciais e rígidas: Requirements → Design → Implementation → Verification → Maintenance.',
    why:'Nos anos 1970, engenharia de software tentou copiar a engenharia civil: definir tudo perfeitamente antes de construir, pois "construir" software parecia caro para refazer.',
    how:'Cada estação do tabuleiro só libera a próxima quando 100% concluída. Mudanças tardias custam caro (veja o evento de mudança de requisito).',
    history:'O termo foi popularizado por um artigo de Winston Royce em 1970 — ironicamente, o próprio artigo já alertava contra o uso rígido do modelo em cascata pura.'
  },
  transition: {
    worked:'O time produziu documentação completa, um design aprovado e um cronograma previsível antes de escrever código.',
    broke:'Quando o software finalmente chegou ao cliente, os requisitos já haviam mudado. O custo de corrigir isso no fim do processo foi enorme.',
    problem:'Mudanças tardias são extremamente caras porque o feedback do cliente só chega no final do projeto.',
    need:'Tratar a incerteza explicitamente, validando hipóteses em ciclos curtos antes de comprometer todo o orçamento.',
    response:'No modelo Spiral, cada volta do ciclo passa por Planejamento, Análise de Risco, Engenharia e Avaliação — permitindo prototipar e mudar de direção cedo.'
  },
  tutorial: [
    {title:'SISTEMA INICIADO: 1970', text:'Bem-vindo à Era Waterfall. Este é um trabalhador: ele representa uma pessoa da equipe capaz de executar uma fase do processo.'},
    {title:'REGRA DE OURO', text:'Uma fase só pode começar quando a fase anterior estiver 100% concluída. O fluxo é estritamente unidirecional — como água descendo uma cachoeira.'},
    {title:'SEU OBJETIVO', text:'Coloque seu Analista na fase de REQUIREMENTS (clique na estação) e execute ciclos de trabalho até preencher a barra de progresso. Depois, avance fase por fase até MAINTENANCE.'}
  ]
};

function wfSelect(phaseId){
  var st = currentState();
  var ph = st.phases[phaseId];
  if (!ph.unlocked){
    showText('ACESSO NEGADO', 'No modelo Waterfall, você não pode iniciar "'+phaseId.toUpperCase()+'" antes de terminar a fase anterior. O fluxo é estritamente unidirecional.');
    return;
  }
  st.active = phaseId;
  if (ph.status==='TODO') ph.status='WORKING';
  sfx('place');
  renderAll();
}
function wfExecute(){
  var st = currentState();
  if (!st.active){ showText('ATENÇÃO','Selecione uma fase de trabalho clicando no tabuleiro antes de executar o ciclo.'); return; }
  var ph = st.phases[st.active];
  if (ph.status==='DONE'){ showText('FASE CONCLUÍDA','Esta fase já foi finalizada. Avance para a próxima fase desbloqueada.'); return; }
  var w = WF_WORKERS[WF_WORKERFOR[st.active]];
  st.budget = Math.max(0, st.budget - w.cost*0.4);
  st.cafe = Math.max(0, st.cafe-8);
  if (st.cafe<=0) st.cafe=100;
  st.turn++;
  ph.progress += w.vel;
  st.code += w.vel*2;
  if (ph.progress >= ph.required){
    ph.progress = ph.required;
    ph.status = 'DONE';
    var idx = WF_FLOW.indexOf(st.active);
    if (idx < WF_FLOW.length-1){
      var nxt = WF_FLOW[idx+1];
      st.phases[nxt].unlocked = true;
      st.phases[nxt].status = 'WORKING';
      addScore({value:3,quality:2});
    } else {
      addScore({value:10,quality:6,speed:-8,adaptability:-8,risk:6});
    }
  }
  sfx('click');
  afterAction();
}
function wfHire(){
  var st = currentState();
  if (st.budget < 800){ showText('ORÇAMENTO INSUFICIENTE','Você precisa de pelo menos $800 para reforçar a equipe.'); return; }
  st.budget -= 800;
  var wtype = st.active ? WF_WORKERFOR[st.active] : 'analyst';
  WF_WORKERS[wtype].vel += 4;
  showText('EQUIPE REFORÇADA','Lei de Brooks: "Adicionar mão de obra a um projeto atrasado o atrasa ainda mais." Neste tutorial, simplificamos e sua capacidade de produção aumentou — mas em projetos reais, ramp-up de novas pessoas tem custo.');
  afterAction();
}
function wfWhyHandoff(){
  explainConcept('HANDOFF ENTRE FASES',
    'A passagem formal e documentada de um pacote de trabalho de uma equipe/fase para a próxima.',
    'No Waterfall, cada especialidade trabalha isolada. O handoff garante que a próxima fase tenha tudo que precisa por escrito.',
    'Você só pode avançar quando a barra de progresso da fase atual chega a 100%. Isso representa a aprovação formal do documento daquela fase.',
    'Essa rigidez fazia sentido em projetos de engenharia tradicional (pontes, prédios), onde mudar depois de construir é fisicamente caro — mas software é maleável, o que tornou esse modelo problemático.');
}
window.wfSelect = wfSelect; window.wfExecute = wfExecute; window.wfHire = wfHire; window.wfWhyHandoff = wfWhyHandoff;
})();

/* ===================== MODULE: SPIRAL (1986) ===================== */
(function(){
var SP_ORDER = ['plan','risk','engineer','evaluate'];
var SP_LABELS = {plan:'PLAN', risk:'RISK ANALYSIS', engineer:'ENGINEERING', evaluate:'EVALUATION'};
var SP_WORKERS = {
  plan:{icon:'🗒️', role:'PLANNER', vel:12, cost:450},
  risk:{icon:'⚠️', role:'RISK ANALYST', vel:14, cost:600},
  engineer:{icon:'🧪', role:'PROTOTYPE ENGINEER', vel:16, cost:800},
  evaluate:{icon:'🧭', role:'EVALUATOR', vel:13, cost:550}
};
var SP_ANGLES = {plan:-90, engineer:0, evaluate:90, risk:180};

function sp_radius(lap){ return 50 + lap*18; }
var SP_WRAP = 340, SP_CENTER = 170;

ERA_MODULES.spiral = {
  panelTitle: 'EQUIPE DE ENGENHARIA',
  initState: function(){
    return {lap:1, maxLaps:3, quad:'plan', quadProgress:0, quadRequired:22, risk:88, knowledge:10, prototypes:0, budget:9000, turn:1, redosThisLap:0};
  },
  hud: function(st){
    return [
      {icon:'🛡️', label:'RISCO', value:st.risk, cls: st.risk>60?'alert':(st.risk>35?'good':'ok')},
      {icon:'🧬', label:'CONHECIMENTO', value:st.knowledge+'/100', cls:''},
      {icon:'🔄', label:'CICLO', value:st.lap+'/'+st.maxLaps, cls:'good'},
      {icon:'💲', label:'ORÇAMENTO', value:'$'+st.budget, cls: st.budget<1200?'alert':'good'}
    ];
  },
  board: function(st){
    var html = '<div class="spiral-wrap" style="width:'+SP_WRAP+'px;height:'+SP_WRAP+'px;margin:78px auto 0 auto;">';
    for (var l=1; l<=st.maxLaps; l++){
      html += '<div class="spiral-ringline" style="width:'+(sp_radius(l)*2)+'px;height:'+(sp_radius(l)*2)+'px;'+(l===st.lap?'border-color:rgba(255,255,255,.7);':'')+'"></div>';
    }
    html += '<div class="spiral-center pixel-font" style="width:90px;height:90px;">LAP<br>'+st.lap+'/'+st.maxLaps+'<br><span style="font-size:8px;">'+SP_LABELS[st.quad]+'</span></div>';
    var r = sp_radius(st.lap);
    SP_ORDER.forEach(function(q){
      var ang = SP_ANGLES[q] * Math.PI/180;
      var x = SP_CENTER + r*Math.cos(ang) - 75;
      var y = SP_CENTER + r*Math.sin(ang) - 56;
      var active = st.quad===q;
      var idx = SP_ORDER.indexOf(q);
      var curIdx = SP_ORDER.indexOf(st.quad);
      var done = idx < curIdx;
      var cls = 'work-station' + (active?'':' locked') + (done?' complete':'');
      var pct = active ? Math.min(100,(st.quadProgress/st.quadRequired)*100) : (done?100:0);
      html += '<div class="'+cls+'" style="top:'+y+'px;left:'+x+'px;width:150px;" onclick="spSelect(\''+q+'\')">' +
        '<div class="station-title pixel-font">'+SP_LABELS[q]+'</div>' +
        '<div class="worker-slot">'+(active?('<div class="worker">'+SP_WORKERS[q].icon+'</div>'):'')+'</div>' +
        '<div class="progress-bar"><div class="progress-fill" style="width:'+pct+'%;"></div></div>' +
      '</div>';
    });
    return html;
  },
  centerPanel: function(st){
    var html = '<div class="panel-title pixel-font">CICLOS DA ESPIRAL — LAP '+st.lap+'</div><ul class="phase-list pixel-font">';
    SP_ORDER.forEach(function(q,i){
      var curIdx = SP_ORDER.indexOf(st.quad);
      var status = i<curIdx ? 'DONE' : (i===curIdx ? 'WORKING' : 'TODO');
      var cls = status==='DONE'?'status-done':(status==='WORKING'?'status-working':'status-done');
      html += '<li class="phase-item'+(st.quad===q?' active':'')+'">'+(i+1)+'. '+SP_LABELS[q]+' <span class="'+cls+'" style="'+(status==='TODO'?'color:#888;':'')+'">['+status+']</span></li>';
    });
    html += '</ul><div style="font-size:9px;margin-top:6px;">Protótipos construídos: '+st.prototypes+'</div>';
    return html;
  },
  workerPanel: function(st){
    var w = SP_WORKERS[st.quad];
    return '<div class="worker-portrait pixel-font">'+w.icon+'</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">'+w.role+'</div>' +
      '<div>[VEL: '+w.vel+'] [CUSTO: $'+w.cost+']</div>' +
      '<button class="action-btn primary" onclick="spExecute()">[EXECUTAR '+SP_LABELS[st.quad]+']</button>' +
      '<button class="why-btn" onclick="spWhyRisk()">POR QUÊ?</button>';
  },
  goal: function(st){
    return {goal:'Completar '+SP_LABELS[st.quad]+' do Lap '+st.lap, next:'Clique em [EXECUTAR '+SP_LABELS[st.quad]+']', why:'Cada volta da espiral reduz incerteza antes de comprometer mais orçamento.'};
  },
  radar: function(st){
    var blips='';
    for(var i=0;i<st.prototypes;i++) blips += '<div class="radar-blip" style="top:'+(20+ (i*17)%70)+'%;left:'+(15+(i*23)%70)+'%;"></div>';
    return blips || '<div class="radar-blip" style="top:50%;left:50%;"></div>';
  },
  isComplete: function(st){ return st.lap > st.maxLaps; },
  events: [
    {id:'unknown-risk', once:false, cond:function(st){ return st.quad==='evaluate' && st.quadProgress>=st.quadRequired && st.risk>45; },
     title:'RISCO TECNICO DESCONHECIDO DETECTADO',
     text:'A avaliação revela que o risco técnico ainda está alto demais para seguir em frente com confiança. A resposta correta do modelo Spiral não é ignorar isso — é voltar para RISK ANALYSIS, reduzir mais o risco e prototipar de novo antes de fechar este ciclo.',
     effect:function(st){ st.quad='risk'; st.quadProgress=0; st.redosThisLap++; addScore({risk:-4}); }}
  ],
  professor: {
    what:'O modelo Spiral organiza o trabalho em ciclos (voltas) que passam por Planejamento, Análise de Risco, Engenharia (prototipagem) e Avaliação.',
    why:'Em 1986, Barry Boehm propôs o Spiral para lidar com projetos de alto risco técnico, onde ninguém sabe de antemão se algo é sequer possível de construir.',
    how:'Cada volta reduz o medidor de RISCO. Se o risco continuar alto na Avaliação, o jogo força uma nova rodada de Engenharia — simulando prototipagem adicional antes de comprometer mais orçamento.',
    history:'O Spiral foi o primeiro modelo a tratar risco como um recurso de primeira classe do processo, e não como um problema a ser descoberto tarde demais (como no Waterfall).'
  },
  transition: {
    worked:'O time reduziu drasticamente o risco técnico desconhecido através de protótipos, antes de investir pesado na construção final.',
    broke:'Cada volta da espiral ainda exige overhead pesado de planejamento e avaliação formal — bom para projetos de alto risco, mas lento demais para entregar valor de negócio com frequência.',
    problem:'Os ciclos continuam complexos e cada volta é cara de coordenar, mesmo quando o risco técnico já é baixo.',
    need:'Organizar o trabalho em ciclos curtos e fixos, entregando incrementos de software revisáveis com frequência, não apenas protótipos de risco.',
    response:'O Scrum organiza o time em Sprints curtos com papéis claros — Product Owner, Scrum Master e Developers — priorizando um Backlog e inspecionando o progresso a cada poucas semanas.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: SPIRAL (1986)', text:'O Waterfall provou ser arriscado demais quando ninguém sabe se algo é tecnicamente possível. Nasce o modelo Spiral: em vez de uma linha reta, o processo agora é uma espiral de ciclos.'},
    {title:'4 QUADRANTES POR VOLTA', text:'Cada volta passa por PLAN → RISK ANALYSIS → ENGINEERING → EVALUATION. O objetivo de cada volta é reduzir incerteza, não terminar o produto inteiro.'},
    {title:'SEU OBJETIVO', text:'Execute os 4 quadrantes do Lap 1. Fique de olho no medidor de RISCO — se ele continuar alto na Avaliação, você precisará prototipar mais antes de avançar.'}
  ]
};

function spSelect(q){
  var st = currentState();
  if (q !== st.quad){ showText('FORA DE ORDEM', 'Na espiral, complete o quadrante atual ('+SP_LABELS[st.quad]+') antes de pular para outro.'); return; }
  sfx('place');
}
function spExecute(){
  var st = currentState();
  var w = SP_WORKERS[st.quad];
  if (st.budget < w.cost*0.3){ st.budget += 2500; addScore({cost:-6}); showText('VERBA EMERGENCIAL','O orçamento estava insuficiente; uma verba emergencial foi liberada (com custo à reputação do projeto).'); }
  st.budget -= Math.round(w.cost*0.3);
  st.knowledge = Math.min(100, st.knowledge + 4);
  st.quadProgress += w.vel;
  if (st.quad==='risk') st.risk = Math.max(0, st.risk - 14);
  if (st.quad==='engineer' && st.quadProgress>=st.quadRequired) st.prototypes++;
  st.turn++;
  if (st.quadProgress >= st.quadRequired){
    st.quadProgress = st.quadRequired;
    var idx = SP_ORDER.indexOf(st.quad);
    if (st.quad==='evaluate'){
      // handled via event check in afterAction; if no event fires (risk low), advance lap
    } else {
      st.quad = SP_ORDER[idx+1];
      st.quadProgress = 0;
    }
  }
  sfx('click');
  afterAction();
  // advance lap only if evaluate finished and risk is acceptable (no pending event)
  var st2 = currentState();
  if (st2.quad==='evaluate' && st2.quadProgress>=st2.quadRequired && st2.risk<=45){
    st2.lap++;
    st2.quad='plan';
    st2.quadProgress=0;
    st2.quadRequired = 22 + (st2.lap-1)*4;
    addScore({value:6,adaptability:4,risk:-2});
    renderAll();
    checkCompletion();
  }
}
function spWhyRisk(){
  explainConcept('MEDIDOR DE RISCO',
    'Um indicador de quanta incerteza técnica ou de negócio ainda existe no projeto.',
    'O Spiral existe justamente para tornar o risco visível e gerenciável, em vez de descobri-lo tarde, como no Waterfall.',
    'O quadrante RISK ANALYSIS reduz o medidor diretamente. Se ele continuar alto na Avaliação, o ciclo força uma nova rodada de Engenharia.',
    'Barry Boehm criou o Spiral Model em 1986 especificamente para projetos com alto risco técnico desconhecido, como sistemas nunca construídos antes.');
}
window.spSelect = spSelect; window.spExecute = spExecute; window.spWhyRisk = spWhyRisk;
})();

/* ===================== MODULE: SCRUM (1995) ===================== */
(function(){
var SC_ROLES = {
  po:{icon:'📋', role:'PRODUCT OWNER'},
  sm:{icon:'🧭', role:'SCRUM MASTER'},
  dev:{icon:'💻', role:'DEVELOPER'}
};
var SC_ITEM_POOL = [
  {label:'Login de Usuário', points:5},
  {label:'Carrinho de Compras', points:8},
  {label:'Notificações Push', points:3},
  {label:'Busca por Filtro', points:5},
  {label:'Checkout com Cartão', points:8},
  {label:'Perfil de Usuário', points:3},
  {label:'Avaliações de Produto', points:5},
  {label:'Recuperar Senha', points:3},
  {label:'Painel do Vendedor', points:8}
];

function sc_makeBacklog(){
  return SC_ITEM_POOL.map(function(it,i){ return {id:'f'+i, label:it.label, points:it.points, doneProgress:0}; });
}

ERA_MODULES.scrum = {
  panelTitle: 'TIME SCRUM',
  initState: function(){
    return {sprint:1, maxSprints:3, stage:'planning', backlog:sc_makeBacklog(), sprintBacklog:[], todo:[], doing:null, done:[],
            velocity:9, customerValue:0, turn:1, priorityChanged:false, selected:[]};
  },
  hud: function(st){
    return [
      {icon:'📦', label:'BACKLOG', value:st.backlog.length+' itens', cls:''},
      {icon:'⚡', label:'VELOCIDADE', value:st.velocity, cls:'good'},
      {icon:'🔁', label:'SPRINT', value:st.sprint+'/'+st.maxSprints, cls:'ok'},
      {icon:'💎', label:'VALOR ENTREGUE', value:st.customerValue+' pts', cls:'good'}
    ];
  },
  board: function(st){
    var html = '<div class="kanban-wrap">';
    html += '<div class="backlog-strip">';
    if (st.backlog.length===0){ html += '<i style="font-size:9px;padding:8px;">Backlog vazio — todos os itens foram planejados.</i>'; }
    st.backlog.forEach(function(it){
      var sel = st.selected.indexOf(it.id)>=0;
      var clickable = st.stage==='planning';
      html += '<div class="backlog-item'+(sel?' selected':'')+'" '+(clickable?('onclick="scToggleSelect(\''+it.id+'\')"'):'')+' style="'+(clickable?'':'opacity:.6;')+'">'+it.label+'<br>['+it.points+' pts]</div>';
    });
    html += '</div><div class="kanban-cols">';
    var cols = [['TO DO', st.todo], ['DOING', st.doing?[st.doing]:[]], ['DONE', st.done]];
    cols.forEach(function(c){
      html += '<div class="kanban-col"><div class="kanban-col-title pixel-font">'+c[0]+'</div>';
      c[1].forEach(function(item){
        var pct = item.points ? Math.min(100, Math.round((item.doneProgress/(item.points*8))*100)) : 0;
        var clickAttr = (c[0]==='TO DO') ? ('onclick="scMoveToDoing(\''+item.id+'\')"') : '';
        html += '<div class="kanban-card" '+clickAttr+'>'+item.label+'<br>['+item.points+' pts]'+(c[0]==='DOING'?('<div class="progress-bar" style="margin-top:4px;"><div class="progress-fill" style="width:'+pct+'%;"></div></div>'):'')+'</div>';
      });
      html += '</div>';
    });
    html += '</div></div>';
    return html;
  },
  centerPanel: function(st){
    var stages = ['planning','daily','working','review','retro'];
    var labels = {planning:'SPRINT PLANNING', daily:'DAILY SCRUM', working:'DESENVOLVIMENTO', review:'SPRINT REVIEW', retro:'RETROSPECTIVE'};
    var html = '<div class="panel-title pixel-font">SPRINT '+st.sprint+' — CERIMÔNIAS</div><ul class="phase-list pixel-font">';
    stages.forEach(function(s,i){
      var curIdx = stages.indexOf(st.stage);
      var status = i<curIdx?'DONE':(i===curIdx?'WORKING':'TODO');
      var cls = status==='DONE'?'status-done':(status==='WORKING'?'status-working':'status-done');
      html += '<li class="phase-item'+(st.stage===s?' active':'')+'">'+labels[s]+' <span class="'+cls+'" style="'+(status==='TODO'?'color:#888;':'')+'">['+status+']</span></li>';
    });
    html += '</ul>';
    return html;
  },
  workerPanel: function(st){
    var roleMap = {planning:'po', daily:'sm', working:'dev', review:'po', retro:'sm'};
    var w = SC_ROLES[roleMap[st.stage]];
    var btnMap = {
      planning:['INICIAR SPRINT','scStartSprint()'],
      daily:['DAILY STANDUP','scDaily()'],
      working:['TRABALHAR (DEV)','scWork()'],
      review:['SPRINT REVIEW','scReview()'],
      retro:['RETROSPECTIVE','scRetro()']
    };
    var b = btnMap[st.stage];
    return '<div class="worker-portrait pixel-font">'+w.icon+'</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">'+w.role+'</div>' +
      '<button class="action-btn primary" onclick="'+b[1]+'">['+b[0]+']</button>' +
      '<button class="why-btn" onclick="scWhySprint()">POR QUÊ?</button>';
  },
  goal: function(st){
    var g = {
      planning:'Selecione até 2 itens do Backlog para o Sprint '+st.sprint+'.',
      daily:'Faça a Daily Standup para remover impedimentos.',
      working:'Mova itens de TO DO para DOING e clique em TRABALHAR até tudo estar em DONE.',
      review:'Apresente os itens concluídos ao cliente para gerar valor.',
      retro:'Reflita sobre o sprint e aumente a velocidade do time.'
    };
    return {goal:g[st.stage], next:'Use o botão de ação no painel à direita.', why:'Scrum entrega valor em ciclos curtos e inspeciona o resultado a cada sprint.'};
  },
  radar: function(st){
    var blips='';
    st.done.forEach(function(it,i){ blips += '<div class="radar-blip" style="top:'+(20+(i*15)%70)+'%;left:'+(20+(i*20)%70)+'%;"></div>'; });
    return blips || '<div class="radar-blip" style="top:50%;left:50%;"></div>';
  },
  isComplete: function(st){ return st.sprint > st.maxSprints; },
  events: [
    {id:'priority-change', once:true, cond:function(st){ return st.sprint===2 && st.stage==='planning' && !st.priorityChanged; },
     title:'EVENTO: CLIENTE MUDA PRIORIDADE',
     text:'O cliente pede para reordenar o que é mais importante no Backlog. Como o Sprint anterior já foi entregue e o time nunca compromete um sprint em andamento, o próximo Sprint simplesmente absorve a nova prioridade sem retrabalho.',
     effect:function(st){ st.backlog.sort(function(){ return Math.random()-0.5; }); st.priorityChanged=true; addScore({adaptability:6}); }}
  ],
  professor: {
    what:'Scrum organiza o trabalho em Sprints curtos (ciclos fixos), com um Product Backlog priorizado e cerimônias: Planning, Daily, Review e Retrospective.',
    why:'Em 1995, Ken Schwaber e Jeff Sutherland formalizaram o Scrum para times que precisavam inspecionar e adaptar o trabalho com muito mais frequência do que o Waterfall ou o Spiral permitiam.',
    how:'Você seleciona itens do Backlog para um Sprint, os desenvolve, e ao final faz uma Review (mostrando valor entregue) e uma Retrospective (melhorando o processo do time).',
    history:'O nome "Scrum" vem do rugby — uma jogada em que o time avança junto, unido, em vez de cada jogador seguir uma etapa isolada.'
  },
  transition: {
    worked:'Entregas frequentes e feedback constante permitiram ajustar prioridades a cada poucas semanas, sem esperar o projeto inteiro terminar.',
    broke:'Sprints rápidos aumentam a pressão para entregar, mas o processo Scrum não garante, por si só, a qualidade técnica interna do código — dívida técnica pode se acumular silenciosamente.',
    problem:'A velocidade de entrega aumentou, mas sem disciplina de engenharia, mudanças frequentes tornam o código frágil e cheio de regressões.',
    need:'Fortalecer práticas técnicas que tornem mudanças frequentes seguras: testes automatizados, integração contínua e programação em pares.',
    response:'XP (Extreme Programming) coloca a qualidade técnica no centro do processo: Test-Driven Development, Pair Programming, Refactoring e Continuous Integration.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: SCRUM (1995)', text:'Ciclos de risco ainda eram lentos demais para times de produto. O Scrum nasce para organizar o trabalho em Sprints curtos e fixos, com entregas revisáveis constantes.'},
    {title:'PAPEIS DIFERENTES', text:'O Product Owner prioriza o Backlog. O Scrum Master remove impedimentos. Os Developers constroem o incremento. Cada um tem uma capacidade diferente — como em Age of Empires, especialistas fazem coisas diferentes.'},
    {title:'SEU OBJETIVO', text:'Selecione itens do Backlog, inicie o Sprint, mova o trabalho por TO DO → DOING → DONE, depois faça a Review e a Retrospective. Repita por 3 Sprints.'}
  ]
};

function scToggleSelect(id){
  var st = currentState();
  var i = st.selected.indexOf(id);
  if (i>=0) st.selected.splice(i,1);
  else if (st.selected.length<2) st.selected.push(id);
  renderAll();
}
function scStartSprint(){
  var st = currentState();
  if (st.selected.length===0){ showText('BACKLOG VAZIO','Selecione ao menos 1 item do Backlog antes de iniciar o Sprint.'); return; }
  var items = st.backlog.filter(function(it){ return st.selected.indexOf(it.id)>=0; });
  st.backlog = st.backlog.filter(function(it){ return st.selected.indexOf(it.id)<0; });
  st.todo = items;
  st.doing = null;
  st.done = [];
  st.selected = [];
  st.stage = 'daily';
  sfx('place');
  afterAction();
}
function scDaily(){
  var st = currentState();
  st.velocity += 1;
  st.stage='working';
  sfx('notify');
  afterAction();
}
function scMoveToDoing(id){
  var st = currentState();
  if (st.stage!=='working') return;
  if (st.doing){ st.todo.push(st.doing); }
  var idx = st.todo.findIndex(function(it){ return it.id===id; });
  if (idx<0) return;
  st.doing = st.todo.splice(idx,1)[0];
  renderAll();
}
function scWork(){
  var st = currentState();
  if (!st.doing){
    if (st.todo.length===0){ st.stage='review'; afterAction(); return; }
    showText('SELECIONE UM ITEM','Clique em um card da coluna TO DO para movê-lo para DOING antes de trabalhar.'); return;
  }
  st.doing.doneProgress += st.velocity;
  st.turn++;
  if (st.doing.doneProgress >= st.doing.points*8){
    st.done.push(st.doing);
    st.doing = null;
  }
  if (!st.doing && st.todo.length===0){ st.stage='review'; }
  sfx('click');
  afterAction();
}
function scReview(){
  var st = currentState();
  var gained = st.done.reduce(function(s,it){ return s+it.points; },0);
  st.customerValue += gained;
  addScore({value:gained, adaptability:2});
  st.stage='retro';
  sfx('success');
  afterAction();
}
function scRetro(){
  var st = currentState();
  st.velocity += 1;
  addScore({speed:3, quality:1});
  st.sprint++;
  st.stage='planning';
  st.todo=[]; st.doing=null; st.done=[];
  sfx('notify');
  afterAction();
}
function scWhySprint(){
  explainConcept('SPRINT',
    'Um ciclo curto e de duração fixa (aqui, simplificado em turnos) no qual o time entrega um incremento potencialmente utilizável do produto.',
    'Sprints existem para forçar feedback frequente: em vez de esperar meses, o cliente vê progresso real a cada poucas semanas.',
    'Você planeja o Sprint escolhendo itens do Backlog, trabalha neles, e depois faz Review (mostra valor) e Retrospective (melhora o processo).',
    'O Scrum foi apresentado formalmente em 1995 por Sutherland e Schwaber, inspirado em práticas de manufatura enxuta japonesa e em times de alta performance.');
}
window.scToggleSelect=scToggleSelect; window.scStartSprint=scStartSprint; window.scDaily=scDaily;
window.scMoveToDoing=scMoveToDoing; window.scWork=scWork; window.scReview=scReview; window.scRetro=scRetro; window.scWhySprint=scWhySprint;
})();

/* ===================== MODULE: XP (1996) ===================== */
(function(){
var XP_STORY_POOL = ['Cadastro de Cliente','Pagamento Recorrente','Exportar Relatório','Alertas por E-mail','Dashboard de Métricas','Importar Planilha'];
ERA_MODULES.xp = {
  panelTitle: 'PAR DE PROGRAMAÇÃO',
  initState: function(){
    return {queue: XP_STORY_POOL.slice(), current: XP_STORY_POOL[0], storyIndex:0, required:5, cycleCount:0,
            stage:'pairing', paired:false, techDebt:20, coverage:40, ciRisk:10, budget:8000, turn:1, bugFired:false};
  },
  hud: function(st){
    return [
      {icon:'🧪', label:'COBERTURA DE TESTES', value:st.coverage+'%', cls: st.coverage>70?'good':(st.coverage>40?'ok':'alert')},
      {icon:'🐞', label:'DIVIDA TECNICA', value:st.techDebt, cls: st.techDebt>60?'alert':(st.techDebt>35?'ok':'good')},
      {icon:'🔗', label:'RISCO DE INTEGRAÇÃO', value:st.ciRisk, cls: st.ciRisk>50?'alert':'good'},
      {icon:'💲', label:'ORÇAMENTO', value:'$'+st.budget, cls: st.budget<1000?'alert':'good'}
    ];
  },
  board: function(st){
    var steps = ['red','green','refactor'];
    var order = {pairing:-1, red:0, green:1, 'refactor-choice':2, integrate:3};
    var curIdx = order[st.stage];
    var html = '<div style="text-align:center;color:#fff;">' +
      '<div class="board-title pixel-font" style="position:static;display:inline-block;margin-bottom:14px;">USER STORY #'+(st.storyIndex+1)+'<br><span class="sub">'+st.current+'</span></div><br>' +
      '<div style="margin:8px 0;">PAR: ' + (st.paired ? '💻💻 (2 devs)' : '💻 (1 dev)') + '</div>' +
      '<div class="tdd-cycle pixel-font">';
    steps.forEach(function(s,i){
      var cls = 'tdd-step '+s;
      if (i<curIdx || st.stage==='integrate') cls += ' done';
      else if (i===curIdx) cls += ' active';
      html += '<div class="'+cls+'">'+s.toUpperCase()+'</div>';
      if (i<2) html += '<div style="align-self:center;color:#fff;">→</div>';
    });
    html += '</div>' +
      '<div style="margin-top:16px;font-size:10px;">Histórias concluídas: '+st.cycleCount+' / '+st.required+'</div>' +
      '</div>';
    return html;
  },
  centerPanel: function(st){
    var html = '<div class="panel-title pixel-font">FLUXO XP</div><ul class="phase-list pixel-font">';
    var flow = [['User Story','pairing'],['TDD: RED','red'],['TDD: GREEN','green'],['Refactor?','refactor-choice'],['Continuous Integration','integrate']];
    flow.forEach(function(f){
      var active = st.stage===f[1];
      html += '<li class="phase-item'+(active?' active':'')+'">'+f[0]+'</li>';
    });
    html += '</ul>';
    return html;
  },
  workerPanel: function(st){
    var btn = '';
    if (st.stage==='pairing'){
      btn = '<button class="action-btn" onclick="xpTogglePair()">['+(st.paired?'DESFAZER PAR':'FORMAR PAR (PAIR)')+']</button>' +
            '<button class="action-btn primary" onclick="xpAdvance()">[ESCREVER TESTE (RED)]</button>';
    } else if (st.stage==='red'){
      btn = '<button class="action-btn primary" onclick="xpAdvance()">[FAZER TESTE FALHAR - RED]</button>';
    } else if (st.stage==='green'){
      btn = '<button class="action-btn primary" onclick="xpAdvance()">[IMPLEMENTAR - GREEN]</button>';
    } else if (st.stage==='refactor-choice'){
      btn = '<button class="action-btn primary" onclick="xpRefactor(true)">[REFATORAR CÓDIGO]</button>' +
            '<button class="action-btn" onclick="xpRefactor(false)">[PULAR REFATORAÇÃO]</button>';
    } else if (st.stage==='integrate'){
      btn = '<button class="action-btn primary" onclick="xpIntegrate()">[INTEGRAR (CI)]</button>';
    }
    return '<div class="worker-portrait pixel-font">💻</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">SOFTWARE ENGINEER</div>' +
      btn +
      '<button class="why-btn" onclick="xpWhyTestFirst()">POR QUÊ?</button>';
  },
  goal: function(st){
    var g = {pairing:'Decida se forma um par e comece a história com um teste.', red:'Escreva um teste que falha antes de qualquer implementação.',
      green:'Escreva o código mínimo para o teste passar.', 'refactor-choice':'Decida se investe tempo em refatorar.', integrate:'Integre continuamente para reduzir risco acumulado.'};
    return {goal:g[st.stage], next:'Use o botão de ação à direita.', why:'XP não permite considerar uma funcionalidade pronta sem teste (TEST FIRST).'};
  },
  isComplete: function(st){ return st.cycleCount >= st.required; },
  events: [
    {id:'critical-bug', once:true, cond:function(st){ return st.cycleCount>=3 && st.techDebt>45 && !st.bugFired; },
     title:'EVENTO: BUG CRÍTICO DETECTADO',
     text:'Um bug crítico apareceu em produção. Como o time pratica TDD, a suíte de testes automatizados já cobre boa parte do sistema — o bug foi isolado rapidamente e a correção veio com um novo teste que previne regressão futura.',
     effect:function(st){ st.bugFired=true; addScore({reliability:6,quality:4}); }}
  ],
  professor: {
    what:'XP (Extreme Programming) é um conjunto de práticas técnicas: TDD (Test-Driven Development), Pair Programming, Refactoring e Integração Contínua.',
    why:'Em 1996, Kent Beck criou o XP percebendo que Scrum organiza o processo, mas não garante, por si só, que o código continue seguro de mudar. XP ataca esse problema na raiz: a engenharia.',
    how:'Toda história passa por RED (teste que falha) → GREEN (código mínimo que passa) → REFACTOR (opcional, melhora o design). Pular o teste não é permitido — essa é a regra "Test First".',
    history:'O ciclo RED-GREEN-REFACTOR se tornou um dos rituais mais influentes da engenharia de software moderna, muito além do XP em si.'
  },
  transition: {
    worked:'A disciplina técnica (testes, refatoração, integração contínua) tornou seguro mudar o código com frequência, sem medo de quebrar tudo.',
    broke:'XP é extremamente forte em qualidade técnica, mas diz pouco sobre como decidir O QUE construir e para quem — ele assume que já sabemos o valor de negócio certo.',
    problem:'Times técnicos excelentes ainda entregavam funcionalidades que o cliente não priorizava, porque faltava um conjunto de valores compartilhado sobre pessoas, colaboração e resposta à mudança.',
    need:'Uma mudança de valores e princípios que unifique como equipes ágeis decidem prioridades, não apenas como escrevem código.',
    response:'O Manifesto Ágil (2001) declara publicamente 4 valores: Indivíduos e Interações, Software Funcionando, Colaboração com o Cliente e Resposta à Mudança — acima de processos, documentação, contratos e planos.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: XP (1996)', text:'Scrum organiza o ritmo, mas não garante qualidade técnica. Nasce o Extreme Programming, focado inteiramente em práticas de engenharia.'},
    {title:'TEST FIRST', text:'Nenhuma funcionalidade pode ser considerada pronta sem teste. O ciclo é sempre RED (teste falha) → GREEN (código mínimo) → REFACTOR (melhora o design).'},
    {title:'SEU OBJETIVO', text:'Complete 5 histórias de usuário seguindo o ciclo RED → GREEN → REFACTOR → INTEGRATE. Programação em par melhora a qualidade; pular refatoração aumenta a dívida técnica.'}
  ]
};

function xpTogglePair(){ var st=currentState(); st.paired=!st.paired; sfx('click'); renderAll(); }
function xpAdvance(){
  var st = currentState();
  st.budget = Math.max(0, st.budget-250);
  if (st.budget<=0){ st.budget += 2000; addScore({cost:-5}); }
  if (st.stage==='pairing'){ st.stage='red'; }
  else if (st.stage==='red'){ st.coverage = Math.min(100, st.coverage+8); st.stage='green'; }
  else if (st.stage==='green'){
    st.coverage = Math.min(100, st.coverage + (st.paired?12:8));
    st.ciRisk += 6;
    st.stage='refactor-choice';
  }
  st.turn++;
  sfx('click');
  afterAction();
}
function xpRefactor(doIt){
  var st = currentState();
  if (doIt){ st.techDebt = Math.max(0, st.techDebt-10); addScore({quality:2}); }
  else { st.techDebt = Math.min(100, st.techDebt+6); }
  st.stage='integrate';
  sfx('click');
  afterAction();
}
function xpIntegrate(){
  var st = currentState();
  st.ciRisk = Math.max(0, st.ciRisk-20);
  st.cycleCount++;
  addScore({value:4, quality: st.paired?3:1, reliability:2});
  st.storyIndex++;
  st.current = XP_STORY_POOL[st.storyIndex % XP_STORY_POOL.length] + (st.storyIndex>=XP_STORY_POOL.length ? ' II' : '');
  st.stage='pairing';
  sfx('success');
  afterAction();
}
function xpWhyTestFirst(){
  explainConcept('TEST FIRST (TDD)',
    'Uma prática em que o teste automatizado é escrito ANTES do código de produção.',
    'Escrever o teste primeiro força você a pensar no comportamento esperado antes da implementação, e garante que toda funcionalidade tenha uma rede de segurança contra regressões.',
    'Cada história passa por RED (o teste falha, porque o código ainda não existe) → GREEN (você escreve o mínimo de código para passar) → REFACTOR (você melhora o design com segurança, pois os testes protegem você).',
    'Kent Beck formalizou o TDD como parte do Extreme Programming em 1996 e mais tarde o descreveu em detalhe em seu livro "Test-Driven Development: By Example" (2002).');
}
window.xpTogglePair=xpTogglePair; window.xpAdvance=xpAdvance; window.xpRefactor=xpRefactor; window.xpIntegrate=xpIntegrate; window.xpWhyTestFirst=xpWhyTestFirst;
})();

/* ===================== MODULE: AGILE (2001) ===================== */
(function(){
var AG_DILEMMAS = [
  {text:'Documentar o sistema por 3 turnos ou entregar um incremento funcionando agora?', a:{label:'DOCUMENTAR 3 TURNOS', dim:'software', delta:-12}, b:{label:'ENTREGAR AGORA', dim:'software', delta:14}},
  {text:'Seguir rigidamente o contrato assinado ou ajustar o escopo pedido pelo cliente esta semana?', a:{label:'SEGUIR CONTRATO', dim:'collaboration', delta:-12}, b:{label:'AJUSTAR COM O CLIENTE', dim:'collaboration', delta:14}},
  {text:'Manter o plano trimestral como está ou responder agora a uma mudança de mercado?', a:{label:'MANTER O PLANO', dim:'response', delta:-14}, b:{label:'RESPONDER À MUDANÇA', dim:'response', delta:14}},
  {text:'Impor um processo padronizado idêntico para todos os times ou confiar na interação direta entre as pessoas?', a:{label:'PADRONIZAR PROCESSO', dim:'individuals', delta:-12}, b:{label:'CONFIAR NAS PESSOAS', dim:'individuals', delta:14}},
  {text:'Priorizar a quantidade de funcionalidades entregues ou garantir que o software realmente funciona bem?', a:{label:'MAIS FUNCIONALIDADES', dim:'software', delta:-10}, b:{label:'GARANTIR QUE FUNCIONA', dim:'software', delta:12}},
  {text:'Formalizar tudo por contrato ou manter colaboração contínua e informal com o cliente?', a:{label:'FORMALIZAR TUDO', dim:'collaboration', delta:-10}, b:{label:'COLABORAÇÃO CONTÍNUA', dim:'collaboration', delta:12}}
];
ERA_MODULES.agile = {
  panelTitle: 'FACILITADOR ÁGIL',
  initState: function(){
    return {dilemmaIndex:0, log:[], values:{individuals:50,software:50,collaboration:50,response:50}, turn:1};
  },
  hud: function(st){
    return [
      {icon:'🧑‍🤝‍🧑', label:'INDIVIDUALS', value:st.values.individuals, cls:''},
      {icon:'📦', label:'WORKING SW', value:st.values.software, cls:''},
      {icon:'🤝', label:'COLLABORATION', value:st.values.collaboration, cls:''},
      {icon:'🌊', label:'RESPONSE', value:st.values.response, cls:''}
    ];
  },
  board: function(st){
    var q = st.values;
    var html = '<div class="agile-grid">' +
      '<div class="agile-quad"><div class="label">INDIVIDUALS &amp; INTERACTIONS<br><span style="font-weight:normal;">over processes and tools</span></div><div class="value-meter"><div class="value-meter-fill" style="width:'+q.individuals+'%;"></div></div></div>' +
      '<div class="agile-quad"><div class="label">WORKING SOFTWARE<br><span style="font-weight:normal;">over comprehensive documentation</span></div><div class="value-meter"><div class="value-meter-fill" style="width:'+q.software+'%;"></div></div></div>' +
      '<div class="agile-quad"><div class="label">CUSTOMER COLLABORATION<br><span style="font-weight:normal;">over contract negotiation</span></div><div class="value-meter"><div class="value-meter-fill" style="width:'+q.collaboration+'%;"></div></div></div>' +
      '<div class="agile-quad"><div class="label">RESPONDING TO CHANGE<br><span style="font-weight:normal;">over following a plan</span></div><div class="value-meter"><div class="value-meter-fill" style="width:'+q.response+'%;"></div></div></div>' +
    '</div>';
    if (st.dilemmaIndex < AG_DILEMMAS.length){
      var d = AG_DILEMMAS[st.dilemmaIndex];
      html += '<div class="dilemma-card pixel-font" style="top:50%;left:50%;transform:translate(-50%,-50%);">' +
        '<div style="font-size:11px;margin-bottom:10px;color:#111;">'+d.text+'</div>' +
        '<button class="action-btn" onclick="agChoose(\'a\')">['+d.a.label+']</button>' +
        '<button class="action-btn primary" onclick="agChoose(\'b\')">['+d.b.label+']</button>' +
      '</div>';
    }
    return html;
  },
  centerPanel: function(st){
    var html = '<div class="panel-title pixel-font">HISTÓRICO DE DECISÕES</div><ul class="phase-list pixel-font">';
    if (st.log.length===0) html += '<li class="phase-item">Nenhuma decisão ainda.</li>';
    st.log.forEach(function(l){ html += '<li class="phase-item">'+l+'</li>'; });
    html += '</ul>';
    return html;
  },
  workerPanel: function(st){
    return '<div class="worker-portrait pixel-font">🧑‍💼</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">AGILE COACH</div>' +
      '<div>Dilema '+Math.min(st.dilemmaIndex+1,AG_DILEMMAS.length)+' / '+AG_DILEMMAS.length+'</div>' +
      '<button class="why-btn" onclick="agWhyValues()">POR QUÊ?</button>';
  },
  goal: function(st){
    return {goal:'Resolva o dilema atual escolhendo A ou B.', next:'Clique em uma das opções no card central.', why:'Agile não é um processo — é uma mudança de valores que aparece em cada decisão do dia a dia.'};
  },
  isComplete: function(st){ return st.dilemmaIndex >= AG_DILEMMAS.length; },
  events: [],
  professor: {
    what:'O Manifesto Ágil (2001) declara 4 valores: Indivíduos e Interações, Software Funcionando, Colaboração com o Cliente e Resposta à Mudança — cada um "sobre" (não "em vez de") o item da direita.',
    why:'Depois de Scrum e XP, ficou claro que várias abordagens diferentes compartilhavam os mesmos princípios subjacentes. 17 pessoas se reuniram em 2001 e escreveram esses valores.',
    how:'Em vez de um tabuleiro de trabalhadores, aqui você toma decisões (dilemas) que empurram cada um dos 4 medidores de valor para um lado ou para o outro.',
    history:'O documento original tem apenas 4 valores e 12 princípios — é deliberadamente curto, porque é sobre prioridade e mentalidade, não sobre regras.'
  },
  transition: {
    worked:'A equipe passou a tomar decisões diárias guiadas por valores compartilhados, não apenas por um processo fixo — isso deu clareza sobre o que priorizar sob pressão.',
    broke:'Valores e princípios ajudam a decidir O QUE priorizar, mas não dizem COMO eliminar desperdício sistemicamente no fluxo de trabalho entre as etapas.',
    problem:'Mesmo times alinhados em valores ainda acumulam gargalos: trabalho parado esperando revisão, retrabalho, funcionalidades que ninguém usa.',
    need:'Enxergar o desenvolvimento como um fluxo contínuo e eliminar sistematicamente qualquer coisa que não gera valor.',
    response:'O Lean Software Development (2003) traz a mentalidade de manufatura enxuta para o software: visualizar o fluxo, limitar trabalho em progresso e eliminar desperdício.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: AGILE (2001)', text:'Depois de Scrum e XP, ficou claro que várias abordagens compartilhavam os mesmos valores. Nasce o Manifesto Ágil — não é mais um processo, é uma mudança de prioridades.'},
    {title:'4 VALORES, NÃO REGRAS', text:'Cada decisão do dia a dia empurra sua equipe entre dois polos: Indivíduos vs. Processos, Software Funcionando vs. Documentação, Colaboração vs. Contrato, Responder à Mudança vs. Seguir um Plano.'},
    {title:'SEU OBJETIVO', text:'Resolva os 6 dilemas do dia a dia. Não existe resposta "certa" — observe como cada escolha desloca os medidores de valor.'}
  ]
};
var AG_LABELS = {individuals:'Individuals & Interactions', software:'Working Software', collaboration:'Customer Collaboration', response:'Responding to Change'};
function agChoose(which){
  var st = currentState();
  var d = AG_DILEMMAS[st.dilemmaIndex];
  var opt = d[which];
  st.values[opt.dim] = Math.max(0, Math.min(100, st.values[opt.dim] + opt.delta));
  st.log.push(opt.label + ' → ' + AG_LABELS[opt.dim]);
  st.dilemmaIndex++;
  sfx('click');
  if (st.dilemmaIndex >= AG_DILEMMAS.length){
    var avg = (st.values.individuals+st.values.software+st.values.collaboration+st.values.response)/4;
    addScore({adaptability: Math.round(avg/8), value: Math.round(avg/10)});
  }
  afterAction();
}
function agWhyValues(){
  explainConcept('OS 4 VALORES DO MANIFESTO ÁGIL',
    'Individuals & Interactions over processes and tools. Working software over comprehensive documentation. Customer collaboration over contract negotiation. Responding to change over following a plan.',
    'Porque, mesmo havendo valor nos itens da direita, os itens da esquerda importam mais quando aparece um conflito real entre eles.',
    'Cada dilema deste tabuleiro representa esse tipo de conflito real. Sua escolha desloca o medidor daquele valor.',
    'O Manifesto foi escrito em fevereiro de 2001 por 17 desenvolvedores, incluindo autores do Scrum e do XP, buscando uma linguagem comum entre suas abordagens.');
}
window.agChoose = agChoose; window.agWhyValues = agWhyValues;
})();

/* ===================== MODULE: LEAN (2003) ===================== */
(function(){
var LN_STAGES = ['idea','analysis','design','code','test','deploy','value'];
var LN_LABELS = {idea:'IDEA', analysis:'ANALYSIS', design:'DESIGN', code:'CODE', test:'TEST', deploy:'DEPLOY', value:'VALUE'};
var LN_WIP_LIMIT = {analysis:2, design:2, code:3, test:2, deploy:2};

ERA_MODULES.lean = {
  panelTitle: 'TIME DE FLUXO',
  initState: function(){
    var wip = {}; LN_STAGES.forEach(function(s){ wip[s]=[]; });
    return {wip:wip, workers:{idea:0,analysis:1,design:1,code:2,test:1,deploy:1,value:0}, pool:0,
            nextId:1, delivered:0, required:6, wasted:0, turn:1, leadTimeTotal:0};
  },
  hud: function(st){
    var avgLead = st.delivered ? Math.round(st.leadTimeTotal/st.delivered) : 0;
    var totalWip = LN_STAGES.slice(1,6).reduce(function(s,k){return s+st.wip[k].length;},0);
    return [
      {icon:'📥', label:'BACKLOG (IDEA)', value:st.wip.idea.length, cls:''},
      {icon:'🚧', label:'WIP TOTAL', value:totalWip, cls: totalWip>7?'alert':'good'},
      {icon:'⏱️', label:'LEAD TIME MEDIO', value:avgLead+' turnos', cls: avgLead>10?'alert':'good'},
      {icon:'✅', label:'VALOR ENTREGUE', value:st.delivered+'/'+st.required, cls:'good'}
    ];
  },
  board: function(st){
    var html = '<div style="display:flex;flex-direction:column;align-items:center;width:100%;height:100%;justify-content:flex-end;padding-bottom:8px;box-sizing:border-box;">';
    html += '<div class="lean-pipe">';
    LN_STAGES.forEach(function(s){
      var limit = LN_WIP_LIMIT[s];
      var count = st.wip[s].length;
      var congested = limit && count>limit;
      html += '<div class="lean-stage'+(congested?' congested':'')+'">' +
        '<div class="lean-stage-title pixel-font">'+LN_LABELS[s]+'</div>' +
        '<div class="lean-wip">'+(limit?('WIP: '+count+'/'+limit):('n='+count))+'</div>' +
        '<div class="lean-items">';
      for (var i=0;i<Math.min(count,8);i++) html += '<div class="lean-chip"></div>';
      if (count>8) html += '<div style="font-size:8px;">+'+(count-8)+'</div>';
      html += '</div>';
      if (s!=='idea' && s!=='value'){
        html += '<div style="margin-top:auto;font-size:8px;">👷 '+st.workers[s]+' <span class="why-btn" style="padding:0 3px;" onclick="lnWorker(\''+s+'\',-1)">-</span><span class="why-btn" style="padding:0 3px;" onclick="lnWorker(\''+s+'\',1)">+</span></div>';
      }
      html += '</div>';
    });
    html += '</div>';
    html += '<div style="margin-top:10px;color:#fff;font-size:10px;">Pool de engenheiros livres: '+st.pool+'</div>';
    if (st.wasted>0) html += '<div style="color:#ffb3b3;font-size:9px;margin-top:4px;">⚠ '+st.wasted+' item(ns) chegaram a DEPLOY mas foram desperdiçados (ninguém usa).</div>';
    html += '</div>';
    return html;
  },
  centerPanel: function(st){
    return '<div class="panel-title pixel-font">PRINCÍPIOS LEAN</div>' +
      '<ul class="phase-list pixel-font" style="font-size:9px;">' +
      '<li class="phase-item">Eliminar desperdício</li>' +
      '<li class="phase-item">Amplificar aprendizado</li>' +
      '<li class="phase-item">Decidir o mais tarde possível</li>' +
      '<li class="phase-item">Entregar o mais rápido possível</li>' +
      '<li class="phase-item">Empoderar o time</li>' +
      '<li class="phase-item">Construir integridade</li>' +
      '<li class="phase-item">Ver o todo (otimizar o sistema)</li>' +
      '</ul>';
  },
  workerPanel: function(st){
    return '<div class="worker-portrait pixel-font">🏭</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">FLOW MANAGER</div>' +
      '<button class="action-btn primary" onclick="lnAdvance()">[AVANÇAR FLUXO]</button>' +
      '<button class="action-btn" onclick="lnNewIdea()">[NOVA IDEIA]</button>' +
      '<button class="why-btn" onclick="lnWhyWip()">POR QUÊ?</button>';
  },
  goal: function(st){
    var bottleneck = LN_STAGES.slice(1,6).filter(function(s){return LN_WIP_LIMIT[s] && st.wip[s].length>LN_WIP_LIMIT[s];});
    if (bottleneck.length) return {goal:'Desafogar o gargalo em '+bottleneck[0].toUpperCase()+'.', next:'Mova um engenheiro do pool para lá com [+], depois [AVANÇAR FLUXO].', why:'Mais WIP do que a etapa aguenta aumenta o Lead Time — a lição central do Lean.'};
    return {goal:'Entregar '+st.required+' itens em VALUE mantendo o fluxo saudável.', next:'Clique [AVANÇAR FLUXO] repetidamente; adicione novas ideias quando o backlog esvaziar.', why:'Mais trabalho não significa mais valor — o que importa é o fluxo completo.'};
  },
  radar: function(st){
    var blips='';
    for (var i=0;i<st.delivered;i++) blips += '<div class="radar-blip" style="top:'+(15+(i*13)%75)+'%;left:'+(15+(i*27)%75)+'%;"></div>';
    return blips || '<div class="radar-blip" style="top:50%;left:50%;"></div>';
  },
  isComplete: function(st){ return st.delivered >= st.required; },
  events: [
    {id:'waste-feature', once:true, cond:function(st){ return st.delivered>=3 && st.wasted===0; },
     title:'EVENTO: DESPERDÍCIO DETECTADO',
     text:'Uma das funcionalidades que chegou até DEPLOY foi analisada nas métricas de uso: praticamente ninguém a utiliza. Ela consumiu tempo de Analysis, Design, Code e Test — e não gerou valor real. Isso é desperdício clássico no pensamento Lean.',
     effect:function(st){ st.wasted++; addScore({value:-3,cost:-4}); }}
  ],
  professor: {
    what:'Lean Software Development trata o desenvolvimento como um fluxo (pipeline) do qual se deve eliminar desperdício e limitar o trabalho em progresso (WIP).',
    why:'Em 2003, Mary e Tom Poppendieck adaptaram os princípios do Sistema Toyota de Produção para software, após décadas de sucesso da manufatura enxuta japonesa.',
    how:'Cada etapa tem um limite de WIP. Se você empilhar mais itens do que a etapa aguenta, ela fica "congestionada" (borda vermelha) e o Lead Time médio sobe. Realoque engenheiros para o gargalo.',
    history:'O termo "desperdício" (muda, em japonês) vem diretamente do Toyota Production System — trabalho parado, retrabalho, excesso de funcionalidades e handoffs são todos formas de desperdício.'
  },
  transition: {
    worked:'O time aprendeu a visualizar o fluxo inteiro e a parar de empurrar mais trabalho do que o sistema aguenta — o Lead Time caiu e o desperdício ficou visível.',
    broke:'Otimizar o fluxo de trabalho humano é poderoso, mas grande parte do atraso real agora vem de processos manuais de build, teste e implantação — coisas que pessoas fazem repetidamente e que poderiam ser automatizadas.',
    problem:'Builds manuais, deploys manuais e falta de monitoramento em produção continuam sendo gargalos e fontes de incidentes, mesmo com um fluxo de trabalho humano bem desenhado.',
    need:'Automatizar a esteira inteira — do commit à produção — e tratar operação e desenvolvimento como uma responsabilidade compartilhada e contínua.',
    response:'DevOps (2009) conecta Dev e Ops em um pipeline contínuo com CI/CD, Infrastructure as Code, monitoramento e resposta a incidentes.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: LEAN (2003)', text:'Mesmo com bons valores ágeis, o trabalho ainda se acumula em gargalos. O Lean Software Development enxerga o processo inteiro como um fluxo (pipeline) a ser otimizado.'},
    {title:'LIMITE DE WIP', text:'Cada etapa (Analysis, Design, Code, Test, Deploy) tem um limite de itens simultâneos. Estourar esse limite não acelera nada — só aumenta o Lead Time.'},
    {title:'SEU OBJETIVO', text:'Clique [AVANÇAR FLUXO] para mover itens adiante. Se um estágio ficar vermelho (congestionado), realoque um engenheiro do pool para lá com o botão [+].'}
  ]
};

function lnWorker(stage, delta){
  var st = currentState();
  if (delta>0){
    if (st.pool<=0) return;
    st.pool--; st.workers[stage]++;
  } else {
    if (st.workers[stage]<=0) return;
    st.workers[stage]--; st.pool++;
  }
  sfx('click');
  renderAll();
}
function lnNewIdea(){
  var st = currentState();
  if (st.wip.idea.length>=8) return;
  st.wip.idea.push(st.nextId++);
  sfx('click');
  renderAll();
}
function lnAdvance(){
  var st = currentState();
  if (st.wip.idea.length<3) st.wip.idea.push(st.nextId++);
  for (var i=LN_STAGES.length-2;i>=0;i--){
    var stage = LN_STAGES[i];
    var next = LN_STAGES[i+1];
    var capacity = stage==='idea' ? 2 : (st.workers[stage]||0);
    var room = (next==='value') ? Infinity : (LN_WIP_LIMIT[next] - st.wip[next].length);
    var moveCount = Math.max(0, Math.min(capacity, st.wip[stage].length, room));
    for (var m=0;m<moveCount;m++){
      var item = st.wip[stage].shift();
      st.wip[next].push(item);
      if (next==='value'){
        st.delivered++;
        st.leadTimeTotal += st.turn;
      }
    }
  }
  st.turn++;
  sfx('click');
  afterAction();
}
function lnWhyWip(){
  explainConcept('LIMITE DE WORK IN PROGRESS (WIP)',
    'Um teto para quantos itens podem estar simultaneamente "em andamento" em uma etapa do fluxo.',
    'Sem limite de WIP, todo mundo tenta começar coisas novas em vez de terminar o que já começou — isso aumenta o Lead Time de tudo, mesmo que pareça que "todo mundo está ocupado".',
    'Se uma etapa recebe mais itens do que seu limite, ela fica congestionada (vermelha) e trava o fluxo adiante. Realocar pessoas para o gargalo é a forma de destravar.',
    'A Lei de Little (da teoria de filas) mostra matematicamente que Lead Time = WIP / Taxa de conclusão — por isso reduzir WIP é uma das alavancas mais poderosas do Lean.');
}
window.lnWorker=lnWorker; window.lnNewIdea=lnNewIdea; window.lnAdvance=lnAdvance; window.lnWhyWip=lnWhyWip;
})();

/* ===================== MODULE: DEVOPS (2009) ===================== */
(function(){
var DV_STAGES = ['plan','code','build','test','release','deploy','operate','monitor','feedback'];
var DV_ICON = {plan:'📝',code:'💻',build:'🛠️',test:'🧪',release:'🚀',deploy:'📦',operate:'⚙️',monitor:'👁️',feedback:'🔁'};
var DV_ARMABLE = {plan:1,code:1,build:1,test:1,release:1,deploy:1,operate:1,monitor:1,feedback:0};
var DV_INCIDENTS = [
  {title:'PRODUCTION INCIDENT', text:'Um serviço crítico caiu em produção sem aviso.'},
  {title:'PERFORMANCE DEGRADATION', text:'O tempo de resposta da aplicação disparou sob carga real.'},
  {title:'FAILED DEPLOYMENT', text:'O último deploy quebrou uma funcionalidade essencial.'},
  {title:'SECURITY VULNERABILITY', text:'Uma vulnerabilidade de segurança foi identificada em produção.'}
];

ERA_MODULES.devops = {
  panelTitle: 'ENGENHARIA DE PLATAFORMA',
  initState: function(){
    var automation = {}; DV_STAGES.forEach(function(s){ automation[s]=0; });
    return {cycle:1, maxCycles:4, automation:automation, reliability:88, deployFreq:0, incidents:0, budget:10000, turn:1};
  },
  hud: function(st){
    return [
      {icon:'📶', label:'RELIABILITY', value:st.reliability+'%', cls: st.reliability>80?'good':(st.reliability>50?'ok':'alert')},
      {icon:'🚀', label:'DEPLOY FREQ', value:st.deployFreq, cls:'good'},
      {icon:'🚨', label:'INCIDENTES', value:st.incidents, cls: st.incidents>2?'alert':'ok'},
      {icon:'💲', label:'ORÇAMENTO', value:'$'+st.budget, cls: st.budget<1000?'alert':'good'}
    ];
  },
  board: function(st){
    var W=620, H=340, cx=310, cy=170, rx=225, ry=95;
    var html = '<div class="devops-wrap" style="width:'+W+'px;height:'+H+'px;margin:72px auto 0 auto;">';
    html += '<div class="spiral-center pixel-font" style="width:120px;height:120px;top:'+cy+'px;left:'+cx+'px;">CICLO<br>'+st.cycle+'/'+st.maxCycles+'<br><span style="font-size:8px;">RELIABILITY '+st.reliability+'%</span></div>';
    DV_STAGES.forEach(function(s,i){
      var ang = (i/DV_STAGES.length) * 2*Math.PI - Math.PI/2;
      var x = cx + rx*Math.cos(ang) - 55;
      var y = cy + ry*Math.sin(ang) - 39;
      var armed = st.automation[s];
      var armable = DV_ARMABLE[s];
      html += '<div class="devops-node'+(armed?' armed':'')+'" style="top:'+y+'px;left:'+x+'px;" '+(armable?('onclick="dvArm(\''+s+'\')"'):'')+'>' +
        '<div style="font-size:16px;">'+DV_ICON[s]+'</div>' +
        '<div class="pixel-font" style="font-size:7px;">'+s.toUpperCase()+'</div>' +
        (armable ? ('<div style="font-size:7px;">'+(armed?'AUTOMATIZADO':'MANUAL')+'</div>') : '<div style="font-size:7px;">LOOP ↺</div>') +
      '</div>';
    });
    html += '</div>';
    return html;
  },
  centerPanel: function(st){
    var armed = DV_STAGES.filter(function(s){ return DV_ARMABLE[s] && st.automation[s]; }).length;
    var total = DV_STAGES.filter(function(s){ return DV_ARMABLE[s]; }).length;
    return '<div class="panel-title pixel-font">PIPELINE CI/CD</div>' +
      '<div style="font-size:10px;padding:6px;">Estágios automatizados: '+armed+'/'+total+'</div>' +
      '<div style="font-size:9px;padding:0 6px;">Clique nos nós do pipeline (tabuleiro) para automatizar cada etapa com CI/CD, IaC ou Observabilidade. Cada etapa automatizada reduz a chance e o impacto de incidentes.</div>';
  },
  workerPanel: function(st){
    return '<div class="worker-portrait pixel-font">⚙️</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">SRE / DEVOPS ENGINEER</div>' +
      '<button class="action-btn primary" onclick="dvRunCycle()">[EXECUTAR CICLO DE RELEASE]</button>' +
      '<button class="why-btn" onclick="dvWhyAutomation()">POR QUÊ?</button>';
  },
  goal: function(st){
    var toArm = DV_STAGES.filter(function(s){ return DV_ARMABLE[s] && !st.automation[s]; });
    if (toArm.length) return {goal:'Automatize mais etapas do pipeline.', next:'Clique no nó "'+toArm[0].toUpperCase()+'" no tabuleiro.', why:'Etapas manuais são a maior fonte de incidentes em produção.'};
    return {goal:'Execute ciclos de release até completar '+st.maxCycles+' ciclos.', next:'Clique em [EXECUTAR CICLO DE RELEASE].', why:'DevOps une desenvolvimento e operação em um fluxo contínuo.'};
  },
  isComplete: function(st){ return st.cycle > st.maxCycles; },
  events: [],
  professor: {
    what:'DevOps conecta Desenvolvimento e Operação em um pipeline contínuo: Plan → Code → Build → Test → Release → Deploy → Operate → Monitor → Feedback, que realimenta o Plan.',
    why:'Em 2009, a comunidade percebeu que entregar software rápido (Agile/Lean) não bastava se a operação em produção continuasse manual, lenta e desconectada do time de desenvolvimento.',
    how:'Cada nó do pipeline pode ser automatizado (CI, CD, Infrastructure as Code, Observabilidade). Quanto mais automatizado, menor a chance e o impacto de incidentes ao final de cada ciclo de release.',
    history:'O termo "DevOps" nasceu de conferências DevOpsDays a partir de 2009, unindo práticas de Agile, Lean e engenharia de confiabilidade (SRE) do Google.'
  },
  transition: {
    worked:'Automação de ponta a ponta reduziu drasticamente o tempo entre escrever código e ele rodar em produção, com observabilidade constante.',
    broke:'Mesmo com pipelines totalmente automatizados, humanos ainda são o gargalo em tarefas repetitivas de análise, geração de código e triagem — e a demanda por software continua crescendo mais rápido que a capacidade dos times.',
    problem:'Automação de infraestrutura resolveu "como entregar", mas não "como gerar e verificar trabalho intelectual" em escala — planejar, codificar, testar e revisar continuam sendo gargalos humanos.',
    need:'Um novo tipo de "trabalhador": sistemas de IA capazes de planejar, gerar código, testar e revisar, coordenados dentro de um fluxo confiável e observável.',
    response:'Na era Agentic Software (2020s+), agentes de IA especializados (Planner, Coder, Tester, Reviewer...) são orquestrados como uma equipe distribuída, sob supervisão humana.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: DEVOPS (2009)', text:'O Lean otimizou o fluxo de trabalho humano, mas builds, testes e deploys manuais continuavam lentos e arriscados. Nasce o DevOps: automação de ponta a ponta.'},
    {title:'PIPELINE CIRCULAR', text:'O pipeline nunca termina: Plan → Code → Build → Test → Release → Deploy → Operate → Monitor → Feedback, que realimenta o próximo Plan. Cada etapa pode ser automatizada.'},
    {title:'SEU OBJETIVO', text:'Automatize o máximo de etapas possível clicando nos nós do pipeline, depois execute ciclos de release. Etapas manuais aumentam a chance de incidentes em produção.'}
  ]
};

function dvArm(stage){
  var st = currentState();
  if (!st.automation[stage]){
    if (st.budget<600){ showText('ORÇAMENTO INSUFICIENTE','Automatizar esta etapa custa $600. Reforce o orçamento executando um ciclo primeiro.'); return; }
    st.budget -= 600;
    st.automation[stage] = 1;
    addScore({reliability:2,cost:-2});
  } else {
    st.automation[stage] = 0;
  }
  sfx('place');
  afterAction();
}
function dvRunCycle(){
  var st = currentState();
  var armedCount = DV_STAGES.filter(function(s){ return DV_ARMABLE[s] && st.automation[s]; }).length;
  st.deployFreq++;
  st.budget += 900;
  st.turn++;
  var incidentChance = Math.max(5, 42 - armedCount*5);
  var roll = Math.random()*100;
  if (roll < incidentChance){
    st.incidents++;
    var inc = DV_INCIDENTS[Math.floor(Math.random()*DV_INCIDENTS.length)];
    var mitigated = st.automation.deploy && st.automation.monitor;
    var penalty = mitigated ? 6 : 20;
    st.reliability = Math.max(10, st.reliability - penalty);
    var text = inc.text + (mitigated ?
      ' Como DEPLOY e MONITOR estão automatizados, o sistema detectou o problema e executou um ROLLBACK automático — o impacto foi contido rapidamente.' :
      ' Sem automação de deploy e monitoramento suficiente, a equipe precisou diagnosticar e reverter manualmente, e o impacto foi maior.');
    st.cycle++;
    afterActionWithEvent(inc.title, text, function(){
      addScore({reliability: mitigated?2:-6, risk: mitigated?2:8});
    });
    return;
  } else {
    st.reliability = Math.min(100, st.reliability+3);
    addScore({reliability:3,speed:2});
  }
  st.cycle++;
  sfx('deploy');
  afterAction();
}
function afterActionWithEvent(title, text, effect){
  sfx('warning');
  showModal(title, '<p>'+text+'</p>', 'CONTINUAR', function(){
    if (effect) effect();
    renderAll();
    checkCompletion();
  });
}
function dvWhyAutomation(){
  explainConcept('AUTOMAÇÃO DE PIPELINE (CI/CD)',
    'CI (Continuous Integration) integra código com frequência e testa automaticamente. CD (Continuous Deployment/Delivery) automatiza a entrega até produção.',
    'Etapas manuais são lentas e sujeitas a erro humano. Quanto mais etapas do pipeline forem automatizadas, menor a chance de um deploy quebrado ou de um incidente não detectado.',
    'Cada nó automatizado deste tabuleiro reduz a chance de incidente no próximo ciclo de release e, se um incidente ainda assim ocorrer, permite rollback automático.',
    'A prática de Integração Contínua já existia no XP (1996); o DevOps (2009) a estendeu até a operação em produção, unindo Dev e Ops em um único fluxo de responsabilidade.');
}
window.dvArm=dvArm; window.dvRunCycle=dvRunCycle; window.dvWhyAutomation=dvWhyAutomation;
})();

/* ===================== MODULE: AGENTIC (2020s+) ===================== */
(function(){
var AN_W = 1000, AN_H = 355;
var AN_NODES = {
  user:        {icon:'🧑', label:'USER', top:.20, left:.02, rel:1},
  planner:     {icon:'🗺️', label:'PLANNER AGENT', top:.20, left:.40, rel:0.88},
  research:    {icon:'🔎', label:'RESEARCH AGENT', top:.20, left:.68, rel:0.9},
  human:       {icon:'🧑‍💼', label:'HUMAN', top:.20, left:.90, rel:0.99, guard:1},
  coder:       {icon:'💻', label:'CODER AGENT', top:.44, left:.02, rel:0.62},
  orchestrator:{icon:'🕸️', label:'ORCHESTRATOR', top:.44, left:.40, rel:0.97},
  tester:      {icon:'🧪', label:'TEST AGENT', top:.44, left:.90, rel:0.9, guard:1},
  reviewer:    {icon:'🕵️', label:'REVIEW AGENT', top:.66, left:.02, rel:0.92, guard:1},
  tool:        {icon:'🔧', label:'TOOL AGENT', top:.66, left:.40, rel:0.9},
  observer:    {icon:'📡', label:'OBSERVER', top:.66, left:.90, rel:0.95, guard:1},
  deploy:      {icon:'🚀', label:'DEPLOY', top:.84, left:.44, rel:1}
};
var AN_IDS = Object.keys(AN_NODES);

function an_bfsPath(connections, from, to){
  var adj = {};
  connections.forEach(function(e){ (adj[e[0]]=adj[e[0]]||[]).push(e[1]); });
  var queue = [[from]]; var visited = {}; visited[from]=1;
  while (queue.length){
    var path = queue.shift();
    var last = path[path.length-1];
    if (last===to) return path;
    (adj[last]||[]).forEach(function(n){
      if (!visited[n]){ visited[n]=1; queue.push(path.concat([n])); }
    });
  }
  return null;
}

ERA_MODULES.agentic = {
  panelTitle: 'MÓDULOS DE AGENTES',
  initState: function(){
    return {connections:[], selected:null, tasksRun:0, requiredTasks:4, successCount:0, containedCount:0, chainFailCount:0,
            tokenCost:0, latency:0, traceQuality:35, modelReliability:70, budget:11000, turn:1, lastLog:[]};
  },
  hud: function(st){
    return [
      {icon:'🪙', label:'TOKEN COST', value:st.tokenCost, cls: st.tokenCost>500?'alert':'good'},
      {icon:'⚡', label:'LATENCY', value:st.latency+'ms', cls: st.latency>2000?'alert':'good'},
      {icon:'📊', label:'TRACE QUALITY', value:st.traceQuality+'%', cls: st.traceQuality>60?'good':'alert'},
      {icon:'🎯', label:'MODEL RELIABILITY', value:st.modelReliability+'%', cls: st.modelReliability>70?'good':'ok'}
    ];
  },
  board: function(st){
    var html = '<div class="agent-graph" style="width:'+AN_W+'px;height:'+AN_H+'px;margin:0 auto;">';
    html += '<svg width="'+AN_W+'" height="'+AN_H+'" style="position:absolute;top:0;left:0;pointer-events:none;">';
    st.connections.forEach(function(e){
      var a = AN_NODES[e[0]], b = AN_NODES[e[1]];
      var x1=a.left*AN_W+32, y1=a.top*AN_H+32, x2=b.left*AN_W+32, y2=b.top*AN_H+32;
      html += '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#00e5c8" stroke-width="2" opacity="0.75"/>';
    });
    html += '</svg>';
    AN_IDS.forEach(function(id){
      var n = AN_NODES[id];
      var cls = 'agent-node' + (st.selected===id?' selected':'') + (n.guard?' inchain':'');
      html += '<div class="'+cls+'" style="top:'+(n.top*AN_H)+'px;left:'+(n.left*AN_W)+'px;" onclick="anSelectNode(\''+id+'\')">' +
        '<div class="n-icon">'+n.icon+'</div><div>'+n.label+'</div>' +
      '</div>';
    });
    html += '</div>';
    return html;
  },
  centerPanel: function(st){
    var html = '<div class="panel-title pixel-font">ORQUESTRAÇÃO CONSTRUÍDA</div>';
    if (st.connections.length===0){ html += '<div style="font-size:9px;padding:6px;">Nenhuma conexão ainda. Clique em USER e depois em outro agente para criar uma conexão.</div>'; }
    else {
      html += '<ul class="phase-list pixel-font" style="font-size:9px;">';
      st.connections.forEach(function(e){ html += '<li class="phase-item">'+AN_NODES[e[0]].label+' → '+AN_NODES[e[1]].label+'</li>'; });
      html += '</ul>';
    }
    return html;
  },
  workerPanel: function(st){
    var info = '';
    if (st.selected){
      var n = AN_NODES[st.selected];
      info = '<div style="font-size:9px;margin-bottom:6px;">'+n.label+'<br>[REL: '+Math.round(n.rel*100)+'%]'+(n.guard?' [GUARDRAIL]':'')+'</div>';
    }
    return '<div class="worker-portrait pixel-font">🧠</div>' +
      '<div class="pixel-font" style="text-align:center;color:var(--ui-yellow);margin-bottom:6px;">ORCHESTRATOR OPERATOR</div>' +
      info +
      '<button class="action-btn primary" onclick="anRunTask()">[EXECUTAR TAREFA]</button>' +
      '<button class="action-btn" onclick="anClear()">[LIMPAR CONEXÕES]</button>' +
      '<button class="why-btn" onclick="anWhyGuardrail()">POR QUÊ?</button>';
  },
  goal: function(st){
    var path = an_bfsPath(st.connections,'user','deploy');
    if (!path) return {goal:'Construa uma cadeia de USER até DEPLOY.', next:'Clique em USER, depois em ORCHESTRATOR, e continue até DEPLOY.', why:'Sem uma orquestração conectada, nenhuma tarefa pode ser executada.'};
    return {goal:'Execute tarefas pela orquestração ('+st.tasksRun+'/'+st.requiredTasks+').', next:'Clique em [EXECUTAR TAREFA] e observe o rastro (trace) de execução.', why:'Cada agente é probabilístico — falhas podem se propagar em cadeia sem contenção.'};
  },
  radar: function(st){
    var blips='';
    st.connections.forEach(function(e,i){ blips += '<div class="radar-blip" style="top:'+(15+(i*11)%75)+'%;left:'+(15+(i*19)%75)+'%;"></div>'; });
    return blips || '<div class="radar-blip" style="top:50%;left:50%;"></div>';
  },
  isComplete: function(st){ return st.tasksRun >= st.requiredTasks; },
  events: [
    {id:'chain-failure', once:true, cond:function(st){ return !!st._justChainFailed; },
     title:'EVENTO: FALHA EM CADEIA',
     text:'O CODER AGENT produziu código com um defeito sutil. Como nenhum agente de revisão (Reviewer, Tester, Observer ou Human) estava no caminho até DEPLOY, ninguém interceptou o problema — ele chegou direto à produção. Isto é uma falha em cadeia: AGENT A produz saída ruim → o próximo agente confia nela → o sistema falha no final.',
     effect:function(st){ st._justChainFailed=false; addScore({risk:10,reliability:-8}); }},
    {id:'contained-failure', once:true, cond:function(st){ return !!st._justContained; },
     title:'EVENTO: FALHA CONTIDA COM SUCESSO',
     text:'O CODER AGENT gerou código aparentemente correto, mas um agente de contenção no caminho (Tester, Reviewer, Observer ou Human) identificou um comportamento inesperado antes do deploy. A tarefa foi corrigida a tempo — esta é exatamente a razão pela qual evals e testes automatizados são críticos em sistemas agentic.',
     effect:function(st){ st._justContained=false; addScore({reliability:6,quality:4}); }}
  ],
  professor: {
    what:'Na era Agentic, o "trabalhador" deixa de ser uma pessoa e passa a ser um agente de IA especializado (Planner, Coder, Tester, Reviewer, Research, Tool, Observer), coordenado por um Orchestrator sob supervisão humana.',
    why:'A partir dos anos 2020, modelos de linguagem tornaram viável automatizar não só a entrega (DevOps) mas também tarefas cognitivas: planejar, codificar, testar e revisar.',
    how:'Você constrói a orquestração conectando agentes (clique em dois nós para ligar um ao outro) e depois executa tarefas. Cada agente tem uma confiabilidade probabilística — uma saída ruim pode se propagar até um agente de contenção (guardrail) interceptá-la.',
    history:'Diferente de todas as eras anteriores, aqui o fluxo INPUT → PROCESS → OUTPUT vira INPUT → AGENTE PROBABILÍSTICO → OUTPUT → AVALIAÇÃO → RETRY/CORREÇÃO/ESCALAÇÃO — a incerteza agora está dentro da própria execução, não apenas no planejamento.'
  },
  transition: {
    worked:'Orquestrar agentes especializados permitiu automatizar planejamento, codificação, testes e revisão em paralelo, com velocidade sem precedentes.',
    broke:'Mas cada agente é probabilístico — nenhuma saída é garantida. Sem contenção (evals, testes, revisão humana), falhas se propagam em cadeia até a produção.',
    problem:'A confiabilidade de qualquer orquestração agentic depende inteiramente de onde você coloca os pontos de verificação.',
    need:'Reaplicar tudo o que já foi aprendido: qualidade técnica (XP), observabilidade (DevOps) e eliminação de desperdício (Lean) — agora aplicados a agentes, não apenas a pessoas.',
    response:'Isso encerra a jornada: XP vira Evals + Testing, DevOps vira LLMOps/AgentOps, Lean vira otimização do fluxo de agentes, e tudo isso é orquestração.'
  },
  tutorial: [
    {title:'EVOLUÇÃO: AGENTIC SOFTWARE (2020s+)', text:'O escritório deixa de parecer uma fábrica e passa a ser um sistema distribuído. Seus "trabalhadores" agora são agentes de IA especializados.'},
    {title:'ORQUESTRAÇÃO', text:'Você não controla mais trabalhadores individuais — você controla as RELAÇÕES entre eles. Clique em USER e depois em outro agente para criar uma conexão dirigida. Construa um caminho até DEPLOY.'},
    {title:'FALHAS EM CADEIA', text:'Cada agente é probabilístico: pode falhar. Se ninguém no caminho for capaz de revisar (Reviewer, Tester, Observer, Human), uma saída ruim pode chegar direto à produção. Inclua agentes de contenção no seu caminho!'}
  ]
};

function anSelectNode(id){
  var st = currentState();
  if (!st.selected){ st.selected = id; sfx('click'); renderAll(); return; }
  if (st.selected===id){ st.selected=null; renderAll(); return; }
  var exists = st.connections.some(function(e){ return e[0]===st.selected && e[1]===id; });
  if (!exists) st.connections.push([st.selected, id]);
  st.selected = null;
  sfx('place');
  renderAll();
}
function anClear(){
  var st = currentState();
  st.connections = [];
  st.selected = null;
  renderAll();
}
function anRunTask(){
  var st = currentState();
  var path = an_bfsPath(st.connections, 'user', 'deploy');
  if (!path){ showText('SEM CAMINHO ATE DEPLOY','Construa uma cadeia conectada de USER até DEPLOY (passando pelo ORCHESTRATOR e por agentes de execução) antes de executar uma tarefa.'); return; }
  var corrupted = false;
  var log = [];
  var tokenAdd = 0, latAdd = 0, hadGuard = false;
  for (var i=1;i<path.length;i++){
    var id = path[i];
    var n = AN_NODES[id];
    if (id==='deploy'){ continue; }
    tokenAdd += 12; latAdd += 90;
    if (n.guard) hadGuard = true;
    if (corrupted){
      if (n.guard){
        var caught = Math.random() < n.rel;
        if (caught){ corrupted=false; log.push(n.label+': interceptou e corrigiu a saída ruim ✔'); }
        else { log.push(n.label+': não percebeu o problema e repassou adiante ✘'); }
      } else {
        log.push(n.label+': recebeu e repassou a saída ruim sem verificar ✘');
      }
    } else {
      var ok = Math.random() < n.rel;
      if (!ok){ corrupted = true; log.push(n.label+': produziu uma saída inesperada/incorreta ✘'); }
      else { log.push(n.label+': executou com sucesso ✔'); }
    }
  }
  st.tokenCost += tokenAdd;
  st.latency += latAdd;
  st.tasksRun++;
  var outcome;
  if (corrupted){
    outcome = 'SYSTEM FAILURE';
    st.chainFailCount++;
    st.traceQuality = Math.min(100, st.traceQuality+ (hadGuard?3:1));
    st.modelReliability = Math.max(10, st.modelReliability-6);
    st._justChainFailed = true;
    addScore({value:-4});
  } else if (hadGuard && log.some(function(l){ return l.indexOf('interceptou')>=0; })){
    outcome = 'ENTREGUE (falha contida por um guardrail)';
    st.successCount++; st.containedCount++;
    st.traceQuality = Math.min(100, st.traceQuality+8);
    st.modelReliability = Math.min(100, st.modelReliability+3);
    st._justContained = true;
    addScore({value:6,speed:2});
  } else {
    outcome = 'ENTREGUE COM SUCESSO';
    st.successCount++;
    st.traceQuality = Math.min(100, st.traceQuality+5);
    st.modelReliability = Math.min(100, st.modelReliability+2);
    addScore({value:6,speed:4,adaptability:2});
  }
  st.lastLog = log;
  sfx(corrupted?'warning':'success');
  var html = '<div style="font-size:11px;line-height:1.6;">' + log.map(function(l){ return '• '+l; }).join('<br>') + '</div>' +
    '<p style="margin-top:10px;font-weight:bold;">RESULTADO: '+outcome+'</p>';
  showModal('TRACE DE EXECUÇÃO — TAREFA '+st.tasksRun, html, 'CONTINUAR', function(){
    afterAction();
  });
}
function anWhyGuardrail(){
  explainConcept('AGENTE DE CONTENÇÃO (GUARDRAIL)',
    'Um agente cuja função é verificar, revisar ou aprovar a saída de outro agente antes que ela avance: Reviewer, Tester, Observer ou Human.',
    'Como cada agente de IA é probabilístico (pode "alucinar" ou errar), o sistema inteiro só é confiável se houver pontos de verificação no caminho até a produção.',
    'Quando uma saída ruim passa por um nó marcado como GUARDRAIL no seu caminho, há uma chance dele interceptar e corrigir o problema antes do DEPLOY.',
    'Esta é a mesma lógica dos testes automatizados do XP e do monitoramento do DevOps — agora aplicada a agentes de IA, não apenas a código escrito por humanos.');
}
window.anSelectNode=anSelectNode; window.anClear=anClear; window.anRunTask=anRunTask; window.anWhyGuardrail=anWhyGuardrail;
})();

/* ===================== INIT ===================== */
window.addEventListener('DOMContentLoaded', function(){
  loadEra(0);
});
