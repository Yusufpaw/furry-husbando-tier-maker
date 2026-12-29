// Furry Tier Maker v0.4.0
// Smarter session-first Preference Game: 9→7→5→3→2 ladder, soft early
// "me inclino" choices, audit/recheck of contradictions and uncertain neighbours,

const FT040_ENGINE='session-order-v2';
const FT040_EVIDENCE_WEIGHTS={slight:.45,normal:1,strong:1.8,extreme:2.8,tie:0};
const ft040BaseEnsureSessionState=ft039EnsureSessionState;
const ft040BaseChoosePair=ft030ChoosePair;
const ft040BaseRenderGame=ft030RenderGame;
const ft040BaseAnswer=ft030Answer;
const ft040BaseUndo=ft030Undo;
const ft040BaseApplyOrderDecision=ft039ApplyOrderDecision;

let ft040TierObserver=null;

function ft040Clone(value){try{return structuredClone(value);}catch(_){return JSON.parse(JSON.stringify(value));}}
function ft040Now(){return new Date().toISOString();}
function ft040SafeInt(v,fallback=0){v=Number(v);return Number.isFinite(v)?Math.round(v):fallback;}

// ---------------------------------------------------------------------------
// Session state + five visible decision stages.
// Internally the legacy matchmaking phases stay compatible with v0.3.9:
// the first two visible stages both map to the broad "seven" phase.
// ---------------------------------------------------------------------------
function ft040DecisionLevel(session){
  const target=Math.max(5,ft040SafeInt(session?.targetDecisions,5));
  const d=Math.max(0,ft040SafeInt(session?.decisions,0));
  // Use integer cut points so even short Express sessions reach every stage.
  const c1=Math.max(1,Math.round(target*.20));
  const c2=Math.max(c1+1,Math.round(target*.40));
  const c3=Math.max(c2+1,Math.round(target*.62));
  const c4=Math.max(c3+1,Math.round(target*.82));
  if(d<c1)return 'nine';
  if(d<c2)return 'seven';
  if(d<c3)return 'five';
  if(d<c4)return 'three';
  return 'binary';
}

ft030PhaseFor=function(session){
  const level=ft040DecisionLevel(session);
  if(level==='nine'||level==='seven')return 'seven';
  return level;
};

ft030PhaseLabel=function(phaseOrLevel){
  const level=['nine','seven','five','three','binary'].includes(phaseOrLevel)?phaseOrLevel:null;
  if(level==='nine')return 'Exploración amplia';
  if(level==='seven')return 'Calibración amplia';
  if(level==='five')return 'Calibración';
  if(level==='three')return 'Confirmación fina';
  if(level==='binary')return 'Decisión final';
  return phaseOrLevel==='seven'?'Calibración amplia':phaseOrLevel==='five'?'Calibración':phaseOrLevel==='three'?'Confirmación fina':'Decisión final';
};

function ft040EnsureSessionState(session){
  if(!session)return null;
  ft040BaseEnsureSessionState(session);
  if(session.ft040Engine!==FT040_ENGINE){
    session.ft040Engine=FT040_ENGINE;
    session.pairEvidence ||= {};
    session.auditQueue ||= [];
    session.initialLocalOrder ||= [...(session.localOrder||[])];
    session.maxMovement ||= {};
    session.ft040StartedAt ||= ft040Now();
  }
  session.pairEvidence ||= {};
  session.auditQueue ||= [];
  session.initialLocalOrder ||= [...(session.localOrder||[])];
  session.maxMovement ||= {};
  return session;
}

function ft040EvidenceKey(a,b){return ft030PairKey(a,b);}
function ft040PairEvidence(session,a,b){
  session.pairEvidence ||= {};
  const key=ft040EvidenceKey(a,b);
  const e=session.pairEvidence[key] ||= {count:0,ties:0,wins:{},strengths:{},lastDecision:-1,lastWinner:null,ids:[a,b]};
  if(!Array.isArray(e.ids))e.ids=[a,b];
  return e;
}
function ft040EvidenceStrength(choice){
  if(choice==='extreme-a'||choice==='extreme-b')return 'extreme';
  if(choice==='strong-a'||choice==='strong-b')return 'strong';
  if(choice==='a'||choice==='b')return 'normal';
  if(choice==='slight-a'||choice==='slight-b')return 'slight';
  return 'tie';
}
function ft040RecordEvidence(session,a,b,choice){
  const data=ft039ChoiceData(choice,a,b),e=ft040PairEvidence(session,a,b),strength=ft040EvidenceStrength(choice);
  e.count=(Number(e.count)||0)+1;e.lastDecision=Number(session.decisions)||0;e.strengths[strength]=(Number(e.strengths[strength])||0)+1;
  if(!data||strength==='tie'||!data.winner){e.ties=(Number(e.ties)||0)+1;e.lastWinner=null;return e;}
  const weight=FT040_EVIDENCE_WEIGHTS[strength]||1;
  e.wins[data.winner]=(Number(e.wins[data.winner])||0)+weight;e.lastWinner=data.winner;
  return e;
}
function ft040EvidenceMetrics(session,a,b){
  const e=session?.pairEvidence?.[ft040EvidenceKey(a,b)];
  if(!e)return {count:0,contradiction:false,certainty:0,ties:0};
  const wa=Number(e.wins?.[a]||0),wb=Number(e.wins?.[b]||0),ties=Number(e.ties||0),total=wa+wb+ties*.35;
  return {count:Number(e.count)||0,contradiction:wa>0&&wb>0,certainty:total?Math.abs(wa-wb)/total:0,ties,wa,wb};
}

function ft040QueueAuditPair(session,a,b,dueIn=3,reason='review',priority=1){
  if(!a||!b||a===b||!session?.candidateIds?.includes(a)||!session?.candidateIds?.includes(b))return;
  session.auditQueue ||= [];
  const key=ft040EvidenceKey(a,b),dueAt=(Number(session.decisions)||0)+Math.max(1,dueIn);
  const existing=session.auditQueue.find(x=>x?.key===key);
  if(existing){existing.dueAt=Math.min(existing.dueAt,dueAt);existing.priority=Math.max(Number(existing.priority)||0,priority);existing.reason=reason;return;}
  session.auditQueue.push({key,a,b,dueAt,priority,reason,createdAtDecision:Number(session.decisions)||0});
  session.auditQueue.sort((x,y)=>(x.dueAt-y.dueAt)||((y.priority||0)-(x.priority||0)));
  if(session.auditQueue.length>36)session.auditQueue.splice(36);
}

function ft040SameLocalGroup(session,a,b){
  if(session.allowTierChanges||['validate','boundary'].includes(session.gameMode))return true;
  const map=ft030CandidateTierMap(session);return map.get(a)===map.get(b);
}

function ft040DueAuditPair(session){
  const q=session.auditQueue||[],now=Number(session.decisions)||0,ranked=session.localOrder||[];
  for(let i=0;i<q.length;i++){
    const x=q[i];
    if(!x?.a||!x?.b||!session.candidateIds.includes(x.a)||!session.candidateIds.includes(x.b)){q.splice(i--,1);continue;}
    if(Number(x.dueAt)>now)continue;
    const ia=ranked.indexOf(x.a),ib=ranked.indexOf(x.b);if(ia<0||ib<0||!ft040SameLocalGroup(session,x.a,x.b)){q.splice(i--,1);continue;}
    const level=ft040DecisionLevel(session),gap=Math.abs(ia-ib);
    // Final binary decisions are reserved for immediate neighbours.
    if(level==='binary'&&gap>1){q.splice(i--,1);continue;}
    q.splice(i,1);return [x.a,x.b];
  }
  return null;
}

function ft040InitialIndex(session,id){return (session.initialLocalOrder||[]).indexOf(id);}
function ft040CurrentIndex(session,id){return (session.localOrder||[]).indexOf(id);}
function ft040Movement(session,id){const a=ft040InitialIndex(session,id),b=ft040CurrentIndex(session,id);return a<0||b<0?0:Math.abs(a-b);}

function ft040CharacterContradictions(session,id){
  let n=0;
  for(const [key,e] of Object.entries(session.pairEvidence||{})){
    if(!Array.isArray(e.ids)||!e.ids.some(x=>String(x)===String(id)))continue;
    const winners=Object.values(e.wins||{}).filter(v=>Number(v)>0).length;if(winners>1)n++;
  }
  return n;
}

function ft040NeedsReview(session,id){
  if(!session||!id)return false;
  const n=Math.max(1,session.candidateIds?.length||1),seen=Number(session.sessionCounts?.[id]||0),move=Math.max(ft040Movement(session,id),Number(session.maxMovement?.[id]||0));
  return ft040CharacterContradictions(session,id)>0 || (move>=Math.max(4,Math.round(n*.08))&&seen<4) || (ft040DecisionLevel(session)!=='nine'&&seen<2);
}

