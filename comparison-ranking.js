// Furry Tier Maker v0.3.7
// Preference Game recalibration mode + 50/100/150 session depth,
// ArrowDown tie shortcut, pointer-based result editing and multi-move scroll restore.

const FT037_DEPTH_MULTIPLIER={quick:.50,normal:1,deep:1.50};
let ft037ResultPointer=null;
let ft037ResultGhost=null;
let ft037ResultDropCard=null;
let ft037ResultDropStage=null;
let ft037ResultSuppressClickUntil=0;

function ft037Clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function ft037SessionRatio(session){return session?.targetDecisions?ft037Clamp((Number(session.decisions)||0)/Math.max(1,Number(session.targetDecisions)||1),0,1):0;}

// v0.3.7 uses exactly 50% / 100% / 150% for new sessions.
ft030TargetDecisions=function(mode,n,windowSize=10){
  const base=typeof ft032BaseTargetDecisions==='function'
    ? ft032BaseTargetDecisions(mode,n,windowSize)
    : (mode==='boundary'?Math.max(30,20+Math.max(10,Number(windowSize)||10)*3):n<=30?Math.max(24,n*3):Math.min(420,Math.max(50,Math.round(n*1.75))));
  const depth=(typeof ft032DepthMode!=='undefined'?ft032DepthMode:'normal');
  const mult=FT037_DEPTH_MULTIPLIER[depth]||1;
  return Math.max(12,Math.min(680,Math.round(base*mult)));
};

function ft037RecalibrationBand(session){
  const phase=ft030PhaseFor(session);
  if(phase==='seven')return {phase,min:.18,max:1,ideal:.62,coverage:4};
  if(phase==='five')return {phase,min:.07,max:.62,ideal:.30,coverage:4};
  if(phase==='three')return {phase,min:.015,max:.20,ideal:.075,coverage:3};
  return {phase,min:0,max:.045,ideal:.012,coverage:3};
}

function ft037DistanceFit(norm,band){
  if(norm<band.min||norm>band.max)return -2.5-Math.min(2,Math.abs(norm-band.ideal)*3);
  const span=Math.max(.025,Math.max(band.ideal-band.min,band.max-band.ideal));
  return Math.max(0,1-Math.abs(norm-band.ideal)/span);
}

function ft037ChooseRecalibrationPair(session){
  const ranked=ft030RankedCandidates(session),n=ranked.length;
  if(n<2)return null;
  const band=ft037RecalibrationBand(session);
  const attempts=Math.min(520,Math.max(120,n*2));
  let best=null,bestScore=-Infinity;

  // Search a broad random sample instead of only inspecting neighbours. Session coverage
  // receives a strong bonus so a few characters cannot monopolize the round.
  for(let attempt=0;attempt<attempts;attempt++){
    let i=Math.floor(Math.random()*n),j=Math.floor(Math.random()*n);
    if(i===j){j=(j+1+Math.floor(Math.random()*(n-1)))%n;}
    if(i>j)[i,j]=[j,i];
    const gap=j-i,norm=gap/Math.max(1,n-1);
    const a=ranked[i],b=ranked[j];
    const ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b);
    const ra=ft030Rating(a),rb=ft030Rating(b),pairCount=ft030PairCount(a,b);
    const coverage=Math.max(0,band.coverage-ca)+Math.max(0,band.coverage-cb);
    const fit=ft037DistanceFit(norm,band);
    const uncertainty=(ra.uncertainty+rb.uncertainty);
    const repeated=Math.log2(pairCount+1);
    const imbalance=Math.abs(ca-cb);
    // A little noise keeps the game genuinely exploratory while the other terms
    // keep repetitions and overexposed characters under control.
    const score=fit*3.0+coverage*.62+uncertainty*.72-repeated*1.9-imbalance*.08+Math.random()*.65;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }

  // Final phase must be very local. Guarantee that at least one near-neighbour pair
  // is considered, even if random sampling above missed it.
  if(band.phase==='binary'){
    const maxGap=Math.max(1,Math.min(4,n-1));
    for(let i=0;i<n-1;i++)for(let gap=1;gap<=maxGap&&i+gap<n;gap++){
      const a=ranked[i],b=ranked[i+gap],ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b);
      const pairCount=ft030PairCount(a,b),ra=ft030Rating(a),rb=ft030Rating(b);
      const coverage=Math.max(0,3-ca)+Math.max(0,3-cb);
      const score=4.4/(gap+.25)+coverage*.55+(ra.uncertainty+rb.uncertainty)*.55-Math.log2(pairCount+1)*1.9+Math.random()*.12;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best;
}

// Route the new mode through its own global-to-local matcher while preserving every
// existing Preference Game mode unchanged.
ft030ChoosePair=function(session){
  const choose=()=>session.gameMode==='recalibrate'
    ? ft037ChooseRecalibrationPair(session)
    : session.gameMode==='validate'
      ? ft030ChooseValidatePair(session)
      : session.gameMode==='boundary'
        ? ft030ChooseBoundaryPair(session)
        : ft030ChooseOrderPair(session);
  let pair=choose();
  if(!pair&&session.candidateIds.length>=2)pair=ft030Sample(session.candidateIds,2);
  if(pair&&session.lastPairKey===ft030PairKey(...pair)&&session.candidateIds.length>2){
    const retry=choose();if(retry)pair=retry;
  }
  return pair;
};

function ft037RecalibrationKFactor(session,a,b){
  if(session?.gameMode!=='recalibrate')return 1;
  const ranked=ft030RankedCandidates(session),n=ranked.length;
  const ia=ranked.indexOf(a),ib=ranked.indexOf(b);
  if(ia<0||ib<0||n<2)return 1;
  const norm=Math.abs(ia-ib)/Math.max(1,n-1),phase=ft030PhaseFor(session);
  // Distant surprises need enough authority to repair a badly seeded ranking.
  // As the round converges, the multiplier falls back to normal so final neighbours
  // are not thrown around aggressively.
  if(phase==='seven')return 1+Math.min(1.25,norm*1.65);
  if(phase==='five')return 1+Math.min(.70,norm*1.10);
  if(phase==='three')return 1+Math.min(.25,norm*.60);
  return 1;
}

// Same rating model as v0.3.3, with an adaptive K only for Recalibrar.
ft030Answer=function(choice){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s?.currentPair)return;
  const phase=ft030PhaseFor(s);
  if(phase!=='seven'&&(choice==='extreme-a'||choice==='extreme-b'))return;
  if(!['seven','five'].includes(phase)&&(choice==='strong-a'||choice==='strong-b'))return;
  if(phase==='binary'&&!['a','b'].includes(choice))return;
  const [a,b]=s.currentPair,ra=ft030Rating(a),rb=ft030Rating(b);
  const beforeA={...ra},beforeB={...rb},pairBefore=ft030PairCount(a,b),countsBefore={...(s.sessionCounts||{})};
  let result=.5,weight=.8,strength='tie';
  if(choice==='extreme-a'){result=1;weight=2.75;strength='extreme';}
  else if(choice==='strong-a'){result=1;weight=1.75;strength='strong';}
  else if(choice==='a'){result=1;weight=1;strength='normal';}
  else if(choice==='b'){result=0;weight=1;strength='normal';}
  else if(choice==='strong-b'){result=0;weight=1.75;strength='strong';}
  else if(choice==='extreme-b'){result=0;weight=2.75;strength='extreme';}
  const expected=1/(1+Math.exp((rb.score-ra.score)/95));
  const recalibrationFactor=ft037RecalibrationKFactor(s,a,b);
  const k=30*(.65+(ra.uncertainty+rb.uncertainty)/2)*recalibrationFactor;
  const delta=k*weight*(result-expected);
  ra.score+=delta;rb.score-=delta;
  const decay=strength==='extreme'?.72:strength==='strong'?.82:result===.5?.92:.89;
  ra.uncertainty=Math.max(.08,ra.uncertainty*decay);rb.uncertainty=Math.max(.08,rb.uncertainty*decay);
  ra.comparisons++;rb.comparisons++;
  if(result===.5){ra.ties++;rb.ties++;}
  else if(result===1){ra.wins++;rb.losses++;if(strength==='strong'||strength==='extreme'){ra.strongWins++;rb.strongLosses++;}}
  else{rb.wins++;ra.losses++;if(strength==='strong'||strength==='extreme'){rb.strongWins++;ra.strongLosses++;}}
  ra.updatedAt=rb.updatedAt=new Date().toISOString();ft030PairBump(a,b,1);
  s.sessionCounts ||= {};s.sessionCounts[a]=(s.sessionCounts[a]||0)+1;s.sessionCounts[b]=(s.sessionCounts[b]||0)+1;
  s.history ||= [];s.history.push({a,b,beforeA,beforeB,pairBefore,countsBefore,decisionsBefore:s.decisions,choice});if(s.history.length>40)s.history.shift();
  s.decisions++;s.updatedAt=new Date().toISOString();s.phase=ft030PhaseFor(s);s.lastPairKey=ft030PairKey(a,b);s.currentPair=ft030ChoosePair(s);ft030SaveQueued();ft030RenderGame();
  if(s.decisions===s.targetDecisions)setTimeout(()=>ft030OpenResult(),180);
};

const ft037BaseRenderGame=ft030RenderGame;
ft030RenderGame=function(){
  ft037BaseRenderGame();
  const s=ft030EnsurePreferenceGame()?.session;if(!s)return;
  if(s.gameMode==='recalibrate'){
    const title=document.querySelector('#pgSessionTitle');if(title)title.textContent='Recalibrar';
    const chip=document.querySelector('#pgPhaseLabel');
    const phase=ft030PhaseFor(s);
    if(chip)chip.textContent=phase==='seven'?'Exploración global':phase==='five'?'Mezcla amplia':phase==='three'?'Refinamiento':'Posición final';
  }
};

