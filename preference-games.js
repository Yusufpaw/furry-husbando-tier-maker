// Furry Tier Maker v0.3.0
// Preference Game + editable TOP ranges + safe automatic TOP redistribution.
// Preference Game is the main v0.3.0 feature; identification is reduced to one final-file importer.

const FT030_MAIN_TIER_IDS = [
  'marry-me','awooga','big-crush','husbandos','hotties','definitely-my-type','sexy','handsome',
  'attractive','not-bad','cuties','could-grow','not-likely','neutral','not-interested','hard-pass'
];
const FT030_DEFAULT_TOP_LIMITS = {
  'marry-me':25,'awooga':100,'big-crush':200,'husbandos':300,'hotties':500,'definitely-my-type':750,
  'sexy':1000,'handsome':1250,'attractive':1500,'not-bad':1750,'cuties':2000,'could-grow':2250,
  'not-likely':2500,'neutral':2750,'not-interested':3000,'hard-pass':3500
};

const ft030BaseNormalizeProject = normalizeProject;
let ft030TopObserver = null;
let ft030TopDecorateQueued = false;
let ft030ResultProposal = null;
let ft030UiMode = 'tier';
let ft030ScopeMode = 'tier';
let ft030GameMode = 'order';
let ft030ApplyMode = 'preview';

function ft030StripTop(value=''){
  return String(value||'').replace(/\s*\[\s*TOP\s*[^\]]+\]\s*$/i,'').trim();
}
function ft030TopFromName(value=''){
  const m=String(value||'').match(/\[\s*TOP\s*([^\]]+)\]/i);if(!m)return null;
  const nums=(m[1].match(/\d+/g)||[]).map(Number).filter(Number.isFinite);
  return nums.length?nums[nums.length-1]:null;
}
function ft030EnsurePreferenceGame(p=state.project){
  if(!p)return null;
  p.preferenceGame=(p.preferenceGame&&typeof p.preferenceGame==='object')?p.preferenceGame:{};
  p.preferenceGame.schemaVersion=1;
  p.preferenceGame.ratings=(p.preferenceGame.ratings&&typeof p.preferenceGame.ratings==='object')?p.preferenceGame.ratings:{};
  p.preferenceGame.pairCounts=(p.preferenceGame.pairCounts&&typeof p.preferenceGame.pairCounts==='object')?p.preferenceGame.pairCounts:{};
  p.preferenceGame.completedSessions=Array.isArray(p.preferenceGame.completedSessions)?p.preferenceGame.completedSessions.slice(-40):[];
  if(!(p.preferenceGame.session&&typeof p.preferenceGame.session==='object'))p.preferenceGame.session=null;
  return p.preferenceGame;
}
function ft030NormalizeProjectState(p=state.project){
  if(!p)return;
  
  p.settings ||= {};
  const previous=p.settings.tierTopLimits&&typeof p.settings.tierTopLimits==='object'?p.settings.tierTopLimits:{};
  const limits={};let prev=0;
  const hasLimits=previous!==null && Object.keys(previous).length>0;
  for(const tier of [...p.tiers].sort((a,b)=>a.order-b.order)){
    const id=tier.id;
    if(!Object.hasOwn(previous,id)&&(!FT030_MAIN_TIER_IDS.includes(id)||(publicPreview&&hasLimits)))continue;
    const fromName=tier?ft030TopFromName(tier.name):null;
    if(fromName&&!Object.hasOwn(previous,id))tier.name=ft030StripTop(tier.name);
    let end=Number(previous[id]??fromName??FT030_DEFAULT_TOP_LIMITS[id]);
    if(!Number.isFinite(end)||end<=prev)end=Math.max(Number(FT030_DEFAULT_TOP_LIMITS[id])||0,prev+25);
    limits[id]=Math.round(end);prev=limits[id];
  }
  p.settings.tierTopLimits=limits;
  p.settings.preferenceDefaultApplyMode=['play','preview','apply'].includes(p.settings.preferenceDefaultApplyMode)?p.settings.preferenceDefaultApplyMode:'preview';
  p.settings.preferenceBoundaryWindow=[10,20,30,40,50].includes(Number(p.settings.preferenceBoundaryWindow))?Number(p.settings.preferenceBoundaryWindow):10;
  p.settings.preferenceSessionDepth=['express','quick','normal','extended','deep'].includes(p.settings.preferenceSessionDepth)?p.settings.preferenceSessionDepth:'normal';
  p.settings.topAdjustUndoHistory=Array.isArray(p.settings.topAdjustUndoHistory)?p.settings.topAdjustUndoHistory.slice(-8):[];
  delete p.identificationBatches;
  ft030EnsurePreferenceGame(p);
}
normalizeProject = function(p=state.project){
  ft030BaseNormalizeProject(p);
  ft030NormalizeProjectState(p);
};