// ---------------------------------------------------------------------------
// Softer early "me inclino" semantics.
// Before the 3-choice confirmation stage, a slight preference only nudges an
// inverted character partway toward the rival. Repeated answers accumulate.
// In the 3-choice stage it becomes a literal local ordering confirmation.
// ---------------------------------------------------------------------------
ft039ApplyOrderDecision=function(session,a,b,strength,winner){
  ft040EnsureSessionState(session);
  if(!['slight','tie'].includes(strength))return ft040BaseApplyOrderDecision(session,a,b,strength,winner);
  const order=session.localOrder,ia=order.indexOf(a),ib=order.indexOf(b),key=ft039LocalPairKey(a,b);
  if(ia<0||ib<0)return {orderRestore:[],upset:false,beforeClose:null};
  const beforeClose=session.closePairs[key]?ft040Clone(session.closePairs[key]):null;
  if(strength==='tie'){
    session.closePairs[key]={kind:'uncertain',updatedAtDecision:Number(session.decisions)||0};
    return {orderRestore:[],upset:false,beforeClose};
  }
  const loser=winner===a?b:a,iw=order.indexOf(winner),il=order.indexOf(loser),upset=iw>il;
  let orderRestore=[];
  if(upset){
    orderRestore=ft039CapturePositions(order,[winner]);
    const gap=iw-il,level=ft040DecisionLevel(session);
    const from=order.indexOf(winner);order.splice(from,1);
    if(level==='three'){
      const loserNow=order.indexOf(loser);order.splice(Math.max(0,loserNow),0,winner);
    }else{
      // Organic nudge: about 28% of the distance per weak upset; immediate
      // neighbours still flip, while distant characters need repeated evidence.
      const step=gap<=2?gap:Math.max(1,Math.round(gap*.28));
      const target=Math.max(0,Math.min(order.length,iw-step));order.splice(target,0,winner);
    }
  }else if(ft040DecisionLevel(session)==='three'&&Math.abs(iw-il)>1){
    // At the explicit 3-choice confirmation stage, "por poco" really does mean
    // these two belong beside one another while preserving the chosen order.
    orderRestore=ft039CapturePositions(order,[loser]);
    const from=order.indexOf(loser);order.splice(from,1);
    const winnerNow=order.indexOf(winner);order.splice(winnerNow+1,0,loser);
  }
  session.closePairs[key]={kind:ft040DecisionLevel(session)==='three'?'confirmed-close':'soft-preference',winner,updatedAtDecision:Number(session.decisions)||0};
  return {orderRestore,upset,beforeClose};
};

// ---------------------------------------------------------------------------
// Late-session audit. It favours contradictions, untested neighbours, large
// movers with little coverage, and positions around characters marked unsure.
// ---------------------------------------------------------------------------
function ft040AuditPairScore(session,a,b,gap,binary=false){
  const m=ft040EvidenceMetrics(session,a,b),ca=Number(session.sessionCounts?.[a]||0),cb=Number(session.sessionCounts?.[b]||0);
  const n=Math.max(2,session.candidateIds.length),moveA=ft040Movement(session,a),moveB=ft040Movement(session,b);
  let score=0;
  if(m.count===0)score+=binary?7:5.5;
  else score+=Math.max(0,3-m.count)*1.2;
  if(m.contradiction)score+=7;
  score+=(1-m.certainty)*Math.min(3,m.count)*1.35;
  score+=Math.max(0,4-ca)*.55+Math.max(0,4-cb)*.55;
  score+=Math.min(2.5,(moveA+moveB)/Math.max(3,n*.08));
  score+=(ft040NeedsReview(session,a)?1.2:0)+(ft040NeedsReview(session,b)?1.2:0);
  score-=Math.log2(ft039SessionPairCount(session,a,b)+1)*(binary?1.2:1.65);
  score-=binary?Math.max(0,gap-1)*8:Math.abs(gap-1)*.35;
  return score+Math.random()*.12;
}

function ft040ChooseAuditPair(session,binary=false){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const maxGap=binary?1:Math.min(3,n-1);let best=null,bestScore=-Infinity;
  for(let i=0;i<n-1;i++)for(let gap=1;gap<=maxGap&&i+gap<n;gap++){
    const a=ranked[i],b=ranked[i+gap];if(!ft040SameLocalGroup(session,a,b))continue;
    const score=ft040AuditPairScore(session,a,b,gap,binary);if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}

ft030ChoosePair=function(session){
  ft040EnsureSessionState(session);
  const due=ft040DueAuditPair(session);if(due)return due;
  const level=ft040DecisionLevel(session);
  if(level==='three'||level==='binary'){
    const audit=ft040ChooseAuditPair(session,level==='binary');if(audit)return audit;
  }
  return ft040BaseChoosePair(session);
};

function ft040AfterDecision(session,a,b,choice,beforeOrder){
  const data=ft039ChoiceData(choice,a,b),e=ft040RecordEvidence(session,a,b,choice),metrics=ft040EvidenceMetrics(session,a,b);
  const after=session.localOrder||[],beforeMap=new Map(beforeOrder.map((id,i)=>[id,i]));
  for(const id of [a,b]){
    const from=beforeMap.get(id),to=after.indexOf(id);if(from==null||to<0)continue;
    const moved=Math.abs(from-to);session.maxMovement[id]=Math.max(Number(session.maxMovement[id]||0),moved);
  }
  if(metrics.contradiction)ft040QueueAuditPair(session,a,b,2+Math.floor(Math.random()*3),'contradicción',5);
  if(data?.winner){
    const winner=data.winner,idx=after.indexOf(winner),n=after.length,move=Math.abs((beforeMap.get(winner)??idx)-idx);
    if(move>=Math.max(3,Math.round(n*.06))){
      const up=after[idx-1],down=after[idx+1];
      if(up&&ft040SameLocalGroup(session,winner,up))ft040QueueAuditPair(session,winner,up,3+Math.floor(Math.random()*3),'confirmar salto',3);
      if(down&&ft040SameLocalGroup(session,winner,down))ft040QueueAuditPair(session,winner,down,4+Math.floor(Math.random()*3),'confirmar salto',2.5);
    }
    if(ft040EvidenceStrength(choice)==='slight'&&e.count>=2&&metrics.certainty<.55)ft040QueueAuditPair(session,a,b,3,'preferencia suave dudosa',3);
  }else if(ft040EvidenceStrength(choice)==='tie'){
    ft040QueueAuditPair(session,a,b,4,'empate por confirmar',2);
  }
}

// Wrap the proven v0.3.9 answer/undo path so all existing statistics, probes and
// snapshots remain intact, while v0.4.0 adds evidence and audit state.
ft030Answer=function(choice){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.currentPair)return;ft040EnsureSessionState(s);
  const level=ft040DecisionLevel(s);
  const allowedByLevel={
    nine:new Set(['extreme-a','strong-a','a','slight-a','tie','slight-b','b','strong-b','extreme-b']),
    seven:new Set(['strong-a','a','slight-a','tie','slight-b','b','strong-b']),
    five:new Set(['a','slight-a','tie','slight-b','b']),
    three:new Set(['slight-a','tie','slight-b']),
    binary:new Set(['a','b'])
  };
  if(!allowedByLevel[level].has(choice))return;
  const [a,b]=s.currentPair,beforeOrder=[...(s.localOrder||[])],beforeEvidence=ft040Clone(s.pairEvidence||{}),beforeAudit=ft040Clone(s.auditQueue||[]),beforeMovement=ft040Clone(s.maxMovement||{}),beforeInitial=ft040Clone(s.initialLocalOrder||[]);
  const beforeDecisions=s.decisions;
  ft040BaseAnswer(choice);
  if(s.decisions===beforeDecisions)return;
  ft040EnsureSessionState(s);ft040AfterDecision(s,a,b,choice,beforeOrder);
  const h=s.history?.[s.history.length-1];if(h){h.ft040EvidenceBefore=beforeEvidence;h.ft040AuditBefore=beforeAudit;h.ft040MovementBefore=beforeMovement;h.ft040InitialBefore=beforeInitial;h.ft040Engine=FT040_ENGINE;}
  // Base v0.3.9 chose the next pair before v0.4.0 had evidence; choose once more
  // so contradictions/confirmation queues can affect the very next duel.
  s.currentPair=ft030ChoosePair(s);ft030SaveQueued();ft030RenderGame();
};

ft030Undo=function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.history?.length)return;const h=s.history[s.history.length-1];
  ft040BaseUndo();
  if(h?.ft040Engine===FT040_ENGINE){
    s.pairEvidence=ft040Clone(h.ft040EvidenceBefore||{});s.auditQueue=ft040Clone(h.ft040AuditBefore||[]);s.maxMovement=ft040Clone(h.ft040MovementBefore||{});s.initialLocalOrder=ft040Clone(h.ft040InitialBefore||s.initialLocalOrder||[]);
    ft030SaveQueued();ft030RenderGame();
  }
};