const ft037BaseSetupHint=ft030UpdateSetupHint;
ft030UpdateSetupHint=function(){
  if(ft030GameMode==='recalibrate'){
    const hint=document.querySelector('#pgSetupHint');
    if(hint)hint.textContent='Recalibrar empieza mezclando personajes de toda la zona elegida; luego reduce la distancia hasta terminar con vecinos y fijar mejor los puestos.';
    return;
  }
  ft037BaseSetupHint();
};

// ArrowDown = empate whenever the current phase still allows ties.
function ft037InstallTieShortcut(){
  document.addEventListener('keydown',e=>{
    const target=e.target,isTyping=target?.closest?.('input,select,textarea,[contenteditable="true"]');
    const modalOpen=document.querySelector('dialog[open]');
    if(ft030UiMode!=='preference'||document.querySelector('#pgGamePanel')?.hidden||isTyping||modalOpen)return;
    const s=ft030EnsurePreferenceGame()?.session;if(!s?.currentPair)return;
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.key!=='ArrowDown'||ft030PhaseFor(s)==='binary')return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();ft030Answer('tie');
  },{capture:true});
}

// ---------------------------------------------------------------------------
// Pointer-based manual editing in the final result. This intentionally avoids
// native HTML5 drag/drop, the same class of conflict that affected group drag.
// ---------------------------------------------------------------------------
function ft037ResultInteractive(target){return !!target?.closest?.('button:not(.pg-result-card),input,select,textarea,a,label,[contenteditable="true"]');}
function ft037ResultCandidate(target){
  if(!ft034ManualEdit||ft037ResultInteractive(target))return null;
  const card=target?.closest?.('.pg-result-stage.proposed .pg-result-card[data-result-id]');
  const stage=card?.closest?.('.pg-result-stage.proposed[data-result-proposal-tier]');
  if(!card||!stage)return null;
  return {card,stage,id:card.dataset.resultId,tierId:stage.dataset.resultProposalTier};
}
function ft037ResultClearHints(){
  ft037ResultDropCard?.classList?.remove('drop-before','drop-after');ft037ResultDropCard=null;
  ft037ResultDropStage?.classList?.remove('ft037-result-drop-stage');ft037ResultDropStage=null;
}
function ft037ResultBuildGhost(card){
  ft037ResultGhost?.remove();
  const ghost=document.createElement('div');ghost.className='ft037-result-ghost';
  const img=card.querySelector('img');if(img?.src){const mini=document.createElement('img');mini.src=img.src;mini.alt='';ghost.append(mini);}
  const label=document.createElement('strong');label.textContent=card.querySelector('small')?.textContent||'Mover personaje';ghost.append(label);
  document.body.append(ghost);ft037ResultGhost=ghost;return ghost;
}
function ft037ResultMoveGhost(x,y){if(ft037ResultGhost)ft037ResultGhost.style.transform=`translate3d(${Math.round(x+16)}px,${Math.round(y+16)}px,0)`;}
function ft037ResultHit(x,y){
  const el=document.elementFromPoint(x,y);if(!el)return {stage:null,card:null,after:false};
  const stage=el.closest?.('.pg-result-stage.proposed[data-result-proposal-tier]');
  if(!stage)return {stage:null,card:null,after:false};
  const card=el.closest?.('.pg-result-card[data-result-id]');
  let after=false;if(card){const r=card.getBoundingClientRect();after=x>r.left+r.width/2;}
  return {stage,card,after};
}
function ft037ResultUpdateDrop(){
  const d=ft037ResultPointer;if(!d?.dragging)return;
  ft037ResultClearHints();ft037ResultMoveGhost(d.x,d.y);
  const hit=ft037ResultHit(d.x,d.y);if(!hit.stage)return;
  ft037ResultDropStage=hit.stage;hit.stage.classList.add('ft037-result-drop-stage');
  if(hit.card&&hit.card.dataset.resultId!==d.id){
    ft037ResultDropCard=hit.card;hit.card.classList.add(hit.after?'drop-after':'drop-before');
  }
}
function ft037ResultPointerDown(e){
  if(e.button!==0||!e.isPrimary)return;
  const c=ft037ResultCandidate(e.target);if(!c)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  ft037ResultPointer={pointerId:e.pointerId,sourceCard:c.card,id:c.id,tierId:c.tierId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,dragging:false};
  try{c.card.setPointerCapture?.(e.pointerId);}catch(_){ }
}
function ft037ResultPointerMove(e){
  const d=ft037ResultPointer;if(!d||e.pointerId!==d.pointerId)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();d.x=e.clientX;d.y=e.clientY;
  if(!d.dragging){if(Math.hypot(d.x-d.startX,d.y-d.startY)<5)return;d.dragging=true;document.body.classList.add('ft037-result-pointer-drag');d.sourceCard.classList.add('dragging');ft037ResultBuildGhost(d.sourceCard);}
  ft037ResultUpdateDrop();
}
function ft037ResultFinish(e,cancel=false){
  const d=ft037ResultPointer;if(!d||(e&&e.pointerId!==d.pointerId))return;
  if(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
  ft037ResultPointer=null;try{d.sourceCard?.releasePointerCapture?.(d.pointerId);}catch(_){ }
  const hit=d.dragging&&!cancel?ft037ResultHit(d.x,d.y):{stage:null,card:null,after:false};
  d.sourceCard?.classList?.remove('dragging');document.body.classList.remove('ft037-result-pointer-drag');
  ft037ResultGhost?.remove();ft037ResultGhost=null;ft037ResultClearHints();
  if(!d.dragging||cancel||!hit.stage)return;
  const targetId=hit.card?.dataset.resultId||null,targetTier=hit.stage.dataset.resultProposalTier;
  ft034ApplyManualDrop(d.id,targetId,targetTier,hit.after);
  ft037ResultSuppressClickUntil=performance.now()+450;
}
function ft037InstallResultPointerEditor(){
  window.addEventListener('pointerdown',ft037ResultPointerDown,true);
  window.addEventListener('pointermove',ft037ResultPointerMove,true);
  window.addEventListener('pointerup',e=>ft037ResultFinish(e,false),true);
  window.addEventListener('pointercancel',e=>ft037ResultFinish(e,true),true);
  window.addEventListener('dragstart',e=>{
    if(ft034ManualEdit&&e.target.closest?.('.pg-result-stage.proposed .pg-result-card[data-result-id]')){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
  },true);
  window.addEventListener('click',e=>{
    if(performance.now()<ft037ResultSuppressClickUntil&&e.target.closest?.('.pg-result-card[data-result-id]')){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
  },true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&ft037ResultPointer){e.preventDefault();ft037ResultFinish(null,true);}},true);
}

// Preserve vertical position across the reload used by multi-selection moves.
function ft037InstallMultiMoveScrollRestore(){
  if(typeof ft035MoveSelection==='function'){
    const base=ft035MoveSelection;
    ft035MoveSelection=async function(zone,event){
      try{history.scrollRestoration='manual';}catch(_){ }
      try{sessionStorage.setItem('ftm037MultiMoveScroll',JSON.stringify({x:scrollX,y:scrollY,t:Date.now()}));}catch(_){ }
      return base(zone,event);
    };
  }
  let saved=null;try{saved=JSON.parse(sessionStorage.getItem('ftm037MultiMoveScroll')||'null');sessionStorage.removeItem('ftm037MultiMoveScroll');}catch(_){ }
  if(saved&&Date.now()-Number(saved.t||0)<15000){
    try{history.scrollRestoration='manual';}catch(_){ }
    const restore=()=>scrollTo(Number(saved.x)||0,Number(saved.y)||0);
    requestAnimationFrame(()=>{restore();requestAnimationFrame(restore);setTimeout(restore,180);});
  }
}

function ft037NormalizeVersion(){
  if(!state?.project)return;
  state.project.settings ||= {};
  try{ft030SaveQueued();}catch(_){ }
}

function ft037Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030ChoosePair!=='function'){
    if(attempt<120)setTimeout(()=>ft037Init(attempt+1),100);return;
  }
  ft037InstallTieShortcut();
  ft037InstallResultPointerEditor();
  ft037InstallMultiMoveScrollRestore();
  ft037NormalizeVersion();
  if(typeof ft030UpdateSetupHint==='function')ft030UpdateSetupHint();
}

ft037Init();


// Furry Tier Maker v0.3.8
// Adaptive recalibration follow-ups, 9-choice calibration, five session lengths,
// and cascade-only TOP adjustment (overflow moves downward; holes stay untouched).

const FT038_DEPTH_MULTIPLIER={express:.25,quick:.50,normal:1,extended:1.50,deep:2.00};
const FT038_DEPTH_MODES=Object.keys(FT038_DEPTH_MULTIPLIER);

function ft038RandInt(min,max){min=Math.ceil(min);max=Math.floor(max);return Math.floor(Math.random()*(max-min+1))+min;}
function ft038Clone(value){try{return structuredClone(value);}catch(_){return JSON.parse(JSON.stringify(value));}}

// ---------------------------------------------------------------------------
// Five session lengths: Express 25 / Quick 50 / Normal 100 / Extended 150 / Deep 200.
// ---------------------------------------------------------------------------
ft032DepthLabel=function(mode=ft032DepthMode){
  return mode==='express'?'Express':mode==='quick'?'Rápida':mode==='extended'?'Extendida':mode==='deep'?'Profunda':'Normal';
};