function ft030Esc(v=''){
  if(typeof escapeHtml==='function')return escapeHtml(String(v??''));
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function ft030Toast(message){
  if(typeof toast==='function')toast(message);
  else console.log(message);
}
function ft030MainTiers(){
  const all=[...(state?.project?.tiers||[])].sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
  return all.filter(t=>FT030_MAIN_TIER_IDS.includes(t.id));
}
function ft030TierById(id){return (state?.project?.tiers||[]).find(t=>t.id===id)||null;}
function ft030TopLimits(){return state.project.settings.tierTopLimits;}
function ft030TierRange(id){
  const limits=ft030TopLimits();
  const tiers=[...state.project.tiers].sort((a,b)=>a.order-b.order).filter(t=>Object.hasOwn(limits,t.id));
  const idx=tiers.findIndex(t=>t.id===id);if(idx<0)return null;
  const start=idx===0?1:Number(limits[tiers[idx-1].id]||0)+1;
  const end=Number(limits[id]||start);
  return {start,end,index:idx};
}
function ft030TopLabel(id){const r=ft030TierRange(id);return r?`TOP ${r.start.toLocaleString()}–${r.end.toLocaleString()}`:'';}
function ft030SaveQueued(){if(typeof queueSave==='function')queueSave();}
async function ft030PersistNow(){
  if(!state?.project)return;
  
  if(typeof api==='function')await projectStore.save(state.project);
  else ft030SaveQueued();
}

function ft030ScheduleTopDecoration(){
  if(ft030TopDecorateQueued)return;ft030TopDecorateQueued=true;
  requestAnimationFrame(()=>{ft030TopDecorateQueued=false;ft030DecorateTopFooters();});
}
function ft030DecorateTopFooters(){
  const box=document.querySelector('#tiers');if(!box||!state?.project)return;
  const main=ft030MainTiers();
  const rows=[...box.querySelectorAll('.tier-row')];
  rows.forEach((row,rowIndex)=>{
    let tierId=row.querySelector('[data-tier]')?.dataset?.tier || row.dataset?.tier || null;
    if(!tierId){
      const all=[...(state.project.tiers||[])].sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
      tierId=all[rowIndex]?.id||null;
    }
    const label=row.querySelector('.tier-label');if(!label)return;
    let footer=label.querySelector('.tier-top-footer');
    if(!FT030_MAIN_TIER_IDS.includes(tierId)){
      footer?.remove();label.classList.remove('has-top-footer');return;
    }
    if(!footer){footer=document.createElement('button');footer.type='button';footer.className='tier-top-footer';label.append(footer);}
    footer.dataset.tierId=tierId;const topText=ft030TopLabel(tierId);if(footer.textContent!==topText)footer.textContent=topText;footer.title='Editar rango TOP';label.classList.add('has-top-footer');
  });
}
function ft030OpenTopEdit(tierId){
  const tier=ft030TierById(tierId),range=ft030TierRange(tierId);if(!tier||!range)return;
  const tiers=ft030MainTiers();const next=tiers[range.index+1];
  $('#tierTopEditId').value=tierId;
  $('#tierTopEditName').textContent=tier.name;
  $('#tierTopStart').value=range.start;
  const end=$('#tierTopEnd');end.value=range.end;end.min=range.start;
  end.max=next?Math.max(range.start,Number(ft030TopLimits()[next.id])-1):999999;
  $('#tierTopEditDialog').showModal();setTimeout(()=>end.select(),0);
}
function ft030SaveTopEdit(){
  const id=$('#tierTopEditId').value,range=ft030TierRange(id);if(!range)return;
  const tiers=ft030MainTiers(),next=tiers[range.index+1];let end=Math.round(Number($('#tierTopEnd').value));
  if(!Number.isFinite(end)||end<range.start){ft030Toast(`El final debe ser ${range.start} o mayor`);return;}
  if(next){const nextEnd=Number(ft030TopLimits()[next.id]);if(end>=nextEnd){ft030Toast(`Debe quedar por debajo del final del siguiente tier (${nextEnd})`);return;}}
  recordHistory('Editar TOP');
  state.project.settings.tierTopLimits[id]=end;ft030SaveQueued();$('#tierTopEditDialog').close();ft030DecorateTopFooters();ft030FillTierSelectors();
}

function ft030UniqueIds(ids){const seen=new Set(),out=[];for(const id of ids||[]){if(!id||seen.has(id))continue;seen.add(id);out.push(id);}return out;}
function ft030ComputeTopRedistribution(){
  const tiers=ft030MainTiers(),limits=ft030TopLimits();
  const original=Object.fromEntries(tiers.map(t=>[t.id,[...(state.project.tierContents?.[t.id]||[])]]));
  const flat=ft030UniqueIds(tiers.flatMap(t=>original[t.id]));
  const proposal={};let cursor=0,previousEnd=0;
  tiers.forEach((t,i)=>{
    const target=Math.max(0,Number(limits[t.id])-previousEnd);previousEnd=Number(limits[t.id]);
    const take=i===tiers.length-1?flat.length-cursor:Math.min(target,Math.max(0,flat.length-cursor));
    proposal[t.id]=flat.slice(cursor,cursor+take);cursor+=take;
  });
  if(cursor<flat.length)proposal[tiers[tiers.length-1].id].push(...flat.slice(cursor));
  const rows=tiers.map(t=>{
    const old=original[t.id],next=proposal[t.id];const oldSet=new Set(old),newSet=new Set(next);
    return {tier:t,oldCount:old.length,newCount:next.length,out:old.filter(x=>!newSet.has(x)).length,in:next.filter(x=>!oldSet.has(x)).length};
  });
  return {tiers,original,proposal,rows,total:flat.length};
}
function ft030OpenTopAdjust(){
  const plan=ft030ComputeTopRedistribution();state.ft030TopAdjustPlan=plan;
  const changed=plan.rows.filter(r=>r.out||r.in||r.oldCount!==r.newCount);
  $('#topAdjustSummary').innerHTML=changed.length
    ? `Se conservará el orden global actual y se redistribuirán <strong>${plan.total.toLocaleString()}</strong> personajes entre los 16 tiers principales. Nada cambia hasta pulsar “Aplicar redistribución”.`
    : `Los tiers principales ya coinciden con los tamaños definidos por sus TOPs.`;
  $('#topAdjustPreview').innerHTML=plan.rows.map(r=>`<div class="top-adjust-row ${r.out||r.in?'changed':''}"><span class="top-adjust-swatch" style="background:${ft030Esc(r.tier.color||'#777')}"></span><strong>${ft030Esc(r.tier.name)}</strong><span>${ft030TopLabel(r.tier.id)}</span><span>${r.oldCount.toLocaleString()} → ${r.newCount.toLocaleString()}</span><small>${r.in?`+${r.in} entran`:''}${r.in&&r.out?' · ':''}${r.out?`−${r.out} salen`:''}</small></div>`).join('');
  $('#applyTopAdjustBtn').disabled=!changed.length;$('#topAdjustDialog').showModal();
}
async function ft030ApplyTopAdjust(){
  const plan=state.ft030TopAdjustPlan;if(!plan)return;
  $('#applyTopAdjustBtn').disabled=true;
  for(const t of plan.tiers)state.project.tierContents[t.id]=[...plan.proposal[t.id]];
  await ft030PersistNow();ft030Toast('TOPs ajustados');finishListChange();
}

function ft030Character(id){return state?.characterMap?.get?.(String(id)) || (state?.characters||[]).find(c=>String(c.id)===String(id)) || null;}
function ft030CharacterName(c){
  if(!c)return 'Desconocido';
  if(typeof characterTitle==='function')return characterTitle(c);
  return c.name||c.originalFileName||'Desconocido';
}
function ft030Media(c){
  if(!c)return '';
  if(typeof mediaUrl==='function')return mediaUrl(c);
  return `/media/${encodeURIComponent(c.relativePath||'')}`;
}
function ft030ArchivedSet(){return new Set(state?.project?.archive?.ids||[]);}
function ft030PrimaryId(id){return state?.project?.variants?.primaryOf?.[id]||id;}
function ft030CurrentTierOf(id){
  for(const t of state?.project?.tiers||[])if((state.project.tierContents?.[t.id]||[]).includes(id))return t.id;
  return null;
}
function ft030GlobalOrder(){return ft030MainTiers().flatMap(t=>state.project.tierContents?.[t.id]||[]);}
function ft030GlobalIndex(id){const i=ft030GlobalOrder().indexOf(id);return i<0?999999:i;}
function ft030CandidateIds(tierIds){
  const archived=ft030ArchivedSet(),seenIdentity=new Set(),out=[];
  for(const tid of tierIds){
    for(const rawId of state.project.tierContents?.[tid]||[]){
      const identity=ft030PrimaryId(rawId);if(seenIdentity.has(identity))continue;
      const c=ft030Character(rawId);
      if(!c||c.missing||archived.has(rawId)||archived.has(identity))continue;
      // Keep the actual tier slot/image as the session representative while de-duplicating
      // by identity. Ratings below are stored under the primary identity id.
      seenIdentity.add(identity);out.push(rawId);
    }
  }
  return out;
}
function ft030Rating(id){
  const pg=ft030EnsurePreferenceGame(),identity=ft030PrimaryId(id);
  if(!pg.ratings[identity]){
    const index=ft030GlobalIndex(id);
    pg.ratings[identity]={score:10000-(index===999999?5000:index*12),uncertainty:1,comparisons:0,wins:0,losses:0,ties:0,strongWins:0,strongLosses:0,updatedAt:null};
  }
  const r=pg.ratings[identity];
  r.score=Number.isFinite(Number(r.score))?Number(r.score):0;
  r.uncertainty=Math.max(.08,Math.min(1,Number(r.uncertainty)||1));
  r.comparisons=Number(r.comparisons)||0;r.wins=Number(r.wins)||0;r.losses=Number(r.losses)||0;r.ties=Number(r.ties)||0;
  r.strongWins=Number(r.strongWins)||0;r.strongLosses=Number(r.strongLosses)||0;
  return r;
}
function ft030PairKey(a,b){return [String(ft030PrimaryId(a)),String(ft030PrimaryId(b))].sort().join('|');}
function ft030PairCount(a,b){return Number(ft030EnsurePreferenceGame().pairCounts[ft030PairKey(a,b)]||0);}
function ft030PairBump(a,b,delta=1){
  const pg=ft030EnsurePreferenceGame(),key=ft030PairKey(a,b);pg.pairCounts[key]=Math.max(0,Number(pg.pairCounts[key]||0)+delta);if(!pg.pairCounts[key])delete pg.pairCounts[key];
}
function ft030SessionComparisonCount(session,id){return Number(session.sessionCounts?.[id]||0);}
function ft030TierIndexMap(tierIds){return new Map(tierIds.map((id,i)=>[id,i]));}
function ft030CandidateTierMap(session){
  const out=new Map();for(const tid of session.tierIds)for(const id of session.baseTierContents[tid]||[])if(session.candidateIds.includes(id))out.set(id,tid);
  // Variants may canonicalize to a primary id not literally in the array.
  for(const id of session.candidateIds)if(!out.has(id))out.set(id,ft030CurrentTierOf(id)||session.tierIds[0]);
  return out;
}
function ft030RankedCandidates(session){return [...session.candidateIds].sort((a,b)=>ft030Rating(b).score-ft030Rating(a).score || ft030GlobalIndex(a)-ft030GlobalIndex(b));}
function ft030PhaseFor(session){
  const ratio=session.targetDecisions?session.decisions/session.targetDecisions:0;
  if(ratio<.60)return 'five';if(ratio<.88)return 'three';return 'binary';
}
function ft030PhaseLabel(phase){return phase==='five'?'Calibración':phase==='three'?'Refinamiento':'Decisión final';}
function ft030TargetDecisions(mode,n,windowSize=10){
  if(mode==='boundary'){const w=Math.max(10,Number(windowSize)||10);return Math.max(30,20+w*3);}
  if(mode==='validate')return Math.min(260,Math.max(35,Math.round(n*.85)));
  if(n<=30)return Math.max(24,n*3);
  return Math.min(420,Math.max(50,Math.round(n*1.75)));
}
function ft030Sample(arr,count){
  if(arr.length<=count)return [...arr];const result=[];const used=new Set();
  while(result.length<count){const i=Math.floor(Math.random()*arr.length);if(used.has(i))continue;used.add(i);result.push(arr[i]);}
  return result;
}
function ft030ChooseOrderPair(session){
  const ranked=ft030RankedCandidates(session);const phase=ft030PhaseFor(session);const gap=phase==='five'?8:phase==='three'?4:2;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<ranked.length;i++)for(let j=i+1;j<Math.min(ranked.length,i+gap+1);j++){
    const a=ranked[i],b=ranked[j],ra=ft030Rating(a),rb=ft030Rating(b),count=ft030PairCount(a,b);
    const under=Math.max(0,3-ft030SessionComparisonCount(session,a))+Math.max(0,3-ft030SessionComparisonCount(session,b));
    const score=(ra.uncertainty+rb.uncertainty)*2 + under*.55 + (1/(j-i))*1.2 - Math.log2(count+1)*1.8 + Math.random()*.08;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}
function ft030ChooseValidatePair(session){
  const tierMap=ft030CandidateTierMap(session),idxMap=ft030TierIndexMap(session.tierIds);let best=null,bestScore=-Infinity;
  const candidates=ft030Sample(session.candidateIds,Math.min(180,session.candidateIds.length));
  for(const a of candidates){
    const ai=idxMap.get(tierMap.get(a));if(ai==null)continue;
    const eligible=session.candidateIds.filter(b=>{
      if(a===b)return false;const bi=idxMap.get(tierMap.get(b));return bi!=null&&Math.abs(ai-bi)>=1&&Math.abs(ai-bi)<=2;
    });
    for(const b of ft030Sample(eligible,Math.min(10,eligible.length))){
      const count=ft030PairCount(a,b),ra=ft030Rating(a),rb=ft030Rating(b);const bi=idxMap.get(tierMap.get(b));
      const tierGap=Math.abs(ai-bi);const under=Math.max(0,2-ft030SessionComparisonCount(session,a))+Math.max(0,2-ft030SessionComparisonCount(session,b));
      const score=ra.uncertainty+rb.uncertainty + under*.45 + (tierGap===2?.5:.25) - Math.log2(count+1)*1.55 + Math.random()*.2;
      if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best||ft030ChooseOrderPair(session);
}
function ft030BuildProposal(session){
  const proposal=Object.fromEntries(session.tierIds.map(tid=>[tid,[...(session.baseTierContents[tid]||[])]]));
  const candidateSet=new Set(session.candidateIds);
  if(session.allowTierChanges){
    const sorted=ft030RankedCandidates(session);
    const counts=session.tierIds.map(tid=>(session.baseTierContents[tid]||[]).filter(id=>candidateSet.has(id)).length);
    let cursor=0;
    session.tierIds.forEach((tid,i)=>{
      const old=session.baseTierContents[tid]||[];const slots=old.map((id,pos)=>candidateSet.has(id)?pos:null).filter(x=>x!=null);
      const take=i===session.tierIds.length-1?sorted.length-cursor:counts[i];const assigned=sorted.slice(cursor,cursor+take);cursor+=take;
      const next=[...old];slots.forEach((pos,k)=>{if(assigned[k])next[pos]=assigned[k];});
      // If candidate counts differ because identities collapsed, append remaining representatives conservatively.
      const existing=new Set(next);for(const id of assigned)if(!existing.has(id)){next.push(id);existing.add(id);}
      proposal[tid]=next;
    });
  } else {
    for(const tid of session.tierIds){
      const old=session.baseTierContents[tid]||[];const local=old.filter(id=>candidateSet.has(id)).sort((a,b)=>ft030Rating(b).score-ft030Rating(a).score || old.indexOf(a)-old.indexOf(b));let k=0;
      proposal[tid]=old.map(id=>candidateSet.has(id)?local[k++]:id);
    }
  }
  return proposal;
}
function ft030BoundaryPool(session){
  const proposal=ft030BuildProposal(session),w=Number(session.boundaryWindow)||10,tiers=session.tierIds;
  if(tiers.length<2)return [];
  // A boundary session is intentionally focused on one adjacent pair.
  const top=proposal[tiers[0]]||[],bottom=proposal[tiers[1]]||[];
  return [top.slice(-w),bottom.slice(0,w)];
}
function ft030ChooseBoundaryPair(session){
  const [upper,lower]=ft030BoundaryPool(session);let best=null,bestScore=-Infinity;
  for(const a of upper)for(const b of lower){
    if(a===b)continue;const count=ft030PairCount(a,b),ra=ft030Rating(a),rb=ft030Rating(b);
    const score=ra.uncertainty+rb.uncertainty + Math.max(0,2-ft030SessionComparisonCount(session,a))*.3 + Math.max(0,2-ft030SessionComparisonCount(session,b))*.3 - Math.log2(count+1)*1.7 + Math.random()*.08;
    if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best||ft030ChooseValidatePair(session);
}
function ft030ChoosePair(session){
  let pair=session.gameMode==='validate'?ft030ChooseValidatePair(session):session.gameMode==='boundary'?ft030ChooseBoundaryPair(session):ft030ChooseOrderPair(session);
  if(!pair&&session.candidateIds.length>=2)pair=ft030Sample(session.candidateIds,2);
  if(pair&&session.lastPairKey===ft030PairKey(...pair)&&session.candidateIds.length>2){
    // One quick retry helps avoid visual repetition without distorting matchmaking.
    const retry=session.gameMode==='validate'?ft030ChooseValidatePair(session):session.gameMode==='boundary'?ft030ChooseBoundaryPair(session):ft030ChooseOrderPair(session);
    if(retry)pair=retry;
  }
  return pair;
}
function ft030UpdatePhaseUi(session){
  session.phase=ft030PhaseFor(session);$('#pgPhaseLabel').textContent=ft030PhaseLabel(session.phase);
  const strongButtons=[...document.querySelectorAll('[data-pg-choice="strong-a"],[data-pg-choice="strong-b"]')];
  strongButtons.forEach(b=>b.hidden=session.phase!=='five');
  const tie=document.querySelector('[data-pg-choice="tie"]');if(tie)tie.hidden=session.phase==='binary';
  const a=document.querySelector('[data-pg-choice="a"] strong'),b=document.querySelector('[data-pg-choice="b"] strong');
  if(a)a.textContent=session.phase==='binary'?'Elegir A':'Prefiero A';if(b)b.textContent=session.phase==='binary'?'Elegir B':'Prefiero B';
  const ratio=Math.min(1,session.decisions/Math.max(1,session.targetDecisions));$('#pgProgressBar').style.width=`${Math.round(ratio*100)}%`;
  $('#pgProgressText').textContent=session.decisions>=session.targetDecisions?'Ronda lista para revisar · puedes seguir jugando o ver el resultado':`${ft030PhaseLabel(session.phase)} · ${session.decisions} de unas ${session.targetDecisions} decisiones`;
}
function ft030SetPair(session,pair){
  if(!pair)return;session.currentPair=pair;session.lastPairKey=ft030PairKey(...pair);
  ft030RenderGame();ft030SaveQueued();
}
function ft030RenderDuelSide(side,id){
  const c=ft030Character(id),upper=side.toUpperCase();
  $(`#pgImage${upper}`).src=ft030Media(c);$(`#pgName${upper}`).textContent=ft030CharacterName(c);$(`#pgFranchise${upper}`).textContent=c?.franchise||c?.rawGroup||'Franquicia desconocida';
}
function ft030BoardTierIds(session){
  if(session.gameMode==='boundary')return session.tierIds.slice(0,2);
  if(session.tierIds.length<=4)return session.tierIds;
  const current=new Set((session.currentPair||[]).map(ft030CurrentTierOf));
  const indexes=session.tierIds.map((id,i)=>current.has(id)?i:-1).filter(i=>i>=0);const center=indexes.length?Math.round(indexes.reduce((a,b)=>a+b,0)/indexes.length):0;
  return session.tierIds.slice(Math.max(0,center-1),Math.min(session.tierIds.length,center+2));
}
function ft030BoardSlice(session,tid,ids){
  const pair=new Set(session.currentPair||[]);const w=Number(session.boundaryWindow)||10;
  if(session.gameMode==='boundary')return tid===session.tierIds[0]?ids.slice(-w):ids.slice(0,w);
  if(ids.length<=30)return ids;
  const positions=[...pair].map(id=>ids.indexOf(id)).filter(i=>i>=0);const center=positions.length?Math.round(positions.reduce((a,b)=>a+b,0)/positions.length):Math.floor(ids.length/2);
  return ids.slice(Math.max(0,center-10),Math.min(ids.length,center+11));
}
function ft030RenderMiniBoard(session){
  const board=$('#pgMiniBoard');if(!board)return;const proposal=ft030BuildProposal(session);const pair=new Set(session.currentPair||[]);
  board.innerHTML=ft030BoardTierIds(session).map(tid=>{
    const tier=ft030TierById(tid),full=proposal[tid]||[],shown=ft030BoardSlice(session,tid,full);
    return `<div class="pg-board-tier"><div class="pg-board-tier-label" style="--tier-color:${ft030Esc(tier?.color||'#777')}"><strong>${ft030Esc(tier?.name||tid)}</strong><span>${FT030_MAIN_TIER_IDS.includes(tid)?ft030TopLabel(tid):''}</span></div><div class="pg-board-cards">${shown.map(id=>{const c=ft030Character(id),pos=full.indexOf(id)+1;return `<div class="pg-board-card ${pair.has(id)?'active':''}" title="${ft030Esc(ft030CharacterName(c))}"><img src="${ft030Esc(ft030Media(c))}" alt="" loading="lazy" decoding="async" fetchpriority="low"><span>${pos}</span></div>`;}).join('')}</div></div>`;
  }).join('');
  $('#pgBoardNote').textContent=session.applyMode==='play'?'Orden provisional de referencia; esta sesión no cambiará la Tier List.':session.allowTierChanges?'Orden provisional; puede cruzar fronteras dentro de la sección.':'Orden provisional; cada personaje permanece dentro de su tier.';
}
function ft030RenderGame(){
  const session=ft030EnsurePreferenceGame()?.session;if(!session)return;
  if(!session.currentPair)session.currentPair=ft030ChoosePair(session);
  if(!session.currentPair)return;
  ft030UpdatePhaseUi(session);ft030RenderDuelSide('a',session.currentPair[0]);ft030RenderDuelSide('b',session.currentPair[1]);
  $('#pgDecisionCount').textContent=`${session.decisions} decision${session.decisions===1?'':'es'}`;
  $('#pgUndoBtn').disabled=!(session.history||[]).length;
  const names=session.tierIds.map(id=>ft030TierById(id)?.name||id);$('#pgSessionTitle').textContent=session.gameMode==='order'?'Ordenar':session.gameMode==='validate'?'Long Range':'Tier Fight';
  $('#pgSessionSubtitle').textContent=names.length<=3?names.join(' → '):`${names[0]} → ${names[names.length-1]} · ${names.length} tiers`;
  $('#pgPrompt').textContent=session.phase==='binary'?'Elige uno':'¿Cuál prefieres?';ft030RenderMiniBoard(session);
}
function ft030Answer(choice){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s?.currentPair)return;
  if(s.phase!=='five'&&(choice==='strong-a'||choice==='strong-b'))return;
  if(s.phase==='binary'&&!['a','b'].includes(choice))return;
  const [a,b]=s.currentPair,ra=ft030Rating(a),rb=ft030Rating(b);
  const beforeA={...ra},beforeB={...rb},pairBefore=ft030PairCount(a,b),countsBefore={...(s.sessionCounts||{})};
  let result=.5,weight=.8,strong=false;
  if(choice==='strong-a'){result=1;weight=1.8;strong=true;}else if(choice==='a'){result=1;weight=1;}else if(choice==='b'){result=0;weight=1;}else if(choice==='strong-b'){result=0;weight=1.8;strong=true;}
  const expected=1/(1+Math.exp((rb.score-ra.score)/95));const k=30*(.65+(ra.uncertainty+rb.uncertainty)/2);const delta=k*weight*(result-expected);
  ra.score+=delta;rb.score-=delta;
  const decay=strong?.84:(result===.5?.92:.89);ra.uncertainty=Math.max(.08,ra.uncertainty*decay);rb.uncertainty=Math.max(.08,rb.uncertainty*decay);
  ra.comparisons++;rb.comparisons++;if(result===.5){ra.ties++;rb.ties++;}else if(result===1){ra.wins++;rb.losses++;if(strong){ra.strongWins++;rb.strongLosses++;}}else{rb.wins++;ra.losses++;if(strong){rb.strongWins++;ra.strongLosses++;}}
  ra.updatedAt=rb.updatedAt=new Date().toISOString();ft030PairBump(a,b,1);
  s.sessionCounts ||= {};s.sessionCounts[a]=(s.sessionCounts[a]||0)+1;s.sessionCounts[b]=(s.sessionCounts[b]||0)+1;
  s.history ||= [];s.history.push({a,b,beforeA,beforeB,pairBefore,countsBefore,decisionsBefore:s.decisions,choice});if(s.history.length>30)s.history.shift();
  s.decisions++;s.updatedAt=new Date().toISOString();s.phase=ft030PhaseFor(s);s.lastPairKey=ft030PairKey(a,b);s.currentPair=ft030ChoosePair(s);ft030SaveQueued();ft030RenderGame();
  if(s.decisions===s.targetDecisions)setTimeout(()=>ft030OpenResult(),180);
}
function ft030Skip(){const s=ft030EnsurePreferenceGame()?.session;if(!s)return;if(s.currentPair)s.lastPairKey=ft030PairKey(...s.currentPair);s.skips=(s.skips||0)+1;s.updatedAt=new Date().toISOString();s.currentPair=ft030ChoosePair(s);ft030SaveQueued();ft030RenderGame();}
function ft030Undo(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s?.history?.length)return;const h=s.history.pop();
  ft030EnsurePreferenceGame().ratings[h.a]=h.beforeA;ft030EnsurePreferenceGame().ratings[h.b]=h.beforeB;
  const key=ft030PairKey(h.a,h.b);if(h.pairBefore)ft030EnsurePreferenceGame().pairCounts[key]=h.pairBefore;else delete ft030EnsurePreferenceGame().pairCounts[key];
  s.sessionCounts=h.countsBefore||{};s.decisions=h.decisionsBefore;s.currentPair=[h.a,h.b];s.phase=ft030PhaseFor(s);ft030SaveQueued();ft030RenderGame();
}
function ft030ResultData(session){
  const proposal=ft030BuildProposal(session),changes=[];
  for(const tid of session.tierIds){
    const before=session.baseTierContents[tid]||[],after=proposal[tid]||[];const max=Math.max(before.length,after.length);
    for(let i=0;i<max;i++)if(before[i]!==after[i])changes.push({tierId:tid,index:i,before:before[i]||null,after:after[i]||null});
  }
  const membership=[];const beforeTier=new Map(),afterTier=new Map();
  for(const tid of session.tierIds){for(const id of session.baseTierContents[tid]||[])beforeTier.set(id,tid);for(const id of proposal[tid]||[])afterTier.set(id,tid);}
  for(const id of session.candidateIds){if(beforeTier.get(id)&&afterTier.get(id)&&beforeTier.get(id)!==afterTier.get(id))membership.push({id,from:beforeTier.get(id),to:afterTier.get(id)});}
  return {proposal,changes,membership};
}
function ft030OpenResult(){
  const s=ft030EnsurePreferenceGame()?.session;if(!s)return;const data=ft030ResultData(s);ft030ResultProposal=data;const phase=ft030PhaseLabel(ft030PhaseFor(s));
  $('#pgResultSubtitle').textContent=`${s.decisions} decisiones · ${phase}`;
  $('#pgResultStats').innerHTML=`<div><strong>${s.decisions}</strong><span>decisiones</span></div><div><strong>${data.membership.length}</strong><span>cambios de tier propuestos</span></div><div><strong>${data.changes.length}</strong><span>posiciones distintas</span></div>`;
  $('#pgResultPreview').innerHTML=s.tierIds.map(tid=>{const t=ft030TierById(tid),before=s.baseTierContents[tid]||[],after=data.proposal[tid]||[];const changed=before.some((id,i)=>after[i]!==id)||before.length!==after.length;return `<div class="pg-result-tier ${changed?'changed':''}"><span style="background:${ft030Esc(t?.color||'#777')}"></span><strong>${ft030Esc(t?.name||tid)}</strong><small>${changed?'orden propuesto diferente':'sin cambios visibles'}</small><em>${before.length} → ${after.length}</em></div>`;}).join('');
  const apply=$('#pgApplyResultBtn');apply.hidden=s.applyMode==='play';apply.textContent=s.applyMode==='apply'?'Confirmar y aplicar':'Aplicar esta vista previa';
  $('#pgResultDialog').showModal();
}
function ft030CompleteSession({apply=false}={}){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s)return;
  pg.completedSessions.push({startedAt:s.startedAt,completedAt:new Date().toISOString(),gameMode:s.gameMode,tierIds:s.tierIds,decisions:s.decisions,applied:!!apply});pg.completedSessions=pg.completedSessions.slice(-40);pg.session=null;ft030ResultProposal=null;ft030SaveQueued();ft030ShowSetup();
}
async function ft030ApplyResult(){
  const pg=ft030EnsurePreferenceGame(),s=pg?.session;if(!s||!ft030ResultProposal)return;
  for(const tid of s.tierIds)state.project.tierContents[tid]=[...(ft030ResultProposal.proposal[tid]||[])];
  pg.completedSessions.push({startedAt:s.startedAt,completedAt:new Date().toISOString(),gameMode:s.gameMode,tierIds:s.tierIds,decisions:s.decisions,applied:true});pg.completedSessions=pg.completedSessions.slice(-40);pg.session=null;
  $('#pgResultDialog').close();await ft030PersistNow();ft030Toast('Orden del A/B aplicado');finishGameChange();
}
function ft030DiscardResult(){const d=$('#pgResultDialog');if(d.open)d.close();ft030CompleteSession({apply:false});}
function ft030KeepPlaying(){const d=$('#pgResultDialog');if(d.open)d.close();ft030RenderGame();}

function ft030ResolveRandomScope(mode){
  const tiers=ft030MainTiers();let start=Math.floor(Math.random()*tiers.length);
  if(Math.random()<.65)start=Math.min(tiers.length-1,4+Math.floor(Math.random()*Math.max(1,tiers.length-4)));
  if(mode==='boundary'){start=Math.min(start,tiers.length-2);return tiers.slice(start,start+2).map(t=>t.id);}
  if(Math.random()<.45)return [tiers[start].id];
  const len=2+Math.floor(Math.random()*3);start=Math.min(start,Math.max(0,tiers.length-len));return tiers.slice(start,start+len).map(t=>t.id);
}
function ft030ResolveSessionTiers(){
  const tiers=ft030MainTiers();if(!tiers.length)return [];
  let ids=[];
  if(ft030ScopeMode==='all')ids=tiers.map(t=>t.id);
  else if(ft030ScopeMode==='random')ids=ft030ResolveRandomScope(ft030GameMode);
  else if(ft030ScopeMode==='section'){
    const from=$('#pgTierFrom').value,to=$('#pgTierTo').value;let a=tiers.findIndex(t=>t.id===from),b=tiers.findIndex(t=>t.id===to);if(a<0||b<0)return [];
    if(a>b)[a,b]=[b,a];ids=tiers.slice(a,b+1).map(t=>t.id);
  } else {const id=$('#pgTierSingle').value;if(id)ids=[id];}
  if(ft030GameMode==='validate'&&ids.length<2){
    const i=tiers.findIndex(t=>t.id===ids[0]);const start=Math.max(0,Math.min(i-1,tiers.length-4));ids=tiers.slice(start,Math.min(tiers.length,start+4)).map(t=>t.id);
  }
  if(ft030GameMode==='boundary'){
    if(ids.length===1){const i=tiers.findIndex(t=>t.id===ids[0]);if(i<tiers.length-1)ids=[ids[0],tiers[i+1].id];else if(i>0)ids=[tiers[i-1].id,ids[0]];}
    else if(ids.length>2){const boundary=Math.floor(Math.random()*(ids.length-1));ids=ids.slice(boundary,boundary+2);}
  }
  return ids;
}
function ft030StartSession(){
  const pg=ft030EnsurePreferenceGame();if(pg.session&&!language.confirm('Ya hay una sesión en progreso. ¿Empezar una nueva y cerrar la anterior?'))return;
  const tierIds=ft030ResolveSessionTiers();if(!tierIds.length){ft030Toast('No pude construir esa sección');return;}
  const candidateIds=ft030CandidateIds(tierIds);if(candidateIds.length<2){ft030Toast('Esta zona necesita al menos dos personajes activos');return;}
  const allowTierChanges=!!$('#pgAllowTierChanges').checked && tierIds.length>1;
  const boundaryWindow=Number($('#pgBoundaryWindow').value)||10;
  const baseTierContents=Object.fromEntries(tierIds.map(id=>[id,[...(state.project.tierContents?.[id]||[])]]));
  candidateIds.forEach(ft030Rating);
  const session={
    schemaVersion:1,active:true,startedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),scopeMode:ft030ScopeMode,gameMode:ft030GameMode,applyMode:ft030ApplyMode,
    allowTierChanges,boundaryWindow,tierIds,candidateIds,baseTierContents,decisions:0,targetDecisions:ft030TargetDecisions(ft030GameMode,candidateIds.length,boundaryWindow),phase:'five',currentPair:null,
    history:[],sessionCounts:{},skips:0
  };
  pg.session=session;session.currentPair=ft030ChoosePair(session);ft030SaveQueued();ft030ShowGame();
}
function ft030ShowGame(){
  $('#pgSetupPanel').hidden=true;$('#pgGamePanel').hidden=false;ft030RenderGame();
}
function ft030ShowSetup(){
  $('#pgGamePanel').hidden=true;$('#pgSetupPanel').hidden=false;ft030RenderResumeBox();
}
function ft030RenderResumeBox(){
  const s=ft030EnsurePreferenceGame()?.session,box=$('#pgResumeBox');if(!box)return;box.hidden=!s;if(!s)return;
  const names=s.tierIds.map(id=>ft030TierById(id)?.name||id);$('#pgResumeText').textContent=`${s.decisions} decisiones · ${names.length===1?names[0]:`${names[0]} → ${names[names.length-1]}`}`;
}
function ft030SwitchMode(mode){
  ft030UiMode=mode;
  const pref=mode==='preference';
  setMainView(mode);
  if(pref){
    // Only explicit game actions resume a round. Navigation never starts A/B.
    if(!$('#ft049aPreferenceHub'))ft049aInit();
    ft030FillTierSelectors();
    ft030RenderResumeBox();
    ft049aShowHub();
  }else{
    const hub=$('#ft049aPreferenceHub');
    if(hub)hub.hidden=true;
    if(mode==='tier')ft030DecorateTopFooters();
  }
}
function ft030SelectCard(container,attr,value){
  [...document.querySelectorAll(`${container} [${attr}]`)].forEach(b=>b.classList.toggle('active',b.getAttribute(attr)===value));
}
function ft030SetScope(value){
  ft030ScopeMode=value;ft030SelectCard('#pgScopeChoices','data-pg-scope',value);$('#pgScopeTierFields').hidden=value!=='tier';$('#pgScopeSectionFields').hidden=value!=='section';ft030UpdateSetupHint();
}
function ft030SetGameMode(value){
  ft030GameMode=value;ft030SelectCard('#pgModeChoices','data-pg-mode',value);$('#pgBoundaryWindowWrap').hidden=value!=='boundary';ft030UpdateSetupHint();
}
function ft030SetApplyMode(value){ft030ApplyMode=value;ft030SelectCard('#pgApplyChoices','data-pg-apply',value);state.project.settings.preferenceDefaultApplyMode=value;ft030SaveQueued();}
function ft030UpdateSetupHint(){
  const text=ft030GameMode==='validate'?'Long Range compara personajes separados por 1–2 tiers para comprobar si realmente están en la zona correcta.':ft030GameMode==='boundary'?'Tier Fight usa los últimos del tier superior y los primeros del inferior.':'Ordenar prioriza vecinos y hace saltos ocasionales cuando una comparación puede aportar más.';
  $('#pgSetupHint').textContent=text;
}
function ft030FillTierSelectors(){
  if(!state?.project)return;
  const tiers=ft030MainTiers();
  const options=tiers.map(t=>`<option value="${ft030Esc(t.id)}">${ft030Esc(t.name)} · ${ft030TopLabel(t.id)}</option>`).join('');
  const configs=[
    ['#pgTierSingle',0],
    ['#pgTierFrom',0],
    ['#pgTierTo',Math.min(3,Math.max(0,tiers.length-1))]
  ];
  for(const [selector,fallbackIndex] of configs){
    const el=$(selector);if(!el)continue;
    const old=el.value;el.innerHTML=options;
    if(old&&[...el.options].some(o=>o.value===old))el.value=old;
    else if(tiers[fallbackIndex])el.value=tiers[fallbackIndex].id;
  }
}