// ---------------------------------------------------------------------------
// Decision UI + keyboard map.
// Q W E R | U I O P, arrows, Space/Down, B=Back.
// ---------------------------------------------------------------------------
function ft040SetChoiceButton(choice,{hidden=false,icon=null,label=null,kbd=null,binary=false}={}){
  const btn=document.querySelector(`[data-pg-choice="${choice}"]`);if(!btn)return;
  btn.hidden=!!hidden;btn.classList.toggle('ft040-binary-choice',!!binary);
  const span=btn.querySelector('span'),strong=btn.querySelector('strong'),key=btn.querySelector('kbd');
  if(icon!=null&&span)span.textContent=icon;if(label!=null&&strong)strong.textContent=label;if(kbd!=null&&key)key.textContent=kbd;
}

function ft040RenderShortcutLegend(level){
  const box=document.querySelector('#pgShortcutLegend');if(!box)return;
  const g=(keys,text)=>`<span class="ft040-key-group"><kbd>${keys}</kbd><span>${text}</span></span>`;
  if(level==='binary')box.innerHTML=g('Q / ←','⬅ elegir izquierda')+g('P / →','elegir derecha ➡')+g('B','deshacer');
  else if(level==='three')box.innerHTML=g('R / ←','👈')+g('Espacio / ↓','🤝')+g('U / →','👉')+g('B','deshacer');
  else{
    const parts=[];
    if(level==='nine')parts.push(g('Q','🥵 izq.'));
    if(['nine','seven'].includes(level))parts.push(g('W','🔥 izq.'));
    if(['nine','seven','five'].includes(level))parts.push(g('E','❤️ izq.'));
    parts.push(g('R / ←','👈'));parts.push(g('Espacio / ↓','🤝'));parts.push(g('U / →','👉'));
    if(['nine','seven','five'].includes(level))parts.push(g('I','❤️ der.'));
    if(['nine','seven'].includes(level))parts.push(g('O','🔥 der.'));
    if(level==='nine')parts.push(g('P','🥵 der.'));
    parts.push(g('B','deshacer'));box.innerHTML=parts.join('');
  }
}

ft030UpdatePhaseUi=function(session){
  const phase=ft030PhaseFor(session),level=ft040DecisionLevel(session);session.phase=phase;
  const chip=document.querySelector('#pgPhaseLabel');if(chip){chip.textContent=ft030PhaseLabel(level);chip.dataset.ft040Level=level;}
  const visible={
    'extreme-a':level==='nine','strong-a':['nine','seven'].includes(level),'a':['nine','seven','five','binary'].includes(level),'slight-a':level!=='binary','tie':level!=='binary','slight-b':level!=='binary','b':['nine','seven','five','binary'].includes(level),'strong-b':['nine','seven'].includes(level),'extreme-b':level==='nine'
  };
  for(const [choice,show] of Object.entries(visible)){const b=document.querySelector(`[data-pg-choice="${choice}"]`);if(b)b.hidden=!show;}

  ft040SetChoiceButton('extreme-a',{icon:'🥵',label:'A domina',kbd:'Q'});ft040SetChoiceButton('strong-a',{icon:'🔥',label:'A muchísimo',kbd:'W'});ft040SetChoiceButton('a',{icon:'❤️',label:'Prefiero A',kbd:'E'});
  ft040SetChoiceButton('slight-a',{icon:'👈',label:level==='three'?'A por poco':'Me inclino por A',kbd:'R / ←'});
  ft040SetChoiceButton('tie',{icon:'🤝',label:'Empate',kbd:'Espacio / ↓'});
  ft040SetChoiceButton('slight-b',{icon:'👉',label:level==='three'?'B por poco':'Me inclino por B',kbd:'U / →'});
  ft040SetChoiceButton('b',{icon:'❤️',label:'Prefiero B',kbd:'I'});ft040SetChoiceButton('strong-b',{icon:'🔥',label:'B muchísimo',kbd:'O'});ft040SetChoiceButton('extreme-b',{icon:'🥵',label:'B domina',kbd:'P'});
  if(level==='binary'){
    ft040SetChoiceButton('a',{icon:'⬅️',label:'Elegir izquierda',kbd:'Q / ←',binary:true});
    ft040SetChoiceButton('b',{icon:'➡️',label:'Elegir derecha',kbd:'P / →',binary:true});
  }else{
    document.querySelector('[data-pg-choice="a"]')?.classList.remove('ft040-binary-choice');document.querySelector('[data-pg-choice="b"]')?.classList.remove('ft040-binary-choice');
  }
  const ratio=Math.min(1,(Number(session.decisions)||0)/Math.max(1,Number(session.targetDecisions)||1));
  const bar=document.querySelector('#pgProgressBar');if(bar)bar.style.width=`${Math.round(ratio*100)}%`;
  const progress=document.querySelector('#pgProgressText'),depth=typeof ft032DepthLabel==='function'?ft032DepthLabel(session.depthMode||ft032DepthMode):'Normal';
  if(progress)progress.textContent=session.decisions>=session.targetDecisions?`Ronda ${depth.toLowerCase()} lista para revisar · auditoría completada`:`${ft030PhaseLabel(level)} · ${session.decisions} de unas ${session.targetDecisions} decisiones · sesión ${depth.toLowerCase()}`;
  const prompt=document.querySelector('#pgPrompt');if(prompt)prompt.textContent=level==='binary'?'Elige uno':level==='three'?'Confirma este orden cercano':'¿Cuál prefieres?';
  ft040RenderShortcutLegend(level);
};

function ft040ChoiceVisible(choice){const b=document.querySelector(`[data-pg-choice="${choice}"]`);return !!b&&!b.hidden&&!b.disabled;}
function ft040KeyboardChoice(e,session){
  const key=e.key,low=String(key||'').toLowerCase(),level=ft040DecisionLevel(session);
  if(low==='b')return {undo:true};
  if(level==='binary'){
    if(low==='q'||key==='ArrowLeft')return {choice:'a'};
    if(low==='p'||key==='ArrowRight')return {choice:'b'};
    return null;
  }
  const map={q:'extreme-a',w:'strong-a',e:'a',r:'slight-a',u:'slight-b',i:'b',o:'strong-b',p:'extreme-b'};
  let choice=map[low]||null;
  if(key==='ArrowLeft')choice='slight-a';else if(key==='ArrowRight')choice='slight-b';else if(key==='ArrowDown'||key===' '||key==='Spacebar')choice='tie';
  return choice&&ft040ChoiceVisible(choice)?{choice}:null;
}

function ft040OnKeydown(e){
  if(e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]')||document.querySelector('dialog[open]'))return;
  if(typeof ft030UiMode!=='undefined'&&ft030UiMode!=='preference')return;
  const s=ft030EnsurePreferenceGame?.()?.session;if(!s||document.querySelector('#pgGamePanel')?.hidden)return;
  const action=ft040KeyboardChoice(e,s);if(!action)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  if(action.undo)ft030Undo();else ft030Answer(action.choice);
}

// ---------------------------------------------------------------------------
// Position badges and per-view toggle. Tier List uses display sections;
// Preference Game uses the provisional session proposal.
// ---------------------------------------------------------------------------
function ft040ShowPositions(){return state?.project?.settings?.showPositionNumbers!==false;}
function ft040SetShowPositions(show){
  if(state?.project){state.project.settings ||= {};state.project.settings.showPositionNumbers=!!show;try{ft030SaveQueued();}catch(_){}}
  document.body.classList.toggle('ft040-hide-positions',!show);
  for(const id of ['tierShowPositionsToggle','pgShowPositionsToggle']){const input=document.querySelector('#'+id);if(input)input.checked=!!show;}
  if(show){ft040DecorateTierRanks();ft040RenderPreferenceRanks();}
}

function ft040GlobalRankMapForTierList(){
  const map=new Map();let rank=1;
  for(const t of ft030MainTiers())for(const id of state.project.tierContents?.[t.id]||[]){if(!map.has(String(id)))map.set(String(id),rank);rank++;}
  return map;
}
// The initial segment follows legacy main-tier eligibility. Explicit sections
// can also number custom tiers. Never use these badges to order comparisons.
function displayRankMap(p=state.project){
  if(p===state.project&&!p.tiers.some(t=>t.restartRanking===true))return ft040GlobalRankMapForTierList();
  const ranks=new Map();
  let n=1,section=false;
  for(const tier of [...p.tiers].sort((a,b)=>a.order-b.order)){
    if(tier.restartRanking===true){n=1;section=true;}
    if(!section&&!FT030_MAIN_TIER_IDS.includes(tier.id))continue;
    for(const id of p.tierContents[tier.id]||[])ranks.set(String(id),n++);
  }
  return ranks;
}