ft032SetDepth=function(mode){
  if(!FT038_DEPTH_MODES.includes(mode))mode='normal';
  ft032DepthMode=mode;
  document.querySelectorAll('#pgDepthChoices [data-pg-depth]').forEach(btn=>btn.classList.toggle('active',btn.dataset.pgDepth===mode));
  const el=document.querySelector('#pgDepthEstimate');if(el)el.textContent=ft032DepthLabel(mode);
  if(state?.project?.settings){
    state.project.settings.preferenceSessionDepth=mode;
    if(typeof ft030SaveQueued==='function')ft030SaveQueued();
  }
};

ft030TargetDecisions=function(mode,n,windowSize=10){
  const base=typeof ft032BaseTargetDecisions==='function'
    ? ft032BaseTargetDecisions(mode,n,windowSize)
    : (mode==='boundary'?Math.max(30,20+Math.max(10,Number(windowSize)||10)*3):mode==='validate'?Math.min(260,Math.max(35,Math.round(n*.85))):n<=30?Math.max(24,n*3):Math.min(420,Math.max(50,Math.round(n*1.75))));
  const mult=FT038_DEPTH_MULTIPLIER[ft032DepthMode]||1;
  // Deep sessions can now be twice Normal. Keep a generous ceiling for very large pools.
  return Math.max(6,Math.min(900,Math.round(base*mult)));
};

// Slightly longer global exploration, then increasingly local refinement.
ft030PhaseFor=function(session){
  const ratio=session?.targetDecisions?session.decisions/session.targetDecisions:0;
  if(ratio<.40)return 'seven';
  if(ratio<.70)return 'five';
  if(ratio<.90)return 'three';
  return 'binary';
};

ft030PhaseLabel=function(phase){
  return phase==='seven'?'Calibración amplia':phase==='five'?'Calibración':phase==='three'?'Refinamiento':'Decisión final';
};

// Make Recalibrar more global in the beginning and very local at the end.
ft037RecalibrationBand=function(session){
  const phase=ft030PhaseFor(session);
  if(phase==='seven')return {phase,min:.25,max:1,ideal:.70,coverage:3};
  if(phase==='five')return {phase,min:.10,max:.72,ideal:.36,coverage:3};
  if(phase==='three')return {phase,min:.015,max:.18,ideal:.065,coverage:2};
  return {phase,min:0,max:.032,ideal:.008,coverage:2};
};

// ---------------------------------------------------------------------------
// Strong / extreme follow-up queue.
// Hot: selected winner returns after 5-8 completed decisions.
// Fire: selected winner returns after 7-10 completed decisions.
// Hearts / slight arrows do not create a forced follow-up.
// ---------------------------------------------------------------------------
function ft038FollowUps(session){
  if(!Array.isArray(session.followUps))session.followUps=[];
  return session.followUps;
}

function ft038ScheduleFollowUp(session,id,strength){
  if(session?.gameMode!=='recalibrate'||!id||!['extreme','strong'].includes(strength))return;
  const queue=ft038FollowUps(session);
  // One pending investigation per character. A new strong answer restarts its cooldown.
  for(let i=queue.length-1;i>=0;i--)if(queue[i]?.id===id)queue.splice(i,1);
  const cooldown=strength==='extreme'?ft038RandInt(5,8):ft038RandInt(7,10);
  queue.push({id,strength,dueAt:(Number(session.decisions)||0)+cooldown,createdAtDecision:Number(session.decisions)||0});
  queue.sort((a,b)=>(a.dueAt-b.dueAt)||(a.createdAtDecision-b.createdAtDecision));
  if(queue.length>18)queue.splice(18);
}

function ft038CoolingIds(session){
  const now=Number(session.decisions)||0,out=new Set();
  for(const f of ft038FollowUps(session))if(f?.id&&Number(f.dueAt)>now)out.add(f.id);
  return out;
}

function ft038FollowUpGap(session,strength,n){
  const phase=ft030PhaseFor(session);
  let lo=.08,hi=.16;
  if(strength==='extreme'){
    if(phase==='seven'){lo=.30;hi=.62;}
    else if(phase==='five'){lo=.18;hi=.38;}
    else if(phase==='three'){lo=.06;hi=.16;}
    else{lo=.01;hi=.04;}
  }else{
    if(phase==='seven'){lo=.18;hi=.38;}
    else if(phase==='five'){lo=.11;hi=.26;}
    else if(phase==='three'){lo=.04;hi=.11;}
    else{lo=.01;hi=.03;}
  }
  const frac=lo+Math.random()*(hi-lo);
  return Math.max(1,Math.min(n-1,Math.round(frac*Math.max(1,n-1))));
}

function ft038OpponentForFollowUp(session,follow){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const idx=ranked.indexOf(follow.id);if(idx<0)return null;
  const gap=ft038FollowUpGap(session,follow.strength,n);
  // A decisive winner is challenged upward first. If already too close to the top,
  // use a comparably distant lower rival instead of repeating a neighbour.
  let target=idx-gap;
  if(target<0)target=Math.min(n-1,idx+gap);
  const radius=Math.max(2,Math.round(gap*.22));
  let best=null,bestScore=-Infinity;
  for(let j=Math.max(0,target-radius);j<=Math.min(n-1,target+radius);j++){
    const other=ranked[j];if(!other||other===follow.id)continue;
    if(session.lastPairKey===ft030PairKey(follow.id,other)&&n>2)continue;
    const distance=Math.abs(j-idx),pairCount=ft030PairCount(follow.id,other);
    const targetFit=1-Math.min(1,Math.abs(j-target)/Math.max(1,radius));
    const under=Math.max(0,2-ft030SessionComparisonCount(session,other));
    const score=targetFit*2.8+(distance/Math.max(1,n-1))*1.2+under*.22-Math.log2(pairCount+1)*1.2+Math.random()*.12;
    if(score>bestScore){bestScore=score;best=other;}
  }
  if(!best){
    const alternatives=ranked.filter(id=>id!==follow.id);
    best=alternatives[Math.floor(Math.random()*alternatives.length)]||null;
  }
  return best?[follow.id,best]:null;
}

function ft038ChooseDueFollowUp(session){
  const queue=ft038FollowUps(session),now=Number(session.decisions)||0;
  for(let i=0;i<queue.length;i++){
    const f=queue[i];
    if(!f?.id||!session.candidateIds.includes(f.id)){queue.splice(i--,1);continue;}
    if(Number(f.dueAt)>now)continue;
    const pair=ft038OpponentForFollowUp(session,f);
    queue.splice(i,1);
    if(pair)return pair;
    i--;
  }
  return null;
}

