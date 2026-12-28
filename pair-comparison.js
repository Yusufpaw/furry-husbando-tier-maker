// Furry Tier Maker v0.3.3
// Session depth, 7→5→3→2 Preference Game, in-game edit/archive,
// TOP capacity counters, corrected scope controls and visual before/after results.

let ft032DepthMode = 'normal';
const FT032_DEPTH_MULTIPLIER = { express:.25, quick:.50, normal:1, extended:1.50, deep:2.00 };
const ft032BaseTargetDecisions = ft030TargetDecisions;

function ft032DepthLabel(mode=ft032DepthMode){
  return mode==='express'?'Express':mode==='quick'?'Rápida':mode==='extended'?'Extendida':mode==='deep'?'Profunda':'Normal';
}

function ft032SetDepth(mode){
  if(!['express','quick','normal','extended','deep'].includes(mode)) mode='normal';
  ft032DepthMode=mode;
  document.querySelectorAll('#pgDepthChoices [data-pg-depth]').forEach(btn=>btn.classList.toggle('active',btn.dataset.pgDepth===mode));
  const el=document.querySelector('#pgDepthEstimate');
  if(el)el.textContent=ft032DepthLabel(mode);
  if(state?.project?.settings){
    state.project.settings.preferenceSessionDepth=mode;
    if(typeof ft030SaveQueued==='function')ft030SaveQueued();
  }
}

ft030TargetDecisions = function(mode,n,windowSize=10){
  const base=ft032BaseTargetDecisions(mode,n,windowSize);
  const mult=FT032_DEPTH_MULTIPLIER[ft032DepthMode]||1;
  return Math.max(12,Math.min(680,Math.round(base*mult)));
};

ft030PhaseFor = function(session){
  const ratio=session?.targetDecisions?session.decisions/session.targetDecisions:0;
  if(ratio<.35)return 'seven';
  if(ratio<.66)return 'five';
  if(ratio<.89)return 'three';
  return 'binary';
};

ft030PhaseLabel = function(phase){
  return phase==='seven'?'Calibración amplia':phase==='five'?'Calibración':phase==='three'?'Refinamiento':'Decisión final';
};

ft030ChooseOrderPair = function(session){
  const ranked=ft030RankedCandidates(session),phase=ft030PhaseFor(session);
  const gap=phase==='seven'?12:phase==='five'?8:phase==='three'?4:2;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<ranked.length;i++)for(let j=i+1;j<Math.min(ranked.length,i+gap+1);j++){
    const a=ranked[i],b=ranked[j],ra=ft030Rating(a),rb=ft030Rating(b),count=ft030PairCount(a,b);
    const under=Math.max(0,3-ft030SessionComparisonCount(session,a))+Math.max(0,3-ft030SessionComparisonCount(session,b));
    const distanceBonus=phase==='seven'?Math.min(1.35,(j-i)/gap):1/(j-i);
    const score=(ra.uncertainty+rb.uncertainty)*2 + under*.55 + distanceBonus*1.2 - Math.log2(count+1)*1.8 + Math.random()*.08;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
};

ft030UpdatePhaseUi = function(session){
  session.phase=ft030PhaseFor(session);
  const phase=session.phase;
  const phaseEl=document.querySelector('#pgPhaseLabel'); if(phaseEl)phaseEl.textContent=ft030PhaseLabel(phase);
  document.querySelectorAll('[data-pg-choice="extreme-a"],[data-pg-choice="extreme-b"]').forEach(b=>b.hidden=phase!=='seven');
  document.querySelectorAll('[data-pg-choice="strong-a"],[data-pg-choice="strong-b"]').forEach(b=>b.hidden=!['seven','five'].includes(phase));
  const tie=document.querySelector('[data-pg-choice="tie"]');if(tie)tie.hidden=phase==='binary';
  const a=document.querySelector('[data-pg-choice="a"] strong'),b=document.querySelector('[data-pg-choice="b"] strong');
  if(a)a.textContent=phase==='binary'?'Elegir A':'Prefiero A';
  if(b)b.textContent=phase==='binary'?'Elegir B':'Prefiero B';
  const ratio=Math.min(1,session.decisions/Math.max(1,session.targetDecisions));
  const bar=document.querySelector('#pgProgressBar');if(bar)bar.style.width=`${Math.round(ratio*100)}%`;
  const progress=document.querySelector('#pgProgressText');
  if(progress)progress.textContent=session.decisions>=session.targetDecisions
    ? `Ronda ${ft032DepthLabel(session.depthMode||ft032DepthMode).toLowerCase()} lista para revisar · puedes seguir jugando o ver el resultado`
    : `${ft030PhaseLabel(phase)} · ${session.decisions} de unas ${session.targetDecisions} decisiones · sesión ${ft032DepthLabel(session.depthMode||ft032DepthMode).toLowerCase()}`;
};