function ft030Bind(){
  $('#tierListTab')?.addEventListener('click',()=>ft030SwitchMode('tier'));
  $('#preferenceGameTab')?.addEventListener('click',()=>ft030SwitchMode('preference'));
  $('#tiers')?.addEventListener('click',e=>{const b=e.target.closest('.tier-top-footer');if(!b)return;e.preventDefault();e.stopPropagation();ft030OpenTopEdit(b.dataset.tierId);});
  $('#saveTierTopBtn')?.addEventListener('click',ft030SaveTopEdit);
  $('#adjustTopsBtn')?.addEventListener('click',ft030OpenTopAdjust);
  $('#applyTopAdjustBtn')?.addEventListener('click',ft030ApplyTopAdjust);
  $('#pgScopeChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-pg-scope]');if(b)ft030SetScope(b.dataset.pgScope);});
  $('#pgModeChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-pg-mode]');if(b)ft030SetGameMode(b.dataset.pgMode);});
  $('#pgApplyChoices')?.addEventListener('click',e=>{const b=e.target.closest('[data-pg-apply]');if(b)ft030SetApplyMode(b.dataset.pgApply);});
  $('#pgBoundaryWindow')?.addEventListener('change',e=>{state.project.settings.preferenceBoundaryWindow=Number(e.target.value)||10;ft030SaveQueued();});
  $('#pgStartBtn')?.addEventListener('click',ft030StartSession);$('#pgResumeBtn')?.addEventListener('click',ft030ShowGame);
  $('#pgDecisionBar')?.addEventListener('click',e=>{const b=e.target.closest('[data-pg-choice]');if(b)ft030Answer(b.dataset.pgChoice);});
  $('#pgSkipBtn')?.addEventListener('click',ft030Skip);$('#pgUndoBtn')?.addEventListener('click',ft030Undo);$('#pgFinishBtn')?.addEventListener('click',ft030OpenResult);
  $('#pgExitBtn')?.addEventListener('click',()=>{ft030ShowSetup();ft030SwitchMode('tier');});
  $('#pgKeepPlayingBtn')?.addEventListener('click',ft030KeepPlaying);$('#pgDiscardResultBtn')?.addEventListener('click',ft030DiscardResult);$('#pgApplyResultBtn')?.addEventListener('click',ft030ApplyResult);
  document.addEventListener('keydown',e=>{
    if(ft030UiMode!=='preference'||$('#pgGamePanel')?.hidden||e.target.matches('input,select,textarea'))return;
    if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)){e.preventDefault();ft030Undo();return;}
    const phase=ft030EnsurePreferenceGame()?.session?.phase||'five';
    const map=phase==='five'
      ? {'1':'strong-a','2':'a','3':'tie','4':'b','5':'strong-b'}
      : phase==='three'
        ? {'1':'a','2':'tie','3':'b'}
        : {'1':'a','2':'b'};
    if(map[e.key])ft030Answer(map[e.key]);
  });
  const tiers=$('#tiers');if(tiers){ft030TopObserver=new MutationObserver(ft030ScheduleTopDecoration);ft030TopObserver.observe(tiers,{childList:true,subtree:true});}
}