function ft038ChooseNormalRecalibrationPair(session){
  const cooling=ft038CoolingIds(session);
  let fallback=null;
  // Keep a scheduled winner out of random matchmaking until its cooldown expires.
  for(let i=0;i<16;i++){
    const pair=ft037ChooseRecalibrationPair(session);if(!pair)break;
    fallback ||= pair;
    if(!pair.some(id=>cooling.has(id)))return pair;
  }
  const eligible=session.candidateIds.filter(id=>!cooling.has(id));
  if(eligible.length>=2){
    // Simple broad fallback if random sampling repeatedly hit cooling characters.
    const ranked=ft030RankedCandidates(session).filter(id=>!cooling.has(id));
    const band=ft037RecalibrationBand(session);let best=null,bestScore=-Infinity;
    const attempts=Math.min(300,Math.max(80,ranked.length*2));
    for(let k=0;k<attempts;k++){
      let i=Math.floor(Math.random()*ranked.length),j=Math.floor(Math.random()*ranked.length);if(i===j)continue;if(i>j)[i,j]=[j,i];
      const norm=(j-i)/Math.max(1,ranked.length-1),fit=ft037DistanceFit(norm,band),a=ranked[i],b=ranked[j];
      const score=fit*3-Math.log2(ft030PairCount(a,b)+1)*1.5+Math.random()*.4;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
    if(best)return best;
  }
  return fallback;
}

ft030ChoosePair=function(session){
  const choose=()=>{
    if(session.gameMode==='recalibrate')return ft038ChooseDueFollowUp(session)||ft038ChooseNormalRecalibrationPair(session);
    if(session.gameMode==='validate')return ft030ChooseValidatePair(session);
    if(session.gameMode==='boundary')return ft030ChooseBoundaryPair(session);
    return ft030ChooseOrderPair(session);
  };
  let pair=choose();
  if(!pair&&session.candidateIds.length>=2)pair=ft030Sample(session.candidateIds,2);
  if(pair&&session.lastPairKey===ft030PairKey(...pair)&&session.candidateIds.length>2){const retry=choose();if(retry)pair=retry;}
  return pair;
};

// ---------------------------------------------------------------------------
// 9 -> 7 -> 5 -> 2 decision ladder.
// 🥵 🔥 ❤️ 👈 🤝 👉 ❤️ 🔥 🥵
// ---------------------------------------------------------------------------
ft030UpdatePhaseUi=function(session){
  session.phase=ft030PhaseFor(session);const phase=session.phase;
  const phaseEl=document.querySelector('#pgPhaseLabel');if(phaseEl)phaseEl.textContent=ft030PhaseLabel(phase);
  document.querySelectorAll('[data-pg-choice="extreme-a"],[data-pg-choice="extreme-b"]').forEach(b=>b.hidden=phase!=='seven');
  document.querySelectorAll('[data-pg-choice="strong-a"],[data-pg-choice="strong-b"]').forEach(b=>b.hidden=!['seven','five'].includes(phase));
  document.querySelectorAll('[data-pg-choice="slight-a"],[data-pg-choice="slight-b"]').forEach(b=>b.hidden=phase==='binary');
  const tie=document.querySelector('[data-pg-choice="tie"]');if(tie)tie.hidden=phase==='binary';
  const a=document.querySelector('[data-pg-choice="a"] strong'),b=document.querySelector('[data-pg-choice="b"] strong');
  if(a)a.textContent=phase==='binary'?'Elegir A':'Prefiero A';if(b)b.textContent=phase==='binary'?'Elegir B':'Prefiero B';
  const ratio=Math.min(1,session.decisions/Math.max(1,session.targetDecisions));
  const bar=document.querySelector('#pgProgressBar');if(bar)bar.style.width=`${Math.round(ratio*100)}%`;
  const progress=document.querySelector('#pgProgressText');
  if(progress)progress.textContent=session.decisions>=session.targetDecisions
    ? `Ronda ${ft032DepthLabel(session.depthMode||ft032DepthMode).toLowerCase()} lista para revisar · puedes seguir jugando o ver el resultado`
    : `${ft030PhaseLabel(phase)} · ${session.decisions} de unas ${session.targetDecisions} decisiones · sesión ${ft032DepthLabel(session.depthMode||ft032DepthMode).toLowerCase()}`;
};

ft030Answer=function(choice){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s?.currentPair)return;
  const phase=ft030PhaseFor(s);
  if(phase!=='seven'&&(choice==='extreme-a'||choice==='extreme-b'))return;
  if(!['seven','five'].includes(phase)&&(choice==='strong-a'||choice==='strong-b'))return;
  if(phase==='binary'&&!['a','b'].includes(choice))return;
  const allowed=['extreme-a','strong-a','a','slight-a','tie','slight-b','b','strong-b','extreme-b'];if(!allowed.includes(choice))return;

  const [a,b]=s.currentPair,ra=ft030Rating(a),rb=ft030Rating(b);
  const beforeA={...ra},beforeB={...rb},pairBefore=ft030PairCount(a,b),countsBefore={...(s.sessionCounts||{})};
  const followUpsBefore=ft038Clone(ft038FollowUps(s));
  let result=.5,weight=.8,strength='tie',winner=null;
  if(choice==='extreme-a'){result=1;weight=2.75;strength='extreme';winner=a;}
  else if(choice==='strong-a'){result=1;weight=1.75;strength='strong';winner=a;}
  else if(choice==='a'){result=1;weight=1;strength='normal';winner=a;}
  else if(choice==='slight-a'){result=1;weight=.55;strength='slight';winner=a;}
  else if(choice==='slight-b'){result=0;weight=.55;strength='slight';winner=b;}
  else if(choice==='b'){result=0;weight=1;strength='normal';winner=b;}
  else if(choice==='strong-b'){result=0;weight=1.75;strength='strong';winner=b;}
  else if(choice==='extreme-b'){result=0;weight=2.75;strength='extreme';winner=b;}

  const expected=1/(1+Math.exp((rb.score-ra.score)/95));
  const recalibrationFactor=ft037RecalibrationKFactor(s,a,b);
  const k=30*(.65+(ra.uncertainty+rb.uncertainty)/2)*recalibrationFactor;
  const delta=k*weight*(result-expected);ra.score+=delta;rb.score-=delta;
  const decay=strength==='extreme'?.72:strength==='strong'?.82:strength==='slight'?.95:result===.5?.92:.89;
  ra.uncertainty=Math.max(.08,ra.uncertainty*decay);rb.uncertainty=Math.max(.08,rb.uncertainty*decay);
  ra.comparisons++;rb.comparisons++;
  if(result===.5){ra.ties++;rb.ties++;}
  else if(result===1){ra.wins++;rb.losses++;if(strength==='strong'||strength==='extreme'){ra.strongWins++;rb.strongLosses++;}}
  else{rb.wins++;ra.losses++;if(strength==='strong'||strength==='extreme'){rb.strongWins++;ra.strongLosses++;}}
  ra.updatedAt=rb.updatedAt=new Date().toISOString();ft030PairBump(a,b,1);
  s.sessionCounts ||= {};s.sessionCounts[a]=(s.sessionCounts[a]||0)+1;s.sessionCounts[b]=(s.sessionCounts[b]||0)+1;
  s.history ||= [];s.history.push({a,b,beforeA,beforeB,pairBefore,countsBefore,followUpsBefore,decisionsBefore:s.decisions,choice});if(s.history.length>50)s.history.shift();
  s.decisions++;
  if(winner&&(strength==='extreme'||strength==='strong'))ft038ScheduleFollowUp(s,winner,strength);
  s.updatedAt=new Date().toISOString();s.phase=ft030PhaseFor(s);s.lastPairKey=ft030PairKey(a,b);s.currentPair=ft030ChoosePair(s);ft030SaveQueued();ft030RenderGame();
  if(s.decisions===s.targetDecisions)setTimeout(()=>ft030OpenResult(),180);
};

ft030Undo=function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.history?.length)return;const h=s.history.pop();
  ft030EnsurePreferenceGame().ratings[h.a]=h.beforeA;ft030EnsurePreferenceGame().ratings[h.b]=h.beforeB;
  const key=ft030PairKey(h.a,h.b);if(h.pairBefore)ft030EnsurePreferenceGame().pairCounts[key]=h.pairBefore;else delete ft030EnsurePreferenceGame().pairCounts[key];
  s.sessionCounts=h.countsBefore||{};if(Array.isArray(h.followUpsBefore))s.followUps=ft038Clone(h.followUpsBefore);
  s.decisions=h.decisionsBefore;s.currentPair=[h.a,h.b];s.phase=ft030PhaseFor(s);ft030SaveQueued();ft030RenderGame();
};

// ---------------------------------------------------------------------------
// Cascade-only TOP adjustment.
// Example: tier A has 253/250 => remove its last 3 and PREPEND them to tier B.
// If B then exceeds its own capacity, B's new last overflow is pushed to C, etc.
// Under-filled tiers are never filled from below and no global flatten/sort occurs.
// ---------------------------------------------------------------------------
const ft038OldTopOpen=typeof ft035OpenTopAdjust==='function'?ft035OpenTopAdjust:null;
const ft038OldTopApply=typeof ft035ApplyTopAdjust==='function'?ft035ApplyTopAdjust:null;

function ft038ComputeCascadeTopRedistribution(){
  const tiers=ft030MainTiers(),limits=ft030TopLimits(),capacities=ft035CapacityMap(tiers,limits);
  const original=Object.fromEntries(tiers.map(t=>[t.id,[...(state.project.tierContents?.[t.id]||[])]]));
  const proposal=Object.fromEntries(tiers.map(t=>[t.id,[...original[t.id]]]));
  const movedIn=Object.fromEntries(tiers.map(t=>[t.id,0])),movedOut=Object.fromEntries(tiers.map(t=>[t.id,0]));
  const movedIds=new Set();let boundaryMoves=0;
  for(let i=0;i<tiers.length-1;i++){
    const tid=tiers[i].id,nextId=tiers[i+1].id,capacity=Math.max(0,Number(capacities[tid])||0);
    if(proposal[tid].length<=capacity)continue;
    const overflow=proposal[tid].splice(capacity); // literally the last characters in this tier
    if(!overflow.length)continue;
    proposal[nextId]=[...overflow,...proposal[nextId]]; // keep them immediately below the boundary
    movedOut[tid]+=overflow.length;movedIn[nextId]+=overflow.length;boundaryMoves+=overflow.length;
    overflow.forEach(id=>movedIds.add(id));
  }
  const rows=tiers.map(t=>({
    tier:t,capacity:capacities[t.id],oldCount:original[t.id].length,newCount:proposal[t.id].length,
    out:movedOut[t.id],in:movedIn[t.id]
  }));
  const last=tiers.at(-1),lastOverflow=last?Math.max(0,(proposal[last.id]?.length||0)-(capacities[last.id]||0)):0;
  return {tiers,original,proposal,rows,total:tiers.reduce((n,t)=>n+original[t.id].length,0),mode:'cascade',up:0,down:movedIds.size,boundaryMoves,lastOverflow};
}

ft030ComputeTopRedistribution=ft038ComputeCascadeTopRedistribution;

function ft038RenderTopAdjust(){
  const plan=ft038ComputeCascadeTopRedistribution();state.ft030TopAdjustPlan=plan;
  const changed=plan.rows.filter(r=>r.out||r.in||r.oldCount!==r.newCount);
  const summary=document.querySelector('#topAdjustSummary');
  if(summary){
    if(!changed.length){summary.innerHTML='Todos los tiers ya están dentro de sus límites. No hace falta empujar personajes.';summary.classList.remove('warning');}
    else{
      summary.innerHTML=`Se tocarán <strong>${changed.length}</strong> tiers. Solo se tomarán los <strong>últimos personajes de cada tier excedido</strong> y se empujarán hacia abajo en cascada. <strong>No se rellenará ningún hueco y ningún personaje subirá.</strong> ${plan.down.toLocaleString()} personaje${plan.down===1?'':'s'} será${plan.down===1?'':'n'} desplazado${plan.down===1?'':'s'} al menos un tier.${plan.lastOverflow?`<br><em>Atención: el último tier todavía quedaría excedido por ${plan.lastOverflow.toLocaleString()} porque no existe otro tier principal debajo.</em>`:''}`;
      summary.classList.toggle('warning',plan.lastOverflow>0);
    }
  }
  const preview=document.querySelector('#topAdjustPreview');
  if(preview)preview.innerHTML=plan.rows.map(r=>`<div class="top-adjust-row ${r.out||r.in?'changed':''}"><span class="top-adjust-swatch" style="background:${ft030Esc(r.tier.color||'#777')}"></span><strong>${ft030Esc(r.tier.name)}</strong><span>${ft030TopLabel(r.tier.id)}</span><span>${r.oldCount.toLocaleString()} → ${r.newCount.toLocaleString()}</span><small>${r.in?`+${r.in} reciben desde arriba`:''}${r.in&&r.out?' · ':''}${r.out?`−${r.out} últimos bajan`:''}${!r.in&&!r.out?'sin cambios':''}</small></div>`).join('');
  const apply=document.querySelector('#applyTopAdjustBtn');if(apply)apply.disabled=!changed.length;
  
}