function ft040PreferenceGlobalRankMap(session){
  const map=new Map(),proposal=ft030BuildProposal(session),sessionTiers=new Set(session.tierIds||[]);let rank=1;
  for(const t of ft030MainTiers()){
    const ids=sessionTiers.has(t.id)?(proposal[t.id]||[]):(state.project.tierContents?.[t.id]||[]);
    for(const id of ids){if(!map.has(String(id)))map.set(String(id),rank);rank++;}
  }
  return map;
}
function ft040RenderPreferenceRanks(){
  const s=ft030EnsurePreferenceGame?.()?.session;if(!s?.currentPair)return;ft040EnsureSessionState(s);
  const ranks=ft040PreferenceGlobalRankMap(s),[a,b]=s.currentPair;
  for(const [side,id] of [['A',a],['B',b]]){
    const el=document.querySelector(`#pgRank${side}`);if(!el)continue;const rank=ranks.get(String(id));
    el.textContent=rank?`#${rank}`:'#—';el.hidden=!rank||!ft040ShowPositions();el.classList.toggle('needs-review',ft040NeedsReview(s,id));
    el.title=ft040NeedsReview(s,id)?'Posición provisional · el juego quiere volver a comprobar este personaje':'Posición provisional de la sesión';
  }
}

ft030RenderGame=function(){
  const s=ft030EnsurePreferenceGame?.()?.session;if(s)ft040EnsureSessionState(s);
  ft040BaseRenderGame();if(!s)return;
  ft040RenderPreferenceRanks();
  const title=document.querySelector('#pgSessionTitle');if(title&&s.gameMode==='recalibrate')title.textContent='Recalibrar';
  const note=document.querySelector('#pgBoardNote');if(note&&!note.textContent.includes('audita'))note.textContent+=' · La fase final audita contradicciones y vecinos dudosos.';
};

function ft040InstallPositionControls(){
  const show=ft040ShowPositions();ft040SetShowPositions(show);
  for(const id of ['tierShowPositionsToggle','pgShowPositionsToggle']){
    const input=document.querySelector('#'+id);if(!input||input.dataset.ft040Bound)continue;
    input.dataset.ft040Bound='1';input.checked=show;input.addEventListener('change',()=>ft040SetShowPositions(input.checked));
  }
  const tiers=document.querySelector('#tiers');if(tiers&&!ft040TierObserver){
    ft040TierObserver=new MutationObserver(()=>requestAnimationFrame(ft040DecorateTierRanks));ft040TierObserver.observe(tiers,{childList:true,subtree:true});
  }
  ft040DecorateTierRanks();
}

// ---------------------------------------------------------------------------
// Setup copy: keep the four modes understandable without adding more UI noise.
// ---------------------------------------------------------------------------
const ft040BaseSetupHint=ft030UpdateSetupHint;
ft030UpdateSetupHint=function(){
  ft040BaseSetupHint();const hint=document.querySelector('#pgSetupHint');if(!hint)return;
  if(ft030GameMode==='recalibrate')hint.textContent='Recalibrar: empieza lejos, reduce la distancia y al final audita contradicciones y vecinos dudosos.';
  else if(ft030GameMode==='order')hint.textContent='Ordenar: prioriza vecinos y posiciones cercanas; si detecta un salto o una contradicción vuelve a comprobar esa zona.';
  else if(ft030GameMode==='validate')hint.textContent='Long Range: busca comparaciones separadas por 1–2 tiers para detectar personajes en una zona equivocada.';
  else if(ft030GameMode==='boundary')hint.textContent='Tier Fight: enfrenta la parte baja del tier superior contra la parte alta del inferior.';
  hint.textContent+=' El rating histórico no decide la propuesta.';
};

function ft040NormalizeVersion(){
  if(!state?.project)return;state.project.settings ||= {};
  if(typeof state.project.settings.showPositionNumbers!=='boolean')state.project.settings.showPositionNumbers=true;
  const s=ft030EnsurePreferenceGame()?.session;if(s)ft040EnsureSessionState(s);
  try{ft030SaveQueued();}catch(_){ }
}

function ft040Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft039EnsureSessionState!=='function'||typeof ft030RenderGame!=='function'){
    if(attempt<160)setTimeout(()=>ft040Init(attempt+1),100);return;
  }
  ft040NormalizeVersion();ft040InstallPositionControls();
  window.addEventListener('keydown',ft040OnKeydown,true);
  const pgUndo=document.querySelector('#pgUndoBtn');if(pgUndo){pgUndo.title='Deshacer última elección · B';pgUndo.setAttribute('aria-keyshortcuts','B');}
  if(typeof ft030UpdateSetupHint==='function')ft030UpdateSetupHint();
  const s=ft030EnsurePreferenceGame()?.session;if(s&& !document.querySelector('#pgGamePanel')?.hidden)ft030RenderGame();
}

ft040Init();


// Furry Tier Maker v0.4.1
// Performance hotfix: stop self-triggering DOM observer loops, render each vote once,
// keep mini-board image nodes alive, and defer non-critical image decoding/loading.

const FT041_ENGINE='perf-hotfix-v1';
let ft041TierObserver=null;
let ft041TierRaf=0;

function ft041SetText(el,value){
  if(!el)return;
  const next=String(value??'');
  if(el.textContent!==next)el.textContent=next;
}
function ft041SetAttr(el,name,value){
  if(!el)return;
  const next=String(value);
  if(el.getAttribute(name)!==next)el.setAttribute(name,next);
}
function ft041OptimizeImg(img,{critical=false}={}){
  if(!img)return;
  try{img.decoding='async';}catch(_){ }
  if(critical){
    try{img.loading='eager';}catch(_){ }
    try{img.fetchPriority='high';}catch(_){ }
  }else{
    try{img.loading='lazy';}catch(_){ }
    try{img.fetchPriority='low';}catch(_){ }
  }
  img.dataset.ft041Optimized='1';
}
function ft041OptimizeTierImages(root=document.querySelector('#tiers')){
  if(!root)return;
  root.querySelectorAll('.character-card img:not([data-ft041-optimized])').forEach(img=>ft041OptimizeImg(img));
}

// ---------------------------------------------------------------------------
// 1) Kill the two self-triggering MutationObserver loops.
//    v0.3.0 TOP footers and v0.4.0 rank badges both used textContent every pass;
//    childList observers then saw their own text-node replacements and scheduled again.
// ---------------------------------------------------------------------------
ft030DecorateTopFooters=function(){
  const box=document.querySelector('#tiers');if(!box||!state?.project)return;
  const rows=[...box.querySelectorAll('.tier-row')];
  rows.forEach((row,rowIndex)=>{
    let tierId=row.querySelector('[data-tier]')?.dataset?.tier||row.dataset?.tier||null;
    if(!tierId){
      const all=[...(state.project.tiers||[])].sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
      tierId=all[rowIndex]?.id||null;
    }
    const label=row.querySelector('.tier-label');if(!label)return;
    let footer=label.querySelector('.tier-top-footer');
    if(!FT030_MAIN_TIER_IDS.includes(tierId)){
      if(footer)footer.remove();
      label.classList.remove('has-top-footer');
      return;
    }
    if(!footer){
      footer=document.createElement('button');footer.type='button';footer.className='tier-top-footer';label.append(footer);
    }
    if(footer.dataset.tierId!==String(tierId))footer.dataset.tierId=tierId;
    ft041SetText(footer,ft030TopLabel(tierId));
    if(footer.title!=='Editar rango TOP')footer.title='Editar rango TOP';
    label.classList.add('has-top-footer');
  });
};

function ft040DecorateTierRanks(){
  if(!state?.project)return;
  const ranks=displayRankMap();
  for(const card of document.querySelectorAll('#tiers .character-card')){
    const id=typeof ft035CardId==='function'?ft035CardId(card):ft031CardCharacterId(card);if(!id)continue;
    let badge=card.querySelector(':scope > .ft040-rank-badge');
    if(!badge){badge=document.createElement('span');badge.className='ft040-rank-badge';card.append(badge);}
    const rank=ranks.get(String(id)),next=rank?`#${rank}`:'#—';
    ft041SetText(badge,next);
    const shouldHide=!rank;
    if(badge.hidden!==shouldHide)badge.hidden=shouldHide;
  }
};