ft030Answer = function(choice){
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
  const k=30*(.65+(ra.uncertainty+rb.uncertainty)/2);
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

function ft032TierRangeSelection(){
  const tiers=ft030MainTiers();
  const from=document.querySelector('#pgTierFrom')?.value,to=document.querySelector('#pgTierTo')?.value;
  let a=tiers.findIndex(t=>t.id===from),b=tiers.findIndex(t=>t.id===to);
  if(a<0)a=0;if(b<0)b=tiers.length-1;if(a>b)[a,b]=[b,a];
  return tiers.slice(a,b+1);
}

ft030ResolveRandomScope = function(mode){
  const allowed=ft032TierRangeSelection();
  const tiers=allowed.length?allowed:ft030MainTiers();
  if(!tiers.length)return [];
  let start=Math.floor(Math.random()*tiers.length);
  if(mode==='boundary'){
    if(tiers.length<2)return [tiers[0].id];
    start=Math.min(start,tiers.length-2);return tiers.slice(start,start+2).map(t=>t.id);
  }
  if(Math.random()<.42)return [tiers[start].id];
  const len=Math.min(tiers.length,2+Math.floor(Math.random()*3));
  start=Math.min(start,Math.max(0,tiers.length-len));
  return tiers.slice(start,start+len).map(t=>t.id);
};

ft030ResolveSessionTiers = function(){
  const tiers=ft030MainTiers();if(!tiers.length)return [];
  let ids=[];
  if(ft030ScopeMode==='tier'){
    const id=document.querySelector('#pgTierSingle')?.value;if(id)ids=[id];
  }else if(ft030ScopeMode==='random'){
    ids=ft030ResolveRandomScope(ft030GameMode);
  }else{
    // Section and "Toda la escala" both expose Desde/Hasta in v0.3.3.
    // Toda la escala defaults to first→last, but can be narrowed deliberately.
    ids=ft032TierRangeSelection().map(t=>t.id);
  }
  if(ft030GameMode==='validate'&&ids.length<2){
    const i=tiers.findIndex(t=>t.id===ids[0]);const start=Math.max(0,Math.min(i-1,tiers.length-4));ids=tiers.slice(start,Math.min(tiers.length,start+4)).map(t=>t.id);
  }
  if(ft030GameMode==='boundary'){
    if(ids.length===1){const i=tiers.findIndex(t=>t.id===ids[0]);if(i<tiers.length-1)ids=[ids[0],tiers[i+1].id];else if(i>0)ids=[tiers[i-1].id,ids[0]];}
    else if(ids.length>2){const boundary=Math.floor(Math.random()*(ids.length-1));ids=ids.slice(boundary,boundary+2);}
  }
  return ids;
};

ft030SetScope = function(value){
  ft030ScopeMode=value;
  ft030SelectCard('#pgScopeChoices','data-pg-scope',value);
  const single=document.querySelector('#pgScopeTierFields'),range=document.querySelector('#pgScopeSectionFields');
  if(single)single.hidden=value!=='tier';
  if(range)range.hidden=value==='tier';
  if(value==='all'){
    const tiers=ft030MainTiers();
    if(tiers.length){document.querySelector('#pgTierFrom').value=tiers[0].id;document.querySelector('#pgTierTo').value=tiers[tiers.length-1].id;}
  }
  ft030UpdateSetupHint();
};

function ft032CapacityForTier(id){
  const r=ft030TierRange(id);return r?Math.max(0,r.end-r.start+1):0;
}

const ft032BaseDecorate=ft030DecorateTopFooters;
ft030DecorateTopFooters = function(){
  ft032BaseDecorate();
  const box=document.querySelector('#tiers');if(!box||!state?.project)return;
  const all=[...(state.project.tiers||[])].sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
  [...box.querySelectorAll('.tier-row')].forEach((row,rowIndex)=>{
    let tierId=row.querySelector('[data-tier]')?.dataset?.tier||row.dataset?.tier||all[rowIndex]?.id||null;
    if(!FT030_MAIN_TIER_IDS.includes(tierId))return;
    const label=row.querySelector('.tier-label'),count=label?.querySelector('.tier-label-count');
    if(!count)return;
    const current=(state.project.tierContents?.[tierId]||[]).length,capacity=ft032CapacityForTier(tierId);
    count.textContent=`${current.toLocaleString()}/${capacity.toLocaleString()}`;
    count.title=`${current.toLocaleString()} de ${capacity.toLocaleString()} puestos definidos por ${ft030TopLabel(tierId)}`;
    count.classList.toggle('over-top-limit',current>capacity);
    count.classList.toggle('at-top-limit',capacity>0&&current===capacity);
  });
};

function ft032CardCharacterId(card){
  if(!card)return null;const ds=card.dataset||{};
  return ds.id||ds.characterId||ds.character||ds.charId||card.getAttribute('data-id')||card.getAttribute('data-character-id')||card.getAttribute('data-character')||card.getAttribute('data-char-id')||null;
}
function ft032CurrentPairId(side){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.currentPair)return null;return s.currentPair[side==='b'?1:0]||null;
}

function ft032ReconcileArchivedSession(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s)return;
  const archived=ft030ArchivedSet();
  const before=s.candidateIds.length;
  s.candidateIds=s.candidateIds.filter(id=>!archived.has(id)&&!archived.has(ft030PrimaryId(id)));
  for(const tid of s.tierIds)s.baseTierContents[tid]=(s.baseTierContents[tid]||[]).filter(id=>!archived.has(id)&&!archived.has(ft030PrimaryId(id)));
  if((s.currentPair||[]).some(id=>archived.has(id)||archived.has(ft030PrimaryId(id))))s.currentPair=null;
  if(!s.currentPair&&s.candidateIds.length>=2)s.currentPair=ft030ChoosePair(s);
  if(before!==s.candidateIds.length)ft030SaveQueued();
  if(s.candidateIds.length>=2)ft030RenderGame();else {ft030Toast('La sesión se quedó sin suficientes personajes activos');ft030ShowSetup();}
}