function ft038OpenTopAdjust(){ft038RenderTopAdjust();document.querySelector('#topAdjustDialog')?.showModal();}

async function ft038ApplyTopAdjust(){
  const plan=state.ft030TopAdjustPlan||ft038ComputeCascadeTopRedistribution();
  const changed=plan.rows.some(r=>r.out||r.in||r.oldCount!==r.newCount);if(!changed)return;
  const btn=document.querySelector('#applyTopAdjustBtn');if(btn)btn.disabled=true;
  try{
    recordHistory('Ajustar TOPs');
    for(const t of plan.tiers)state.project.tierContents[t.id]=[...(plan.proposal[t.id]||[])];
    state.project.settings.lastTopAdjustMode='cascade-down-only';state.project.settings.lastTopAdjustAt=new Date().toISOString();
    await ft030PersistNow();ft030Toast('Excedentes empujados hacia abajo · deshacer disponible');finishListChange();
  }catch(err){
    finishListChange();if(btn)btn.disabled=false;ft030Toast('No se pudo guardar el ajuste de TOPs: '+(err?.message||err));
  }
}

ft035OpenTopAdjust=ft038OpenTopAdjust;
ft035ApplyTopAdjust=ft038ApplyTopAdjust;
ft035RenderTopAdjust=ft038RenderTopAdjust;
ft035ComputeTopRedistribution=()=>ft038ComputeCascadeTopRedistribution();

function ft038RebindTopAdjust(){
  const open=document.querySelector('#adjustTopsBtn'),apply=document.querySelector('#applyTopAdjustBtn');
  if(open&&ft038OldTopOpen)open.removeEventListener('click',ft038OldTopOpen);
  if(apply&&ft038OldTopApply)apply.removeEventListener('click',ft038OldTopApply);
  if(open){open.removeEventListener('click',ft038OpenTopAdjust);open.addEventListener('click',ft038OpenTopAdjust);}
  if(apply){apply.removeEventListener('click',ft038ApplyTopAdjust);apply.addEventListener('click',ft038ApplyTopAdjust);}
}

function ft038NormalizeVersion(){
  if(!state?.project)return;state.project.settings ||= {};
  const saved=state.project.settings.preferenceSessionDepth;
  ft032SetDepth(FT038_DEPTH_MODES.includes(saved)?saved:'normal');
  const s=ft030EnsurePreferenceGame()?.session;
  if(s){
    s.depthMode=FT038_DEPTH_MODES.includes(s.depthMode)?s.depthMode:'normal';
    s.followUps ||= [];s.phase=ft030PhaseFor(s);
  }
  try{ft030SaveQueued();}catch(_){ }
}

function ft038Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030ChoosePair!=='function'||typeof recordHistory!=='function'){
    if(attempt<120)setTimeout(()=>ft038Init(attempt+1),100);return;
  }
  ft038RebindTopAdjust();
  setTimeout(ft038RebindTopAdjust,250); // guard against async install order from v0.3.5
  ft038NormalizeVersion();
  if(typeof ft030UpdateSetupHint==='function')ft030UpdateSetupHint();
}

ft038Init();


// Furry Tier Maker v0.3.9
// Session-first Preference Game: historical rating no longer determines order or matchmaking.
// Adds aggressive directional probes, close-neighbour semantics for "por poco",
// selective TOP hole filling, result insertion across tiers, and Preference Game exit fix.

const FT039_ENGINE='session-order-v1';
const FT039_HISTORY_INFLUENCE=0;
const ft039LegacyRankedCandidates=ft030RankedCandidates;
const ft039LegacyBuildProposal=ft030BuildProposal;
const ft039LegacyApplyManualDrop=typeof ft034ApplyManualDrop==='function'?ft034ApplyManualDrop:null;

let ft039TopPullTiers=new Set();

function ft039Clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function ft039Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft039LocalPairKey(a,b){return ft030PairKey(a,b);}
function ft039SessionPairCount(session,a,b){return Number(session?.localPairCounts?.[ft039LocalPairKey(a,b)]||0);}
function ft039SetSessionPairCount(session,a,b,value){
  session.localPairCounts ||= {};
  const key=ft039LocalPairKey(a,b),v=Math.max(0,Number(value)||0);
  if(v)session.localPairCounts[key]=v;else delete session.localPairCounts[key];
}
function ft039BumpSessionPair(session,a,b,delta=1){
  ft039SetSessionPairCount(session,a,b,ft039SessionPairCount(session,a,b)+delta);
}

function ft039BaseCandidateOrder(session){
  const wanted=new Set(session.candidateIds||[]),seen=new Set(),out=[];
  for(const tid of session.tierIds||[]){
    for(const id of session.baseTierContents?.[tid]||[]){
      if(!wanted.has(id)||seen.has(id))continue;seen.add(id);out.push(id);
    }
  }
  for(const id of session.candidateIds||[]){if(!seen.has(id)){seen.add(id);out.push(id);}}
  return out;
}

function ft039LegacyMigrationOrder(session){
  const base=ft039BaseCandidateOrder(session);
  // Only used once when an already-started v0.3.8 session is resumed after updating.
  // New v0.3.9 sessions never seed from historical rating.
  if(!(Number(session.decisions)>0))return base;
  if(session.allowTierChanges){
    return [...base].sort((a,b)=>ft030Rating(b).score-ft030Rating(a).score || base.indexOf(a)-base.indexOf(b));
  }
  const rank=new Map(),out=[];
  for(const tid of session.tierIds||[]){
    const local=(session.baseTierContents?.[tid]||[]).filter(id=>base.includes(id));
    local.sort((a,b)=>ft030Rating(b).score-ft030Rating(a).score || (session.baseTierContents?.[tid]||[]).indexOf(a)-(session.baseTierContents?.[tid]||[]).indexOf(b));
    for(const id of local)if(!rank.has(id)){rank.set(id,true);out.push(id);}
  }
  for(const id of base)if(!rank.has(id))out.push(id);
  return out;
}

function ft039NormalizeLocalOrder(session){
  const wanted=new Set(session.candidateIds||[]),seen=new Set(),next=[];
  for(const id of session.localOrder||[]){if(wanted.has(id)&&!seen.has(id)){seen.add(id);next.push(id);}}
  for(const id of ft039BaseCandidateOrder(session)){if(!seen.has(id)){seen.add(id);next.push(id);}}
  session.localOrder=next;
}

function ft039EnsureSessionState(session){
  if(!session)return null;
  if(session.rankingEngine!==FT039_ENGINE||!Array.isArray(session.localOrder)){
    const migratedLegacy=Number(session.decisions)>0;
    session.localOrder=ft039LegacyMigrationOrder(session);
    session.rankingEngine=FT039_ENGINE;
    if(migratedLegacy){session.history=[];session.migratedFromLegacy=true;}
    session.rankingEngineStartedAt=new Date().toISOString();
    session.ratingInfluence=FT039_HISTORY_INFLUENCE;
    session.localPairCounts={};
    session.closePairs={};
    // Old v0.3.8 follow-ups depended on rating-space; restart the queue under the new engine.
    session.followUps=[];
  }
  ft039NormalizeLocalOrder(session);
  session.localPairCounts ||= {};
  session.closePairs ||= {};
  session.followUps ||= [];
  session.sessionCounts ||= {};
  return session;
}

function ft039RankMap(session){return new Map(ft039EnsureSessionState(session).localOrder.map((id,i)=>[id,i]));}

// ---------------------------------------------------------------------------
// Session order is authoritative. Persistent rating is retained only as legacy
// statistics/compatibility data; it does not decide rank or matchmaking.
// ---------------------------------------------------------------------------
ft030RankedCandidates=function(session){return [...ft039EnsureSessionState(session).localOrder];};

ft030BuildProposal=function(session){
  ft039EnsureSessionState(session);
  const proposal=Object.fromEntries(session.tierIds.map(tid=>[tid,[...(session.baseTierContents[tid]||[])]]));
  const candidateSet=new Set(session.candidateIds),rank=ft039RankMap(session);
  const sorted=[...session.localOrder];
  if(session.allowTierChanges){
    const counts=session.tierIds.map(tid=>(session.baseTierContents[tid]||[]).filter(id=>candidateSet.has(id)).length);
    let cursor=0;
    session.tierIds.forEach((tid,i)=>{
      const old=session.baseTierContents[tid]||[];
      const slots=old.map((id,pos)=>candidateSet.has(id)?pos:null).filter(x=>x!=null);
      const take=i===session.tierIds.length-1?sorted.length-cursor:counts[i];
      const assigned=sorted.slice(cursor,cursor+take);cursor+=take;
      const next=[...old];slots.forEach((pos,k)=>{if(assigned[k])next[pos]=assigned[k];});
      const existing=new Set(next);for(const id of assigned)if(!existing.has(id)){next.push(id);existing.add(id);}
      proposal[tid]=next;
    });
  }else{
    for(const tid of session.tierIds){
      const old=session.baseTierContents[tid]||[];
      const local=old.filter(id=>candidateSet.has(id)).sort((a,b)=>(rank.get(a)??999999)-(rank.get(b)??999999) || old.indexOf(a)-old.indexOf(b));
      let k=0;proposal[tid]=old.map(id=>candidateSet.has(id)?local[k++]:id);
    }
  }
  return proposal;
};

function ft039CapturePositions(order,ids){
  const seen=new Set(),out=[];
  for(const id of ids||[]){if(!id||seen.has(id))continue;seen.add(id);const index=order.indexOf(id);if(index>=0)out.push({id,index});}
  return out;
}