function ft041MutationTouchesCards(mutations){
  for(const m of mutations||[]){
    const target=m.target?.nodeType===1?m.target:m.target?.parentElement;
    if(target?.closest?.('.ft040-rank-badge,.tier-top-footer'))continue;
    for(const n of [...(m.addedNodes||[]),...(m.removedNodes||[])]){
      if(n.nodeType!==1)continue;
      if(n.matches?.('.ft040-rank-badge,.tier-top-footer'))continue;
      if(n.matches?.('.character-card,.tier-row,.tier-cards')||n.querySelector?.('.character-card'))return true;
    }
    if(target?.matches?.('#tiers,.tier-cards')||target?.closest?.('.tier-row'))return true;
  }
  return false;
}
function ft041ScheduleTierRefresh(){
  if(ft041TierRaf)return;
  ft041TierRaf=requestAnimationFrame(()=>{
    ft041TierRaf=0;
    const workspace=document.querySelector('#workspace');
    if(workspace?.hidden)return;
    ft030DecorateTopFooters();
    ft040DecorateTierRanks();
    ft041OptimizeTierImages();
  });
}
function ft041InstallSafeTierObserver(){
  try{ft040TierObserver?.disconnect?.();ft040TierObserver=null;}catch(_){ }
  try{ft030TopObserver?.disconnect?.();}catch(_){ }
  if(ft041TierObserver)ft041TierObserver.disconnect();
  const tiers=document.querySelector('#tiers');if(!tiers)return;
  ft041TierObserver=new MutationObserver(mutations=>{if(ft041MutationTouchesCards(mutations))ft041ScheduleTierRefresh();});
  ft041TierObserver.observe(tiers,{childList:true,subtree:true});
  ft030DecorateTopFooters();ft040DecorateTierRanks();ft041OptimizeTierImages();
}

// ---------------------------------------------------------------------------
// 2) One answer = one matchmaking pass, one queued save, one render.
//    This keeps v0.4.0 evidence/audit behavior but removes the duplicate work.
// ---------------------------------------------------------------------------
ft030Answer=function(choice){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s?.currentPair)return;ft040EnsureSessionState(s);
  const level=ft040DecisionLevel(s);
  const allowedByLevel={
    nine:new Set(['extreme-a','strong-a','a','slight-a','tie','slight-b','b','strong-b','extreme-b']),
    seven:new Set(['strong-a','a','slight-a','tie','slight-b','b','strong-b']),
    five:new Set(['a','slight-a','tie','slight-b','b']),
    three:new Set(['slight-a','tie','slight-b']),
    binary:new Set(['a','b'])
  };
  if(!allowedByLevel[level]?.has(choice))return;

  const [a,b]=s.currentPair,data=ft039ChoiceData(choice,a,b);if(!data)return;
  const beforeOrder=[...(s.localOrder||[])];
  const beforeEvidence=ft040Clone(s.pairEvidence||{}),beforeAudit=ft040Clone(s.auditQueue||[]),beforeMovement=ft040Clone(s.maxMovement||{}),beforeInitial=ft040Clone(s.initialLocalOrder||[]);
  const ra=ft030Rating(a),rb=ft030Rating(b),beforeA={...ra},beforeB={...rb};
  const pairBefore=ft030PairCount(a,b),localPairBefore=ft039SessionPairCount(s,a,b),countsBefore={...(s.sessionCounts||{})};
  const followUpsBefore=ft039Clone(ft039FollowUps(s));
  const orderInfo=ft039ApplyOrderDecision(s,a,b,data.strength,data.winner),closeBefore=orderInfo.beforeClose||null;

  // Compatibility statistics only; historical score/uncertainty do not decide ordering.
  ra.comparisons++;rb.comparisons++;
  if(data.strength==='tie'){ra.ties++;rb.ties++;}
  else if(data.winner===a){ra.wins++;rb.losses++;if(['strong','extreme'].includes(data.strength)){ra.strongWins++;rb.strongLosses++;}}
  else{rb.wins++;ra.losses++;if(['strong','extreme'].includes(data.strength)){rb.strongWins++;ra.strongLosses++;}}
  ra.updatedAt=rb.updatedAt=new Date().toISOString();
  ft030PairBump(a,b,1);ft039BumpSessionPair(s,a,b,1);
  s.sessionCounts[a]=(s.sessionCounts[a]||0)+1;s.sessionCounts[b]=(s.sessionCounts[b]||0)+1;

  if(['strong','extreme'].includes(data.strength)){
    ft039ScheduleProbe(s,data.winner,'up',data.strength);ft039ScheduleProbe(s,data.loser,'down',data.strength);
  }else if(data.strength==='normal'&&orderInfo.upset){
    ft039ScheduleProbe(s,data.winner,'up','normal');ft039ScheduleProbe(s,data.loser,'down','normal');
  }

  s.history ||= [];
  const historyEntry={a,b,beforeA,beforeB,pairBefore,localPairBefore,countsBefore,followUpsBefore,closeBefore,orderRestore:orderInfo.orderRestore,decisionsBefore:s.decisions,choice,engine:FT039_ENGINE,
    ft040EvidenceBefore:beforeEvidence,ft040AuditBefore:beforeAudit,ft040MovementBefore:beforeMovement,ft040InitialBefore:beforeInitial,ft040Engine:FT040_ENGINE};
  s.history.push(historyEntry);if(s.history.length>60)s.history.shift();

  s.decisions++;s.updatedAt=new Date().toISOString();
  ft040AfterDecision(s,a,b,choice,beforeOrder);
  s.phase=ft030PhaseFor(s);s.lastPairKey=ft030PairKey(a,b);s.currentPair=ft030ChoosePair(s);
  ft030SaveQueued();ft030RenderGame();
  if(s.decisions===s.targetDecisions)setTimeout(()=>ft030OpenResult(),180);
};

ft030Undo=function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.history?.length)return;ft040EnsureSessionState(s);
  const h=s.history.pop();
  ft030EnsurePreferenceGame().ratings[h.a]=h.beforeA;ft030EnsurePreferenceGame().ratings[h.b]=h.beforeB;
  const key=ft030PairKey(h.a,h.b);if(h.pairBefore)ft030EnsurePreferenceGame().pairCounts[key]=h.pairBefore;else delete ft030EnsurePreferenceGame().pairCounts[key];
  ft039SetSessionPairCount(s,h.a,h.b,h.localPairBefore||0);
  s.sessionCounts=h.countsBefore||{};if(Array.isArray(h.followUpsBefore))s.followUps=ft039Clone(h.followUpsBefore);
  if(h.orderRestore)ft039RestorePositions(s,h.orderRestore);
  if(h.closeBefore)s.closePairs[key]=ft039Clone(h.closeBefore);else delete s.closePairs[key];
  if(h?.ft040Engine===FT040_ENGINE){
    s.pairEvidence=ft040Clone(h.ft040EvidenceBefore||{});s.auditQueue=ft040Clone(h.ft040AuditBefore||[]);s.maxMovement=ft040Clone(h.ft040MovementBefore||{});s.initialLocalOrder=ft040Clone(h.ft040InitialBefore||s.initialLocalOrder||[]);
  }
  s.decisions=h.decisionsBefore;s.currentPair=[h.a,h.b];s.phase=ft030PhaseFor(s);
  ft030SaveQueued();ft030RenderGame();
};

// ---------------------------------------------------------------------------
// 3) Incremental mini board. Existing cards/images are reused instead of replacing
//    the whole board with innerHTML after every vote.
// ---------------------------------------------------------------------------
function ft041CreateMiniCard(id){
  const card=document.createElement('div');card.className='pg-board-card';card.dataset.characterId=String(id);
  const img=document.createElement('img');img.alt='';ft041OptimizeImg(img);card.append(img);
  const pos=document.createElement('span');card.append(pos);
  return card;
}
function ft041UpdateMiniCard(card,id,character,pos,active){
  card.dataset.characterId=String(id);card.classList.toggle('active',!!active);
  const title=ft030CharacterName(character);if(card.title!==title)card.title=title;
  const img=card.querySelector('img');const src=ft030Media(character);
  if(img&&img.getAttribute('src')!==src)img.setAttribute('src',src);
  ft041OptimizeImg(img);
  ft041SetText(card.querySelector('span'),pos);
}
function ft041ReconcileMiniTier(tierEl,tid,tier,full,shown,pair){
  tierEl.dataset.tierId=String(tid);
  const label=tierEl.querySelector('.pg-board-tier-label');
  const color=ft030Esc(tier?.color||'#777');if(label.style.getPropertyValue('--tier-color')!==color)label.style.setProperty('--tier-color',color);
  ft041SetText(label.querySelector('strong'),tier?.name||tid);ft041SetText(label.querySelector('span'),FT030_MAIN_TIER_IDS.includes(tid)?ft030TopLabel(tid):'');
  const cards=tierEl.querySelector('.pg-board-cards'),existing=new Map([...cards.children].map(el=>[String(el.dataset.characterId||''),el]));
  const desired=shown.map(String),current=[...cards.children].map(el=>String(el.dataset.characterId||''));
  const sameOrder=desired.length===current.length&&desired.every((id,i)=>id===current[i]);
  const posMap=new Map(full.map((id,i)=>[String(id),i+1]));
  if(sameOrder){
    shown.forEach(id=>{const card=existing.get(String(id));ft041UpdateMiniCard(card,id,ft030Character(id),posMap.get(String(id))||'',pair.has(id));});
    return;
  }
  const frag=document.createDocumentFragment();
  for(const id of shown){
    const key=String(id),card=existing.get(key)||ft041CreateMiniCard(id);existing.delete(key);
    ft041UpdateMiniCard(card,id,ft030Character(id),posMap.get(key)||'',pair.has(id));frag.append(card);
  }
  existing.forEach(el=>el.remove());cards.append(frag);
}
ft030RenderMiniBoard=function(session){
  const board=document.querySelector('#pgMiniBoard');if(!board)return;
  const proposal=ft030BuildProposal(session),pair=new Set(session.currentPair||[]),tierIds=ft030BoardTierIds(session);
  const existingTiers=new Map([...board.querySelectorAll(':scope > .pg-board-tier')].map(el=>[String(el.dataset.tierId||''),el]));
  const fragment=document.createDocumentFragment();
  for(const tid of tierIds){
    const tier=ft030TierById(tid),full=proposal[tid]||[],shown=ft030BoardSlice(session,tid,full);let row=existingTiers.get(String(tid));
    if(!row){
      row=document.createElement('div');row.className='pg-board-tier';row.innerHTML='<div class="pg-board-tier-label"><strong></strong><span></span></div><div class="pg-board-cards"></div>';
    }
    existingTiers.delete(String(tid));ft041ReconcileMiniTier(row,tid,tier,full,shown,pair);fragment.append(row);
  }
  existingTiers.forEach(el=>el.remove());board.append(fragment);
  const note=document.querySelector('#pgBoardNote');
  const base=session.applyMode==='play'?'Orden provisional de referencia; esta sesión no cambiará la Tier List.':session.allowTierChanges?'Orden provisional; puede cruzar fronteras dentro de la sección.':'Orden provisional; cada personaje permanece dentro de su tier.';
  ft041SetText(note,base);
};