function ft030InitWhenReady(attempt=0){
  if(!state?.project||!state?.characters?.length){if(attempt<120)setTimeout(()=>ft030InitWhenReady(attempt+1),100);return;}
  ft030NormalizeProjectState();ft030FillTierSelectors();ft030ApplyMode=state.project.settings.preferenceDefaultApplyMode||'preview';ft030SetApplyMode(ft030ApplyMode);$('#pgBoundaryWindow').value=String(state.project.settings.preferenceBoundaryWindow||10);
  ft030SetScope('tier');ft030SetGameMode('order');ft030RenderResumeBox();ft030DecorateTopFooters();
}

ft030Bind();
ft030InitWhenReady();


let ft035TopAdjustMode='safe';
const FT035_BOUNDARY_WINDOWS = [10,20,30,40,50];

const ft035BaseOpenTopAdjust = ft030OpenTopAdjust;
const ft035BaseApplyTopAdjust = ft030ApplyTopAdjust;


function ft035CapacityMap(tiers,limits){
  const out={};let previous=0;
  for(const t of tiers){
    const end=Number(limits[t.id])||previous;
    out[t.id]=Math.max(0,end-previous);previous=end;
  }
  return out;
}

function ft035ComputeTopRedistribution(mode=ft035TopAdjustMode){
  const tiers=ft030MainTiers(),limits=ft030TopLimits(),capacities=ft035CapacityMap(tiers,limits);
  const original=Object.fromEntries(tiers.map(t=>[t.id,[...(state.project.tierContents?.[t.id]||[])]]));
  const proposal={};

  if(mode==='exact'){
    const flat=ft030UniqueIds(tiers.flatMap(t=>original[t.id]));
    let cursor=0;
    tiers.forEach((t,i)=>{
      const target=capacities[t.id];
      const take=i===tiers.length-1?flat.length-cursor:Math.min(target,Math.max(0,flat.length-cursor));
      proposal[t.id]=flat.slice(cursor,cursor+take);cursor+=take;
    });
    if(cursor<flat.length&&tiers.length)proposal[tiers[tiers.length-1].id].push(...flat.slice(cursor));
  }else{
    // Safe mode keeps under-filled boundaries intact. Only overflow cascades downward.
    const seen=new Set();let carry=[];
    tiers.forEach((t,i)=>{
      const current=[];
      for(const id of original[t.id]){if(id&&!seen.has(id)){seen.add(id);current.push(id);}}
      const pool=[...carry,...current];
      if(i===tiers.length-1){proposal[t.id]=pool;carry=[];return;}
      const target=capacities[t.id];
      proposal[t.id]=pool.slice(0,target);
      carry=pool.slice(target);
    });
  }

  const beforeTier=new Map(),afterTier=new Map();
  tiers.forEach((t,ti)=>{
    (original[t.id]||[]).forEach(id=>{if(!beforeTier.has(id))beforeTier.set(id,ti);});
    (proposal[t.id]||[]).forEach(id=>{if(!afterTier.has(id))afterTier.set(id,ti);});
  });
  let up=0,down=0;
  for(const [id,before] of beforeTier){const after=afterTier.get(id);if(after==null||after===before)continue;if(after<before)up++;else down++;}

  const rows=tiers.map(t=>{
    const old=original[t.id],next=proposal[t.id]||[];const oldSet=new Set(old),newSet=new Set(next);
    return {tier:t,capacity:capacities[t.id],oldCount:old.length,newCount:next.length,out:old.filter(x=>!newSet.has(x)).length,in:next.filter(x=>!oldSet.has(x)).length};
  });
  return {tiers,original,proposal,rows,total:beforeTier.size,mode,up,down};
}