function ft039RestorePositions(session,records){
  if(!Array.isArray(records)||!records.length)return;
  const order=session.localOrder||[],ids=new Set(records.map(r=>r.id));
  const base=order.filter(id=>!ids.has(id));
  for(const r of [...records].sort((a,b)=>a.index-b.index)){
    const at=Math.max(0,Math.min(Number(r.index)||0,base.length));base.splice(at,0,r.id);
  }
  order.splice(0,order.length,...base);
}

function ft039ApplyOrderDecision(session,a,b,strength,winner){
  const order=session.localOrder,ia=order.indexOf(a),ib=order.indexOf(b);if(ia<0||ib<0)return {orderRestore:[],upset:false};
  const key=ft039LocalPairKey(a,b),beforeClose=session.closePairs[key]?ft039Clone(session.closePairs[key]):null;
  let orderRestore=[],upset=false;

  if(strength==='tie'){
    const upper=ia<ib?a:b,lower=ia<ib?b:a;
    const u=order.indexOf(upper),l=order.indexOf(lower);
    if(Math.abs(u-l)>1){
      orderRestore=ft039CapturePositions(order,[lower]);
      const currentLower=order.indexOf(lower);order.splice(currentLower,1);
      const upperNow=order.indexOf(upper),target=upperNow+1;order.splice(target,0,lower);
    }
    session.closePairs[key]={kind:'tie',updatedAtDecision:Number(session.decisions)||0};
    return {orderRestore,upset:false,beforeClose};
  }

  const loser=winner===a?b:a;
  const iw=order.indexOf(winner),il=order.indexOf(loser);
  upset=iw>il;

  if(strength==='slight'){
    if(iw<il){
      if(il-iw>1){
        orderRestore=ft039CapturePositions(order,[loser]);
        const from=order.indexOf(loser);order.splice(from,1);
        const w=order.indexOf(winner),target=w+1;order.splice(target,0,loser);
      }
    }else{
      orderRestore=ft039CapturePositions(order,[winner]);
      const from=order.indexOf(winner);order.splice(from,1);
      const l=order.indexOf(loser),target=l;order.splice(target,0,winner);
    }
    session.closePairs[key]={kind:'slight',winner,updatedAtDecision:Number(session.decisions)||0};
    return {orderRestore,upset,beforeClose};
  }

  delete session.closePairs[key];
  if(iw>il){
    if(strength==='extreme'){
      // 🥵 is an explicit "this ordering is very wrong": exchange both endpoints.
      orderRestore=ft039CapturePositions(order,[winner,loser]);
      order[il]=winner;order[iw]=loser;
    }else if(strength==='strong'){
      // 🔥 moves the winner to the loser's position and pushes the loser about
      // halfway toward the winner's former position. Follow-up probes refine it.
      orderRestore=ft039CapturePositions(order,[winner,loser]);
      const gap=iw-il,base=order.filter(id=>id!==winner&&id!==loser);
      const winnerAt=Math.max(0,Math.min(il,base.length));base.splice(winnerAt,0,winner);
      const loserAt=Math.max(winnerAt+1,Math.min(base.length,il+Math.max(2,Math.round(gap*.55))));
      base.splice(loserAt,0,loser);order.splice(0,order.length,...base);
    }else{
      // ❤️ normal: correct the inversion immediately, without inventing a large gap.
      orderRestore=ft039CapturePositions(order,[winner]);
      const from=order.indexOf(winner);order.splice(from,1);
      const loserNow=order.indexOf(loser),target=loserNow;order.splice(target,0,winner);
    }
  }
  return {orderRestore,upset,beforeClose};
}

function ft039FollowUps(session){session.followUps ||= [];return session.followUps;}
function ft039ScheduleProbe(session,id,direction,strength){
  if(!id||!['up','down'].includes(direction)||!['normal','strong','extreme'].includes(strength))return;
  if(!['order','recalibrate'].includes(session.gameMode))return;
  const q=ft039FollowUps(session);
  for(let i=q.length-1;i>=0;i--)if(q[i]?.id===id&&q[i]?.direction===direction)q.splice(i,1);
  const cooldown=strength==='extreme'?ft038RandInt(1,2):strength==='strong'?ft038RandInt(2,3):ft038RandInt(3,5);
  q.push({id,direction,strength,dueAt:(Number(session.decisions)||0)+cooldown+1,createdAtDecision:Number(session.decisions)||0});
  q.sort((x,y)=>(x.dueAt-y.dueAt)||(x.createdAtDecision-y.createdAtDecision));
  if(q.length>24)q.splice(24);
}

function ft039ProbeGap(session,strength,n){
  const phase=ft030PhaseFor(session);
  const table={
    seven:{extreme:.34,strong:.22,normal:.11},
    five:{extreme:.22,strong:.14,normal:.07},
    three:{extreme:.09,strong:.055,normal:.03},
    binary:{extreme:.018,strong:.012,normal:.008}
  };
  const frac=table[phase]?.[strength]??.06;
  return Math.max(1,Math.min(n-1,Math.round(frac*Math.max(1,n-1))));
}

function ft039OpponentForProbe(session,probe){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const idx=ranked.indexOf(probe.id);if(idx<0)return null;
  const gap=ft039ProbeGap(session,probe.strength,n);
  if(probe.direction==='up'&&idx===0)return null;if(probe.direction==='down'&&idx===n-1)return null;
  const target=probe.direction==='up'?Math.max(0,idx-gap):Math.min(n-1,idx+gap);
  const radius=Math.max(1,Math.round(gap*.18));let best=null,bestScore=-Infinity;
  for(let j=Math.max(0,target-radius);j<=Math.min(n-1,target+radius);j++){
    const other=ranked[j];if(!other||other===probe.id)continue;
    const localCount=ft039SessionPairCount(session,probe.id,other);
    const coverage=Math.max(0,3-ft030SessionComparisonCount(session,other));
    const fit=1-Math.min(1,Math.abs(j-target)/Math.max(1,radius));
    const score=fit*3+coverage*.55-Math.log2(localCount+1)*1.6+Math.random()*.12;
    if(score>bestScore){bestScore=score;best=other;}
  }
  return best?[probe.id,best]:null;
}

function ft039ChooseDueProbe(session){
  const q=ft039FollowUps(session),now=Number(session.decisions)||0;
  for(let i=0;i<q.length;i++){
    const p=q[i];
    if(!p?.id||!session.candidateIds.includes(p.id)){q.splice(i--,1);continue;}
    if(Number(p.dueAt)>now)continue;
    const pair=ft039OpponentForProbe(session,p);q.splice(i,1);
    if(pair)return pair;i--;
  }
  return null;
}

function ft039PairScore(session,a,b,gap,targetGap,coverageGoal=3){
  const ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b);
  const coverage=Math.max(0,coverageGoal-ca)+Math.max(0,coverageGoal-cb);
  const localCount=ft039SessionPairCount(session,a,b);
  const fit=1-Math.min(1,Math.abs(gap-targetGap)/Math.max(1,targetGap));
  const edgeBoost=(ca===0?1.1:0)+(cb===0?1.1:0);
  return coverage*1.15+fit*1.4+edgeBoost-Math.log2(localCount+1)*2.2+Math.random()*.16;
}

ft030ChooseOrderPair=function(session){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const phase=ft030PhaseFor(session);
  const maxGap=phase==='seven'?Math.min(12,n-1):phase==='five'?Math.min(7,n-1):phase==='three'?Math.min(3,n-1):1;
  const targetGap=phase==='seven'?Math.min(5,maxGap):phase==='five'?Math.min(3,maxGap):1;
  const coverageGoal=phase==='seven'?2:phase==='five'?3:phase==='three'?4:5;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<n-1;i++)for(let g=1;g<=maxGap&&i+g<n;g++){
    const a=ranked[i],b=ranked[i+g];let score=ft039PairScore(session,a,b,g,targetGap,coverageGoal);
    // Explicitly protect the first/last edge from being forgotten in large tiers.
    if((i<2||i+g>=n-2)&&(ft030SessionComparisonCount(session,a)<2||ft030SessionComparisonCount(session,b)<2))score+=1.15;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
};

function ft039RecalibrationBand(session){
  const phase=ft030PhaseFor(session);
  if(phase==='seven')return {min:.20,max:.85,ideal:.52,coverage:3};
  if(phase==='five')return {min:.07,max:.48,ideal:.24,coverage:3};
  if(phase==='three')return {min:.01,max:.14,ideal:.055,coverage:4};
  return {min:0,max:.025,ideal:.008,coverage:5};
}

function ft039DistanceFit(norm,band){
  if(norm<band.min||norm>band.max)return -2-Math.min(2,Math.abs(norm-band.ideal)*4);
  const span=Math.max(.02,Math.max(band.ideal-band.min,band.max-band.ideal));
  return Math.max(0,1-Math.abs(norm-band.ideal)/span);
}