// Big duel images are critical but should decode asynchronously. Avoid assigning
// the same src repeatedly, which can trigger needless work in Chromium.
ft030RenderDuelSide=function(side,id){
  const c=ft030Character(id),upper=side.toUpperCase(),img=document.querySelector(`#pgImage${upper}`),src=ft030Media(c);
  if(img){ft041OptimizeImg(img,{critical:true});if(img.getAttribute('src')!==src)img.setAttribute('src',src);}
  ft041SetText(document.querySelector(`#pgName${upper}`),ft030CharacterName(c));
  ft041SetText(document.querySelector(`#pgFranchise${upper}`),c?.franchise||c?.rawGroup||'Franquicia desconocida');
};

// Result cards can contain dozens/hundreds of originals. Keep only visible images eager.
ft033ResultCard=function(id,maps,view){
  const c=ft030Character(id),loc=(view==='before'?maps.before:maps.after).get(id),movement=ft033MovementFor(id,maps),name=ft030CharacterName(c),franchise=c?.franchise||c?.franchises?.[0]||'';
  const manual=view==='after'&&ft034ManualEdit;
  return `<button type="button" class="pg-result-card ${movement.moved?'moved':''} ${manual?'manual-draggable':''}" data-result-id="${ft030Esc(String(id))}"${manual?' draggable="true" aria-grabbed="false"':''} title="${ft030Esc(name)}${franchise?` · ${ft030Esc(franchise)}`:''}">
    <img src="${ft030Esc(ft030Media(c))}" alt="" loading="lazy" decoding="async" fetchpriority="low">
    <span class="pg-result-rank">#${Number(loc?.rank||0).toLocaleString()}</span>
    ${movement.moved?`<i class="pg-result-move ${movement.cls}">${movement.label}</i>`:''}
    ${manual?'<b class="pg-result-drag-handle" aria-hidden="true">⋮⋮</b>':''}
    <small>${ft030Esc(name)}</small>
  </button>`;
};

function ft041NormalizeVersion(){
  if(!state?.project)return;state.project.settings ||= {};
  try{ft030SaveQueued();}catch(_){ }
}
function ft041Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft040EnsureSessionState!=='function'||typeof ft030RenderGame!=='function'){
    if(attempt<180)setTimeout(()=>ft041Init(attempt+1),100);return;
  }
  ft041NormalizeVersion();ft041InstallSafeTierObserver();
  document.querySelectorAll('#pgImageA,#pgImageB').forEach(img=>ft041OptimizeImg(img,{critical:true}));
  const s=ft030EnsurePreferenceGame()?.session;if(s&&!document.querySelector('#pgGamePanel')?.hidden)ft030RenderGame();
  console.info('[Furry Tier Maker v0.4.1] Performance hotfix active:',FT041_ENGINE);
}

ft041Init();


// Furry Tier Maker v0.4.2
// UI stage visibility fix + hard recent-pair cooldown.
// v0.4.1 correctly rejected choices that no longer belonged to the current
// decision stage, but v0.4.0's button decorator re-exposed them visually.

const FT042_ENGINE='stage-visibility-pair-cooldown-v1';
const ft042BaseUpdatePhaseUi=ft030UpdatePhaseUi;
const ft042BaseChoosePair=ft030ChoosePair;
const ft042BaseShortcutLegend=ft040RenderShortcutLegend;
const ft042BaseKeyboardChoice=ft040KeyboardChoice;

function ft042AllowedChoices(level){
  if(level==='nine')return new Set(['extreme-a','strong-a','a','slight-a','tie','slight-b','b','strong-b','extreme-b']);
  if(level==='seven')return new Set(['strong-a','a','slight-a','tie','slight-b','b','strong-b']);
  if(level==='five')return new Set(['a','slight-a','tie','slight-b','b']);
  if(level==='three')return new Set(['slight-a','tie','slight-b']);
  return new Set(['a','b']);
}

function ft042ApplyDecisionVisibility(session){
  if(!session||typeof ft040DecisionLevel!=='function')return;
  const level=ft040DecisionLevel(session),allowed=ft042AllowedChoices(level);
  document.querySelectorAll('[data-pg-choice]').forEach(btn=>{
    const show=allowed.has(btn.dataset.pgChoice);
    btn.hidden=!show;
    btn.disabled=!show;
    btn.classList.toggle('ft042-stage-hidden',!show);
    btn.setAttribute('aria-hidden',show?'false':'true');
    if(show)btn.removeAttribute('tabindex');else btn.tabIndex=-1;
  });
  // Keep the accessibility shortcut hints in sync with the visible controls.
  const aBtn=document.querySelector('[data-pg-choice="a"]'),bBtn=document.querySelector('[data-pg-choice="b"]');
  if(level==='binary'){
    aBtn?.setAttribute('aria-keyshortcuts','R ArrowLeft');
    bBtn?.setAttribute('aria-keyshortcuts','U ArrowRight');
  }else{
    aBtn?.setAttribute('aria-keyshortcuts','E');
    bBtn?.setAttribute('aria-keyshortcuts','I');
  }
  // Re-render the compact shortcut legend from the same single source of truth.
  if(typeof ft040RenderShortcutLegend==='function')ft040RenderShortcutLegend(level);
}

// Final 2-choice stage: keep the same directional-hand keys used during the
// session (R/U and physical arrows) instead of switching to Q/P.
ft040RenderShortcutLegend=function(level){
  if(level!=='binary')return ft042BaseShortcutLegend(level);
  const box=document.querySelector('#pgShortcutLegend');if(!box)return;
  const g=(keys,text)=>`<span class="ft040-key-group"><kbd>${keys}</kbd><span>${text}</span></span>`;
  box.innerHTML=g('R / ←','⬅ elegir izquierda')+g('U / →','elegir derecha ➡')+g('B','deshacer');
};

ft040KeyboardChoice=function(e,session){
  const level=ft040DecisionLevel(session),key=e.key,low=String(key||'').toLowerCase();
  if(level!=='binary')return ft042BaseKeyboardChoice(e,session);
  if(low==='b')return {undo:true};
  if(low==='r'||key==='ArrowLeft')return {choice:'a'};
  if(low==='u'||key==='ArrowRight')return {choice:'b'};
  return null;
};

ft030UpdatePhaseUi=function(session){
  ft042BaseUpdatePhaseUi(session);
  const level=ft040DecisionLevel(session);
  if(level==='binary'){
    ft040SetChoiceButton('a',{icon:'⬅️',label:'Elegir izquierda',kbd:'R / ←',binary:true});
    ft040SetChoiceButton('b',{icon:'➡️',label:'Elegir derecha',kbd:'U / →',binary:true});
  }
  ft042ApplyDecisionVisibility(session);
};

// ---------------------------------------------------------------------------
// Recent-pair cooldown.
// Existing scoring already penalizes repeats, but a very high scoring pair could
// still win repeatedly. v0.4.2 adds a hard short-term exclusion and falls back to
// another valid pair for the current mode when possible.
// ---------------------------------------------------------------------------
function ft042CooldownWindow(session){
  const n=Math.max(2,session?.candidateIds?.length||2),level=typeof ft040DecisionLevel==='function'?ft040DecisionLevel(session):'five';
  if(level==='binary')return Math.min(3,Math.max(1,n-1));
  if(level==='three')return Math.min(5,Math.max(2,n-1));
  if(n>=80)return 14;
  if(n>=40)return 12;
  if(n>=20)return 8;
  if(n>=10)return 5;
  return 2;
}