async function ft032ArchiveFromGame(id){
  if(!id)return;const c=ft030Character(id),name=ft030CharacterName(c);
  if(!language.confirm(`¿Mandar “${name}” a Repetidos / archivados?\n\nNo cuenta como victoria o derrota y no se elimina el archivo físico.`))return;
  state.project.archive ||= {ids:[],duplicateOf:{}};
  state.project.archive.ids ||= [];
  if(!state.project.archive.ids.includes(id))state.project.archive.ids.push(id);
  state.project.archive.duplicateOf ||= {};
  for(const t of state.project.tiers||[])state.project.tierContents[t.id]=(state.project.tierContents[t.id]||[]).filter(x=>x!==id);
  ft032ReconcileArchivedSession();
  await ft030PersistNow();
  ft030Toast(`${name} enviado a archivados`);
  if(ft030EnsurePreferenceGame()?.session)ft030RenderGame();
}

function ft032LocationMaps(session,proposal){
  const before=new Map(),after=new Map();
  for(const tid of session.tierIds){
    const start=ft030TierRange(tid)?.start||1;
    (session.baseTierContents[tid]||[]).forEach((id,i)=>before.set(id,{tierId:tid,index:i,rank:start+i}));
    (proposal[tid]||[]).forEach((id,i)=>after.set(id,{tierId:tid,index:i,rank:start+i}));
  }
  return {before,after};
}
function ft032ResultStrip(ids,locationMap,otherMap){
  return `<div class="pg-result-strip">${ids.map(id=>{const c=ft030Character(id),loc=locationMap.get(id),other=otherMap.get(id);const moved=!other||!loc||loc.tierId!==other.tierId||loc.index!==other.index;return `<div class="pg-result-card ${moved?'moved':''}" title="${ft030Esc(ft030CharacterName(c))}"><img src="${ft030Esc(ft030Media(c))}" alt=""><span>#${Number(loc?.rank||0).toLocaleString()}</span><small>${ft030Esc(ft030CharacterName(c))}</small></div>`;}).join('')}</div>`;
}
function ft032ResultComparisons(session,data){
  const maps=ft032LocationMaps(session,data.proposal);
  return session.tierIds.map(tid=>{
    const t=ft030TierById(tid),before=session.baseTierContents[tid]||[],after=data.proposal[tid]||[];
    const changed=before.length!==after.length||before.some((id,i)=>after[i]!==id);
    return `<section class="pg-result-compare-tier ${changed?'changed':''}">
      <div class="pg-result-compare-head" style="--tier-color:${ft030Esc(t?.color||'#777')}"><span></span><strong>${ft030Esc(t?.name||tid)}</strong><em>${ft030TopLabel(tid)}</em></div>
      <div class="pg-result-stage"><b>ORIGINAL</b>${ft032ResultStrip(before,maps.before,maps.after)}</div>
      <div class="pg-result-arrow" aria-hidden="true">↓</div>
      <div class="pg-result-stage proposed"><b>PROPUESTA</b>${ft032ResultStrip(after,maps.after,maps.before)}</div>
    </section>`;
  }).join('');
}

ft030OpenResult = function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s)return;
  const data=ft030ResultData(s);ft030ResultProposal=data;
  document.querySelector('#pgResultSubtitle').textContent=`${s.decisions} decisiones · ${ft030PhaseLabel(ft030PhaseFor(s))} · sesión ${ft032DepthLabel(s.depthMode||ft032DepthMode).toLowerCase()}`;
  document.querySelector('#pgResultStats').innerHTML=`<div><strong>${s.decisions}</strong><span>decisiones</span></div><div><strong>${data.membership.length}</strong><span>cambios de tier propuestos</span></div><div><strong>${data.changes.length}</strong><span>posiciones distintas</span></div>`;
  document.querySelector('#pgResultPreview').innerHTML=ft032ResultComparisons(s,data);
  const apply=document.querySelector('#pgApplyResultBtn');apply.hidden=s.applyMode==='play';apply.textContent=s.applyMode==='apply'?'Confirmar y aplicar':'Aplicar esta vista previa';
  const d=document.querySelector('#pgResultDialog');if(!d.open)d.showModal();
  d.scrollTop=0;
};

function ft032InstallResultFinishIntercept(){
  const btn=document.querySelector('#pgFinishBtn');if(!btn)return;
  btn.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();ft030OpenResult();},{capture:true});
}

function ft032InstallKeyboard(){
  document.addEventListener('keydown',e=>{
    const target=e.target;
    const isTyping=target?.closest?.('input,select,textarea,[contenteditable=\"true\"]');
    const modalOpen=document.querySelector('dialog[open]');
    if(ft030UiMode!=='preference'||document.querySelector('#pgGamePanel')?.hidden||isTyping||modalOpen)return;
    const s=ft030EnsurePreferenceGame()?.session;if(!s?.currentPair)return;
    if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)){e.preventDefault();e.stopImmediatePropagation();ft030Undo();return;}
    if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
      e.preventDefault();e.stopImmediatePropagation();
      ft030Answer(e.key==='ArrowLeft'?'slight-a':'slight-b');
      return;
    }
    const phase=ft030PhaseFor(s);
    const map=phase==='seven'
      ? {'1':'extreme-a','2':'strong-a','3':'a','4':'slight-a','5':'tie','6':'slight-b','7':'b','8':'strong-b','9':'extreme-b'}
      : phase==='five'
        ? {'1':'strong-a','2':'a','3':'slight-a','4':'tie','5':'slight-b','6':'b','7':'strong-b'}
        : phase==='three'
          ? {'1':'a','2':'slight-a','3':'tie','4':'slight-b','5':'b'}
          : {'1':'a','2':'b'};
    if(map[e.key]){e.preventDefault();e.stopImmediatePropagation();ft030Answer(map[e.key]);}
  },{capture:true});
}