// Keep the legacy global name useful for any other code that asks for a plan.
ft030ComputeTopRedistribution = function(){return ft035ComputeTopRedistribution(ft035TopAdjustMode);};

function ft035ActiveUnclassifiedCount(){
  const assigned=new Set(Object.values(state?.project?.tierContents||{}).flatMap(ids=>ids||[]));
  const archived=new Set(state?.project?.archive?.ids||[]);
  return (state?.characters||[]).filter(c=>c&&!c.missing&&!archived.has(c.id)&&!assigned.has(c.id)).length;
}

function ft035RenderTopAdjust(){
  const plan=ft035ComputeTopRedistribution(ft035TopAdjustMode);state.ft030TopAdjustPlan=plan;
  const changed=plan.rows.filter(r=>r.out||r.in||r.oldCount!==r.newCount);
  const unclassified=ft035ActiveUnclassifiedCount();
  const summary=document.querySelector('#topAdjustSummary');
  if(summary){
    if(!changed.length){
      summary.innerHTML='No hay nada que redistribuir con este modo.';
      summary.classList.remove('warning');
    }else if(plan.mode==='safe'){
      summary.innerHTML=`<strong>Modo seguro:</strong> se ajustarán <strong>${changed.length}</strong> tiers y se moverán ${plan.down.toLocaleString()} personaje${plan.down===1?'':'s'} hacia abajo. <strong>No se subirá ninguno para rellenar huecos.</strong> Antes de aplicar se guardará un punto de deshacer.`;
      summary.classList.remove('warning');
    }else{
      summary.innerHTML=`<strong>Modo exacto:</strong> redistribuye ${plan.total.toLocaleString()} personajes según los TOPs. Esta vista propone <strong>${plan.up.toLocaleString()} ascenso${plan.up===1?'':'s'}</strong> y <strong>${plan.down.toLocaleString()} descenso${plan.down===1?'':'s'}</strong>. Antes de aplicar se guardará un punto de deshacer.${unclassified?`<br><em>Hay ${unclassified.toLocaleString()} personaje${unclassified===1?'':'s'} activo${unclassified===1?'':'s'} sin clasificar. Mientras no termines, se recomienda Modo seguro.</em>`:''}`;
      summary.classList.toggle('warning',plan.up>0||unclassified>0);
    }
  }
  const preview=document.querySelector('#topAdjustPreview');
  if(preview)preview.innerHTML=plan.rows.map(r=>`<div class="top-adjust-row ${r.out||r.in?'changed':''}"><span class="top-adjust-swatch" style="background:${ft030Esc(r.tier.color||'#777')}"></span><strong>${ft030Esc(r.tier.name)}</strong><span>${ft030TopLabel(r.tier.id)}</span><span>${r.oldCount.toLocaleString()} → ${r.newCount.toLocaleString()}</span><small>${r.in?`+${r.in} entran`:''}${r.in&&r.out?' · ':''}${r.out?`−${r.out} salen`:''}${!r.in&&!r.out&&r.oldCount<r.capacity?'hueco conservado':''}</small></div>`).join('');
  const apply=document.querySelector('#applyTopAdjustBtn');if(apply)apply.disabled=!changed.length;
  document.querySelectorAll('.top-adjust-mode-option').forEach(label=>label.classList.toggle('active',label.querySelector('input')?.checked));
  
}