function ft042RecentPairSet(session){
  const size=ft042CooldownWindow(session),history=Array.isArray(session?.history)?session.history:[];
  const out=new Set();
  for(const h of history.slice(-size))if(h?.a&&h?.b)out.add(ft030PairKey(h.a,h.b));
  return out;
}

function ft042Fresh(session,a,b,recent){
  return !!a&&!!b&&a!==b&&!recent.has(ft030PairKey(a,b));
}

function ft042CoverageScore(session,a,b){
  const ca=Number(session.sessionCounts?.[a]||0),cb=Number(session.sessionCounts?.[b]||0),repeat=typeof ft039SessionPairCount==='function'?ft039SessionPairCount(session,a,b):0;
  return Math.max(0,4-ca)+Math.max(0,4-cb)-Math.log2(repeat+1)*2.4+Math.random()*.12;
}

function ft042FallbackOrder(session,recent){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const phase=ft030PhaseFor(session),maxGap=phase==='seven'?Math.min(12,n-1):phase==='five'?Math.min(7,n-1):phase==='three'?Math.min(3,n-1):1;
  const targetGap=phase==='seven'?Math.min(5,maxGap):phase==='five'?Math.min(3,maxGap):1;
  const coverageGoal=phase==='seven'?2:phase==='five'?3:phase==='three'?4:5;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<n-1;i++)for(let g=1;g<=maxGap&&i+g<n;g++){
    const a=ranked[i],b=ranked[i+g];if(!ft042Fresh(session,a,b,recent))continue;
    if(typeof ft040SameLocalGroup==='function'&&!ft040SameLocalGroup(session,a,b))continue;
    const score=typeof ft039PairScore==='function'?ft039PairScore(session,a,b,g,targetGap,coverageGoal):ft042CoverageScore(session,a,b)-Math.abs(g-targetGap)*.3;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}