function ft032Bind(){
  document.querySelector('#pgDepthChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-pg-depth]');if(b)ft032SetDepth(b.dataset.pgDepth);});
  // The v0.3.0 start handler runs first; this listener records the chosen depth in the persisted session.
  document.querySelector('#pgStartBtn')?.addEventListener('click',()=>{const s=ft030EnsurePreferenceGame()?.session;if(s){s.depthMode=ft032DepthMode;s.phase=ft030PhaseFor(s);ft030SaveQueued();ft030RenderGame();}});
  document.querySelector('#pgGamePanel')?.addEventListener('click',e=>{
    const archive=e.target.closest('[data-pg-archive]');if(archive){e.preventDefault();ft032ArchiveFromGame(ft032CurrentPairId(archive.dataset.pgArchive));}
  });
  ['pgTierSingle','pgTierFrom','pgTierTo','pgBoundaryWindow'].forEach(id=>document.querySelector('#'+id)?.addEventListener('change',()=>{const hint=document.querySelector('#pgSetupHint');if(hint)ft030UpdateSetupHint();}));
  ft032InstallResultFinishIntercept();ft032InstallKeyboard();
}

function ft032InitWhenReady(attempt=0){
  if(!state?.project||!state?.characters?.length){if(attempt<120)setTimeout(()=>ft032InitWhenReady(attempt+1),100);return;}
  state.project.settings ||= {};
  if(!['express','quick','normal','extended','deep'].includes(state.project.settings.preferenceSessionDepth))state.project.settings.preferenceSessionDepth='normal';
  ft032SetDepth(state.project.settings.preferenceSessionDepth);
  const s=ft030EnsurePreferenceGame()?.session;if(s){s.depthMode=s.depthMode||'normal';s.phase=ft030PhaseFor(s);}
  ft030DecorateTopFooters();
  // Re-apply current scope so hidden range fields follow v0.3.3 rules.
  ft030SetScope(ft030ScopeMode||'tier');
  ft030SaveQueued();
}

ft032Bind();
ft032InitWhenReady();


// Furry Tier Maker v0.3.3
// Expanded result workspace, two-row before/after boards, synchronized scrolling,
// movement arrows and focused result inspection.

let ft033OnlyChanges = false;
let ft033NextChangeIndex = -1;
let ft033FocusedResultId = null;

function ft033MovementFor(id, maps){
  const before=maps.before.get(id), after=maps.after.get(id);
  if(!before&&after)return {moved:true,label:'NUEVO',cls:'new'};
  if(before&&!after)return {moved:true,label:'SALE',cls:'out'};
  if(!before&&!after)return {moved:false,label:'',cls:'same'};
  const moved=before.tierId!==after.tierId || before.index!==after.index;
  if(!moved)return {moved:false,label:'=',cls:'same'};
  const delta=(before.rank||0)-(after.rank||0);
  if(delta>0)return {moved:true,label:`↑${delta}`,cls:'up'};
  if(delta<0)return {moved:true,label:`↓${Math.abs(delta)}`,cls:'down'};
  return {moved:true,label:'↕',cls:'cross'};
}

function ft033ResultCard(id,maps,view){
  const c=ft030Character(id),loc=(view==='before'?maps.before:maps.after).get(id);
  const movement=ft033MovementFor(id,maps);
  const name=ft030CharacterName(c);
  const franchise=c?.franchise||c?.franchises?.[0]||'';
  return `<button type="button" class="pg-result-card ${movement.moved?'moved':''}" data-result-id="${ft030Esc(String(id))}" title="${ft030Esc(name)}${franchise?` · ${ft030Esc(franchise)}`:''}">
    <img src="${ft030Esc(ft030Media(c))}" alt="">
    <span class="pg-result-rank">#${Number(loc?.rank||0).toLocaleString()}</span>
    ${movement.moved?`<i class="pg-result-move ${movement.cls}">${movement.label}</i>`:''}
    <small>${ft030Esc(name)}</small>
  </button>`;
}

function ft033ResultStrip(ids,maps,view,syncKey){
  let visible=ids;
  if(ft033OnlyChanges)visible=ids.filter(id=>ft033MovementFor(id,maps).moved);
  if(!visible.length)return `<div class="pg-result-empty">Sin cambios en esta fila</div>`;
  const split=Math.ceil(visible.length/2);
  const rowA=visible.slice(0,split), rowB=visible.slice(split);
  return `<div class="pg-result-strip" data-result-sync="${ft030Esc(syncKey)}" data-result-view="${view}">
    <div class="pg-result-strip-track">
      <div class="pg-result-row">${rowA.map(id=>ft033ResultCard(id,maps,view)).join('')}</div>
      ${rowB.length?`<div class="pg-result-row">${rowB.map(id=>ft033ResultCard(id,maps,view)).join('')}</div>`:''}
    </div>
  </div>`;
}

function ft033ResultComparisons(session,data){
  const maps=ft032LocationMaps(session,data.proposal);
  return session.tierIds.map(tid=>{
    const t=ft030TierById(tid),before=session.baseTierContents[tid]||[],after=data.proposal[tid]||[];
    const changed=before.length!==after.length||before.some((id,i)=>after[i]!==id);
    return `<section class="pg-result-compare-tier ${changed?'changed':''}" data-result-tier="${ft030Esc(tid)}">
      <div class="pg-result-compare-head" style="--tier-color:${ft030Esc(t?.color||'#777')}">
        <span></span><strong>${ft030Esc(t?.name||tid)}</strong><em>${ft030TopLabel(tid)}</em>
      </div>
      <div class="pg-result-stage">
        <div class="pg-result-stage-head"><b>ORIGINAL</b><small>Arrastra horizontalmente: la propuesta se mueve contigo</small></div>
        ${ft033ResultStrip(before,maps,'before',tid)}
      </div>
      <div class="pg-result-arrow" aria-hidden="true">↓</div>
      <div class="pg-result-stage proposed">
        <div class="pg-result-stage-head"><b>PROPUESTA</b><small>↑ asciende · ↓ desciende</small></div>
        ${ft033ResultStrip(after,maps,'after',tid)}
      </div>
    </section>`;
  }).join('');
}