function ft039ChooseRecalibrationPair(session){
  const ranked=ft030RankedCandidates(session),n=ranked.length;if(n<2)return null;
  const band=ft039RecalibrationBand(session);let best=null,bestScore=-Infinity;
  const attempts=Math.min(650,Math.max(160,n*3));
  for(let k=0;k<attempts;k++){
    let i=Math.floor(Math.random()*n),j=Math.floor(Math.random()*n);if(i===j)continue;if(i>j)[i,j]=[j,i];
    const a=ranked[i],b=ranked[j],gap=j-i,norm=gap/Math.max(1,n-1);
    const ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b);
    const coverage=Math.max(0,band.coverage-ca)+Math.max(0,band.coverage-cb);
    const repeat=ft039SessionPairCount(session,a,b);
    const score=ft039DistanceFit(norm,band)*3.1+coverage*.82+(ca===0?1.1:0)+(cb===0?1.1:0)-Math.log2(repeat+1)*2+Math.random()*.35;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  if(ft030PhaseFor(session)==='binary'){
    for(let i=0;i<n-1;i++){
      const a=ranked[i],b=ranked[i+1],ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b),repeat=ft039SessionPairCount(session,a,b);
      const score=Math.max(0,5-ca)+Math.max(0,5-cb)-Math.log2(repeat+1)*2.1+Math.random()*.08;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best;
}

ft030ChooseValidatePair=function(session){
  ft039EnsureSessionState(session);
  const tierMap=ft030CandidateTierMap(session),idxMap=ft030TierIndexMap(session.tierIds);let best=null,bestScore=-Infinity;
  const candidates=ft030Sample(session.candidateIds,Math.min(220,session.candidateIds.length));
  for(const a of candidates){
    const ai=idxMap.get(tierMap.get(a));if(ai==null)continue;
    const eligible=session.candidateIds.filter(b=>{if(a===b)return false;const bi=idxMap.get(tierMap.get(b));return bi!=null&&Math.abs(ai-bi)>=1&&Math.abs(ai-bi)<=2;});
    for(const b of ft030Sample(eligible,Math.min(14,eligible.length))){
      const bi=idxMap.get(tierMap.get(b)),ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b),repeat=ft039SessionPairCount(session,a,b);
      const score=Math.max(0,3-ca)+Math.max(0,3-cb)+(Math.abs(ai-bi)===2?.7:.35)-Math.log2(repeat+1)*1.8+Math.random()*.18;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best||ft030ChooseOrderPair(session);
};

ft030ChooseBoundaryPair=function(session){
  const [upper,lower]=ft030BoundaryPool(session);let best=null,bestScore=-Infinity;
  for(const a of upper||[])for(const b of lower||[]){
    if(a===b)continue;const ca=ft030SessionComparisonCount(session,a),cb=ft030SessionComparisonCount(session,b),repeat=ft039SessionPairCount(session,a,b);
    const score=Math.max(0,3-ca)+Math.max(0,3-cb)-Math.log2(repeat+1)*1.9+Math.random()*.12;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best||ft030ChooseValidatePair(session);
};

ft030ChoosePair=function(session){
  ft039EnsureSessionState(session);
  let pair=null;
  if(['order','recalibrate'].includes(session.gameMode))pair=ft039ChooseDueProbe(session);
  const choose=()=>session.gameMode==='recalibrate'?ft039ChooseRecalibrationPair(session):session.gameMode==='validate'?ft030ChooseValidatePair(session):session.gameMode==='boundary'?ft030ChooseBoundaryPair(session):ft030ChooseOrderPair(session);
  pair ||= choose();
  if(!pair&&session.candidateIds.length>=2)pair=ft030Sample(session.candidateIds,2);
  if(pair&&session.lastPairKey===ft030PairKey(...pair)&&session.candidateIds.length>2){const retry=choose();if(retry)pair=retry;}
  return pair;
};

function ft039ChoiceData(choice,a,b){
  if(choice==='extreme-a')return {result:1,strength:'extreme',winner:a,loser:b};
  if(choice==='strong-a')return {result:1,strength:'strong',winner:a,loser:b};
  if(choice==='a')return {result:1,strength:'normal',winner:a,loser:b};
  if(choice==='slight-a')return {result:.65,strength:'slight',winner:a,loser:b};
  if(choice==='tie')return {result:.5,strength:'tie',winner:null,loser:null};
  if(choice==='slight-b')return {result:.35,strength:'slight',winner:b,loser:a};
  if(choice==='b')return {result:0,strength:'normal',winner:b,loser:a};
  if(choice==='strong-b')return {result:0,strength:'strong',winner:b,loser:a};
  if(choice==='extreme-b')return {result:0,strength:'extreme',winner:b,loser:a};
  return null;
}

ft030Answer=function(choice){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s?.currentPair)return;ft039EnsureSessionState(s);
  const phase=ft030PhaseFor(s);
  if(phase!=='seven'&&(choice==='extreme-a'||choice==='extreme-b'))return;
  if(!['seven','five'].includes(phase)&&(choice==='strong-a'||choice==='strong-b'))return;
  if(phase==='binary'&&!['a','b'].includes(choice))return;
  const [a,b]=s.currentPair,data=ft039ChoiceData(choice,a,b);if(!data)return;

  const ra=ft030Rating(a),rb=ft030Rating(b),beforeA={...ra},beforeB={...rb};
  const pairBefore=ft030PairCount(a,b),localPairBefore=ft039SessionPairCount(s,a,b),countsBefore={...(s.sessionCounts||{})};
  const followUpsBefore=ft039Clone(ft039FollowUps(s));
  const orderInfo=ft039ApplyOrderDecision(s,a,b,data.strength,data.winner);
  const closeBefore=orderInfo.beforeClose||null;

  // Compatibility statistics only. score/uncertainty are intentionally untouched.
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
    // A normal upset still deserves one directional check, but with a longer cooldown.
    ft039ScheduleProbe(s,data.winner,'up','normal');ft039ScheduleProbe(s,data.loser,'down','normal');
  }

  s.history ||= [];
  s.history.push({a,b,beforeA,beforeB,pairBefore,localPairBefore,countsBefore,followUpsBefore,closeBefore,orderRestore:orderInfo.orderRestore,decisionsBefore:s.decisions,choice,engine:FT039_ENGINE});
  if(s.history.length>60)s.history.shift();
  s.decisions++;s.updatedAt=new Date().toISOString();s.phase=ft030PhaseFor(s);s.lastPairKey=ft030PairKey(a,b);s.currentPair=ft030ChoosePair(s);
  ft030SaveQueued();ft030RenderGame();if(s.decisions===s.targetDecisions)setTimeout(()=>ft030OpenResult(),180);
};

ft030Undo=function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.history?.length)return;ft039EnsureSessionState(s);
  const h=s.history.pop();
  ft030EnsurePreferenceGame().ratings[h.a]=h.beforeA;ft030EnsurePreferenceGame().ratings[h.b]=h.beforeB;
  const key=ft030PairKey(h.a,h.b);if(h.pairBefore)ft030EnsurePreferenceGame().pairCounts[key]=h.pairBefore;else delete ft030EnsurePreferenceGame().pairCounts[key];
  ft039SetSessionPairCount(s,h.a,h.b,h.localPairBefore||0);
  s.sessionCounts=h.countsBefore||{};if(Array.isArray(h.followUpsBefore))s.followUps=ft039Clone(h.followUpsBefore);
  if(h.orderRestore)ft039RestorePositions(s,h.orderRestore);
  if(h.closeBefore)s.closePairs[key]=ft039Clone(h.closeBefore);else delete s.closePairs[key];
  s.decisions=h.decisionsBefore;s.currentPair=[h.a,h.b];s.phase=ft030PhaseFor(s);ft030SaveQueued();ft030RenderGame();
};

// ---------------------------------------------------------------------------
// Manual result editing: cross-tier moves are now true insertion, not swapping.
// ---------------------------------------------------------------------------
ft034ApplyManualDrop=function(sourceId,targetId,targetTier,afterTarget=false){
  const s=ft030EnsurePreferenceGame()?.session,proposal=ft030ResultProposal?.proposal;
  if(!s||!proposal||!sourceId||!targetTier)return;
  const sourceTier=ft034FindTierForId(proposal,sourceId);if(!sourceTier)return;
  const source=proposal[sourceTier]||[],dest=proposal[targetTier]||[];
  const from=source.findIndex(x=>String(x)===String(sourceId));if(from<0)return;
  if(targetId&&String(targetId)===String(sourceId))return;

  if(sourceTier!==targetTier&&!s.allowTierChanges){ft030Toast('Esta sesión mantiene a cada personaje dentro de su tier');return;}

  let targetIndex=targetId?dest.findIndex(x=>String(x)===String(targetId)):dest.length;
  if(targetIndex<0)targetIndex=dest.length;
  ft034PushHistory();
  const [moving]=source.splice(from,1);
  if(sourceTier===targetTier){
    targetIndex=targetId?source.findIndex(x=>String(x)===String(targetId)):source.length;
    if(targetIndex<0)targetIndex=source.length;if(afterTarget)targetIndex++;
    targetIndex=Math.max(0,Math.min(targetIndex,source.length));source.splice(targetIndex,0,moving);
  }else{
    targetIndex=targetId?dest.findIndex(x=>String(x)===String(targetId)):dest.length;
    if(targetIndex<0)targetIndex=dest.length;if(afterTarget)targetIndex++;
    targetIndex=Math.max(0,Math.min(targetIndex,dest.length));dest.splice(targetIndex,0,moving);
  }
  ft034RenderResultKeepingPosition({focus:false});ft033FocusResultId(sourceId,false);ft034SuppressClickUntil=performance.now()+250;
};

// ---------------------------------------------------------------------------
// Selective TOP hole filling. Overflow still cascades down; only checked tiers
// may pull the first characters from the tier immediately below.
// ---------------------------------------------------------------------------
function ft039TopCapacityMap(tiers){
  const limits=ft030TopLimits(),out={};let prev=0;
  for(const t of tiers){const end=Number(limits[t.id]||prev);out[t.id]=Math.max(0,end-prev);prev=end;}
  return out;
}