function ft042FallbackRecalibrate(session,recent){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const band=typeof ft039RecalibrationBand==='function'?ft039RecalibrationBand(session):{min:0,max:1,ideal:.25,coverage:3};
  let best=null,bestScore=-Infinity;
  const attempts=Math.min(1800,Math.max(500,n*7));
  for(let k=0;k<attempts;k++){
    let i=Math.floor(Math.random()*n),j=Math.floor(Math.random()*n);if(i===j)continue;if(i>j)[i,j]=[j,i];
    const a=ranked[i],b=ranked[j];if(!ft042Fresh(session,a,b,recent))continue;
    if(typeof ft040SameLocalGroup==='function'&&!ft040SameLocalGroup(session,a,b))continue;
    const norm=(j-i)/Math.max(1,n-1),fit=typeof ft039DistanceFit==='function'?ft039DistanceFit(norm,band):1-Math.min(1,Math.abs(norm-band.ideal));
    const score=fit*3+ft042CoverageScore(session,a,b)*.8;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best||ft042FallbackOrder(session,recent);
}

function ft042FallbackValidate(session,recent){
  const ids=session.candidateIds||[];if(ids.length<2)return null;
  const tierMap=ft030CandidateTierMap(session),idxMap=ft030TierIndexMap(session.tierIds);let best=null,bestScore=-Infinity;
  const attempts=Math.min(2600,Math.max(800,ids.length*8));
  for(let k=0;k<attempts;k++){
    const a=ids[Math.floor(Math.random()*ids.length)],b=ids[Math.floor(Math.random()*ids.length)];if(!ft042Fresh(session,a,b,recent))continue;
    const ai=idxMap.get(tierMap.get(a)),bi=idxMap.get(tierMap.get(b));if(ai==null||bi==null)continue;
    const dist=Math.abs(ai-bi);if(dist<1||dist>2)continue;
    const score=ft042CoverageScore(session,a,b)+(dist===2?.7:.35);
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}

function ft042FallbackBoundary(session,recent){
  const pools=ft030BoundaryPool(session),upper=pools?.[0]||[],lower=pools?.[1]||[];let best=null,bestScore=-Infinity;
  for(const a of upper)for(const b of lower){
    if(!ft042Fresh(session,a,b,recent))continue;
    const score=ft042CoverageScore(session,a,b);if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}

function ft042FallbackAny(session,recent){
  const ids=session.candidateIds||[];if(ids.length<2)return null;
  for(let k=0;k<700;k++){
    const a=ids[Math.floor(Math.random()*ids.length)],b=ids[Math.floor(Math.random()*ids.length)];
    if(ft042Fresh(session,a,b,recent))return [a,b];
  }
  return null;
}

function ft042FallbackPair(session,recent){
  if(session.gameMode==='recalibrate')return ft042FallbackRecalibrate(session,recent);
  if(session.gameMode==='validate')return ft042FallbackValidate(session,recent)||ft042FallbackAny(session,recent);
  if(session.gameMode==='boundary')return ft042FallbackBoundary(session,recent)||ft042FallbackAny(session,recent);
  return ft042FallbackOrder(session,recent)||ft042FallbackAny(session,recent);
}

ft030ChoosePair=function(session){
  const pair=ft042BaseChoosePair(session);if(!pair)return pair;
  const recent=ft042RecentPairSet(session);
  if(!recent.has(ft030PairKey(...pair)))return pair;
  const alt=ft042FallbackPair(session,recent);
  return alt||pair;
};

function ft042NormalizeVersion(){
  if(!state?.project)return;
  state.project.settings ||= {};
  try{ft030SaveQueued();}catch(_){ }
}

function ft042Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft040DecisionLevel!=='function'||typeof ft030ChoosePair!=='function'){
    if(attempt<180)setTimeout(()=>ft042Init(attempt+1),100);return;
  }
  ft042NormalizeVersion();
  const style=document.createElement('style');style.id='ft042-style';style.textContent='.pg-decision.ft042-stage-hidden{display:none!important}';document.head.append(style);
  const s=ft030EnsurePreferenceGame?.()?.session;
  if(s&&!document.querySelector('#pgGamePanel')?.hidden){ft042ApplyDecisionVisibility(s);ft030RenderGame();}
  console.info('[Furry Tier Maker v0.4.2] Stage visibility + pair cooldown active:',FT042_ENGINE);
}

ft042Init();


// Furry Tier Maker v0.4.3 — corrected build without thumbnail generation/cache.
// Keeps Long Range follow-up calibration + provisional tier matching and
// full-width wrapped results. Image handling falls back to the v0.4.1/v0.4.2
// browser-native lazy/async behavior using the ORIGINAL media files.

const FT043_ENGINE='long-range-wrap-original-images-v2';
const ft043BaseScheduleProbe=ft039ScheduleProbe;
const ft043BaseChoosePair=ft030ChoosePair;

// ---------------------------------------------------------------------------
// 1) Results: show every character in a tier, wrapped vertically with no
//    horizontal strip. Cards use the original media URL; v0.4.1 already keeps
//    off-screen result images lazy/async without generating derived files.
// ---------------------------------------------------------------------------
ft033ResultCard=function(id,maps,view){
  const c=ft030Character(id),loc=(view==='before'?maps.before:maps.after).get(id),movement=ft033MovementFor(id,maps),name=ft030CharacterName(c),franchise=c?.franchise||c?.franchises?.[0]||'';
  const manual=view==='after'&&ft034ManualEdit;
  return `<button type="button" class="pg-result-card ${movement.moved?'moved':''} ${manual?'manual-draggable':''}" data-result-id="${ft030Esc(String(id))}"${manual?' draggable="true" aria-grabbed="false"':''} title="${ft030Esc(name)}${franchise?` · ${ft030Esc(franchise)}`:''}">
    <img src="${ft030Esc(ft030Media(c))}" alt="" loading="lazy" decoding="async">
    <span class="pg-result-rank">#${Number(loc?.rank||0).toLocaleString()}</span>
    ${movement.moved?`<i class="pg-result-move ${movement.cls}">${movement.label}</i>`:''}
    ${manual?'<b class="pg-result-drag-handle" aria-hidden="true">⋮⋮</b>':''}
    <small>${ft030Esc(name)}</small>
  </button>`;
};

ft033ResultStrip=function(ids,maps,view,syncKey){
  let visible=ids;
  if(ft033OnlyChanges)visible=ids.filter(id=>ft033MovementFor(id,maps).moved);
  if(!visible.length)return `<div class="pg-result-empty">Sin cambios en esta fila</div>`;
  return `<div class="pg-result-strip ft043-wrap-strip" data-result-sync="${ft030Esc(syncKey)}" data-result-view="${view}">
    <div class="ft043-result-wrap">${visible.map(id=>ft033ResultCard(id,maps,view)).join('')}</div>
  </div>`;
};

ft033ResultComparisons=function(session,data){
  const maps=ft032LocationMaps(session,data.proposal);
  return session.tierIds.map(tid=>{
    const t=ft030TierById(tid),before=session.baseTierContents[tid]||[],after=data.proposal[tid]||[];
    const changed=before.length!==after.length||before.some((id,i)=>after[i]!==id);
    return `<section class="pg-result-compare-tier ${changed?'changed':''}" data-result-tier="${ft030Esc(tid)}">
      <div class="pg-result-compare-head" style="--tier-color:${ft030Esc(t?.color||'#777')}">
        <span></span><strong>${ft030Esc(t?.name||tid)}</strong><em>${ft030TopLabel(tid)}</em>
      </div>
      <div class="pg-result-stage">
        <div class="pg-result-stage-head"><b>ORIGINAL</b><small>Referencia fija · todos los personajes visibles por filas</small></div>
        ${ft033ResultStrip(before,maps,'before',tid)}
      </div>
      <div class="pg-result-arrow" aria-hidden="true">↓</div>
      <div class="pg-result-stage proposed ${ft034ManualEdit?'manual-editing':''}" data-result-proposal-tier="${ft030Esc(tid)}">
        <div class="pg-result-stage-head"><b>PROPUESTA</b><small>${ft034ManualEdit?'Arrastra para ajustar · entre tiers inserta en la posición elegida':'↑ asciende · ↓ desciende · sin scroll lateral'}</small></div>
        ${ft033ResultStrip(after,maps,'after',tid)}
      </div>
    </section>`;
  }).join('');
};

// ---------------------------------------------------------------------------
// 2) Long Range uses the provisional order/tier after characters begin moving.
//    Strong decisions schedule directional checks just like Recalibrar.
// ---------------------------------------------------------------------------
function ft043ProvisionalTierMap(session){
  if(!session?.allowTierChanges)return ft030CandidateTierMap(session);
  ft039EnsureSessionState(session);
  const candidateSet=new Set(session.candidateIds||[]),order=(session.localOrder||[]).filter(id=>candidateSet.has(id));
  const out=new Map();let cursor=0;
  (session.tierIds||[]).forEach((tid,i)=>{
    const count=(session.baseTierContents?.[tid]||[]).filter(id=>candidateSet.has(id)).length;
    const take=i===session.tierIds.length-1?order.length-cursor:count;
    for(const id of order.slice(cursor,cursor+take))out.set(id,tid);
    cursor+=take;
  });
  for(const id of session.candidateIds||[])if(!out.has(id))out.set(id,ft030CandidateTierMap(session).get(id)||session.tierIds?.[0]);
  return out;
}
function ft043LongRangePair(session,recent=new Set()){
  ft039EnsureSessionState(session);
  const tierMap=ft043ProvisionalTierMap(session),idxMap=ft030TierIndexMap(session.tierIds),rank=new Map((session.localOrder||[]).map((id,i)=>[id,i]));
  const candidates=ft030Sample(session.candidateIds,Math.min(260,session.candidateIds.length));
  let best=null,bestScore=-Infinity;
  for(const a of candidates){
    const ai=idxMap.get(tierMap.get(a));if(ai==null)continue;
    const eligible=session.candidateIds.filter(b=>{
      if(a===b||recent.has(ft030PairKey(a,b)))return false;
      const bi=idxMap.get(tierMap.get(b));return bi!=null&&Math.abs(ai-bi)>=1&&Math.abs(ai-bi)<=2;
    });
    for(const b of ft030Sample(eligible,Math.min(18,eligible.length))){
      const bi=idxMap.get(tierMap.get(b)),gap=Math.abs(ai-bi),ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b),repeat=ft039SessionPairCount(session,a,b);
      const coverage=Math.max(0,3-ca)+Math.max(0,3-cb),rankGap=Math.abs((rank.get(a)??0)-(rank.get(b)??0));
      const review=(typeof ft040NeedsReview==='function'&&ft040NeedsReview(session,a)?0.55:0)+(typeof ft040NeedsReview==='function'&&ft040NeedsReview(session,b)?0.55:0);
      const score=coverage*1.05+(gap===2?.95:.45)+Math.min(1.1,rankGap/Math.max(8,(session.candidateIds.length||1)*.16))+review-Math.log2(repeat+1)*2+Math.random()*.2;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best||ft030ChooseOrderPair(session);
}
ft030ChooseValidatePair=function(session){return ft043LongRangePair(session,new Set());};
// v0.4.2's cooldown fallback must use the same provisional-tier logic.
ft042FallbackValidate=function(session,recent){return ft043LongRangePair(session,recent)||ft042FallbackAny(session,recent);};

ft039ScheduleProbe=function(session,id,direction,strength){
  if(session?.gameMode!=='validate')return ft043BaseScheduleProbe(session,id,direction,strength);
  if(!id||!['up','down'].includes(direction)||!['normal','strong','extreme'].includes(strength))return;
  const q=ft039FollowUps(session);
  for(let i=q.length-1;i>=0;i--)if(q[i]?.id===id&&q[i]?.direction===direction&&q[i]?.ft043LongRange)q.splice(i,1);
  const cooldown=strength==='extreme'?1:strength==='strong'?2:3;
  q.push({id,direction,strength,ft043LongRange:true,dueAt:(Number(session.decisions)||0)+cooldown+1,createdAtDecision:Number(session.decisions)||0});
  q.sort((x,y)=>(x.dueAt-y.dueAt)||(x.createdAtDecision-y.createdAtDecision));
  if(q.length>28)q.splice(28);
};

function ft043LongRangeOpponent(session,probe,recent){
  const pmap=ft043ProvisionalTierMap(session),idxMap=ft030TierIndexMap(session.tierIds),ranked=session.localOrder||[],currentTier=idxMap.get(pmap.get(probe.id));
  if(currentTier==null)return null;
  const sign=probe.direction==='up'?-1:1,maxHop=probe.strength==='extreme'?2:1;
  const target=Math.max(0,Math.min(session.tierIds.length-1,currentTier+sign*maxHop));
  if(target===currentTier)return null;
  let best=null,bestScore=-Infinity;
  for(const other of session.candidateIds||[]){
    if(other===probe.id||recent.has(ft030PairKey(probe.id,other)))continue;
    const oi=idxMap.get(pmap.get(other));if(oi==null)continue;
    const delta=(oi-currentTier)*sign;if(delta<1||delta>2)continue;
    const targetFit=1-Math.min(1,Math.abs(oi-target)/2),coverage=Math.max(0,4-ft030SessionComparisonCount(session,other)),repeat=ft039SessionPairCount(session,probe.id,other);
    const ri=ranked.indexOf(probe.id),rj=ranked.indexOf(other),dist=ri<0||rj<0?0:Math.abs(ri-rj)/Math.max(1,ranked.length-1);
    const score=targetFit*2.5+coverage*.45+dist*.9-Math.log2(repeat+1)*1.8+Math.random()*.12;
    if(score>bestScore){bestScore=score;best=other;}
  }
  return best?[probe.id,best]:null;
}
function ft043ChooseDueLongRangeProbe(session){
  const level=ft040DecisionLevel(session);if(['three','binary'].includes(level))return null;
  const q=ft039FollowUps(session),now=Number(session.decisions)||0,recent=ft042RecentPairSet(session);
  for(let i=0;i<q.length;i++){
    const p=q[i];if(!p?.ft043LongRange)continue;
    if(!p.id||!session.candidateIds.includes(p.id)){q.splice(i--,1);continue;}
    if(Number(p.dueAt)>now)continue;
    const pair=ft043LongRangeOpponent(session,p,recent);
    if(pair){q.splice(i,1);return pair;}
    q.splice(i--,1);
  }
  return null;
}
ft030ChoosePair=function(session){
  if(session?.gameMode==='validate'){
    const probe=ft043ChooseDueLongRangeProbe(session);if(probe)return probe;
  }
  return ft043BaseChoosePair(session);
};

function ft043NormalizeVersion(){
  if(!state?.project)return;state.project.settings ||= {};
  try{ft030SaveQueued();}catch(_){ }
}
function ft043Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft042RecentPairSet!=='function'){
    if(attempt<180)setTimeout(()=>ft043Init(attempt+1),100);return;
  }
  ft043NormalizeVersion();
  const cross=document.querySelector('#pgAllowTierChanges');if(cross&&!cross.dataset.ft043Touched)cross.checked=true;
  if(cross&&!cross.dataset.ft043Bound){cross.dataset.ft043Bound='1';cross.addEventListener('change',()=>{cross.dataset.ft043Touched='1';});}
  const s=ft030EnsurePreferenceGame()?.session;if(s&&!document.querySelector('#pgGamePanel')?.hidden)ft030RenderGame();
  console.info('[Furry Tier Maker v0.4.3] Long Range + wrapped results active (original images, no thumbnails):',FT043_ENGINE);
}

ft043Init();