function ft033EnsureResultTools(){
  const stats=document.querySelector('#pgResultStats');
  if(!stats||document.querySelector('#pgResultTools'))return;
  const tools=document.createElement('div');
  tools.id='pgResultTools';tools.className='pg-result-tools';
  tools.innerHTML=`<div class="pg-result-view-toggle">
      <button type="button" class="btn secondary active" data-result-mode="all">Ver todo</button>
      <button type="button" class="btn secondary" data-result-mode="changes">Solo cambios</button>
    </div>
    <button type="button" id="pgNextChangeBtn" class="btn secondary">Siguiente cambio →</button>`;
  stats.insertAdjacentElement('afterend',tools);
}

function ft033SyncResultScrolls(){
  const groups=new Map();
  document.querySelectorAll('#pgResultPreview .pg-result-strip[data-result-sync]').forEach(el=>{
    const key=el.dataset.resultSync;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(el);
  });
  for(const els of groups.values()){
    let lock=false;
    for(const el of els){
      el.addEventListener('scroll',()=>{
        if(lock)return;
        lock=true;
        const max=Math.max(1,el.scrollWidth-el.clientWidth),ratio=el.scrollLeft/max;
        for(const other of els){
          if(other===el)continue;
          const otherMax=Math.max(0,other.scrollWidth-other.clientWidth);
          other.scrollLeft=ratio*otherMax;
        }
        requestAnimationFrame(()=>{lock=false;});
      },{passive:true});
      el.addEventListener('wheel',e=>{
        if(Math.abs(e.deltaY)<=Math.abs(e.deltaX)||el.scrollWidth<=el.clientWidth)return;
        if(e.shiftKey||Math.abs(e.deltaY)>20){
          e.preventDefault();
          el.scrollLeft+=e.deltaY;
        }
      },{passive:false});
    }
  }
}

function ft033FocusResultId(id,scroll=true){
  const preview=document.querySelector('#pgResultPreview');if(!preview)return;
  ft033FocusedResultId=String(id||'');
  preview.querySelectorAll('.pg-result-card').forEach(card=>card.classList.toggle('focused',String(card.dataset.resultId)===ft033FocusedResultId));
  if(!scroll||!ft033FocusedResultId)return;
  const cards=[...preview.querySelectorAll(`.pg-result-card[data-result-id="${CSS.escape(ft033FocusedResultId)}"]`)];
  for(const card of cards){
    const strip=card.closest('.pg-result-strip');
    if(strip){
      const target=card.offsetLeft-(strip.clientWidth-card.clientWidth)/2;
      strip.scrollTo({left:Math.max(0,target),behavior:'smooth'});
    }
  }
  cards[0]?.closest('.pg-result-compare-tier')?.scrollIntoView({block:'nearest',behavior:'smooth'});
}

function ft033NextChange(){
  const preview=document.querySelector('#pgResultPreview');if(!preview)return;
  const ids=[];
  preview.querySelectorAll('.pg-result-stage:not(.proposed) .pg-result-card.moved').forEach(card=>{if(!ids.includes(card.dataset.resultId))ids.push(card.dataset.resultId);});
  if(!ids.length){ft030Toast('No hay cambios visibles en esta propuesta');return;}
  ft033NextChangeIndex=(ft033NextChangeIndex+1)%ids.length;
  ft033FocusResultId(ids[ft033NextChangeIndex],true);
}

function ft033RenderResultPreview(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s||!ft030ResultProposal)return;
  const preview=document.querySelector('#pgResultPreview');if(!preview)return;
  preview.classList.toggle('single-tier',s.tierIds.length===1);
  preview.classList.toggle('multi-tier',s.tierIds.length>1);
  preview.classList.toggle('only-changes',ft033OnlyChanges);
  preview.innerHTML=ft033ResultComparisons(s,ft030ResultProposal);
  ft033NextChangeIndex=-1;ft033FocusedResultId=null;
  ft033SyncResultScrolls();
}

ft030OpenResult = function(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s)return;
  const data=ft030ResultData(s);ft030ResultProposal=data;
  ft033OnlyChanges=false;ft033NextChangeIndex=-1;ft033FocusedResultId=null;
  document.querySelector('#pgResultSubtitle').textContent=`${s.decisions} decisiones · ${ft030PhaseLabel(ft030PhaseFor(s))} · sesión ${ft032DepthLabel(s.depthMode||ft032DepthMode).toLowerCase()}`;
  document.querySelector('#pgResultStats').innerHTML=`<div><strong>${s.decisions}</strong><span>decisiones</span></div><div><strong>${data.membership.length}</strong><span>cambios de tier propuestos</span></div><div><strong>${data.changes.length}</strong><span>posiciones distintas</span></div>`;
  ft033EnsureResultTools();
  document.querySelectorAll('#pgResultTools [data-result-mode]').forEach(b=>b.classList.toggle('active',b.dataset.resultMode==='all'));
  ft033RenderResultPreview();
  const apply=document.querySelector('#pgApplyResultBtn');apply.hidden=s.applyMode==='play';apply.textContent=s.applyMode==='apply'?'Confirmar y aplicar':'Aplicar esta vista previa';
  const d=document.querySelector('#pgResultDialog');if(!d.open)d.showModal();
  d.scrollTop=0;
};