function ft035OpenTopAdjust(){
  ft035TopAdjustMode=document.querySelector('input[name="topAdjustMode"]:checked')?.value||'safe';
  ft035RenderTopAdjust();
  document.querySelector('#topAdjustDialog')?.showModal();
}

async function ft035ApplyTopAdjust(){
  const plan=state.ft030TopAdjustPlan;if(!plan)return;
  const changed=plan.rows.some(r=>r.out||r.in||r.oldCount!==r.newCount);if(!changed)return;
  const btn=document.querySelector('#applyTopAdjustBtn');if(btn)btn.disabled=true;
  try{
    recordHistory('Ajustar TOPs');
    for(const t of plan.tiers)state.project.tierContents[t.id]=[...(plan.proposal[t.id]||[])];
    state.project.settings.lastTopAdjustMode=plan.mode;
    state.project.settings.lastTopAdjustAt=new Date().toISOString();
    await ft030PersistNow();
    ft030Toast(plan.mode==='safe'?'TOPs ajustados en modo seguro · deshacer disponible':'TOPs ajustados · deshacer disponible');
    finishListChange();
  }catch(err){
    finishListChange();if(btn)btn.disabled=false;ft030Toast('No se pudo guardar el ajuste de TOPs: '+(err?.message||err));
  }
}

function ft035InstallTopAdjust(){
  const openBtn=document.querySelector('#adjustTopsBtn');
  const applyBtn=document.querySelector('#applyTopAdjustBtn');
  if(openBtn){openBtn.removeEventListener('click',ft035BaseOpenTopAdjust);openBtn.addEventListener('click',ft035OpenTopAdjust);}
  if(applyBtn){applyBtn.removeEventListener('click',ft035BaseApplyTopAdjust);applyBtn.addEventListener('click',ft035ApplyTopAdjust);}
  document.querySelectorAll('input[name="topAdjustMode"]').forEach(input=>input.addEventListener('change',()=>{ft035TopAdjustMode=input.value;ft035RenderTopAdjust();}));
  
}

function normalizeBoundaryWindow(){
  if(!state?.project)return;
  state.project.settings ||= {};
  const w=Number(state.project.settings.preferenceBoundaryWindow);
  state.project.settings.preferenceBoundaryWindow=FT035_BOUNDARY_WINDOWS.includes(w)?w:10;
  const select=document.querySelector('#pgBoundaryWindow');if(select)select.value=String(state.project.settings.preferenceBoundaryWindow);
}