function ft039ComputeTopRedistribution(){
  const tiers=ft030MainTiers(),capacity=ft039TopCapacityMap(tiers);
  const original=Object.fromEntries(tiers.map(t=>[t.id,[...(state.project.tierContents?.[t.id]||[])]]));
  const proposal=Object.fromEntries(tiers.map(t=>[t.id,[...original[t.id]]]));
  const pushedOut=Object.fromEntries(tiers.map(t=>[t.id,0])),pushedIn=Object.fromEntries(tiers.map(t=>[t.id,0]));
  const pulledIn=Object.fromEntries(tiers.map(t=>[t.id,0])),pulledOut=Object.fromEntries(tiers.map(t=>[t.id,0]));
  const movedDown=new Set(),movedUp=new Set();

  // Pass 1: preserve v0.3.8 safety rule for overflow.
  for(let i=0;i<tiers.length-1;i++){
    const tid=tiers[i].id,next=tiers[i+1].id,cap=capacity[tid];
    if(proposal[tid].length<=cap)continue;
    const overflow=proposal[tid].splice(cap);proposal[next]=[...overflow,...proposal[next]];
    pushedOut[tid]+=overflow.length;pushedIn[next]+=overflow.length;overflow.forEach(id=>movedDown.add(id));
  }

  // Pass 2: optional, explicit upward pulls. Only enough characters to fill the hole.
  for(let i=0;i<tiers.length-1;i++){
    const tid=tiers[i].id,next=tiers[i+1].id;if(!ft039TopPullTiers.has(tid))continue;
    const missing=Math.max(0,capacity[tid]-proposal[tid].length);if(!missing)continue;
    const take=Math.min(missing,proposal[next].length);if(!take)continue;
    const pulled=proposal[next].splice(0,take);proposal[tid].push(...pulled);
    pulledIn[tid]+=take;pulledOut[next]+=take;pulled.forEach(id=>movedUp.add(id));
  }

  const rows=tiers.map((t,i)=>({
    tier:t,capacity:capacity[t.id],oldCount:original[t.id].length,newCount:proposal[t.id].length,
    pushOut:pushedOut[t.id],pushIn:pushedIn[t.id],pullIn:pulledIn[t.id],pullOut:pulledOut[t.id],
    canPull:i<tiers.length-1,selectedPull:ft039TopPullTiers.has(t.id),missingBeforePull:Math.max(0,capacity[t.id]-original[t.id].length)
  }));
  const last=tiers.at(-1),lastOverflow=last?Math.max(0,(proposal[last.id]?.length||0)-capacity[last.id]):0;
  return {tiers,original,proposal,rows,capacity,down:movedDown.size,up:movedUp.size,lastOverflow};
}

function ft039RenderTopAdjust(){
  const plan=ft039ComputeTopRedistribution();state.ft030TopAdjustPlan=plan;
  const changed=plan.rows.filter(r=>r.pushOut||r.pushIn||r.pullIn||r.pullOut||r.oldCount!==r.newCount);
  const summary=document.querySelector('#topAdjustSummary');
  if(summary){
    if(!changed.length)summary.innerHTML='No hay excedentes ni rellenos seleccionados que aplicar.';
    else summary.innerHTML=`Se moverán <strong>${plan.down.toLocaleString()}</strong> personaje${plan.down===1?'':'s'} hacia abajo por excedentes y <strong>${plan.up.toLocaleString()}</strong> hacia arriba únicamente en los tiers marcados para completar huecos.${plan.lastOverflow?` <strong>Atención:</strong> el último tier queda con ${plan.lastOverflow} por encima de su rango.`:''}`;
    summary.classList.toggle('warning',plan.lastOverflow>0);
  }
  const preview=document.querySelector('#topAdjustPreview');
  if(preview)preview.innerHTML=plan.rows.map((r,i)=>{
    const activity=[];
    if(r.pushIn)activity.push(`+${r.pushIn} desde arriba`);if(r.pushOut)activity.push(`−${r.pushOut} bajan`);
    if(r.pullIn)activity.push(`+${r.pullIn} suben desde abajo`);if(r.pullOut)activity.push(`−${r.pullOut} suben al tier anterior`);
    if(!activity.length)activity.push(r.oldCount<r.capacity?'hueco conservado':'sin cambios');
    const pull=r.canPull?`<label class="ft039-top-pull"><input type="checkbox" data-ft039-top-pull="${ft030Esc(r.tier.id)}" ${r.selectedPull?'checked':''}><span>Completar hueco desde abajo${r.missingBeforePull?` · faltan ${r.missingBeforePull}`:''}</span></label>`:'<span class="ft039-top-pull-placeholder">—</span>';
    return `<div class="top-adjust-row ft039-top-row ${activity.length>1||r.pushIn||r.pushOut||r.pullIn||r.pullOut?'changed':''}"><span class="top-adjust-swatch" style="background:${ft030Esc(r.tier.color||'#777')}"></span><strong>${ft030Esc(r.tier.name)}</strong><span>${ft030TopLabel(r.tier.id)}</span><span>${r.oldCount.toLocaleString()} → ${r.newCount.toLocaleString()}</span><small>${activity.join(' · ')}</small>${pull}</div>`;
  }).join('');
  const apply=document.querySelector('#applyTopAdjustBtn');if(apply){apply.disabled=!changed.length;apply.textContent='Aplicar ajuste TOPs';}
  
}

function ft039OpenTopAdjust(){ft039TopPullTiers=new Set();ft039RenderTopAdjust();document.querySelector('#topAdjustDialog')?.showModal();}

async function ft039ApplyTopAdjust(){
  const plan=state.ft030TopAdjustPlan||ft039ComputeTopRedistribution();
  const changed=plan.rows.some(r=>r.pushOut||r.pushIn||r.pullIn||r.pullOut||r.oldCount!==r.newCount);if(!changed)return;
  const btn=document.querySelector('#applyTopAdjustBtn');if(btn)btn.disabled=true;
  try{
    recordHistory('Ajustar TOPs');
    for(const t of plan.tiers)state.project.tierContents[t.id]=[...(plan.proposal[t.id]||[])];
    state.project.settings.lastTopAdjustMode='cascade-down-selective-pull';state.project.settings.lastTopAdjustAt=new Date().toISOString();
    await ft030PersistNow();ft030Toast('TOPs ajustados · excedentes bajados y rellenos seleccionados aplicados · deshacer disponible');finishListChange();
  }catch(err){
    finishListChange();if(btn)btn.disabled=false;ft030Toast('No se pudo guardar el ajuste de TOPs: '+(err?.message||err));
  }
}

function ft039InstallTopAdjust(){
  const open=document.querySelector('#adjustTopsBtn'),apply=document.querySelector('#applyTopAdjustBtn'),preview=document.querySelector('#topAdjustPreview');
  if(open){open.removeEventListener('click',ft038OpenTopAdjust);open.removeEventListener('click',ft035OpenTopAdjust);open.removeEventListener('click',ft030OpenTopAdjust);open.addEventListener('click',ft039OpenTopAdjust);}
  if(apply){apply.removeEventListener('click',ft038ApplyTopAdjust);apply.removeEventListener('click',ft035ApplyTopAdjust);apply.removeEventListener('click',ft030ApplyTopAdjust);apply.addEventListener('click',ft039ApplyTopAdjust);}
  if(preview&&!preview.dataset.ft039Bound){preview.dataset.ft039Bound='1';preview.addEventListener('change',e=>{const input=e.target.closest?.('[data-ft039-top-pull]');if(!input)return;const id=input.dataset.ft039TopPull;if(input.checked)ft039TopPullTiers.add(id);else ft039TopPullTiers.delete(id);ft039RenderTopAdjust();});}
}

// ---------------------------------------------------------------------------
// Preference Game "Salir": return to its setup/home, keep the active session.
// Capture phase blocks the legacy anonymous listener that switched to Tier List.
// ---------------------------------------------------------------------------
function ft039InstallExitFix(){
  const btn=document.querySelector('#pgExitBtn');if(!btn||btn.dataset.ft039Exit)return;btn.dataset.ft039Exit='1';
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();ft030ShowSetup();},true);
}

function ft039PatchDecisionHints(){
  const left=document.querySelector('[data-pg-choice="slight-a"] kbd'),right=document.querySelector('[data-pg-choice="slight-b"] kbd');
  if(left){left.textContent='←';left.title='Atajo de teclado: flecha izquierda';}
  if(right){right.textContent='→';right.title='Atajo de teclado: flecha derecha';}
}

const ft039BaseRenderGame=ft030RenderGame;
ft030RenderGame=function(){
  const s=ft030EnsurePreferenceGame()?.session;if(s)ft039EnsureSessionState(s);
  ft039BaseRenderGame();
  if(!s)return;
  const note=document.querySelector('#pgBoardNote');if(note)note.textContent=(note.textContent||'')+' · El orden de esta sesión usa tus decisiones actuales; el rating histórico no decide posiciones.';
};

const ft039BaseSetupHint=ft030UpdateSetupHint;
ft030UpdateSetupHint=function(){
  ft039BaseSetupHint();const hint=document.querySelector('#pgSetupHint');if(hint)hint.textContent=(hint.textContent||'')+' El rating histórico no decide el orden de una sesión nueva.';
};

function ft039NormalizeVersion(){
  if(!state?.project)return;state.project.settings ||= {};
  if(!['express','quick','normal','extended','deep'].includes(state.project.settings.preferenceSessionDepth))state.project.settings.preferenceSessionDepth='normal';
  const s=ft030EnsurePreferenceGame()?.session;if(s)ft039EnsureSessionState(s);
  try{ft030SaveQueued();}catch(_){ }
}

function ft039Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030ChoosePair!=='function'||typeof recordHistory!=='function'){
    if(attempt<140)setTimeout(()=>ft039Init(attempt+1),100);return;
  }
  ft039InstallTopAdjust();setTimeout(ft039InstallTopAdjust,300);
  ft039InstallExitFix();ft039PatchDecisionHints();ft039NormalizeVersion();
  if(typeof ft030UpdateSetupHint==='function')ft030UpdateSetupHint();
}

ft039Init();