function ft033Bind(){
  ft033EnsureResultTools();
  document.querySelector('#pgResultTools')?.addEventListener('click',e=>{
    const mode=e.target.closest('[data-result-mode]');
    if(mode){
      ft033OnlyChanges=mode.dataset.resultMode==='changes';
      document.querySelectorAll('#pgResultTools [data-result-mode]').forEach(b=>b.classList.toggle('active',b===mode));
      ft033RenderResultPreview();
      return;
    }
    if(e.target.closest('#pgNextChangeBtn'))ft033NextChange();
  });
  document.querySelector('#pgResultPreview')?.addEventListener('click',e=>{
    const card=e.target.closest('.pg-result-card[data-result-id]');if(!card)return;
    const id=card.dataset.resultId;
    if(ft033FocusedResultId===id){ft033FocusedResultId=null;document.querySelectorAll('#pgResultPreview .pg-result-card.focused').forEach(c=>c.classList.remove('focused'));return;}
    ft033FocusResultId(id,true);
  });
}

function ft033InitWhenReady(attempt=0){
  if(!state?.project){if(attempt<120)setTimeout(()=>ft033InitWhenReady(attempt+1),100);return;}
  
  if(typeof ft030SaveQueued==='function')ft030SaveQueued();
}

ft033Bind();
ft033InitWhenReady();


// Furry Tier Maker v0.3.5
// Result workspace height fitting + optional manual proposal editing.

let ft034ManualEdit = false;
let ft034ManualHistory = [];
let ft034InitialProposal = null;
let ft034Drag = null;
let ft034SuppressClickUntil = 0;

function ft034CloneProposal(proposal){
  return Object.fromEntries(Object.entries(proposal||{}).map(([tid,ids])=>[tid,[...(ids||[])]]));
}

function ft034ProposalEquals(a,b){
  const keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);
  for(const key of keys){
    const aa=a?.[key]||[],bb=b?.[key]||[];
    if(aa.length!==bb.length)return false;
    for(let i=0;i<aa.length;i++)if(String(aa[i])!==String(bb[i]))return false;
  }
  return true;
}

function ft034SummarizeProposal(session,proposal){
  const changes=[];
  const beforeTier=new Map(),afterTier=new Map();
  for(const tid of session.tierIds){
    const before=session.baseTierContents[tid]||[],after=proposal[tid]||[];
    const max=Math.max(before.length,after.length);
    for(let i=0;i<max;i++)if(before[i]!==after[i])changes.push({tierId:tid,index:i,before:before[i]||null,after:after[i]||null});
    before.forEach(id=>beforeTier.set(String(id),tid));
    after.forEach(id=>afterTier.set(String(id),tid));
  }
  const membership=[];
  const ids=new Set([...beforeTier.keys(),...afterTier.keys()]);
  for(const id of ids){
    const from=beforeTier.get(id),to=afterTier.get(id);
    if(from&&to&&from!==to)membership.push({id,from,to});
  }
  return {changes,membership};
}

function ft034RefreshResultMeta(){
  const s=ft030EnsurePreferenceGame()?.session;
  if(!s||!ft030ResultProposal)return;
  const summary=ft034SummarizeProposal(s,ft030ResultProposal.proposal);
  ft030ResultProposal.changes=summary.changes;
  ft030ResultProposal.membership=summary.membership;
  const stats=document.querySelector('#pgResultStats');
  if(stats)stats.innerHTML=`<div><strong>${s.decisions}</strong><span>decisiones</span></div><div><strong>${summary.membership.length}</strong><span>cambios de tier propuestos</span></div><div><strong>${summary.changes.length}</strong><span>posiciones distintas</span></div>`;
}

// Replace the v0.3.3 card only to make proposed cards draggable while manual mode is active.
ft033ResultCard = function(id,maps,view){
  const c=ft030Character(id),loc=(view==='before'?maps.before:maps.after).get(id);
  const movement=ft033MovementFor(id,maps);
  const name=ft030CharacterName(c);
  const franchise=c?.franchise||c?.franchises?.[0]||'';
  const manual=view==='after'&&ft034ManualEdit;
  return `<button type="button" class="pg-result-card ${movement.moved?'moved':''} ${manual?'manual-draggable':''}" data-result-id="${ft030Esc(String(id))}"${manual?' draggable="true" aria-grabbed="false"':''} title="${ft030Esc(name)}${franchise?` · ${ft030Esc(franchise)}`:''}">
    <img src="${ft030Esc(ft030Media(c))}" alt="">
    <span class="pg-result-rank">#${Number(loc?.rank||0).toLocaleString()}</span>
    ${movement.moved?`<i class="pg-result-move ${movement.cls}">${movement.label}</i>`:''}
    ${manual?'<b class="pg-result-drag-handle" aria-hidden="true">⋮⋮</b>':''}
    <small>${ft030Esc(name)}</small>
  </button>`;
};

ft033ResultComparisons = function(session,data){
  const maps=ft032LocationMaps(session,data.proposal);
  return session.tierIds.map(tid=>{
    const t=ft030TierById(tid),before=session.baseTierContents[tid]||[],after=data.proposal[tid]||[];
    const changed=before.length!==after.length||before.some((id,i)=>after[i]!==id);
    return `<section class="pg-result-compare-tier ${changed?'changed':''}" data-result-tier="${ft030Esc(tid)}">
      <div class="pg-result-compare-head" style="--tier-color:${ft030Esc(t?.color||'#777')}">
        <span></span><strong>${ft030Esc(t?.name||tid)}</strong><em>${ft030TopLabel(tid)}</em>
      </div>
      <div class="pg-result-stage">
        <div class="pg-result-stage-head"><b>ORIGINAL</b><small>Referencia fija · el scroll acompaña a la propuesta</small></div>
        ${ft033ResultStrip(before,maps,'before',tid)}
      </div>
      <div class="pg-result-arrow" aria-hidden="true">↓</div>
      <div class="pg-result-stage proposed ${ft034ManualEdit?'manual-editing':''}" data-result-proposal-tier="${ft030Esc(tid)}">
        <div class="pg-result-stage-head"><b>PROPUESTA</b><small>${ft034ManualEdit?'Arrastra para ajustar · entre tiers inserta en la posición elegida':'↑ asciende · ↓ desciende'}</small></div>
        ${ft033ResultStrip(after,maps,'after',tid)}
      </div>
    </section>`;
  }).join('');
};

function ft034CaptureResultScroll(){
  const out=new Map();
  document.querySelectorAll('#pgResultPreview .pg-result-strip[data-result-sync]').forEach(el=>{
    const key=`${el.dataset.resultSync}:${el.dataset.resultView}`;
    const max=Math.max(0,el.scrollWidth-el.clientWidth);
    out.set(key,max?el.scrollLeft/max:0);
  });
  return out;
}

function ft034RestoreResultScroll(saved){
  requestAnimationFrame(()=>{
    document.querySelectorAll('#pgResultPreview .pg-result-strip[data-result-sync]').forEach(el=>{
      const key=`${el.dataset.resultSync}:${el.dataset.resultView}`;
      const ratio=saved.get(key);if(ratio==null)return;
      const max=Math.max(0,el.scrollWidth-el.clientWidth);
      el.scrollLeft=max*ratio;
    });
  });
}

function ft034RenderResultKeepingPosition({focus=true}={}){
  const saved=ft034CaptureResultScroll();
  const focused=focus?ft033FocusedResultId:null;
  ft033RenderResultPreview();
  ft034RestoreResultScroll(saved);
  if(focused){ft033FocusedResultId=focused;ft033FocusResultId(focused,false);}
  ft034RefreshResultMeta();
  ft034UpdateManualControls();
}

function ft034EnsureManualControls(){
  const tools=document.querySelector('#pgResultTools');if(!tools)return;
  if(document.querySelector('#pgManualResultBtn'))return;
  const next=document.querySelector('#pgNextChangeBtn');
  const right=document.createElement('div');right.className='pg-result-tools-right';
  right.innerHTML=`<button type="button" id="pgManualResultBtn" class="btn secondary">Ajustar manualmente</button>
    <button type="button" id="pgUndoManualResultBtn" class="btn secondary" hidden>Deshacer</button>
    <button type="button" id="pgResetManualResultBtn" class="btn secondary" hidden>Restablecer propuesta</button>`;
  if(next){tools.insertBefore(right,next);right.appendChild(next);}else tools.appendChild(right);
}

function ft034UpdateManualControls(){
  ft034EnsureManualControls();
  const manual=document.querySelector('#pgManualResultBtn');
  const undo=document.querySelector('#pgUndoManualResultBtn');
  const reset=document.querySelector('#pgResetManualResultBtn');
  const changes=document.querySelector('#pgResultTools [data-result-mode="changes"]');
  if(manual){manual.classList.toggle('active',ft034ManualEdit);manual.textContent=ft034ManualEdit?'Terminar ajuste':'Ajustar manualmente';}
  if(undo){undo.hidden=!ft034ManualEdit;undo.disabled=!ft034ManualHistory.length;}
  if(reset){reset.hidden=!ft034ManualEdit;reset.disabled=!ft034InitialProposal||ft034ProposalEquals(ft030ResultProposal?.proposal,ft034InitialProposal);}
  if(changes){changes.disabled=ft034ManualEdit;changes.title=ft034ManualEdit?'Termina el ajuste manual para usar Solo cambios':'';}
}

function ft034SetManualEdit(enabled){
  if(!ft030ResultProposal)return;
  ft034ManualEdit=!!enabled;
  if(ft034ManualEdit&&ft033OnlyChanges){
    ft033OnlyChanges=false;
    document.querySelectorAll('#pgResultTools [data-result-mode]').forEach(b=>b.classList.toggle('active',b.dataset.resultMode==='all'));
  }
  ft034RenderResultKeepingPosition();
  ft030Toast(ft034ManualEdit?'Ajuste manual activo: arrastra tarjetas dentro de PROPUESTA':'Ajuste manual finalizado');
}

function ft034PushHistory(){
  if(!ft030ResultProposal)return;
  ft034ManualHistory.push(ft034CloneProposal(ft030ResultProposal.proposal));
  if(ft034ManualHistory.length>30)ft034ManualHistory.shift();
}

function ft034UndoManual(){
  const previous=ft034ManualHistory.pop();if(!previous||!ft030ResultProposal)return;
  ft030ResultProposal.proposal=ft034CloneProposal(previous);
  ft034RenderResultKeepingPosition();
}

function ft034ResetManual(){
  if(!ft034InitialProposal||!ft030ResultProposal)return;
  if(ft034ProposalEquals(ft030ResultProposal.proposal,ft034InitialProposal))return;
  ft034PushHistory();
  ft030ResultProposal.proposal=ft034CloneProposal(ft034InitialProposal);
  ft034RenderResultKeepingPosition();
}

function ft034FindTierForId(proposal,id){
  id=String(id);
  for(const [tid,ids] of Object.entries(proposal||{}))if((ids||[]).some(x=>String(x)===id))return tid;
  return null;
}

function ft034ApplyManualDrop(sourceId,targetId,targetTier,afterTarget=false){
  const s=ft030EnsurePreferenceGame()?.session,proposal=ft030ResultProposal?.proposal;
  if(!s||!proposal||!sourceId||!targetTier)return;
  const sourceTier=ft034FindTierForId(proposal,sourceId);if(!sourceTier)return;
  const source=proposal[sourceTier]||[],dest=proposal[targetTier]||[];
  const from=source.findIndex(x=>String(x)===String(sourceId));if(from<0)return;

  if(sourceTier===targetTier){
    let to=targetId?dest.findIndex(x=>String(x)===String(targetId)):dest.length;
    if(to<0)to=dest.length;
    const current=source[from];
    const preview=[...source];preview.splice(from,1);
    if(targetId){to=preview.findIndex(x=>String(x)===String(targetId));if(to<0)to=preview.length;if(afterTarget)to++;}
    else to=preview.length;
    if(to===from||(!afterTarget&&targetId&&String(targetId)===String(sourceId)))return;
    ft034PushHistory();
    source.splice(from,1);
    to=Math.max(0,Math.min(to,source.length));
    source.splice(to,0,current);
  }else{
    if(!s.allowTierChanges){ft030Toast('Esta sesión mantiene a cada personaje dentro de su tier');return;}
    if(!targetId){ft030Toast('Para cruzar tiers, suelta la tarjeta sobre el personaje que quieres intercambiar');return;}
    const to=dest.findIndex(x=>String(x)===String(targetId));if(to<0)return;
    ft034PushHistory();
    const other=dest[to];
    source[from]=other;
    dest[to]=sourceId;
  }

  ft034RenderResultKeepingPosition({focus:false});
  ft033FocusResultId(sourceId,false);
  ft034SuppressClickUntil=performance.now()+250;
}

function ft034ClearDropHints(){
  document.querySelectorAll('#pgResultPreview .drop-before,#pgResultPreview .drop-after,#pgResultPreview .dragging').forEach(el=>el.classList.remove('drop-before','drop-after','dragging'));
}

function ft034BindManualEditing(){
  document.querySelector('#pgResultTools')?.addEventListener('click',e=>{
    if(e.target.closest('#pgManualResultBtn')){ft034SetManualEdit(!ft034ManualEdit);return;}
    if(e.target.closest('#pgUndoManualResultBtn')){ft034UndoManual();return;}
    if(e.target.closest('#pgResetManualResultBtn')){ft034ResetManual();return;}
  });

  const preview=document.querySelector('#pgResultPreview');if(!preview)return;
  preview.addEventListener('click',e=>{
    if(performance.now()<ft034SuppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  preview.addEventListener('dragstart',e=>{
    const card=e.target.closest('.pg-result-stage.proposed .pg-result-card[data-result-id]');
    if(!ft034ManualEdit||!card){e.preventDefault();return;}
    const stage=card.closest('[data-result-proposal-tier]');
    ft034Drag={id:card.dataset.resultId,tierId:stage?.dataset.resultProposalTier||null};
    card.classList.add('dragging');card.setAttribute('aria-grabbed','true');
    e.dataTransfer.effectAllowed='move';
    try{e.dataTransfer.setData('text/plain',card.dataset.resultId);}catch{}
  });
  preview.addEventListener('dragover',e=>{
    if(!ft034ManualEdit||!ft034Drag)return;
    const stage=e.target.closest('.pg-result-stage.proposed[data-result-proposal-tier]');if(!stage)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    document.querySelectorAll('#pgResultPreview .drop-before,#pgResultPreview .drop-after').forEach(el=>el.classList.remove('drop-before','drop-after'));
    const card=e.target.closest('.pg-result-card[data-result-id]');
    if(card&&card.dataset.resultId!==ft034Drag.id){
      const rect=card.getBoundingClientRect();
      card.classList.add(e.clientX>rect.left+rect.width/2?'drop-after':'drop-before');
    }
  });
  preview.addEventListener('drop',e=>{
    if(!ft034ManualEdit||!ft034Drag)return;
    const stage=e.target.closest('.pg-result-stage.proposed[data-result-proposal-tier]');if(!stage)return;
    e.preventDefault();
    const card=e.target.closest('.pg-result-card[data-result-id]');
    const targetId=card?.dataset.resultId||null;
    const rect=card?.getBoundingClientRect();
    const after=!!(rect&&e.clientX>rect.left+rect.width/2);
    const sourceId=ft034Drag.id,targetTier=stage.dataset.resultProposalTier;
    ft034Drag=null;ft034ClearDropHints();
    ft034ApplyManualDrop(sourceId,targetId,targetTier,after);
  });
  preview.addEventListener('dragend',()=>{ft034Drag=null;ft034ClearDropHints();});
}

const ft034BaseOpenResult=ft030OpenResult;
ft030OpenResult=function(){
  ft034ManualEdit=false;ft034ManualHistory=[];ft034InitialProposal=null;ft034Drag=null;
  ft034BaseOpenResult();
  if(ft030ResultProposal)ft034InitialProposal=ft034CloneProposal(ft030ResultProposal.proposal);
  ft034EnsureManualControls();ft034UpdateManualControls();ft034RefreshResultMeta();
};

function ft034InitWhenReady(attempt=0){
  if(!state?.project){if(attempt<120)setTimeout(()=>ft034InitWhenReady(attempt+1),100);return;}
  
  if(typeof ft030SaveQueued==='function')ft030SaveQueued();
}

ft034EnsureManualControls();
ft034BindManualEditing();
ft034InitWhenReady();
