function fillOrderingTierSelect(selector){
  const select=document.querySelector(selector);
  if(!select)return;
  const previous=select.value;
  const options=ft030MainTiers().map(tier=>{
    const count=state.project.tierContents[tier.id]?.length||0;
    return new Option((tier.name||tier.id)+' · '+count+' personajes',tier.id);
  });
  select.replaceChildren(...options);
  if(options.some(option=>option.value===previous))select.value=previous;
}

// Functions shared by individual games and Mix.
function gameNow(){return new Date().toISOString();}
function gameTier(id){return ft030MainTiers().find(t=>String(t.id)===String(id))||null;}
function gameCharacter(id){return ft030Character(String(id));}
function gameName(id){return ft030CharacterName(gameCharacter(id));}
function gameMedia(id){return ft030Media(gameCharacter(id));}
function gameFranchise(id){
  const c=gameCharacter(id);
  return c?.franchise||c?.franchises?.[0]||c?.rawGroup||'Franquicia desconocida';
}

// Shared session structure. Storage keys and schema versions belong to each game.
function orderingRoot(key, schema){
  const games=ft030EnsurePreferenceGame();
  if(!games)return null;
  const asObject=value=>value && typeof value==='object' ? value : null;
  const root=games[key]=asObject(games[key]) || {};
  root.schemaVersion=schema;
  root.session=asObject(root.session);
  root.lastRun=asObject(root.lastRun);
  return root;
}

function orderingPreview(session, merge=false){
  if(!session)return null;
  const proposed=merge ? ft054ProposedOrder(session) : session.provisionalOrder;
  if(session.mixScope){
    const before=ft058Working();
    const members=session.mixScope.ids.map(String);
    const subset=proposed.map(String);
    const sourceUnchanged=ft055EqualOrder(before,session.mixScope.sourceFullOrder.map(String));
    const valid=ft057SameMembers(members,subset);
    const after=valid ? ft055ReplaceRelative(before,members,subset) : [...before];
    const result=compareGameOrders(session,before,after);
    result.sourceUnchanged=sourceUnchanged;
    result.sameMembers=valid && sourceUnchanged;
    return result;
  }
  const before=(state.project.tierContents[session.tierId]||[]).map(String);
  const after=(proposed||[]).map(String);
  const result=compareGameOrders(session,before,after);
  if(merge)result.sourceUnchanged=sameIds(before,session.baseOrder.map(String));
  return result;
}

function compareGameOrders(session,before,after){
  const ranks=ids=>new Map(ids.map((id,index)=>[id,index+1]));
  const beforeRank=ranks(before), afterRank=ranks(after);
  const changedIds=after.filter(id=>beforeRank.get(id)!==afterRank.get(id));
  let maxMove=0, totalMove=0;
  for(const id of changedIds){
    const distance=Math.abs((beforeRank.get(id)||0)-afterRank.get(id));
    maxMove=Math.max(maxMove,distance);
    totalMove+=distance;
  }
  const sameMembers=before.length===after.length && before.every(id=>afterRank.has(id));
  return {s:session,before,after,beforeRank,afterRank,changedIds,maxMove,totalMove,sameMembers};
}

async function persistGameResult(dialogId,resume){
  try{
    await ft030PersistNow();
  }catch(error){
    toast('Resultado pendiente de guardado. '+error.message);
    return;
  }
  document.getElementById(dialogId)?.close();
  finishGameChange(resume);
}

// Furry Tier Maker v0.5.1 r2 — Pivot Rush usability + Tower correction.
// This release adds the first new Preference Game while keeping its evidence
// isolated to the active Pivot Rush session. No permanent confidence/freeze
// state is introduced.

const FT051_VERSION='0.5.1';
const FT051_ENGINE='pivot-rush-v1';
const FT051_SCHEMA=1;
const FT051_BATCH_SIZE=9;
const FT051_REVISION='r2';

let ft051PivotOpen=false;
let ft051PreviewFinish=false;
let ft051PreviewOnlyChanges=false;
let ft051BrandObserver=null;
let ft051BaseHideAll=typeof ft049aHideAllPreferenceViews==='function'?ft049aHideAllPreferenceViews:null;
let ft051BaseRefreshHub=typeof ft049aRefreshHub==='function'?ft049aRefreshHub:null;

function ft051Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}

function ft051Root(){
  return orderingRoot('pivotRush',FT051_SCHEMA);
}

function ft051InjectStyle(){
  if(document.querySelector('#ft051Style'))return;
  const style=document.createElement('style');style.id='ft051Style';style.textContent=`
    /* v0.5.1 r2 — Torre: vuelve Superados a la izquierda y da más aire al ranking derecho. */
    .ft044-tower-grid{grid-template-columns:minmax(185px,.54fr) minmax(430px,1.28fr) minmax(390px,1.18fr);gap:16px;max-width:1640px}
    .ft044-vault{min-height:0}
    .ft044-vault-grid{grid-template-columns:repeat(3,minmax(0,1fr));max-height:600px;gap:6px}
    .ft044-center{padding:13px 14px;grid-template-rows:1fr auto}
    .ft044-fighter{min-height:520px}
    .ft044-fighter>img{height:min(54vh,590px)}
    .ft044-ladder-card.active{grid-template-columns:58px 82px minmax(0,1fr);min-height:90px}
    .ft044-ladder-card.active img{width:82px;height:78px}
    .ft044-decision-bar{max-width:1600px;margin-top:14px;gap:8px}
    .ft044-decision-bar .pg-decision{min-width:124px;min-height:66px;padding:11px 12px}
    .ft044-confirm-row{max-width:1600px;margin-top:13px;padding-top:13px}

    /* v0.5.1 r2 — Pivot Rush: rueda más grande, más espacio útil y pivote inequívoco. */
    .ft051-pivot-panel{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}
    .ft051-pivot-panel[hidden]{display:none!important}
    .ft051-pivot-topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
    .ft051-pivot-topbar>div:first-child{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    .ft051-pivot-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .ft051-pivot-setup{display:grid;grid-template-columns:minmax(240px,1fr) auto;gap:12px;align-items:end;padding:16px;border:1px solid #303641;border-radius:14px;background:#0f1217}
    .ft051-pivot-setup label{display:grid;gap:6px;font-size:11px;color:var(--muted)}
    .ft051-pivot-setup select{width:100%;padding:10px 11px;border:1px solid #383f4a;border-radius:10px;background:#0b0e13;color:var(--text)}
    .ft051-pivot-note{padding:9px 11px;border:1px solid #49412f;border-radius:9px;background:#1d1a12;color:#cfc7b3;font-size:10px;line-height:1.45}
    .ft051-progress-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:9px 12px;border:1px solid #303641;border-radius:11px;background:#11151b}
    .ft051-progress-row strong{font-size:12px}.ft051-progress-row span{color:var(--muted);font-size:10px}
    .ft051-wheel-wrap{display:grid;place-items:center;min-width:0}
    .ft051-wheel{position:relative;width:min(100%,1420px);height:810px;border:1px solid #272d36;border-radius:24px;background:radial-gradient(circle at 50% 50%,rgba(122,92,205,.09),rgba(13,16,21,.86) 43%,rgba(10,13,18,.98) 72%);overflow:hidden}
    .ft051-wheel:before,.ft051-wheel:after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:1px dashed #373e49;border-radius:50%;pointer-events:none}
    .ft051-wheel:before{width:71%;height:70%}.ft051-wheel:after{width:39%;height:42%;opacity:.55}
    .ft051-pivot-card,.ft051-orbit-card{position:absolute;transform:translate(-50%,-50%);border:1px solid #343b46;background:#11151b;color:var(--text);overflow:hidden}
    .ft051-pivot-card{left:50%;top:50%;width:230px;border:3px solid #8266d2;border-radius:18px;z-index:3;box-shadow:0 10px 32px rgba(0,0,0,.34)}
    .ft051-pivot-card img{display:block;width:100%;height:260px;object-fit:contain;background:#07090d}
    .ft051-pivot-card .meta{padding:10px;text-align:center}.ft051-pivot-card h2{margin:0 0 2px;font-size:18px}.ft051-pivot-card small{color:var(--muted);font-size:9px}
    .ft051-pivot-badge{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:5;padding:4px 9px;border-radius:999px;background:#6f52bc;color:#fff;font-size:9px;font-weight:950;letter-spacing:.06em;box-shadow:0 2px 10px rgba(0,0,0,.35)}
    .ft051-orbit-card{width:148px;border-radius:13px;padding:0;cursor:pointer;text-align:left;z-index:2;transition:.12s ease}
    .ft051-orbit-card:hover,.ft051-orbit-card.selected{border-color:#a181ff;box-shadow:0 0 0 2px rgba(161,129,255,.16)}
    .ft051-orbit-card img{display:block;width:100%;height:126px;object-fit:cover;background:#07090d}
    .ft051-orbit-card .meta{padding:7px 8px}.ft051-orbit-card strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px}.ft051-orbit-card small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:8px}
    .ft051-orbit-card .answer{position:absolute;right:6px;top:6px;min-width:25px;height:25px;display:grid;place-items:center;border-radius:999px;background:#0a0d12;border:1px solid #3a414c;font-size:12px;font-weight:950}
    .ft051-orbit-card.better{border-color:#536f53;background:#132016}.ft051-orbit-card.similar{border-color:#606a7a;background:#151b23}.ft051-orbit-card.worse{border-color:#76575f;background:#21161a}
    .ft051-orbit-card.pos0{left:50%;top:8.5%}.ft051-orbit-card.pos1{left:71%;top:14.5%}.ft051-orbit-card.pos2{left:88.5%;top:33%}.ft051-orbit-card.pos3{left:89%;top:65%}.ft051-orbit-card.pos4{left:70%;top:87%}.ft051-orbit-card.pos5{left:30%;top:87%}.ft051-orbit-card.pos6{left:11%;top:65%}.ft051-orbit-card.pos7{left:11.5%;top:33%}.ft051-orbit-card.pos8{left:29%;top:14.5%}
    .ft051-decision-shell{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;max-width:1420px;width:100%;margin:0 auto;padding:12px;border:1px solid #303641;border-radius:13px;background:#0f1217}
    .ft051-selected-copy{min-width:0}.ft051-selected-copy strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}.ft051-selected-copy span{color:var(--muted);font-size:10px}
    .ft051-choice-row{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}.ft051-choice-row .btn{min-width:170px}.ft051-choice-row kbd{margin-left:5px;font-size:9px}
    .ft051-batch-row{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1420px;width:100%;margin:0 auto;flex-wrap:wrap}
    .ft051-batch-row .muted{font-size:10px}.ft051-batch-actions{display:flex;gap:7px;flex-wrap:wrap}
    .ft051-empty-stage{min-height:430px;display:grid;place-items:center;text-align:center;color:var(--muted);border:1px dashed #343b46;border-radius:18px;background:#0d1015}.ft051-empty-stage strong{display:block;color:var(--text);font-size:20px;margin-bottom:5px}
    .ft051-finished{max-width:760px;margin:40px auto;padding:28px;border:1px solid #4a425c;border-radius:18px;background:#12101b;text-align:center}.ft051-finished h2{margin:0 0 8px;font-size:26px}.ft051-finished p{color:var(--muted);line-height:1.5}

    /* Vista previa de Pivot Rush antes de tocar la Tier List real. */
    .ft051-preview-dialog{width:min(1580px,96vw);max-width:none;padding:0}
    .ft051-preview-dialog>form{padding:18px}
    .ft051-preview-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}
    .ft051-preview-stat{padding:10px 12px;border:1px solid #303641;border-radius:10px;background:#101318}.ft051-preview-stat strong{display:block;font-size:19px}.ft051-preview-stat span{color:var(--muted);font-size:9px}
    .ft051-preview-tools{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;color:var(--muted);font-size:10px}
    .ft051-preview-columns{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .ft051-preview-column{min-width:0;border:1px solid #303641;border-radius:12px;background:#0d1015;overflow:hidden}
    .ft051-preview-column-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-bottom:1px solid #2c323c;background:#11151b}.ft051-preview-column-head strong{font-size:12px}.ft051-preview-column-head span{color:var(--muted);font-size:9px}
    .ft051-preview-list{display:grid;gap:4px;max-height:60vh;overflow:auto;padding:7px}
    .ft051-preview-row{display:grid;grid-template-columns:48px 48px minmax(0,1fr) 76px;gap:7px;align-items:center;min-height:50px;padding:4px 7px;border:1px solid #242a33;border-radius:8px;background:#11151b}
    .ft051-preview-row.changed{border-color:#55466f;background:#17131f}.ft051-preview-row img{width:48px;height:44px;object-fit:cover;border-radius:6px;background:#07090d}.ft051-preview-rank{font-weight:950;font-size:11px}.ft051-preview-meta{min-width:0}.ft051-preview-meta strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}.ft051-preview-meta small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:8px}.ft051-preview-move{text-align:right;font-size:9px;font-weight:850}.ft051-preview-move.up{color:#9dd5a5}.ft051-preview-move.down{color:#e2a4ad}.ft051-preview-move.same{color:var(--muted)}

    @media(max-width:1180px){
      .ft044-tower-grid{grid-template-columns:180px minmax(350px,1fr) 330px}.ft044-vault-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ft044-fighter{min-height:450px}.ft044-ladder-card.active{grid-template-columns:52px 76px minmax(0,1fr)}.ft044-ladder-card.active img{width:76px;height:72px}
      .ft051-wheel{height:720px}.ft051-orbit-card{width:126px}.ft051-orbit-card img{height:108px}.ft051-pivot-card{width:205px}.ft051-pivot-card img{height:228px}
    }
    @media(max-width:860px){
      .ft051-pivot-panel{padding:12px}.ft051-pivot-setup{grid-template-columns:1fr}.ft051-wheel{height:760px;min-width:720px}.ft051-wheel-wrap{overflow-x:auto;justify-content:start}.ft051-decision-shell{grid-template-columns:1fr}.ft051-choice-row{justify-content:flex-start}.ft051-choice-row .btn{flex:1;min-width:160px}
      .ft044-vault-grid{grid-template-columns:repeat(6,minmax(0,1fr));max-height:180px}.ft051-preview-columns{grid-template-columns:1fr}.ft051-preview-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
    }
  `;document.head.append(style);
}

// ---------------------------------------------------------------------------
// Tower r2 correction.
// v0.5.1 r1 duplicated the rival as a large card on the left. r2 restores the
// original "Superados" column and only enlarges the active rival inside the
// ranking on the right (CSS above).
// ---------------------------------------------------------------------------
function ft051RestoreTowerMarkup(){
  const vault=document.querySelector('#ft044TowerPanel .ft044-vault');if(!vault)return;
  if(vault.querySelector('#ft051TowerOpponentCard')||!vault.querySelector('#ft044TowerVault')){
    vault.dataset.ft051Upgraded='';
    vault.innerHTML='<div class="ft044-panel-title"><strong>Superados</strong><span>Esta carrera</span></div><div id="ft044TowerVault" class="ft044-vault-grid"></div>';
  }
}
function ft051InstallTowerPass(){
  ft051RestoreTowerMarkup();
  try{if(typeof ft044RenderTower==='function')ft044RenderTower();}catch(_){ }
}

// ---------------------------------------------------------------------------
// Pivot Rush engine.
// One tier is processed with quicksort-like partitions. A pivot remains fixed
// while up to nine surrounding characters are classified as better/similar/
// worse. Completed partitions update only a provisional order until applied.
// ---------------------------------------------------------------------------
function ft051Session(){return ft051Root()?.session||null;}
function ft051MakeSegment(ids){return {ids:ids.map(String),createdAt:gameNow()};}
function ft051PickPivot(ids){if(!ids?.length)return null;return String(ids[Math.floor((ids.length-1)/2)]);}
function ft051ReplaceSegment(order,oldIds,newIds){
  if(!Array.isArray(order)||!oldIds?.length)return order;
  const first=String(oldIds[0]);let at=-1;
  for(let i=0;i<=order.length-oldIds.length;i++){
    if(String(order[i])!==first)continue;
    let ok=true;for(let j=1;j<oldIds.length;j++)if(String(order[i+j])!==String(oldIds[j])){ok=false;break;}
    if(ok){at=i;break;}
  }
  if(at<0)return order;
  const next=[...order];next.splice(at,oldIds.length,...newIds);return next;
}
function ft051BeginSegment(s,segment){
  if(!s||!segment)return false;const ids=(segment.ids||[]).map(String);
  if(ids.length<2)return false;
  const pivotId=ft051PickPivot(ids),pendingIds=ids.filter(id=>id!==pivotId);
  s.current={segmentIds:ids,pivotId,pendingIds,cursor:0,classifications:{},selectedId:pendingIds[0]||null,startedAt:gameNow()};
  s.pivotsStarted=(Number(s.pivotsStarted)||0)+1;s.updatedAt=gameNow();return true;
}
function ft051AdvanceToNextSegment(s){
  if(!s)return false;s.current=null;
  while((s.queue||[]).length){const seg=s.queue.shift();if((seg?.ids||[]).length>=2&&ft051BeginSegment(s,seg))return true;}
  s.finished=true;s.finishedAt=gameNow();return false;
}
function ft051NewSession(tierId){
  const tier=gameTier(tierId),ids=(state?.project?.tierContents?.[tierId]||[]).map(String);
  if(!tier){ft030Toast('No pude encontrar ese tier.');return null;}
  if(ids.length<2){ft030Toast('Ese tier necesita al menos 2 personajes para usar Pivot Rush.');return null;}
  const s={
    schemaVersion:FT051_SCHEMA,engine:FT051_ENGINE,active:true,tierId:String(tierId),tierName:tier.name||tier.id,
    startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],queue:[ft051MakeSegment(ids)],current:null,
    decisions:0,pivotsStarted:0,completedPartitions:0,appliedPartitions:0,appliedAt:null,finished:false,finishedAt:null,lastAppliedOrder:[...ids]
  };
  const root=ft051Root();root.session=s;root.lastRun=null;ft051AdvanceToNextSegment(s);queueSave();return s;
}
function ft051CurrentBatch(s){
  const c=s?.current;if(!c)return [];
  return (c.pendingIds||[]).slice(Number(c.cursor)||0,(Number(c.cursor)||0)+FT051_BATCH_SIZE);
}
function ft051BatchAnswered(s){const c=s?.current,b=ft051CurrentBatch(s);return !!(c&&b.length&&b.every(id=>['better','similar','worse'].includes(c.classifications?.[id])));}
function ft051RemainingForPivot(s){
  const c=s?.current;if(!c)return 0;return (c.pendingIds||[]).filter(id=>!['better','similar','worse'].includes(c.classifications?.[id])).length;
}
function ft051Classify(id,value){
  const s=ft051Session(),c=s?.current;if(!s||!c||!['better','similar','worse'].includes(value))return;
  id=String(id||c.selectedId||'');if(!id||!c.pendingIds.includes(id))return;
  c.classifications[id]=value;s.decisions=(Number(s.decisions)||0)+1;s.updatedAt=gameNow();
  const batch=ft051CurrentBatch(s),idx=batch.indexOf(id),next=[...batch.slice(idx+1),...batch.slice(0,idx)].find(x=>!c.classifications[x]);
  c.selectedId=next||id;queueSave();ft051RenderPivot();
}
function ft051UndoCurrentChoice(){
  const s=ft051Session(),c=s?.current;if(!s||!c)return;
  const batch=ft051CurrentBatch(s),answered=batch.filter(id=>c.classifications?.[id]);if(!answered.length)return;
  const id=answered[answered.length-1];delete c.classifications[id];c.selectedId=id;s.decisions=Math.max(0,(Number(s.decisions)||0)-1);s.updatedAt=gameNow();queueSave();ft051RenderPivot();
}
function ft051NextBatchOrPartition(){
  const s=ft051Session(),c=s?.current;if(!s||!c||!ft051BatchAnswered(s))return;
  const nextCursor=(Number(c.cursor)||0)+ft051CurrentBatch(s).length;
  if(nextCursor<(c.pendingIds||[]).length){c.cursor=nextCursor;c.selectedId=c.pendingIds[nextCursor]||null;s.updatedAt=gameNow();queueSave();ft051RenderPivot();return;}
  ft051FinalizePartition(s);
}
function ft051FinalizePartition(s){
  const c=s?.current;if(!s||!c)return;
  if((c.pendingIds||[]).some(id=>!['better','similar','worse'].includes(c.classifications?.[id])))return;
  const seg=c.segmentIds.map(String),better=seg.filter(id=>id!==c.pivotId&&c.classifications[id]==='better'),middle=seg.filter(id=>id===c.pivotId||c.classifications[id]==='similar'),worse=seg.filter(id=>id!==c.pivotId&&c.classifications[id]==='worse');
  const reordered=[...better,...middle,...worse];s.provisionalOrder=ft051ReplaceSegment(s.provisionalOrder,seg,reordered);
  // Process the biggest unresolved block first. Similar is intentionally left
  // grouped around the pivot instead of being recursively forced apart.
  const nextSegments=[better,worse].filter(x=>x.length>=2).sort((a,b)=>b.length-a.length).map(ft051MakeSegment);
  s.queue.unshift(...nextSegments);s.completedPartitions=(Number(s.completedPartitions)||0)+1;s.updatedAt=gameNow();
  ft051AdvanceToNextSegment(s);queueSave();ft051RenderPivot();
}
function ft051PreviewData(){
  return orderingPreview(ft051Session());
}
function ft051PreviewMove(id,data){
  const a=data.beforeRank.get(String(id))||0,b=data.afterRank.get(String(id))||0,d=a-b;
  if(!d)return {cls:'same',text:'sin cambio'};
  return d>0?{cls:'up',text:`↑ ${d}`}:{cls:'down',text:`↓ ${Math.abs(d)}`};
}
function ft051PreviewRow(id,rank,data){
  const move=ft051PreviewMove(id,data),changed=move.cls!=='same';
  return `<div class="ft051-preview-row ${changed?'changed':''}" data-ft051-preview-id="${ft030Esc(id)}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span><span class="ft051-preview-move ${move.cls}">${move.text}</span></div>`;
}
function ft051RenderPreview(){
  const d=ft051PreviewData(),dialog=document.querySelector('#ft051PivotPreviewDialog');if(!d||!dialog)return;
  const {s,before,after,changedIds,maxMove,sameMembers}=d;
  const subtitle=document.querySelector('#ft051PivotPreviewSubtitle');if(subtitle)subtitle.textContent=`${s.tierName} · ${Number(s.completedPartitions)||0} particiones completas · compara antes de guardar`;
  const stats=document.querySelector('#ft051PivotPreviewStats');if(stats)stats.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes del tier</span></div><div class="ft051-preview-stat"><strong>${changedIds.length}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${Math.max(0,(Number(s.completedPartitions)||0)-(Number(s.appliedPartitions)||0))}</strong><span>particiones nuevas</span></div>`;
  const warn=document.querySelector('#ft051PivotPreviewWarning');if(warn){warn.hidden=sameMembers;warn.textContent=sameMembers?'':'No se puede aplicar: el contenido actual del tier cambió y ya no coincide con la sesión de Pivot Rush.';}
  const currentIds=ft051PreviewOnlyChanges?before.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):before;
  const proposedIds=ft051PreviewOnlyChanges?after.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):after;
  const original=document.querySelector('#ft051PivotPreviewOriginal');if(original)original.innerHTML=currentIds.length?currentIds.map(id=>ft051PreviewRow(id,d.beforeRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const proposed=document.querySelector('#ft051PivotPreviewProposed');if(proposed)proposed.innerHTML=proposedIds.length?proposedIds.map(id=>ft051PreviewRow(id,d.afterRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const check=document.querySelector('#ft051PivotPreviewOnlyChanges');if(check)check.checked=ft051PreviewOnlyChanges;
  const apply=document.querySelector('#ft051PivotPreviewApply');if(apply){apply.disabled=!sameMembers;apply.textContent=ft051PreviewFinish?'Aplicar y cerrar sesión':'Aplicar esta vista previa';}
}
function ft051OpenPreview({finish=false}={}){
  const s=ft051Session();if(!s)return;
  if(Number(s.completedPartitions)<=Number(s.appliedPartitions)&&!s.finished){ft030Toast('Todavía no hay una partición nueva para previsualizar.');return;}
  ft051PreviewFinish=!!finish;ft051PreviewOnlyChanges=false;ft051RenderPreview();
  const d=document.querySelector('#ft051PivotPreviewDialog');if(d&&!d.open)d.showModal();
}
async function ft051CommitPreview(){
  const session=ft051Session();
  if(session?.mixScope)return ft057FinishRound('pivot',session);
  const data=ft051PreviewData();if(!data||!data.sameMembers)return;
  const s=data.s,finish=ft051PreviewFinish;
  state.project.tierContents[s.tierId]=[...data.after];
  s.appliedPartitions=Number(s.completedPartitions)||0;s.appliedAt=gameNow();s.lastAppliedOrder=[...data.after];s.updatedAt=gameNow();
  if(finish){
    const root=ft051Root();root.lastRun={tierId:s.tierId,tierName:s.tierName,decisions:s.decisions,completedPartitions:s.completedPartitions,finished:!!s.finished,endedAt:gameNow()};root.session=null;
  }
  await persistGameResult('ft051PivotPreviewDialog',finish ? null : ft051ShowPivot);
}

function ft051CancelSession(){
  const root=ft051Root(),s=root?.session;if(!s)return;
  const unapplied=Number(s.completedPartitions)>Number(s.appliedPartitions);
  if(unapplied&&!language.confirm('Cancelar Pivot Rush?\n\nLas particiones todavía no aplicadas se perderán. El progreso que ya aplicaste al tier se conserva.'))return;
  root.lastRun={tierId:s.tierId,tierName:s.tierName,decisions:s.decisions,completedPartitions:s.completedPartitions,finished:false,cancelled:true,endedAt:gameNow()};root.session=null;queueSave();ft051RenderPivot();ft051RefreshHubStatus();
}

function ft051InjectPivotUi(){
  if(document.querySelector('#ft051PivotPanel'))return;
  const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('beforeend',`<section id="ft051PivotPanel" class="ft051-pivot-panel" hidden>
    <div class="ft051-pivot-topbar"><div><span class="pg-phase-chip">Pivot Rush</span><strong>Dividir un bloque alrededor de un pivote</strong><span id="ft051PivotStatus" class="muted">Selecciona un tier para comenzar.</span></div><div class="ft051-pivot-actions"><button id="ft051PivotBack" class="btn secondary" type="button">← Preference Games</button><button id="ft051PivotCancel" class="btn secondary" type="button" hidden>Cancelar sesión</button></div></div>
    <div class="ft051-pivot-note">Cada partición mantiene <strong>el mismo pivote</strong> mientras clasifica ese bloque; al cerrarla, Pivot Rush pasa a otro subbloque y cambia de pivote. En cada rueda aparecen hasta 9 personajes. Atajos: <strong>↑ / W</strong> mejor, <strong>Espacio</strong> similar y <strong>↓ / S</strong> peor.</div>
    <div id="ft051PivotSetup" class="ft051-pivot-setup"><label>Tier a trabajar<select id="ft051PivotTier"></select></label><button id="ft051PivotStart" class="btn" type="button">Comenzar Pivot Rush</button></div>
    <div id="ft051PivotRun" hidden>
      <div id="ft051PivotProgress" class="ft051-progress-row"></div>
      <div id="ft051PivotStage"></div>
    </div>
  </section>`);
  if(!document.querySelector('#ft051PivotPreviewDialog'))document.body.insertAdjacentHTML('beforeend',`<dialog id="ft051PivotPreviewDialog" class="modal ft051-preview-dialog">
    <form method="dialog">
      <div class="dialog-head-row"><div><h2>Vista previa de Pivot Rush</h2><div id="ft051PivotPreviewSubtitle" class="muted">—</div></div><button class="btn secondary" value="cancel">Cerrar</button></div>
      <div id="ft051PivotPreviewStats" class="ft051-preview-stats"></div>
      <div id="ft051PivotPreviewWarning" class="notice" hidden></div>
      <div class="ft051-preview-tools"><span>La columna izquierda es el orden guardado actualmente; la derecha es lo que Pivot Rush propone.</span><label class="check"><input id="ft051PivotPreviewOnlyChanges" type="checkbox"> Solo cambios</label></div>
      <div class="ft051-preview-columns">
        <section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>ORIGINAL / ACTUAL</strong><span>Orden guardado</span></div><div id="ft051PivotPreviewOriginal" class="ft051-preview-list"></div></section>
        <section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>PROPUESTO</strong><span>Pivot Rush</span></div><div id="ft051PivotPreviewProposed" class="ft051-preview-list"></div></section>
      </div>
      <div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir jugando sin aplicar</button><button id="ft051PivotPreviewApply" type="button" class="btn">Aplicar esta vista previa</button></div>
    </form>
  </dialog>`);
}
function ft051FillTierSelect(){
  const sel=document.querySelector('#ft051PivotTier');if(!sel)return;const current=sel.value;
  sel.innerHTML=ft030MainTiers().map(t=>{const n=(state?.project?.tierContents?.[t.id]||[]).length;return `<option value="${ft030Esc(t.id)}">${ft030Esc(t.name||t.id)} · ${n} personajes</option>`;}).join('');
  if(current&&[...sel.options].some(o=>o.value===current))sel.value=current;
}
function ft051AnswerLabel(value){return value==='better'?'↑':value==='similar'?'≈':value==='worse'?'↓':'';}
function ft051OrbitCard(id,i,s){
  const c=s.current,answer=c.classifications?.[id]||'',selected=String(c.selectedId)===String(id);
  return `<button type="button" class="ft051-orbit-card pos${i} ${answer} ${selected?'selected':''}" data-ft051-pick="${ft030Esc(id)}" title="${ft030Esc(gameName(id))}"><span class="answer">${ft051AnswerLabel(answer)||'?'}</span><img src="${ft030Esc(gameMedia(id))}" alt=""><span class="meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span></button>`;
}
function ft051RenderPivotStage(s){
  const stage=document.querySelector('#ft051PivotStage');if(!stage)return;
  if(s.finished){
    stage.innerHTML=`<div class="ft051-finished"><h2>Tier recorrido ✓</h2><p>Pivot Rush terminó las particiones pendientes de <strong>${ft030Esc(s.tierName)}</strong>. Revisa la vista previa antes de cambiar la Tier List.</p><div class="ft051-batch-actions" style="justify-content:center"><button class="btn secondary" type="button" data-ft051-action="apply">Ver vista previa</button><button class="btn" type="button" data-ft051-action="finish">Vista previa y cerrar</button></div></div>`;return;
  }
  const c=s.current;if(!c){stage.innerHTML='<div class="ft051-empty-stage"><div><strong>Preparando siguiente pivote…</strong><span>Un momento.</span></div></div>';return;}
  const batch=ft051CurrentBatch(s),selected=c.selectedId&&batch.includes(c.selectedId)?c.selectedId:(batch.find(id=>!c.classifications?.[id])||batch[0]||null);c.selectedId=selected;
  const selectedAnswer=selected?c.classifications?.[selected]:null,allDone=ft051BatchAnswered(s),remaining=ft051RemainingForPivot(s);
  stage.innerHTML=`<div class="ft051-wheel-wrap"><div class="ft051-wheel">
      <div class="ft051-pivot-card"><div class="ft051-pivot-badge">PIVOTE</div><img src="${ft030Esc(gameMedia(c.pivotId))}" alt=""><div class="meta"><h2>${ft030Esc(gameName(c.pivotId))}</h2><small>${ft030Esc(gameFranchise(c.pivotId))}</small></div></div>
      ${batch.map((id,i)=>ft051OrbitCard(id,i,s)).join('')}
    </div></div>
    <div class="ft051-decision-shell"><div class="ft051-selected-copy"><strong>${selected?ft030Esc(gameName(selected)):'Selecciona un personaje'}</strong><span>${selectedAnswer?`Respuesta actual: ${selectedAnswer==='better'?'me gusta más que el pivote':selectedAnswer==='similar'?'similar al pivote':'me gusta menos que el pivote'}`:'Selecciona una respuesta respecto al personaje del centro.'}</span></div><div class="ft051-choice-row">
      <button class="btn secondary" type="button" data-ft051-choice="better" ${selected?'':'disabled'}>↑ Me gusta más <kbd>↑ / W</kbd></button>
      <button class="btn secondary" type="button" data-ft051-choice="similar" ${selected?'':'disabled'}>≈ Similar <kbd>Espacio</kbd></button>
      <button class="btn secondary" type="button" data-ft051-choice="worse" ${selected?'':'disabled'}>↓ Me gusta menos <kbd>↓ / S</kbd></button>
    </div></div>
    <div class="ft051-batch-row"><div class="muted">${batch.filter(id=>c.classifications?.[id]).length}/${batch.length} respondidos en esta rueda · ${remaining} pendientes con este pivote</div><div class="ft051-batch-actions"><button class="btn secondary" type="button" data-ft051-action="undo" ${batch.some(id=>c.classifications?.[id])?'':'disabled'}>↶ Deshacer última</button><button class="btn" type="button" data-ft051-action="next" ${allDone?'':'disabled'}>${(Number(c.cursor)||0)+batch.length<(c.pendingIds||[]).length?'Siguientes 9':'Cerrar partición'}</button><button class="btn secondary" type="button" data-ft051-action="apply" ${Number(s.completedPartitions)>Number(s.appliedPartitions)?'':'disabled'}>Ver vista previa</button></div></div>`;
}
function ft051RenderPivot(){
  const panel=document.querySelector('#ft051PivotPanel');if(!panel||!ft051PivotOpen)return;ft051FillTierSelect();
  const s=ft051Session(),setup=document.querySelector('#ft051PivotSetup'),run=document.querySelector('#ft051PivotRun'),cancel=document.querySelector('#ft051PivotCancel'),status=document.querySelector('#ft051PivotStatus');
  if(setup)setup.hidden=!!s;if(run)run.hidden=!s;if(cancel)cancel.hidden=!s;
  if(!s){if(status)status.textContent=ft051Root()?.lastRun?.tierName?`Última sesión: ${ft051Root().lastRun.tierName}`:'Selecciona un tier para comenzar.';return;}
  if(status)status.textContent=`${s.tierName} · ${Number(s.decisions)||0} decisiones · ${Number(s.completedPartitions)||0} particiones completas`;
  const progress=document.querySelector('#ft051PivotProgress');if(progress){const c=s.current,seg=c?.segmentIds?.length||0;progress.innerHTML=`<div><strong>${s.finished?'Sesión completada':`Pivote ${Number(s.pivotsStarted)||1} · bloque de ${seg}`}</strong><span>${s.finished?'No quedan bloques pendientes.':`${ft051RemainingForPivot(s)} personajes aún por clasificar con este pivote.`}</span></div><span>${Math.max(0,(Number(s.completedPartitions)||0)-(Number(s.appliedPartitions)||0))} nuevas por aplicar · ${Math.max(0,(s.queue||[]).length)} bloques en cola</span>`;}
  ft051RenderPivotStage(s);
}
function ft051ShowPivot(){
  if(typeof ft049aHideAllPreferenceViews==='function')ft049aHideAllPreferenceViews();
  try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}
  ft051PivotOpen=true;const panel=document.querySelector('#ft051PivotPanel');if(panel)panel.hidden=false;ft051RenderPivot();
}
function ft051HidePivot(){ft051PivotOpen=false;const panel=document.querySelector('#ft051PivotPanel');if(panel)panel.hidden=true;}

function ft051PatchHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;
  const cards=[...hub.querySelectorAll('.ft049a-game-card')],card=cards.find(x=>language.source(x.querySelector('h2'))==='Pivot Rush');
  if(card){card.classList.remove('soon');card.classList.add('primary');const tag=card.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.1 r2';const p=card.querySelector('p');if(p)p.textContent='Un pivote central divide rápidamente un bloque: 9 personajes alrededor se marcan como mejores, similares o peores.';let st=card.querySelector('.ft049a-game-status');if(!st){st=document.createElement('div');st.id='ft051PivotHubStatus';st.className='ft049a-game-status';card.querySelector('.ft049a-game-actions')?.before(st);}else st.id='ft051PivotHubStatus';const actions=card.querySelector('.ft049a-game-actions');if(actions)actions.innerHTML='<button class="btn" type="button" data-ft051-open="pivot">Abrir Pivot Rush</button>';}
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.1 r2 · Pivot Rush';
  const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Preference Games ya tiene su primer minijuego nuevo: Pivot Rush. A/B y Torre siguen disponibles mientras v0.5.x incorpora cada herramienta de ordenado por separado.';
  const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.1 r2 pule <strong>Pivot Rush</strong> y corrige Torre. La siguiente versión podrá centrarse en Mesa después de probar esta implementación en uso real. <strong>v0.6.0</strong> sigue reservado para Mix.';
  ft051RefreshHubStatus();
}
function ft051RefreshHubStatus(){
  const s=ft051Session(),el=document.querySelector('#ft051PivotHubStatus');if(!el)return;
  if(s)el.textContent=`Sesión activa · ${s.tierName} · ${Number(s.decisions)||0} decisiones`;
  else {const last=ft051Root()?.lastRun;el.textContent=last?.tierName?`Última sesión: ${last.tierName}`:'Sin sesión activa.';}
}
function ft051InstallNavigation(){
  if(ft051BaseHideAll&&!ft049aHideAllPreferenceViews.ft051Wrapped){const base=ft051BaseHideAll;const wrapped=function(){const r=base.apply(this,arguments);ft051HidePivot();return r;};wrapped.ft051Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
  if(ft051BaseRefreshHub&&!ft049aRefreshHub.ft051Wrapped){const base=ft051BaseRefreshHub;const wrapped=function(){const r=base.apply(this,arguments);ft051RefreshHubStatus();return r;};wrapped.ft051Wrapped=true;ft049aRefreshHub=wrapped;}

  const workspace=document.querySelector('#preferenceWorkspace');if(workspace&&!workspace.dataset.ft051Bound){workspace.dataset.ft051Bound='1';workspace.addEventListener('click',e=>{
    const open=e.target.closest('[data-ft051-open="pivot"]');if(open){e.preventDefault();e.stopImmediatePropagation();ft051ShowPivot();return;}
    const pick=e.target.closest('[data-ft051-pick]');if(pick){e.preventDefault();const s=ft051Session();if(s?.current){s.current.selectedId=String(pick.dataset.ft051Pick);ft051RenderPivot();}return;}
    const choice=e.target.closest('[data-ft051-choice]');if(choice){e.preventDefault();ft051Classify(ft051Session()?.current?.selectedId,choice.dataset.ft051Choice);return;}
    const action=e.target.closest('[data-ft051-action]');if(action){e.preventDefault();const a=action.dataset.ft051Action;if(a==='next')ft051NextBatchOrPartition();else if(a==='undo')ft051UndoCurrentChoice();else if(a==='apply')ft051OpenPreview();else if(a==='finish')ft051OpenPreview({finish:true});return;}
  },true);}
  document.querySelector('#ft051PivotBack')?.addEventListener('click',()=>{ft051HidePivot();ft049aShowHub?.();});
  document.querySelector('#ft051PivotStart')?.addEventListener('click',()=>{const id=document.querySelector('#ft051PivotTier')?.value;if(id&&ft051NewSession(id))ft051RenderPivot();});
  document.querySelector('#ft051PivotCancel')?.addEventListener('click',ft051CancelSession);
  document.querySelector('#ft051PivotPreviewOnlyChanges')?.addEventListener('change',e=>{ft051PreviewOnlyChanges=!!e.target.checked;ft051RenderPreview();});
  document.querySelector('#ft051PivotPreviewApply')?.addEventListener('click',ft051CommitPreview);
}

function ft051SetBrand(){
  const sub=document.querySelector('.brand-sub'),label=`v${FT051_VERSION} ${FT051_REVISION} · local`;if(sub&&sub.textContent!==label)sub.textContent=label;
}
function ft051InstallVersionPersistence(){
  ft051SetBrand();
  if(!ft051BrandObserver){const sub=document.querySelector('.brand-sub');if(sub){ft051BrandObserver=new MutationObserver(()=>ft051SetBrand());ft051BrandObserver.observe(sub,{childList:true,characterData:true,subtree:true});}}
  
  queueSave();
}

function ft051Keyboard(e){
  if(!ft051PivotOpen||document.querySelector('#ft051PivotPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft051Session(),c=s?.current;if(!s||!c||!c.selectedId)return;
  const k=String(e.key||'').toLowerCase();
  if(k==='arrowup'||k==='w'||k==='1'||k==='a'){e.preventDefault();ft051Classify(c.selectedId,'better');}
  else if(k===' '||k==='spacebar'||k==='2'){e.preventDefault();ft051Classify(c.selectedId,'similar');}
  else if(k==='arrowdown'||k==='s'||k==='3'||k==='d'){e.preventDefault();ft051Classify(c.selectedId,'worse');}
  else if(k==='z'){e.preventDefault();ft051UndoCurrentChoice();}
  else if(k==='enter'&&ft051BatchAnswered(s)){e.preventDefault();ft051NextBatchOrPartition();}
}
function ft051ResumeAfterReload(){
  let resume=false,applied=false;try{resume=sessionStorage.getItem('ft051ResumePivot')==='1';applied=sessionStorage.getItem('ft051AppliedToast')==='1';sessionStorage.removeItem('ft051ResumePivot');sessionStorage.removeItem('ft051AppliedToast');}catch(_){ }
  if(resume&&ft051Session())setTimeout(()=>{try{ft030SwitchMode?.('preference');ft051ShowPivot();}catch(_){ }if(applied)ft030Toast('Progreso de Pivot Rush aplicado al tier.');},120);
  else if(applied)setTimeout(()=>ft030Toast('Progreso de Pivot Rush aplicado al tier.'),120);
}
function ft051Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030MainTiers!=='function'||!document.querySelector('#preferenceWorkspace')||!document.querySelector('#ft049aPreferenceHub')){
    if(attempt<240)setTimeout(()=>ft051Init(attempt+1),75);return;
  }
  ft051InjectStyle();ft051InjectPivotUi();ft051InstallTowerPass();ft051PatchHub();ft051InstallNavigation();ft051InstallVersionPersistence();ft051FillTierSelect();window.addEventListener('keydown',ft051Keyboard,true);ft051ResumeAfterReload();
  console.info('[Furry Tier Maker v0.5.1 r2] Pivot Rush active:',FT051_ENGINE);
}
ft051Init();


// Furry Tier Maker v0.5.2 — Mesa + Pivot/Torre polish.
// Mesa is intentionally session-local: it proposes a provisional order and
// only touches the real Tier List after an explicit preview + apply step.

const FT052_VERSION='0.5.3';
const FT052_REVISION='r2';
const FT052_ENGINE='table-sort-v1';
const FT052_SCHEMA=1;
const FT052_TABLE_SIZE=8;
const FT052_ANCHORS=2;

let ft052MesaOpen=false;
let ft052MesaDragId=null;
let ft052MesaPreviewFinish=false;
let ft052MesaPreviewOnlyChanges=false;
let ft052BrandObserver=null;
let ft052PivotSyncBusy=false;
let ft052MesaSyncBusy=false;


function ft052Root(){
  return orderingRoot('mesa',FT052_SCHEMA);
}
function ft052Session(){return ft052Root()?.session||null;}

function ft052InjectStyle(){
  if(document.querySelector('#ft052Style'))return;
  const style=document.createElement('style');style.id='ft052Style';style.textContent=`
    /* Pivot Rush r3 polish: no top clipping, more even orbit, smoother preview. */
    .ft051-wheel{height:830px}
    .ft051-orbit-card.pos0{left:50%;top:13%}
    .ft051-orbit-card.pos1{left:72%;top:18%}
    .ft051-orbit-card.pos2{left:89%;top:36%}
    .ft051-orbit-card.pos3{left:89%;top:65%}
    .ft051-orbit-card.pos4{left:70%;top:84.5%}
    .ft051-orbit-card.pos5{left:30%;top:84.5%}
    .ft051-orbit-card.pos6{left:11%;top:65%}
    .ft051-orbit-card.pos7{left:11%;top:36%}
    .ft051-orbit-card.pos8{left:28%;top:18%}
    .ft051-preview-row{content-visibility:auto;contain:layout style paint;contain-intrinsic-size:50px}
    .ft051-preview-list{overscroll-behavior:contain;scrollbar-gutter:stable;scroll-behavior:auto}

    /* Torre: rival activo clearly larger inside the right ranking only. */
    .ft044-tower-grid{grid-template-columns:minmax(175px,.48fr) minmax(430px,1.26fr) minmax(430px,1.26fr);max-width:1660px}
    .ft044-ladder-card.active{grid-template-columns:58px 112px minmax(0,1fr);min-height:116px}
    .ft044-ladder-card.active img{width:112px;height:104px}

    /* Mesa */
    .ft052-mesa-panel{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}
    .ft052-mesa-panel[hidden]{display:none!important}
    .ft052-mesa-topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
    .ft052-mesa-topbar>div:first-child{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    .ft052-mesa-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .ft052-mesa-note{padding:9px 11px;border:1px solid #49412f;border-radius:9px;background:#1d1a12;color:#cfc7b3;font-size:10px;line-height:1.45}
    .ft052-mesa-setup{display:grid;grid-template-columns:minmax(240px,1fr) auto;gap:12px;align-items:end;padding:16px;border:1px solid #303641;border-radius:14px;background:#0f1217}
    .ft052-mesa-setup label{display:grid;gap:6px;font-size:11px;color:var(--muted)}
    .ft052-mesa-setup select{width:100%;padding:10px 11px;border:1px solid #383f4a;border-radius:10px;background:#0b0e13;color:var(--text)}
    .ft052-mesa-progress{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:9px 12px;border:1px solid #303641;border-radius:11px;background:#11151b}
    .ft052-mesa-progress strong{font-size:12px}.ft052-mesa-progress span{color:var(--muted);font-size:10px}
    .ft052-table-shell{max-width:1660px;width:100%;margin:0 auto;border:1px solid #2d333d;border-radius:18px;background:linear-gradient(180deg,#0e1117,#0a0d12);overflow:hidden}
    .ft052-table-axis{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:11px 15px;border-bottom:1px solid #282e37;background:#11151b;font-size:10px;color:var(--muted)}
    .ft052-table-axis strong{font-size:11px;color:var(--text)}
    .ft052-table-scroll{overflow-x:auto;padding:16px;scrollbar-gutter:stable}
    .ft052-table-cards{display:grid;grid-template-columns:repeat(8,minmax(145px,1fr));gap:10px;min-width:1260px;align-items:stretch}
    .ft052-table-card{position:relative;min-width:0;padding:0;border:1px solid #343b46;border-radius:13px;background:#11151b;color:var(--text);text-align:left;cursor:grab;overflow:hidden;transition:.12s ease}
    .ft052-table-card:hover,.ft052-table-card.selected{border-color:#a181ff;box-shadow:0 0 0 2px rgba(161,129,255,.15)}
    .ft052-table-card.dragging{opacity:.42}.ft052-table-card.drop-before{box-shadow:-4px 0 0 #9b7de8}.ft052-table-card.drop-after{box-shadow:4px 0 0 #9b7de8}
    .ft052-table-card img{display:block;width:100%;height:190px;object-fit:cover;background:#07090d}
    .ft052-table-card .meta{display:grid;gap:2px;padding:9px 9px 10px}.ft052-table-card strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px}.ft052-table-card small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:8px}
    .ft052-table-rank{position:absolute;left:7px;top:7px;z-index:2;min-width:28px;height:25px;display:grid;place-items:center;padding:0 5px;border:1px solid #424956;border-radius:999px;background:rgba(8,10,14,.88);font-size:9px;font-weight:950}
    .ft052-table-badge{position:absolute;right:7px;top:7px;z-index:2;padding:4px 6px;border-radius:999px;background:#5e4b92;color:#fff;font-size:7px;font-weight:900;letter-spacing:.04em}
    .ft052-table-badge.new{background:#315e49}.ft052-table-badge.anchor{background:#66502a}
    .ft052-table-controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;max-width:1660px;width:100%;margin:0 auto;padding:12px;border:1px solid #303641;border-radius:13px;background:#0f1217}
    .ft052-table-selected{min-width:0}.ft052-table-selected strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}.ft052-table-selected span{color:var(--muted);font-size:10px}
    .ft052-table-buttons{display:flex;gap:7px;justify-content:flex-end;flex-wrap:wrap}.ft052-table-buttons .btn{min-height:42px}
    .ft052-table-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;max-width:1660px;width:100%;margin:0 auto;flex-wrap:wrap}.ft052-table-footer .muted{font-size:10px}.ft052-table-footer-actions{display:flex;gap:7px;flex-wrap:wrap}
    .ft052-mesa-finished{max-width:820px;margin:40px auto;padding:30px;border:1px solid #4a425c;border-radius:18px;background:#12101b;text-align:center}.ft052-mesa-finished h2{margin:0 0 8px;font-size:26px}.ft052-mesa-finished p{color:var(--muted);line-height:1.5}
    .ft052-preview-dialog{width:min(1580px,96vw);max-width:none;padding:0}.ft052-preview-dialog>form{padding:18px}.ft052-preview-list{display:grid;gap:4px;max-height:60vh;overflow:auto;padding:7px;overscroll-behavior:contain;scrollbar-gutter:stable;scroll-behavior:auto}.ft052-preview-row{content-visibility:auto;contain:layout style paint;contain-intrinsic-size:50px}
    .ft052-pivot-preview-actions{display:flex;gap:7px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
    @media(max-width:1180px){.ft044-tower-grid{grid-template-columns:170px minmax(350px,1fr) 390px}.ft044-ladder-card.active{grid-template-columns:52px 96px minmax(0,1fr)}.ft044-ladder-card.active img{width:96px;height:90px}.ft051-wheel{height:750px}.ft051-orbit-card.pos0{top:14%}.ft051-orbit-card.pos1,.ft051-orbit-card.pos8{top:20%}.ft051-orbit-card.pos4,.ft051-orbit-card.pos5{top:83%}.ft052-table-cards{grid-template-columns:repeat(8,145px)}}
    @media(max-width:860px){.ft052-mesa-panel{padding:12px}.ft052-mesa-setup{grid-template-columns:1fr}.ft052-table-controls{grid-template-columns:1fr}.ft052-table-buttons{justify-content:flex-start}.ft052-table-cards{min-width:1190px}.ft052-preview-dialog .ft051-preview-columns{grid-template-columns:1fr}.ft044-ladder-card.active{grid-template-columns:48px 84px minmax(0,1fr)}.ft044-ladder-card.active img{width:84px;height:80px}}
  `;document.head.append(style);
}

// ---------------------------------------------------------------------------
// Pivot Rush polish carried into v0.5.2.
// ---------------------------------------------------------------------------
function ft052PatchPivotRush(){
  const note=document.querySelector('.ft051-pivot-note');if(note)note.innerHTML='Cada partición mantiene <strong>el mismo pivote</strong> mientras clasifica ese bloque; al cerrarla, Pivot Rush pasa a otro subbloque y cambia de pivote. En cada rueda aparecen hasta 9 personajes. Atajos: <strong>↑ / W</strong> mejor, <strong>Espacio</strong> similar, <strong>↓ / S</strong> peor y <strong>←</strong> deshacer.';
  if(typeof ft051RenderPivotStage==='function'&&!ft051RenderPivotStage.ft052Wrapped){
    const base=ft051RenderPivotStage;const wrapped=function(s){const r=base.apply(this,arguments);const undo=document.querySelector('[data-ft051-action="undo"]');if(undo&&!undo.querySelector('kbd'))undo.insertAdjacentHTML('beforeend',' <kbd>←</kbd>');return r;};wrapped.ft052Wrapped=true;ft051RenderPivotStage=wrapped;
  }
  ft052PatchPivotPreviewActions();
  if(typeof ft051RenderPreview==='function'&&!ft051RenderPreview.ft052ActionsWrapped){
    const base=ft051RenderPreview;const wrapped=function(){const r=base.apply(this,arguments);ft052RefreshPivotPreviewActions();return r;};wrapped.ft052ActionsWrapped=true;ft051RenderPreview=wrapped;
  }
  window.addEventListener('keydown',e=>{
    if(!ft051PivotOpen||document.querySelector('#ft051PivotPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if(String(e.key||'').toLowerCase()==='arrowleft'){e.preventDefault();ft051UndoCurrentChoice?.();}
  },true);
  ft052InstallPivotPreviewSync();
}
function ft052PatchPivotPreviewActions(){
  const apply=document.querySelector('#ft051PivotPreviewApply');if(!apply||document.querySelector('#ft052PivotPreviewFinish'))return;
  const parent=apply.parentElement;if(!parent)return;const group=document.createElement('div');group.className='ft052-pivot-preview-actions';apply.replaceWith(group);group.appendChild(apply);
  const finish=document.createElement('button');finish.id='ft052PivotPreviewFinish';finish.type='button';finish.className='btn';finish.textContent='Aplicar y finalizar sesión';group.appendChild(finish);
  finish.addEventListener('click',()=>{try{ft051PreviewFinish=true;}catch(_){}ft051CommitPreview?.();});ft052RefreshPivotPreviewActions();
}
function ft052RefreshPivotPreviewActions(){
  const s=typeof ft051Session==='function'?ft051Session():null,apply=document.querySelector('#ft051PivotPreviewApply'),finish=document.querySelector('#ft052PivotPreviewFinish');if(!apply||!finish)return;
  const disabled=!!apply.disabled;finish.disabled=disabled;finish.hidden=false;
  if(s?.finished){apply.hidden=true;finish.textContent='Aplicar y finalizar sesión';}
  else {apply.hidden=false;apply.textContent='Aplicar y seguir jugando';finish.textContent='Aplicar y finalizar sesión';}
}
function ft052InstallPivotPreviewSync(){
  const a=document.querySelector('#ft051PivotPreviewOriginal'),b=document.querySelector('#ft051PivotPreviewProposed');if(!a||!b||a.dataset.ft052Sync)return;a.dataset.ft052Sync=b.dataset.ft052Sync='1';
  const sync=(src,dst)=>{if(ft052PivotSyncBusy)return;ft052PivotSyncBusy=true;const top=src.scrollTop;if(Math.abs(dst.scrollTop-top)>.5)dst.scrollTop=top;ft052PivotSyncBusy=false;};
  a.addEventListener('scroll',()=>sync(a,b),{passive:true});b.addEventListener('scroll',()=>sync(b,a),{passive:true});
}

// ---------------------------------------------------------------------------
// Mesa engine — rolling tables of 8 with 2 carry-over anchors.
// ---------------------------------------------------------------------------
function ft052ReplaceRelative(order,memberIds,newOrder){
  const members=new Set((memberIds||[]).map(String)),next=[...(order||[]).map(String)],positions=[];
  for(let i=0;i<next.length;i++)if(members.has(next[i]))positions.push(i);
  if(positions.length!==newOrder.length)return next;
  positions.forEach((p,i)=>{next[p]=String(newOrder[i]);});return next;
}
function ft052StartFirstTable(s){
  const ids=s.baseOrder.slice(0,Math.min(FT052_TABLE_SIZE,s.baseOrder.length));s.seenCount=ids.length;
  s.current={ids:[...ids],order:[...ids],initialOrder:[...ids],anchors:[],newIds:[...ids],selectedId:ids[0]||null,startedAt:gameNow()};
}
function ft052StartNextTable(s,previousOrder){
  if(s.seenCount>=s.baseOrder.length){s.current=null;s.finished=true;s.finishedAt=gameNow();return false;}
  const anchors=(previousOrder||[]).slice(-Math.min(FT052_ANCHORS,(previousOrder||[]).length));
  const room=Math.max(1,FT052_TABLE_SIZE-anchors.length),newIds=s.baseOrder.slice(s.seenCount,s.seenCount+room);s.seenCount+=newIds.length;
  const ids=[...anchors,...newIds],memberSet=new Set(ids),initial=s.provisionalOrder.filter(id=>memberSet.has(String(id)));
  s.current={ids:[...ids],order:[...initial],initialOrder:[...initial],anchors:[...anchors],newIds:[...newIds],selectedId:initial[0]||null,startedAt:gameNow()};return true;
}
function ft052NewSession(tierId){
  const tier=gameTier(tierId),ids=(state?.project?.tierContents?.[tierId]||[]).map(String);
  if(!tier){ft030Toast('No pude encontrar ese tier.');return null;}if(ids.length<2){ft030Toast('Ese tier necesita al menos 2 personajes para usar Mesa.');return null;}
  const s={schemaVersion:FT052_SCHEMA,engine:FT052_ENGINE,active:true,tierId:String(tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,tablesCompleted:0,appliedTables:0,appliedAt:null,lastAppliedOrder:[...ids],relations:[],finished:false,finishedAt:null};
  ft052Root().session=s;ft052Root().lastRun=null;ft052StartFirstTable(s);queueSave();return s;
}
function ft052MoveMesaId(id,targetId,{after=false}={}){
  const s=ft052Session(),c=s?.current;if(!c)return;id=String(id||'');targetId=String(targetId||'');if(!id||!targetId||id===targetId)return;
  const arr=[...c.order],from=arr.indexOf(id);if(from<0)return;arr.splice(from,1);let to=arr.indexOf(targetId);if(to<0)return;if(after)to+=1;arr.splice(Math.max(0,Math.min(arr.length,to)),0,id);c.order=arr;c.selectedId=id;s.updatedAt=gameNow();queueSave();ft052RenderMesa();
}
function ft052MoveSelected(delta){
  const s=ft052Session(),c=s?.current;if(!c?.selectedId)return;const arr=[...c.order],i=arr.indexOf(String(c.selectedId)),j=Math.max(0,Math.min(arr.length-1,i+Number(delta||0)));if(i<0||i===j)return;const [id]=arr.splice(i,1);arr.splice(j,0,id);c.order=arr;s.updatedAt=gameNow();queueSave();ft052RenderMesa();ft052EnsureMesaSelectionVisible();
}
function ft052SelectMesaRelative(delta){
  const s=ft052Session(),c=s?.current;if(!c?.order?.length)return;let i=c.order.indexOf(String(c.selectedId));if(i<0)i=0;const j=Math.max(0,Math.min(c.order.length-1,i+Number(delta||0)));if(i===j)return;c.selectedId=String(c.order[j]);ft052RenderMesa();ft052EnsureMesaSelectionVisible();
}
function ft052EnsureMesaSelectionVisible(){requestAnimationFrame(()=>document.querySelector('.ft052-table-card.selected')?.scrollIntoView({behavior:'auto',block:'nearest',inline:'nearest'}));}
function ft052MesaKeyboard(e){
  if(!ft052MesaOpen||document.querySelector('#ft052MesaPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft052Session();if(!s?.current)return;const k=String(e.key||'').toLowerCase();
  if(k==='arrowleft'||k==='a'){e.preventDefault();e.stopPropagation();ft052SelectMesaRelative(-1);}
  else if(k==='arrowright'||k==='d'){e.preventDefault();e.stopPropagation();ft052SelectMesaRelative(1);}
  else if(k==='arrowup'||k==='w'){e.preventDefault();e.stopPropagation();ft052MoveSelected(-1);}
  else if(k==='arrowdown'||k==='s'){e.preventDefault();e.stopPropagation();ft052MoveSelected(1);}
}
function ft052ResetCurrentTable(){const s=ft052Session(),c=s?.current;if(!c)return;c.order=[...c.initialOrder];c.selectedId=c.order[0]||null;s.updatedAt=gameNow();queueSave();ft052RenderMesa();}
function ft052ConfirmTable(){
  const s=ft052Session(),c=s?.current;if(!s||!c)return;const ids=new Set(c.ids.map(String));if(c.order.length!==c.ids.length||c.order.some(id=>!ids.has(String(id)))){ft030Toast('La mesa quedó inconsistente. Restablécela antes de continuar.');return;}
  s.provisionalOrder=ft052ReplaceRelative(s.provisionalOrder,c.ids,c.order);s.tablesCompleted=(Number(s.tablesCompleted)||0)+1;
  const pairs=[];for(let i=0;i<c.order.length-1;i++)pairs.push([String(c.order[i]),String(c.order[i+1])]);s.relations.push({table:s.tablesCompleted,pairs,at:gameNow()});
  const previous=[...c.order];s.updatedAt=gameNow();ft052StartNextTable(s,previous);queueSave();ft052RenderMesa();
}
function ft052PreviewData(){
  return orderingPreview(ft052Session());
}
function ft052PreviewMove(id,d){const a=d.beforeRank.get(String(id))||0,b=d.afterRank.get(String(id))||0,x=a-b;if(!x)return {cls:'same',text:'sin cambio'};return x>0?{cls:'up',text:`↑ ${x}`}:{cls:'down',text:`↓ ${Math.abs(x)}`};}
function ft052PreviewRow(id,rank,d){const move=ft052PreviewMove(id,d),changed=move.cls!=='same';return `<div class="ft051-preview-row ft052-preview-row ${changed?'changed':''}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span><span class="ft051-preview-move ${move.cls}">${move.text}</span></div>`;}
function ft052RenderPreview(){
  const d=ft052PreviewData();if(!d)return;const {s,before,after,changedIds,maxMove,sameMembers}=d,sub=document.querySelector('#ft052MesaPreviewSubtitle');if(sub)sub.textContent=`${s.tierName} · ${Number(s.tablesCompleted)||0} mesas confirmadas · compara antes de guardar`;
  const stats=document.querySelector('#ft052MesaPreviewStats');if(stats)stats.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes del tier</span></div><div class="ft051-preview-stat"><strong>${changedIds.length}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${Math.max(0,(Number(s.tablesCompleted)||0)-(Number(s.appliedTables)||0))}</strong><span>mesas nuevas</span></div>`;
  const warn=document.querySelector('#ft052MesaPreviewWarning');if(warn){warn.hidden=sameMembers;warn.textContent=sameMembers?'':'No se puede aplicar: el contenido actual del tier cambió y ya no coincide con la sesión de Mesa.';}
  const aIds=ft052MesaPreviewOnlyChanges?before.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):before,bIds=ft052MesaPreviewOnlyChanges?after.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):after;
  const a=document.querySelector('#ft052MesaPreviewOriginal'),b=document.querySelector('#ft052MesaPreviewProposed');if(a)a.innerHTML=aIds.length?aIds.map(id=>ft052PreviewRow(id,d.beforeRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';if(b)b.innerHTML=bIds.length?bIds.map(id=>ft052PreviewRow(id,d.afterRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const check=document.querySelector('#ft052MesaPreviewOnlyChanges');if(check)check.checked=ft052MesaPreviewOnlyChanges;const apply=document.querySelector('#ft052MesaPreviewApply');if(apply){apply.disabled=!sameMembers;apply.textContent=ft052MesaPreviewFinish?'Aplicar y cerrar sesión':'Aplicar esta vista previa';}
}
function ft052OpenPreview({finish=false}={}){const s=ft052Session();if(!s)return;if(Number(s.tablesCompleted)<=Number(s.appliedTables)&&!s.finished){ft030Toast('Todavía no hay una mesa nueva para previsualizar.');return;}ft052MesaPreviewFinish=!!finish;ft052MesaPreviewOnlyChanges=false;ft052RenderPreview();const d=document.querySelector('#ft052MesaPreviewDialog');if(d&&!d.open)d.showModal();}
async function ft052CommitPreview(){
  const session=ft052Session();
  if(session?.mixScope)return ft057FinishRound('mesa',session);
  const d=ft052PreviewData();if(!d||!d.sameMembers)return;const s=d.s,finish=ft052MesaPreviewFinish;state.project.tierContents[s.tierId]=[...d.after];s.appliedTables=Number(s.tablesCompleted)||0;s.appliedAt=gameNow();s.lastAppliedOrder=[...d.after];s.updatedAt=gameNow();
  if(finish){const root=ft052Root();root.lastRun={tierId:s.tierId,tierName:s.tierName,tablesCompleted:s.tablesCompleted,finished:!!s.finished,endedAt:gameNow()};root.session=null;}
  await persistGameResult('ft052MesaPreviewDialog',finish ? null : ft052ShowMesa);
}
function ft052CancelSession(){const root=ft052Root(),s=root?.session;if(!s)return;const pending=Number(s.tablesCompleted)>Number(s.appliedTables);if(pending&&!language.confirm('Cancelar Mesa?\n\nLas mesas todavía no aplicadas se perderán. El progreso que ya aplicaste al tier se conserva.'))return;root.lastRun={tierId:s.tierId,tierName:s.tierName,tablesCompleted:s.tablesCompleted,finished:false,cancelled:true,endedAt:gameNow()};root.session=null;queueSave();ft052RenderMesa();ft052RefreshHubStatus();}

function ft052InjectMesaUi(){
  if(document.querySelector('#ft052MesaPanel'))return;const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('beforeend',`<section id="ft052MesaPanel" class="ft052-mesa-panel" hidden>
    <div class="ft052-mesa-topbar"><div><span class="pg-phase-chip">Mesa</span><strong>Ordenar pequeños grupos de mejor a peor</strong><span id="ft052MesaStatus" class="muted">Selecciona un tier para comenzar.</span></div><div class="ft052-mesa-actions"><button id="ft052MesaBack" class="btn secondary" type="button">← Preference Games</button><button id="ft052MesaCancel" class="btn secondary" type="button" hidden>Cancelar sesión</button></div></div>
    <div class="ft052-mesa-note">Cada mesa muestra hasta <strong>8 personajes</strong>. Arrástralos de <strong>MEJOR → PEOR</strong> y confirma. En las mesas siguientes, los 2 últimos de la mesa anterior siguen como <strong>anclas</strong> y entran hasta 6 personajes nuevos para conectar progresivamente el bloque.</div>
    <div id="ft052MesaSetup" class="ft052-mesa-setup"><label>Tier a trabajar<select id="ft052MesaTier"></select></label><button id="ft052MesaStart" class="btn" type="button">Comenzar Mesa</button></div>
    <div id="ft052MesaRun" hidden><div id="ft052MesaProgress" class="ft052-mesa-progress"></div><div id="ft052MesaStage"></div></div>
  </section>`);
  if(!document.querySelector('#ft052MesaPreviewDialog'))document.body.insertAdjacentHTML('beforeend',`<dialog id="ft052MesaPreviewDialog" class="modal ft052-preview-dialog"><form method="dialog">
    <div class="dialog-head-row"><div><h2>Vista previa de Mesa</h2><div id="ft052MesaPreviewSubtitle" class="muted">—</div></div><button class="btn secondary" value="cancel">Cerrar</button></div>
    <div id="ft052MesaPreviewStats" class="ft051-preview-stats"></div><div id="ft052MesaPreviewWarning" class="notice" hidden></div>
    <div class="ft051-preview-tools"><span>La izquierda es el orden guardado; la derecha es lo que las mesas confirmadas proponen.</span><label class="check"><input id="ft052MesaPreviewOnlyChanges" type="checkbox"> Solo cambios</label></div>
    <div class="ft051-preview-columns"><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>ORIGINAL / ACTUAL</strong><span>Orden guardado</span></div><div id="ft052MesaPreviewOriginal" class="ft052-preview-list"></div></section><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>PROPUESTO</strong><span>Mesa</span></div><div id="ft052MesaPreviewProposed" class="ft052-preview-list"></div></section></div>
    <div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir jugando sin aplicar</button><button id="ft052MesaPreviewApply" type="button" class="btn">Aplicar esta vista previa</button></div>
  </form></dialog>`);
}
function ft052FillTierSelect(){const sel=document.querySelector('#ft052MesaTier');if(!sel)return;const current=sel.value;sel.innerHTML=ft030MainTiers().map(t=>`<option value="${ft030Esc(t.id)}">${ft030Esc(t.name||t.id)} · ${(state?.project?.tierContents?.[t.id]||[]).length} personajes</option>`).join('');if(current&&[...sel.options].some(o=>o.value===current))sel.value=current;}
function ft052TableCard(id,i,c){const anchor=c.anchors.includes(String(id)),fresh=c.newIds.includes(String(id)),selected=String(c.selectedId)===String(id);return `<button type="button" draggable="true" class="ft052-table-card ${selected?'selected':''}" data-ft052-card="${ft030Esc(id)}" title="Arrastra para reordenar · A/D o ←/→ seleccionan · W/S o ↑/↓ cambian el puesto"><span class="ft052-table-rank">#${i+1}</span>${anchor?'<span class="ft052-table-badge anchor">ANCLA</span>':fresh?'<span class="ft052-table-badge new">NUEVO</span>':''}<img src="${ft030Esc(gameMedia(id))}" alt=""><span class="meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span></button>`;}
function ft052RenderMesaStage(s){
  const stage=document.querySelector('#ft052MesaStage');if(!stage)return;if(s.finished){stage.innerHTML=`<div class="ft052-mesa-finished"><h2>Tier recorrido ✓</h2><p>Mesa llegó al final de <strong>${ft030Esc(s.tierName)}</strong>. Revisa el orden propuesto antes de tocar la Tier List real.</p><div class="ft052-table-footer-actions" style="justify-content:center"><button class="btn secondary" type="button" data-ft052-action="preview">Ver vista previa</button><button class="btn" type="button" data-ft052-action="finish">Vista previa y cerrar</button></div></div>`;return;}
  const c=s.current;if(!c){stage.innerHTML='<div class="ft051-empty-stage"><div><strong>Preparando siguiente mesa…</strong><span>Un momento.</span></div></div>';return;}if(!c.selectedId||!c.order.includes(String(c.selectedId)))c.selectedId=c.order[0]||null;const selected=c.selectedId,idx=c.order.indexOf(String(selected));
  stage.innerHTML=`<div class="ft052-table-shell"><div class="ft052-table-axis"><strong>← MEJOR</strong><span>Arrastra o usa A/D para seleccionar y W/S para cambiar el puesto</span><strong>PEOR →</strong></div><div class="ft052-table-scroll"><div id="ft052TableCards" class="ft052-table-cards">${c.order.map((id,i)=>ft052TableCard(id,i,c)).join('')}</div></div></div>
    <div class="ft052-table-controls"><div class="ft052-table-selected"><strong>${selected?ft030Esc(gameName(selected)):'Selecciona una tarjeta'}</strong><span>${selected?`Puesto ${idx+1} · A/D o ←/→ seleccionan · W/S o ↑/↓ mueven hacia MEJOR/PEOR.`:'Arrastra una tarjeta o usa el teclado para seleccionarla y reordenarla.'}</span></div><div class="ft052-table-buttons"><button class="btn secondary" type="button" data-ft052-move="-1" ${idx>0?'':'disabled'}>↑ Hacia mejor</button><button class="btn secondary" type="button" data-ft052-move="1" ${idx>=0&&idx<c.order.length-1?'':'disabled'}>↓ Hacia peor</button><button class="btn secondary" type="button" data-ft052-action="reset">Restablecer mesa</button><button class="btn" type="button" data-ft052-action="confirm">Confirmar orden</button></div></div>
    <div class="ft052-table-footer"><div class="muted">${c.anchors.length?`${c.anchors.length} anclas + ${c.newIds.length} nuevos`:`Primera mesa · ${c.newIds.length} personajes`} · ${Math.min(s.seenCount,s.baseOrder.length)}/${s.baseOrder.length} personajes introducidos</div><div class="ft052-table-footer-actions"><button class="btn secondary" type="button" data-ft052-action="preview" ${Number(s.tablesCompleted)>Number(s.appliedTables)?'':'disabled'}>Ver vista previa</button></div></div>`;
}
function ft052RenderMesa(){const panel=document.querySelector('#ft052MesaPanel');if(!panel||!ft052MesaOpen)return;ft052FillTierSelect();const s=ft052Session(),setup=document.querySelector('#ft052MesaSetup'),run=document.querySelector('#ft052MesaRun'),cancel=document.querySelector('#ft052MesaCancel'),status=document.querySelector('#ft052MesaStatus');if(setup)setup.hidden=!!s;if(run)run.hidden=!s;if(cancel)cancel.hidden=!s;if(!s){if(status)status.textContent=ft052Root()?.lastRun?.tierName?`Última sesión: ${ft052Root().lastRun.tierName}`:'Selecciona un tier para comenzar.';return;}if(status)status.textContent=`${s.tierName} · ${Number(s.tablesCompleted)||0} mesas confirmadas`;const p=document.querySelector('#ft052MesaProgress');if(p)p.innerHTML=`<div><strong>${s.finished?'Sesión completada':`Mesa ${Number(s.tablesCompleted)+1}`}</strong><span>${s.finished?'No quedan personajes nuevos.':`${Math.min(s.seenCount,s.baseOrder.length)} de ${s.baseOrder.length} personajes ya entraron en el recorrido.`}</span></div><span>${Math.max(0,(Number(s.tablesCompleted)||0)-(Number(s.appliedTables)||0))} mesas nuevas por aplicar</span>`;ft052RenderMesaStage(s);}
function ft052HideMesa(){ft052MesaOpen=false;const p=document.querySelector('#ft052MesaPanel');if(p)p.hidden=true;}
function ft052ShowMesa(){ft049aHideAllPreferenceViews?.();try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}ft052MesaOpen=true;const p=document.querySelector('#ft052MesaPanel');if(p)p.hidden=false;ft052RenderMesa();}

function ft052InstallMesaPreviewSync(){const a=document.querySelector('#ft052MesaPreviewOriginal'),b=document.querySelector('#ft052MesaPreviewProposed');if(!a||!b||a.dataset.ft052Sync)return;a.dataset.ft052Sync=b.dataset.ft052Sync='1';const sync=(src,dst)=>{if(ft052MesaSyncBusy)return;ft052MesaSyncBusy=true;const top=src.scrollTop;if(Math.abs(dst.scrollTop-top)>.5)dst.scrollTop=top;ft052MesaSyncBusy=false;};a.addEventListener('scroll',()=>sync(a,b),{passive:true});b.addEventListener('scroll',()=>sync(b,a),{passive:true});}

function ft052PatchHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;const cards=[...hub.querySelectorAll('.ft049a-game-card')],mesa=cards.find(x=>language.source(x.querySelector('h2'))==='Mesa');
  if(mesa){mesa.classList.remove('soon');mesa.classList.add('primary');const tag=mesa.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.2 r2';const p=mesa.querySelector('p');if(p)p.textContent='Ordena hasta 8 personajes de mejor a peor. Dos anclas conectan cada mesa con la siguiente para recorrer tiers grandes.';let st=mesa.querySelector('.ft049a-game-status');if(!st){st=document.createElement('div');st.id='ft052MesaHubStatus';st.className='ft049a-game-status';mesa.querySelector('.ft049a-game-actions')?.before(st);}else st.id='ft052MesaHubStatus';const actions=mesa.querySelector('.ft049a-game-actions');if(actions)actions.innerHTML='<button class="btn" type="button" data-ft052-open="mesa">Abrir Mesa</button>';}
  const pivot=cards.find(x=>language.source(x.querySelector('h2'))==='Pivot Rush');if(pivot){const tag=pivot.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.1';}
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.2 r2 · Mesa';const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Preference Games ya incluye A/B, Torre, Pivot Rush y Mesa. Cada herramienta ataca el ranking de una forma distinta antes de integrarlas en el futuro Mix.';const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.2 añade <strong>Mesa</strong> y pule Pivot Rush/Torre. La siguiente versión prevista es <strong>Mejor / Peor</strong>. <strong>v0.6.0</strong> sigue reservado para Mix.';ft052RefreshHubStatus();
}
function ft052RefreshHubStatus(){const s=ft052Session(),el=document.querySelector('#ft052MesaHubStatus');if(!el)return;if(s)el.textContent=`Sesión activa · ${s.tierName} · ${Number(s.tablesCompleted)||0} mesas`;else{const last=ft052Root()?.lastRun;el.textContent=last?.tierName?`Última sesión: ${last.tierName}`:'Sin sesión activa.';}}

function ft052InstallNavigation(){
  if(typeof ft049aHideAllPreferenceViews==='function'&&!ft049aHideAllPreferenceViews.ft052Wrapped){const base=ft049aHideAllPreferenceViews;const wrapped=function(){const r=base.apply(this,arguments);ft052HideMesa();return r;};wrapped.ft052Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
  if(typeof ft049aRefreshHub==='function'&&!ft049aRefreshHub.ft052Wrapped){const base=ft049aRefreshHub;const wrapped=function(){const r=base.apply(this,arguments);ft052RefreshHubStatus();return r;};wrapped.ft052Wrapped=true;ft049aRefreshHub=wrapped;}
  const workspace=document.querySelector('#preferenceWorkspace');if(workspace&&!workspace.dataset.ft052Bound){workspace.dataset.ft052Bound='1';workspace.addEventListener('click',e=>{
    const open=e.target.closest('[data-ft052-open="mesa"]');if(open){e.preventDefault();ft052ShowMesa();return;}
    const card=e.target.closest('[data-ft052-card]');if(card){const s=ft052Session();if(s?.current){s.current.selectedId=String(card.dataset.ft052Card);ft052RenderMesa();}return;}
    const mv=e.target.closest('[data-ft052-move]');if(mv){e.preventDefault();ft052MoveSelected(Number(mv.dataset.ft052Move));return;}
    const act=e.target.closest('[data-ft052-action]');if(act){e.preventDefault();const a=act.dataset.ft052Action;if(a==='reset')ft052ResetCurrentTable();else if(a==='confirm')ft052ConfirmTable();else if(a==='preview')ft052OpenPreview();else if(a==='finish')ft052OpenPreview({finish:true});return;}
  });
  workspace.addEventListener('dragstart',e=>{const card=e.target.closest?.('[data-ft052-card]');if(!card||!ft052MesaOpen)return;ft052MesaDragId=String(card.dataset.ft052Card);card.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',ft052MesaDragId);}catch(_){} });
  workspace.addEventListener('dragover',e=>{const card=e.target.closest?.('[data-ft052-card]');if(!card||!ft052MesaDragId||String(card.dataset.ft052Card)===ft052MesaDragId)return;e.preventDefault();const r=card.getBoundingClientRect(),after=e.clientX>r.left+r.width/2;card.classList.toggle('drop-before',!after);card.classList.toggle('drop-after',after);try{e.dataTransfer.dropEffect='move';}catch(_){} });
  workspace.addEventListener('dragleave',e=>{const card=e.target.closest?.('[data-ft052-card]');card?.classList.remove('drop-before','drop-after');});
  workspace.addEventListener('drop',e=>{const card=e.target.closest?.('[data-ft052-card]');if(!card||!ft052MesaDragId)return;e.preventDefault();const r=card.getBoundingClientRect(),after=e.clientX>r.left+r.width/2,target=String(card.dataset.ft052Card);document.querySelectorAll('.ft052-table-card').forEach(x=>x.classList.remove('drop-before','drop-after','dragging'));ft052MoveMesaId(ft052MesaDragId,target,{after});ft052MesaDragId=null;});
  workspace.addEventListener('dragend',()=>{ft052MesaDragId=null;document.querySelectorAll('.ft052-table-card').forEach(x=>x.classList.remove('drop-before','drop-after','dragging'));});
  }
  document.querySelector('#ft052MesaBack')?.addEventListener('click',()=>{ft052HideMesa();ft049aShowHub?.();});document.querySelector('#ft052MesaStart')?.addEventListener('click',()=>{const id=document.querySelector('#ft052MesaTier')?.value;if(id&&ft052NewSession(id))ft052RenderMesa();});document.querySelector('#ft052MesaCancel')?.addEventListener('click',ft052CancelSession);document.querySelector('#ft052MesaPreviewOnlyChanges')?.addEventListener('change',e=>{ft052MesaPreviewOnlyChanges=!!e.target.checked;ft052RenderPreview();});document.querySelector('#ft052MesaPreviewApply')?.addEventListener('click',ft052CommitPreview);
}

function ft052SetBrand(){const sub=document.querySelector('.brand-sub'),label='v0.5.2 r2 · local';if(sub&&sub.textContent!==label)sub.textContent=label;}
function ft052InstallVersionPersistence(){
  try{if(typeof ft051BrandObserver!=='undefined'&&ft051BrandObserver){ft051BrandObserver.disconnect();ft051BrandObserver=null;}}catch(_){}
  ft052SetBrand();const sub=document.querySelector('.brand-sub');if(sub&&!ft052BrandObserver){ft052BrandObserver=new MutationObserver(()=>ft052SetBrand());ft052BrandObserver.observe(sub,{childList:true,characterData:true,subtree:true});}
  
  if(typeof ft044ConfirmPlacement==='function'&&!ft044ConfirmPlacement.ft052Wrapped){const base=ft044ConfirmPlacement;const wrapped=async function(...args){const r=await base.apply(this,args);queueSave();return r;};wrapped.ft052Wrapped=true;ft044ConfirmPlacement=wrapped;}
  if(typeof ft044UndoPlacement==='function'&&!ft044UndoPlacement.ft052Wrapped){const base=ft044UndoPlacement;const wrapped=async function(...args){const r=await base.apply(this,args);queueSave();return r;};wrapped.ft052Wrapped=true;ft044UndoPlacement=wrapped;}
  queueSave();
}
function ft052ResumeAfterReload(){let resume=false,applied=false;try{resume=sessionStorage.getItem('ft052ResumeMesa')==='1';applied=sessionStorage.getItem('ft052MesaAppliedToast')==='1';sessionStorage.removeItem('ft052ResumeMesa');sessionStorage.removeItem('ft052MesaAppliedToast');}catch(_){}if(resume&&ft052Session())setTimeout(()=>{try{ft030SwitchMode?.('preference');ft052ShowMesa();}catch(_){}if(applied)ft030Toast('Progreso de Mesa aplicado al tier.');},150);else if(applied)setTimeout(()=>ft030Toast('Progreso de Mesa aplicado al tier.'),150);}

function ft052Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')||!document.querySelector('#ft049aPreferenceHub')||typeof ft051RenderPivotStage!=='function'){
    if(attempt<240)setTimeout(()=>ft052Init(attempt+1),75);return;
  }
  ft052InjectStyle();ft052InjectMesaUi();ft052PatchPivotRush();ft052PatchHub();ft052InstallNavigation();ft052InstallMesaPreviewSync();ft052InstallVersionPersistence();ft052FillTierSelect();window.addEventListener('keydown',ft052MesaKeyboard,true);ft052ResumeAfterReload();
  console.info('[Furry Tier Maker v0.5.2 r2] Mesa active:',FT052_ENGINE);
}
ft052Init();


// Furry Tier Maker v0.5.3 r1 — Mejor / Peor stabilization + preview polish.
// Mejor / Peor is session-local. It walks a tier in groups of up to 5,
// asking only for the best and worst character in each group. The chosen
// extremes become anchors for the next group, so the run remains connected.

const FT053_VERSION='0.5.3-r1';
const FT053_ENGINE='best-worst-v2';
const FT053_SCHEMA=2;
const FT053_GROUP_SIZE=5;
const FT053_ANCHORS=2;

let ft053Open=false;
let ft053PreviewFinish=false;
let ft053PreviewOnlyChanges=false;
let ft053BrandObserver=null;


function ft053Root(){
  return orderingRoot('bestWorst',FT053_SCHEMA);
}
function ft053Session(){return ft053Root()?.session||null;}

function ft053InjectStyle(){
  if(document.querySelector('#ft053Style'))return;
  const style=document.createElement('style');style.id='ft053Style';style.textContent=`
    /* Preview performance: one physical scroll surface, no 4K backdrop blur. */
    #ft051PivotPreviewDialog::backdrop,#ft052MesaPreviewDialog::backdrop,#ft053BestWorstPreviewDialog::backdrop{background:rgba(0,0,0,.72)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    body.ft053-preview-open .topbar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    .ft051-preview-columns.ft053-shared-preview{max-height:60vh;overflow-y:auto;overflow-x:hidden;align-items:start;scrollbar-gutter:stable;overscroll-behavior:contain}
    .ft051-preview-columns.ft053-shared-preview .ft051-preview-column{overflow:visible;min-height:0}
    .ft051-preview-columns.ft053-shared-preview .ft051-preview-column-head{position:sticky;top:0;z-index:6;background:#11151b}
    .ft051-preview-columns.ft053-shared-preview .ft051-preview-list,
    .ft051-preview-columns.ft053-shared-preview .ft052-preview-list,
    .ft051-preview-columns.ft053-shared-preview .ft053-preview-list{max-height:none!important;overflow:visible!important;scrollbar-gutter:auto!important;overscroll-behavior:auto!important}
    .ft053-preview-actions{display:flex;gap:7px;align-items:center;justify-content:flex-end;flex-wrap:wrap}

    /* Mejor / Peor */
    .ft053-panel{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}
    .ft053-panel[hidden]{display:none!important}.ft053-topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.ft053-topbar>div:first-child{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.ft053-actions{display:flex;gap:7px;flex-wrap:wrap}
    .ft053-note{padding:9px 11px;border:1px solid #49412f;border-radius:9px;background:#1d1a12;color:#cfc7b3;font-size:10px;line-height:1.45}
    .ft053-setup{display:grid;grid-template-columns:minmax(240px,1fr) auto;gap:12px;align-items:end;padding:16px;border:1px solid #303641;border-radius:14px;background:#0f1217}.ft053-setup label{display:grid;gap:6px;font-size:11px;color:var(--muted)}.ft053-setup select{width:100%;padding:10px 11px;border:1px solid #383f4a;border-radius:10px;background:#0b0e13;color:var(--text)}
    .ft053-progress{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:9px 12px;border:1px solid #303641;border-radius:11px;background:#11151b}.ft053-progress strong{font-size:12px}.ft053-progress span{color:var(--muted);font-size:10px}
    .ft051-progress-row>div,.ft052-mesa-progress>div,.ft053-progress>div{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
    .ft053-group-shell{max-width:1180px;width:100%;margin:0 auto;border:1px solid #2d333d;border-radius:18px;background:linear-gradient(180deg,#0e1117,#0a0d12);overflow:hidden}.ft053-group-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 15px;border-bottom:1px solid #282e37;background:#11151b}.ft053-group-head span{font-size:10px;color:var(--muted)}
    .ft053-group-scroll{overflow-x:auto;padding:16px;scrollbar-gutter:stable}.ft053-group-cards{display:grid;grid-template-columns:repeat(5,minmax(180px,1fr));gap:10px;min-width:950px;align-items:stretch}
    .ft053-card{position:relative;min-width:0;padding:0;border:1px solid #343b46;border-radius:13px;background:#11151b;color:var(--text);text-align:left;overflow:hidden;transition:.12s ease}.ft053-card:hover,.ft053-card.focused{border-color:#9d84ef;box-shadow:0 0 0 2px rgba(157,132,239,.14)}.ft053-card.best{border-color:#55b77b;box-shadow:0 0 0 2px rgba(85,183,123,.18)}.ft053-card.worst{border-color:#c76b78;box-shadow:0 0 0 2px rgba(199,107,120,.18)}
    .ft053-card img{display:block;width:100%;height:190px;object-fit:cover;background:#07090d}.ft053-card-meta{display:grid;gap:2px;padding:9px}.ft053-card-meta strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px}.ft053-card-meta small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted);font-size:8px}
    .ft053-card-pos{position:absolute;left:7px;top:7px;z-index:3;min-width:28px;height:25px;display:grid;place-items:center;padding:0 5px;border:1px solid #424956;border-radius:999px;background:rgba(8,10,14,.9);font-size:9px;font-weight:950}.ft053-card-anchor{position:absolute;right:7px;top:7px;z-index:3;padding:4px 6px;border-radius:999px;background:#66502a;color:#fff;font-size:7px;font-weight:900}.ft053-card-anchor.new{background:#315e49}
    .ft053-card-choice{position:absolute;left:7px;right:7px;bottom:52px;z-index:4;display:flex;justify-content:space-between;gap:5px;pointer-events:none}.ft053-card-choice span{padding:4px 7px;border-radius:999px;font-size:8px;font-weight:950;color:#fff}.ft053-card-choice .best{background:#2e8050}.ft053-card-choice .worst{background:#914654}
    .ft053-pick-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;max-width:1180px;width:100%;margin:0 auto;padding:12px;border:1px solid #303641;border-radius:13px;background:#0f1217}.ft053-current{min-width:0}.ft053-current strong{display:block;font-size:12px}.ft053-current span{color:var(--muted);font-size:10px}.ft053-pick-buttons{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end}.ft053-pick-buttons .btn{min-height:42px}.ft053-summary{display:flex;gap:8px;flex-wrap:wrap;margin-top:5px}.ft053-summary-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 7px;border:1px solid #3a404b;border-radius:999px;background:#11151b;font-size:9px}.ft053-summary-chip.best{border-color:#315f45}.ft053-summary-chip.worst{border-color:#70414a}
    .ft053-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;max-width:1180px;width:100%;margin:0 auto;flex-wrap:wrap}.ft053-footer .muted{font-size:10px}.ft053-footer-actions{display:flex;gap:7px;flex-wrap:wrap}.ft053-finished{max-width:820px;margin:40px auto;padding:30px;border:1px solid #4a425c;border-radius:18px;background:#12101b;text-align:center}.ft053-finished h2{margin:0 0 8px;font-size:26px}.ft053-finished p{color:var(--muted);line-height:1.5}.ft053-preview-dialog{width:min(1580px,96vw);max-width:none;padding:0}.ft053-preview-dialog>form{padding:18px}.ft053-preview-list{display:grid;gap:4px;padding:7px}
    @media(max-width:1180px){.ft053-group-cards{grid-template-columns:repeat(5,180px)}}
    @media(max-width:860px){.ft053-panel{padding:12px}.ft053-setup,.ft053-pick-row{grid-template-columns:1fr}.ft053-pick-buttons{justify-content:flex-start}.ft053-group-cards{min-width:940px}.ft051-preview-columns.ft053-shared-preview{grid-template-columns:1fr}}
  `;document.head.append(style);
}

// ---------------------------------------------------------------------------
// v0.5.3 polish for Mesa / Pivot Rush.
// ---------------------------------------------------------------------------
function ft053EnableSharedPreview(dialogId){
  const d=document.querySelector(dialogId);if(!d)return;const cols=d.querySelector('.ft051-preview-columns');if(cols)cols.classList.add('ft053-shared-preview');
}
function ft053TrackPreviewDialog(dialogId){
  const d=document.querySelector(dialogId);if(!d||d.dataset.ft053Tracked)return;d.dataset.ft053Tracked='1';
  const update=()=>{const any=['#ft051PivotPreviewDialog','#ft052MesaPreviewDialog','#ft053BestWorstPreviewDialog'].some(sel=>document.querySelector(sel)?.open);document.body.classList.toggle('ft053-preview-open',any);};
  new MutationObserver(update).observe(d,{attributes:true,attributeFilter:['open']});d.addEventListener('close',update);update();
}
function ft053InstallPreviewPerformance(){
  for(const id of ['#ft051PivotPreviewDialog','#ft052MesaPreviewDialog','#ft053BestWorstPreviewDialog']){ft053EnableSharedPreview(id);ft053TrackPreviewDialog(id);}
}
function ft053PatchMesaKeyboard(){
  // v052 handles arrows/WASD. This capture listener owns Enter so a focused
  // card/button cannot trigger its native click/reset behavior.
  window.addEventListener('keydown',e=>{
    if(!ft052MesaOpen||document.querySelector('#ft052MesaPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    const s=typeof ft052Session==='function'?ft052Session():null;if(!s?.current)return;
    if(String(e.key||'').toLowerCase()==='enter'){e.preventDefault();e.stopImmediatePropagation();ft052ConfirmTable?.();}
  },true);
}
function ft053PatchMesaPreviewActions(){
  const apply=document.querySelector('#ft052MesaPreviewApply');if(!apply)return;
  let finish=document.querySelector('#ft053MesaPreviewFinish');
  if(!finish){
    const parent=apply.parentElement;if(!parent)return;let group=parent.querySelector('.ft053-preview-actions');if(!group){group=document.createElement('div');group.className='ft053-preview-actions';apply.replaceWith(group);group.appendChild(apply);}finish=document.createElement('button');finish.id='ft053MesaPreviewFinish';finish.type='button';finish.className='btn';finish.textContent='Aplicar y finalizar sesión';group.appendChild(finish);
    finish.addEventListener('click',()=>{ft052MesaPreviewFinish=true;ft052CommitPreview?.();});
  }
  const refresh=()=>{
    const s=typeof ft052Session==='function'?ft052Session():null;if(!s)return;const disabled=!!apply.disabled;finish.disabled=disabled;
    if(s.finished){apply.hidden=true;finish.hidden=false;finish.textContent='Aplicar y finalizar sesión';}
    else{apply.hidden=false;finish.hidden=false;apply.textContent='Aplicar y seguir jugando';finish.textContent='Aplicar y finalizar sesión';}
    ft053EnableSharedPreview('#ft052MesaPreviewDialog');
  };
  if(typeof ft052RenderPreview==='function'&&!ft052RenderPreview.ft053Wrapped){const base=ft052RenderPreview;const wrapped=function(){const r=base.apply(this,arguments);refresh();return r;};wrapped.ft053Wrapped=true;ft052RenderPreview=wrapped;}
  refresh();
}
function ft053PatchPivotPreviewActions(){
  // v052 already introduced the second button. Rebuild it if an older DOM or
  // cached page missed that patch, then enforce the finished/continue states.
  const apply=document.querySelector('#ft051PivotPreviewApply');if(!apply)return;let finish=document.querySelector('#ft052PivotPreviewFinish');
  if(!finish){const parent=apply.parentElement;if(!parent)return;let group=parent.querySelector('.ft052-pivot-preview-actions');if(!group){group=document.createElement('div');group.className='ft052-pivot-preview-actions';apply.replaceWith(group);group.appendChild(apply);}finish=document.createElement('button');finish.id='ft052PivotPreviewFinish';finish.type='button';finish.className='btn';group.appendChild(finish);finish.addEventListener('click',()=>{ft051PreviewFinish=true;ft051CommitPreview?.();});}
  const refresh=()=>{const s=typeof ft051Session==='function'?ft051Session():null;if(!s)return;finish.disabled=!!apply.disabled;if(s.finished){apply.hidden=true;finish.hidden=false;finish.textContent='Aplicar y finalizar sesión';}else{apply.hidden=false;finish.hidden=false;apply.textContent='Aplicar y seguir jugando';finish.textContent='Aplicar y finalizar sesión';}ft053EnableSharedPreview('#ft051PivotPreviewDialog');};
  if(typeof ft051RenderPreview==='function'&&!ft051RenderPreview.ft053Wrapped){const base=ft051RenderPreview;const wrapped=function(){const r=base.apply(this,arguments);refresh();return r;};wrapped.ft053Wrapped=true;ft051RenderPreview=wrapped;}
  refresh();
}

// ---------------------------------------------------------------------------
// Mejor / Peor engine.
// ---------------------------------------------------------------------------
function ft053ReplaceRelative(order,memberIds,newOrder){
  if(typeof ft052ReplaceRelative==='function')return ft052ReplaceRelative(order,memberIds,newOrder);
  const members=new Set((memberIds||[]).map(String)),next=[...(order||[]).map(String)],positions=[];for(let i=0;i<next.length;i++)if(members.has(next[i]))positions.push(i);if(positions.length!==newOrder.length)return next;positions.forEach((p,i)=>{next[p]=String(newOrder[i]);});return next;
}
function ft053StartFirstGroup(s){
  const ids=s.baseOrder.slice(0,Math.min(FT053_GROUP_SIZE,s.baseOrder.length));s.seenCount=ids.length;s.current={ids:[...ids],initialOrder:[...ids],anchors:[],newIds:[...ids],focusId:ids[0]||null,bestId:null,worstId:null,startedAt:gameNow()};
}
function ft053StartNextGroup(s,bestId,worstId){
  if(s.seenCount>=s.baseOrder.length){s.current=null;s.finished=true;s.finishedAt=gameNow();return false;}
  const anchors=[bestId,worstId].filter((id,i,a)=>id&&a.indexOf(id)===i).slice(0,FT053_ANCHORS);const room=Math.max(1,FT053_GROUP_SIZE-anchors.length),newIds=s.baseOrder.slice(s.seenCount,s.seenCount+room);s.seenCount+=newIds.length;const ids=[...anchors,...newIds],set=new Set(ids.map(String)),initial=s.provisionalOrder.filter(id=>set.has(String(id)));
  s.current={ids:[...ids],initialOrder:[...initial],anchors:[...anchors],newIds:[...newIds],focusId:initial[0]||null,bestId:null,worstId:null,startedAt:gameNow()};return true;
}
function ft053NewSession(tierId){
  const tier=gameTier(tierId),ids=(state?.project?.tierContents?.[tierId]||[]).map(String);if(!tier){ft030Toast('No pude encontrar ese tier.');return null;}if(ids.length<2){ft030Toast('Ese tier necesita al menos 2 personajes para usar Mejor / Peor.');return null;}
  const s={schemaVersion:FT053_SCHEMA,engine:FT053_ENGINE,active:true,tierId:String(tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,groupsCompleted:0,appliedGroups:0,lastAppliedOrder:[...ids],decisions:[],finished:false,finishedAt:null};ft053Root().session=s;ft053Root().lastRun=null;ft053StartFirstGroup(s);queueSave();return s;
}
function ft053SetFocus(id){const s=ft053Session(),c=s?.current;if(!c||!c.ids.includes(String(id)))return;c.focusId=String(id);s.updatedAt=gameNow();queueSave();ft053Render();ft053EnsureFocusVisible();}
function ft053FocusRelative(delta){const s=ft053Session(),c=s?.current;if(!c?.initialOrder?.length)return;let i=c.initialOrder.indexOf(String(c.focusId));if(i<0)i=0;const j=Math.max(0,Math.min(c.initialOrder.length-1,i+Number(delta||0)));c.focusId=String(c.initialOrder[j]);s.updatedAt=gameNow();ft053Render();ft053EnsureFocusVisible();}
function ft053EnsureFocusVisible(){requestAnimationFrame(()=>document.querySelector('.ft053-card.focused')?.scrollIntoView({behavior:'auto',block:'nearest',inline:'nearest'}));}
function ft053Mark(kind,id){
  const s=ft053Session(),c=s?.current;if(!c)return;id=String(id||c.focusId||'');if(!id||!c.ids.includes(id))return;c.focusId=id;if(kind==='best'){c.bestId=id;if(c.worstId===id)c.worstId=null;}else if(kind==='worst'){c.worstId=id;if(c.bestId===id)c.bestId=null;}s.updatedAt=gameNow();queueSave();ft053Render();ft053EnsureFocusVisible();
}
function ft053ResetGroup(){const s=ft053Session(),c=s?.current;if(!c)return;c.bestId=null;c.worstId=null;c.focusId=c.initialOrder[0]||null;s.updatedAt=gameNow();queueSave();ft053Render();}
function ft053ConfirmGroup(){
  const s=ft053Session(),c=s?.current;if(!s||!c)return;if(!c.bestId||!c.worstId){ft030Toast('Elige primero un MEJOR y un PEOR.');return;}if(c.bestId===c.worstId){ft030Toast('MEJOR y PEOR deben ser personajes distintos.');return;}
  const middle=c.initialOrder.filter(id=>String(id)!==String(c.bestId)&&String(id)!==String(c.worstId)),newOrder=[String(c.bestId),...middle,String(c.worstId)];s.provisionalOrder=ft053ReplaceRelative(s.provisionalOrder,c.ids,newOrder);s.groupsCompleted=(Number(s.groupsCompleted)||0)+1;s.decisions.push({group:s.groupsCompleted,bestId:String(c.bestId),worstId:String(c.worstId),members:[...c.ids],at:gameNow()});const best=c.bestId,worst=c.worstId;s.updatedAt=gameNow();ft053StartNextGroup(s,best,worst);queueSave();ft053Render();
}
function ft053PreviewData(){
  return orderingPreview(ft053Session());
}
function ft053PreviewMove(id,d){const a=d.beforeRank.get(String(id))||0,b=d.afterRank.get(String(id))||0,x=a-b;if(!x)return {cls:'same',text:'sin cambio'};return x>0?{cls:'up',text:`↑ ${x}`}:{cls:'down',text:`↓ ${Math.abs(x)}`};}
function ft053PreviewRow(id,rank,d){const move=ft053PreviewMove(id,d),changed=move.cls!=='same';return `<div class="ft051-preview-row ft053-preview-row ${changed?'changed':''}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span><span class="ft051-preview-move ${move.cls}">${move.text}</span></div>`;}
function ft053RenderPreview(){
  const d=ft053PreviewData();if(!d)return;const {s,before,after,changedIds,maxMove,sameMembers}=d;const sub=document.querySelector('#ft053PreviewSubtitle');if(sub)sub.textContent=`${s.tierName} · ${Number(s.groupsCompleted)||0} grupos confirmados · compara antes de guardar`;const stats=document.querySelector('#ft053PreviewStats');if(stats)stats.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes del tier</span></div><div class="ft051-preview-stat"><strong>${changedIds.length}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${Math.max(0,(Number(s.groupsCompleted)||0)-(Number(s.appliedGroups)||0))}</strong><span>grupos nuevos</span></div>`;const warn=document.querySelector('#ft053PreviewWarning');if(warn){warn.hidden=sameMembers;warn.textContent=sameMembers?'':'No se puede aplicar: el contenido actual del tier cambió y ya no coincide con la sesión de Mejor / Peor.';}
  const aIds=ft053PreviewOnlyChanges?before.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):before,bIds=ft053PreviewOnlyChanges?after.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):after;const a=document.querySelector('#ft053PreviewOriginal'),b=document.querySelector('#ft053PreviewProposed');if(a)a.innerHTML=aIds.length?aIds.map(id=>ft053PreviewRow(id,d.beforeRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';if(b)b.innerHTML=bIds.length?bIds.map(id=>ft053PreviewRow(id,d.afterRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';const check=document.querySelector('#ft053PreviewOnlyChanges');if(check)check.checked=ft053PreviewOnlyChanges;const apply=document.querySelector('#ft053PreviewApply'),finish=document.querySelector('#ft053PreviewFinish');if(apply&&finish){apply.disabled=finish.disabled=!sameMembers;if(s.finished){apply.hidden=true;finish.hidden=false;}else{apply.hidden=false;finish.hidden=false;apply.textContent='Aplicar y seguir jugando';}finish.textContent='Aplicar y finalizar sesión';}ft053EnableSharedPreview('#ft053BestWorstPreviewDialog');
}
function ft053OpenPreview({finish=false}={}){const s=ft053Session();if(!s)return;if(Number(s.groupsCompleted)<=Number(s.appliedGroups)&&!s.finished){ft030Toast('Todavía no hay un grupo nuevo para previsualizar.');return;}ft053PreviewFinish=!!finish;ft053PreviewOnlyChanges=false;ft053RenderPreview();const d=document.querySelector('#ft053BestWorstPreviewDialog');if(d&&!d.open)d.showModal();}
async function ft053CommitPreview(){
  const session=ft053Session();
  if(session?.mixScope)return ft057FinishRound('bestworst',session);
  const d=ft053PreviewData();if(!d||!d.sameMembers)return;const s=d.s,finish=ft053PreviewFinish;state.project.tierContents[s.tierId]=[...d.after];s.appliedGroups=Number(s.groupsCompleted)||0;s.appliedAt=gameNow();s.lastAppliedOrder=[...d.after];s.updatedAt=gameNow();if(finish){const root=ft053Root();root.lastRun={tierId:s.tierId,tierName:s.tierName,groupsCompleted:s.groupsCompleted,finished:!!s.finished,endedAt:gameNow()};root.session=null;}
  await persistGameResult('ft053BestWorstPreviewDialog',finish ? null : ft053Show);
}
function ft053CancelSession(){const root=ft053Root(),s=root?.session;if(!s)return;const pending=Number(s.groupsCompleted)>Number(s.appliedGroups);if(pending&&!language.confirm('Cancelar Mejor / Peor?\n\nLos grupos todavía no aplicados se perderán. El progreso ya aplicado al tier se conserva.'))return;root.lastRun={tierId:s.tierId,tierName:s.tierName,groupsCompleted:s.groupsCompleted,finished:false,cancelled:true,endedAt:gameNow()};root.session=null;queueSave();ft053Render();ft053RefreshHubStatus();}

function ft053InjectUi(){
  if(document.querySelector('#ft053Panel'))return;const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;shell.insertAdjacentHTML('beforeend',`<section id="ft053Panel" class="ft053-panel" hidden>
    <div class="ft053-topbar"><div><span class="pg-phase-chip">Mejor / Peor</span><strong>Elegir los extremos de cada grupo</strong><span id="ft053Status" class="muted">Selecciona un tier para comenzar.</span></div><div class="ft053-actions"><button id="ft053Back" class="btn secondary" type="button">← Preference Games</button><button id="ft053Cancel" class="btn secondary" type="button" hidden>Cancelar sesión</button></div></div>
    <div class="ft053-note">Cada grupo muestra hasta <strong>5 personajes</strong>. Solo eliges quién es el <strong>MEJOR</strong> y quién es el <strong>PEOR</strong>; el orden intermedio se conserva. Después del primer grupo, esos dos extremos pasan como anclas junto con hasta 3 personajes nuevos. Las anclas permanecen hasta que otro personaje les quite el extremo. Teclado: <strong>A/D o ←/→</strong> seleccionan, <strong>W/↑</strong> marca MEJOR, <strong>S/↓</strong> marca PEOR y <strong>ENTER</strong> confirma.</div>
    <div id="ft053Setup" class="ft053-setup"><label>Tier a trabajar<select id="ft053TierSelect"></select></label><button id="ft053Start" class="btn" type="button">Comenzar Mejor / Peor</button></div>
    <div id="ft053Run" hidden><div id="ft053Progress" class="ft053-progress"></div><div id="ft053Stage"></div></div>
  </section>`);
  if(!document.querySelector('#ft053BestWorstPreviewDialog'))document.body.insertAdjacentHTML('beforeend',`<dialog id="ft053BestWorstPreviewDialog" class="modal ft053-preview-dialog"><form method="dialog">
    <div class="dialog-head-row"><div><h2>Vista previa de Mejor / Peor</h2><div id="ft053PreviewSubtitle" class="muted">—</div></div><button class="btn secondary" value="cancel">Cerrar</button></div>
    <div id="ft053PreviewStats" class="ft051-preview-stats"></div><div id="ft053PreviewWarning" class="notice" hidden></div>
    <div class="ft051-preview-tools"><span>La izquierda es el orden guardado; la derecha es lo que tus elecciones de extremos proponen.</span><label class="check"><input id="ft053PreviewOnlyChanges" type="checkbox"> Solo cambios</label></div>
    <div class="ft051-preview-columns ft053-shared-preview"><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>ORIGINAL / ACTUAL</strong><span>Orden guardado</span></div><div id="ft053PreviewOriginal" class="ft053-preview-list"></div></section><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>PROPUESTO</strong><span>Mejor / Peor</span></div><div id="ft053PreviewProposed" class="ft053-preview-list"></div></section></div>
    <div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir jugando sin aplicar</button><div class="ft053-preview-actions"><button id="ft053PreviewApply" type="button" class="btn">Aplicar y seguir jugando</button><button id="ft053PreviewFinish" type="button" class="btn">Aplicar y finalizar sesión</button></div></div>
  </form></dialog>`);
}
function ft053FillTierSelect(){fillOrderingTierSelect('#ft053TierSelect');}
function ft053Card(id,i,c){const best=String(c.bestId)===String(id),worst=String(c.worstId)===String(id),focused=String(c.focusId)===String(id),anchor=c.anchors.includes(String(id)),fresh=c.newIds.includes(String(id));return `<button type="button" class="ft053-card ${best?'best':''} ${worst?'worst':''} ${focused?'focused':''}" data-ft053-card="${ft030Esc(id)}" title="A/D o ←/→ seleccionan · W/↑ marca MEJOR · S/↓ marca PEOR"><span class="ft053-card-pos">#${i+1}</span>${anchor?'<span class="ft053-card-anchor">ANCLA</span>':fresh?'<span class="ft053-card-anchor new">NUEVO</span>':''}<img src="${ft030Esc(gameMedia(id))}" alt=""><span class="ft053-card-choice">${best?'<span class="best">MEJOR</span>':''}${worst?'<span class="worst">PEOR</span>':''}</span><span class="ft053-card-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span></button>`;}
function ft053RenderStage(s){
  const stage=document.querySelector('#ft053Stage');if(!stage)return;if(s.finished){stage.innerHTML=`<div class="ft053-finished"><h2>Tier recorrido ✓</h2><p>Mejor / Peor llegó al final de <strong>${ft030Esc(s.tierName)}</strong>. Revisa la propuesta y finaliza la sesión cuando quieras aplicarla.</p><div class="ft053-footer-actions" style="justify-content:center"><button class="btn secondary" type="button" data-ft053-action="preview">Ver vista previa</button><button class="btn" type="button" data-ft053-action="finish">Vista previa y finalizar</button></div></div>`;return;}
  const c=s.current;if(!c){stage.innerHTML='<div class="ft051-empty-stage"><div><strong>Preparando siguiente grupo…</strong><span>Un momento.</span></div></div>';return;}if(!c.focusId||!c.initialOrder.includes(String(c.focusId)))c.focusId=c.initialOrder[0]||null;const focus=c.focusId;
  stage.innerHTML=`<div class="ft053-group-shell"><div class="ft053-group-head"><strong>Elige los dos extremos</strong><span>MEJOR y PEOR pueden cambiarse hasta confirmar</span></div><div class="ft053-group-scroll"><div class="ft053-group-cards">${c.initialOrder.map((id,i)=>ft053Card(id,i,c)).join('')}</div></div></div>
    <div class="ft053-pick-row"><div class="ft053-current"><strong>${focus?ft030Esc(gameName(focus)):'Selecciona una tarjeta'}</strong><span>A/D o ←/→ seleccionan · W/↑ = MEJOR · S/↓ = PEOR · ENTER = confirmar.</span><div class="ft053-summary"><span class="ft053-summary-chip best">MEJOR: ${c.bestId?ft030Esc(gameName(c.bestId)):'—'}</span><span class="ft053-summary-chip worst">PEOR: ${c.worstId?ft030Esc(gameName(c.worstId)):'—'}</span></div></div><div class="ft053-pick-buttons"><button class="btn secondary" type="button" data-ft053-mark="best" ${focus?'':'disabled'}>↑ Marcar MEJOR</button><button class="btn secondary" type="button" data-ft053-mark="worst" ${focus?'':'disabled'}>↓ Marcar PEOR</button><button class="btn secondary" type="button" data-ft053-action="reset">Restablecer grupo</button><button class="btn" type="button" data-ft053-action="confirm" ${c.bestId&&c.worstId?'':'disabled'}>Confirmar extremos</button></div></div>
    <div class="ft053-footer"><div class="muted">${c.anchors.length?`${c.anchors.length} anclas + ${c.newIds.length} nuevos`:`Primer grupo · ${c.newIds.length} personajes`} · ${Math.min(s.seenCount,s.baseOrder.length)}/${s.baseOrder.length} personajes introducidos</div><div class="ft053-footer-actions"><button class="btn secondary" type="button" data-ft053-action="preview" ${Number(s.groupsCompleted)>Number(s.appliedGroups)?'':'disabled'}>Ver vista previa</button></div></div>`;
}
function ft053Render(){const panel=document.querySelector('#ft053Panel');if(!panel||!ft053Open)return;ft053FillTierSelect();const s=ft053Session(),setup=document.querySelector('#ft053Setup'),run=document.querySelector('#ft053Run'),cancel=document.querySelector('#ft053Cancel'),status=document.querySelector('#ft053Status');if(setup)setup.hidden=!!s;if(run)run.hidden=!s;if(cancel)cancel.hidden=!s;if(!s){if(status)status.textContent=ft053Root()?.lastRun?.tierName?`Última sesión: ${ft053Root().lastRun.tierName}`:'Selecciona un tier para comenzar.';return;}if(status)status.textContent=`${s.tierName} · ${Number(s.groupsCompleted)||0} grupos confirmados`;const p=document.querySelector('#ft053Progress');if(p)p.innerHTML=`<div><strong>${s.finished?'Sesión completada':`Grupo ${Number(s.groupsCompleted)+1}`}</strong><span>${s.finished?'No quedan personajes nuevos.':`${Math.min(s.seenCount,s.baseOrder.length)} de ${s.baseOrder.length} personajes ya entraron en el recorrido.`}</span></div><span>${Math.max(0,(Number(s.groupsCompleted)||0)-(Number(s.appliedGroups)||0))} grupos nuevos por aplicar</span>`;ft053RenderStage(s);}
function ft053Hide(){ft053Open=false;const p=document.querySelector('#ft053Panel');if(p)p.hidden=true;}
function ft053Show(){ft049aHideAllPreferenceViews?.();try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}ft053Open=true;const p=document.querySelector('#ft053Panel');if(p)p.hidden=false;ft053Render();}

function ft053Keyboard(e){
  if(!ft053Open||document.querySelector('#ft053BestWorstPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft053Session();if(!s?.current)return;const k=String(e.key||'').toLowerCase();
  if(k==='arrowleft'||k==='a'){e.preventDefault();e.stopPropagation();ft053FocusRelative(-1);}else if(k==='arrowright'||k==='d'){e.preventDefault();e.stopPropagation();ft053FocusRelative(1);}else if(k==='arrowup'||k==='w'){e.preventDefault();e.stopPropagation();ft053Mark('best');}else if(k==='arrowdown'||k==='s'){e.preventDefault();e.stopPropagation();ft053Mark('worst');}else if(k==='enter'){e.preventDefault();e.stopImmediatePropagation();ft053ConfirmGroup();}
}
function ft053PatchHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;const cards=[...hub.querySelectorAll('.ft049a-game-card')],card=cards.find(x=>language.source(x.querySelector('h2'))==='Mejor / Peor');if(card){card.classList.remove('soon');card.classList.add('primary');const tag=card.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.3 r1';const p=card.querySelector('p');if(p)p.textContent='Elige únicamente el mejor y el peor de grupos de hasta 5. Después del primer grupo, ambos pasan como anclas junto con hasta 3 personajes nuevos.';let st=card.querySelector('.ft049a-game-status');if(!st){st=document.createElement('div');st.id='ft053HubStatus';st.className='ft049a-game-status';card.querySelector('.ft049a-game-actions')?.before(st);}else st.id='ft053HubStatus';const actions=card.querySelector('.ft049a-game-actions');if(actions)actions.innerHTML='<button class="btn" type="button" data-ft053-open="best-worst">Abrir Mejor / Peor</button>';}
  const mesa=cards.find(x=>language.source(x.querySelector('h2'))==='Mesa');if(mesa){const tag=mesa.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.2';}const pivot=cards.find(x=>language.source(x.querySelector('h2'))==='Pivot Rush');if(pivot){const tag=pivot.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.1';}
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.3 r1 · Mejor / Peor';const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Preference Games ya incluye A/B, Torre, Pivot Rush, Mesa y Mejor / Peor. Cada herramienta obtiene información del ranking de una forma distinta antes del futuro Mix.';const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.3 añade <strong>Mejor / Peor</strong> y pule Mesa/Pivot Rush. La siguiente versión prevista es <strong>Merge Battle</strong>. <strong>v0.6.0</strong> sigue reservado para Mix.';ft053RefreshHubStatus();
}
function ft053RefreshHubStatus(){const s=ft053Session(),el=document.querySelector('#ft053HubStatus');if(!el)return;if(s)el.textContent=`Sesión activa · ${s.tierName} · ${Number(s.groupsCompleted)||0} grupos`;else{const last=ft053Root()?.lastRun;el.textContent=last?.tierName?`Última sesión: ${last.tierName}`:'Sin sesión activa.';}}
function ft053InstallNavigation(){
  if(typeof ft049aHideAllPreferenceViews==='function'&&!ft049aHideAllPreferenceViews.ft053Wrapped){const base=ft049aHideAllPreferenceViews;const wrapped=function(){const r=base.apply(this,arguments);ft053Hide();return r;};wrapped.ft053Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
  if(typeof ft049aRefreshHub==='function'&&!ft049aRefreshHub.ft053Wrapped){const base=ft049aRefreshHub;const wrapped=function(){const r=base.apply(this,arguments);ft053RefreshHubStatus();return r;};wrapped.ft053Wrapped=true;ft049aRefreshHub=wrapped;}
  const workspace=document.querySelector('#preferenceWorkspace');if(workspace&&!workspace.dataset.ft053Bound){workspace.dataset.ft053Bound='1';workspace.addEventListener('click',e=>{const open=e.target.closest('[data-ft053-open="best-worst"]');if(open){e.preventDefault();ft053Show();return;}const card=e.target.closest('[data-ft053-card]');if(card){e.preventDefault();ft053SetFocus(card.dataset.ft053Card);return;}const mark=e.target.closest('[data-ft053-mark]');if(mark){e.preventDefault();ft053Mark(mark.dataset.ft053Mark);return;}const act=e.target.closest('[data-ft053-action]');if(act){e.preventDefault();const a=act.dataset.ft053Action;if(a==='reset')ft053ResetGroup();else if(a==='confirm')ft053ConfirmGroup();else if(a==='preview')ft053OpenPreview();else if(a==='finish')ft053OpenPreview({finish:true});}});}
  document.querySelector('#ft053Back')?.addEventListener('click',()=>{ft053Hide();ft049aShowHub?.();});document.querySelector('#ft053Start')?.addEventListener('click',()=>{const id=document.querySelector('#ft053TierSelect')?.value;if(id&&ft053NewSession(id))ft053Render();});document.querySelector('#ft053Cancel')?.addEventListener('click',ft053CancelSession);document.querySelector('#ft053PreviewOnlyChanges')?.addEventListener('change',e=>{ft053PreviewOnlyChanges=!!e.target.checked;ft053RenderPreview();});document.querySelector('#ft053PreviewApply')?.addEventListener('click',()=>{ft053PreviewFinish=false;ft053CommitPreview();});document.querySelector('#ft053PreviewFinish')?.addEventListener('click',()=>{ft053PreviewFinish=true;ft053CommitPreview();});
}

function ft053SetBrand(){const sub=document.querySelector('.brand-sub'),label='v0.5.3 r1 · local';if(sub&&sub.textContent!==label)sub.textContent=label;}
function ft053InstallVersion(){
  try{if(typeof ft052BrandObserver!=='undefined'&&ft052BrandObserver){ft052BrandObserver.disconnect();ft052BrandObserver=null;}}catch(_){}ft053SetBrand();const sub=document.querySelector('.brand-sub');if(sub&&!ft053BrandObserver){ft053BrandObserver=new MutationObserver(()=>ft053SetBrand());ft053BrandObserver.observe(sub,{childList:true,characterData:true,subtree:true});}queueSave();
}
function ft053ResumeAfterReload(){let resume=false,applied=false;try{resume=sessionStorage.getItem('ft053Resume')==='1';applied=sessionStorage.getItem('ft053AppliedToast')==='1';sessionStorage.removeItem('ft053Resume');sessionStorage.removeItem('ft053AppliedToast');}catch(_){}if(resume&&ft053Session())setTimeout(()=>{try{ft030SwitchMode?.('preference');ft053Show();}catch(_){}if(applied)ft030Toast('Progreso de Mejor / Peor aplicado al tier.');},160);else if(applied)setTimeout(()=>ft030Toast('Progreso de Mejor / Peor aplicado al tier.'),160);}

function ft053Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')||!document.querySelector('#ft049aPreferenceHub')||typeof ft052RenderMesa!=='function'||typeof ft051RenderPreview!=='function'){
    if(attempt<260)setTimeout(()=>ft053Init(attempt+1),75);return;
  }
  ft053InjectStyle();ft053InjectUi();ft053PatchMesaKeyboard();ft053PatchMesaPreviewActions();ft053PatchPivotPreviewActions();ft053InstallPreviewPerformance();ft053PatchHub();ft053InstallNavigation();ft053InstallVersion();ft053FillTierSelect();window.addEventListener('keydown',ft053Keyboard,true);ft053ResumeAfterReload();console.info('[Furry Tier Maker v0.5.3 r1] Mejor / Peor active:',FT053_ENGINE);
}
ft053Init();


// Furry Tier Maker v0.5.4 — Pulido Final + Mesa undo + clearer Mejor/Peor preview.
// Pulido Final performs one stable merge pass over two already-ordered lanes.
// The current tier is split by alternating positions (1,3,5... vs 2,4,6...),
// preserving the internal order of each lane. The user only decides which
// current head should come first; that lane advances until the full list is rebuilt.

const FT054_VERSION='0.5.4';
const FT054_ENGINE='merge-battle-alternating-v1';
const FT054_SCHEMA=1;

let ft054Open=false;
let ft054BrandObserver=null;
let ft054PreviewOnlyChanges=false;


function ft054Root(){
  return orderingRoot('mergeBattle',FT054_SCHEMA);
}
function ft054Session(){return ft054Root()?.session||null;}

function ft054InjectStyle(){
  if(document.querySelector('#ft054Style'))return;
  const style=document.createElement('style');style.id='ft054Style';style.textContent=`
    #ft054MergePreviewDialog::backdrop{background:rgba(0,0,0,.72)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    body.ft054-preview-open .topbar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    .ft054-panel{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}
    .ft054-panel[hidden]{display:none!important}.ft054-topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.ft054-topbar>div:first-child{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.ft054-actions{display:flex;gap:7px;flex-wrap:wrap}
    .ft054-note{padding:10px 12px;border:1px solid #49412f;border-radius:10px;background:#1d1a12;color:#d3ccb9;font-size:10px;line-height:1.55}.ft054-note strong{color:#fff}
    .ft054-setup{display:grid;grid-template-columns:minmax(240px,1fr) auto;gap:12px;align-items:end;padding:16px;border:1px solid #303641;border-radius:14px;background:#0f1217}.ft054-setup label{display:grid;gap:6px;font-size:11px;color:var(--muted)}.ft054-setup select{width:100%;padding:10px 11px;border:1px solid #383f4a;border-radius:10px;background:#0b0e13;color:var(--text)}
    .ft054-progress{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:9px 12px;border:1px solid #303641;border-radius:11px;background:#11151b}.ft054-progress>div{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.ft054-progress strong{font-size:12px}.ft054-progress span{color:var(--muted);font-size:10px}
    .ft054-arena{max-width:1000px;width:100%;margin:18px auto 0;display:grid;grid-template-columns:1fr auto 1fr;gap:18px;align-items:stretch}.ft054-vs{align-self:center;display:grid;place-items:center;width:52px;height:52px;border:1px solid #4b435d;border-radius:999px;background:#161220;color:#bdaaf8;font-size:12px;font-weight:950}
    .ft054-lane{min-width:0;border:1px solid #303641;border-radius:17px;background:linear-gradient(180deg,#11151b,#0b0e13);padding:13px;display:grid;gap:10px}.ft054-lane-head{display:flex;justify-content:space-between;align-items:center;gap:10px}.ft054-lane-head strong{font-size:12px}.ft054-lane-head span{font-size:9px;color:var(--muted)}
    .ft054-candidate{position:relative;display:grid;grid-template-columns:170px minmax(0,1fr);gap:14px;align-items:center;padding:0;border:1px solid #3a414d;border-radius:14px;background:#11151b;color:var(--text);text-align:left;overflow:hidden;cursor:pointer;transition:.12s ease}.ft054-candidate:hover,.ft054-candidate:focus-visible{border-color:#9d84ef;box-shadow:0 0 0 2px rgba(157,132,239,.14);outline:none}.ft054-candidate img{width:170px;height:170px;display:block;object-fit:cover;background:#07090d}.ft054-candidate-meta{min-width:0;padding-right:12px}.ft054-candidate-meta strong{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft054-candidate-meta small{display:block;margin-top:4px;color:var(--muted);font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft054-candidate-key{display:inline-flex;margin-top:12px;padding:5px 8px;border:1px solid #4a4358;border-radius:999px;background:#171321;color:#c9bafb;font-size:9px;font-weight:900}
    .ft054-queue{display:flex;gap:6px;min-height:42px;overflow:hidden}.ft054-queue-item{display:grid;grid-template-columns:34px minmax(0,1fr);gap:6px;align-items:center;min-width:0;flex:1;padding:4px 6px;border:1px solid #2d333d;border-radius:8px;background:#0d1015;opacity:.78}.ft054-queue-item img{width:34px;height:34px;object-fit:cover;border-radius:6px}.ft054-queue-item span{min-width:0;font-size:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft054-queue-empty{color:var(--muted);font-size:9px;align-self:center}
    .ft054-controls{max-width:1000px;width:100%;margin:12px auto 0;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap;padding:12px;border:1px solid #303641;border-radius:13px;background:#0f1217}.ft054-help{color:var(--muted);font-size:10px;line-height:1.5}.ft054-control-actions{display:flex;gap:7px;flex-wrap:wrap}.ft054-built{max-width:1000px;width:100%;margin:10px auto 0;padding:10px 12px;border:1px solid #2e3540;border-radius:12px;background:#0d1015}.ft054-built-head{display:flex;justify-content:space-between;gap:10px;margin-bottom:7px;font-size:9px;color:var(--muted)}.ft054-built-list{display:flex;gap:6px;overflow-x:auto;padding-bottom:3px}.ft054-built-chip{display:grid;grid-template-columns:28px max-content;gap:5px;align-items:center;padding:4px 6px;border:1px solid #343b46;border-radius:8px;background:#11151b;font-size:8px}.ft054-built-chip img{width:28px;height:28px;object-fit:cover;border-radius:5px}
    .ft054-finished{max-width:820px;margin:40px auto;padding:30px;border:1px solid #4a425c;border-radius:18px;background:#12101b;text-align:center}.ft054-finished h2{margin:0 0 8px;font-size:26px}.ft054-finished p{color:var(--muted);line-height:1.55}.ft054-finished-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px}
    .ft054-preview-dialog{width:min(1580px,96vw);max-width:none;padding:0}.ft054-preview-dialog>form{padding:18px}.ft054-preview-list{display:grid;gap:4px;padding:7px}.ft054-preview-actions{display:flex;gap:7px;align-items:center;justify-content:flex-end;flex-wrap:wrap}.ft054-info{padding:9px 11px;border:1px solid #34445d;border-radius:9px;background:#111823;color:#bac8dc;font-size:10px;line-height:1.5}
    .ft054-mesa-undo{white-space:nowrap}
    @media(max-width:900px){.ft054-panel{padding:12px}.ft054-setup{grid-template-columns:1fr}.ft054-arena{grid-template-columns:1fr}.ft054-vs{justify-self:center}.ft054-candidate{grid-template-columns:120px minmax(0,1fr)}.ft054-candidate img{width:120px;height:120px}}
  `;document.head.append(style);
}

// ---------------------------------------------------------------------------
// Mesa: true undo for the last CONFIRMED table that has not been applied yet.
// ---------------------------------------------------------------------------
function ft054MesaCanUndo(){
  const s=typeof ft052Session==='function'?ft052Session():null;
  return !!(s&&Array.isArray(s.ft054UndoStack)&&s.ft054UndoStack.length&&Number(s.tablesCompleted)>Number(s.appliedTables));
}
function ft054PatchMesaUndo(){
  if(typeof ft052ConfirmTable==='function'&&!ft052ConfirmTable.ft054Wrapped){
    const base=ft052ConfirmTable;
    const wrapped=function(){
      const s=typeof ft052Session==='function'?ft052Session():null,c=s?.current;
      const valid=!!(c&&Array.isArray(c.ids)&&Array.isArray(c.order)&&c.order.length===c.ids.length&&c.order.every(id=>new Set(c.ids.map(String)).has(String(id))));
      if(s&&c&&valid){
        s.ft054UndoStack=Array.isArray(s.ft054UndoStack)?s.ft054UndoStack:[];
        s.ft054UndoStack.push({
          current:JSON.parse(JSON.stringify(c)),
          seenCount:Number(s.seenCount)||0,
          tablesCompleted:Number(s.tablesCompleted)||0,
          relationsLength:Array.isArray(s.relations)?s.relations.length:0,
          finished:!!s.finished,
          finishedAt:s.finishedAt||null
        });
      }
      const r=base.apply(this,arguments);ft054RefreshMesaUndoButton();return r;
    };
    wrapped.ft054Wrapped=true;ft052ConfirmTable=wrapped;
  }
  if(typeof ft052RenderMesaStage==='function'&&!ft052RenderMesaStage.ft054Wrapped){
    const base=ft052RenderMesaStage;
    const wrapped=function(){const r=base.apply(this,arguments);ft054RefreshMesaUndoButton();return r;};wrapped.ft054Wrapped=true;ft052RenderMesaStage=wrapped;
  }
  const workspace=document.querySelector('#preferenceWorkspace');
  if(workspace&&!workspace.dataset.ft054MesaUndoBound){workspace.dataset.ft054MesaUndoBound='1';workspace.addEventListener('click',e=>{const b=e.target.closest('[data-ft054-mesa-undo]');if(!b)return;e.preventDefault();ft054UndoMesaTable();});}
  window.addEventListener('keydown',e=>{
    if(!ft052MesaOpen||document.querySelector('#ft052MesaPreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.metaKey)return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    const k=String(e.key||'').toLowerCase();
    if((e.ctrlKey&&k==='z')||(!e.ctrlKey&&(k==='backspace'||k==='z'))){if(!ft054MesaCanUndo())return;e.preventDefault();e.stopImmediatePropagation();ft054UndoMesaTable();}
  },true);
  ft054RefreshMesaUndoButton();
}
function ft054RefreshMesaUndoButton(){
  const panel=document.querySelector('#ft052MesaPanel');if(!panel)return;
  let b=panel.querySelector('#ft054MesaUndo');
  const target=panel.querySelector('.ft052-table-buttons')||panel.querySelector('.ft052-table-footer-actions')||panel.querySelector('.ft052-mesa-finished .ft052-table-footer-actions');
  if(!target){b?.remove();return;}
  if(!b){b=document.createElement('button');b.id='ft054MesaUndo';b.type='button';b.className='btn secondary ft054-mesa-undo';b.dataset.ft054MesaUndo='1';b.textContent='↶ Mesa anterior';target.prepend(b);}else if(b.parentElement!==target)target.prepend(b);
  b.disabled=!ft054MesaCanUndo();b.title=ft054MesaCanUndo()?'Deshace la última mesa confirmada todavía no aplicada (Z, Backspace o Ctrl+Z).':'No hay una mesa confirmada pendiente que se pueda deshacer.';
}
function ft054UndoMesaTable(){
  const s=typeof ft052Session==='function'?ft052Session():null;if(!s)return;
  if(Number(s.tablesCompleted)<=Number(s.appliedTables)){ft030Toast('La última mesa ya fue aplicada al tier y no se puede deshacer desde la sesión.');return;}
  const stack=Array.isArray(s.ft054UndoStack)?s.ft054UndoStack:[],snap=stack.pop();if(!snap){ft030Toast('No hay una mesa anterior disponible para regresar.');return;}
  const c=snap.current;
  if(c?.ids?.length&&c?.initialOrder?.length&&typeof ft052ReplaceRelative==='function')s.provisionalOrder=ft052ReplaceRelative(s.provisionalOrder,c.ids,c.initialOrder);
  s.current=JSON.parse(JSON.stringify(c));s.seenCount=snap.seenCount;s.tablesCompleted=snap.tablesCompleted;s.finished=snap.finished;s.finishedAt=snap.finishedAt;s.updatedAt=gameNow();
  if(Array.isArray(s.relations))s.relations.length=Math.min(s.relations.length,snap.relationsLength);
  queueSave();ft052RenderMesa?.();ft054RefreshMesaUndoButton();ft030Toast('Volviste a la mesa anterior. Puedes reordenarla y confirmarla otra vez.');
}

// ---------------------------------------------------------------------------
// Mejor / Peor: make the preview explain exactly what is and is not known.
// ---------------------------------------------------------------------------
function ft054PatchBestWorstExplanation(){
  const d=document.querySelector('#ft053BestWorstPreviewDialog');if(!d)return;
  if(!d.querySelector('#ft054BestWorstInfo')){
    const tools=d.querySelector('.ft051-preview-tools');if(tools){const info=document.createElement('div');info.id='ft054BestWorstInfo';info.className='ft054-info';info.innerHTML='<strong>Cómo leer esta propuesta:</strong> Mejor / Peor solo decide directamente los dos extremos de cada grupo. Los personajes intermedios conservan principalmente su orden previo. Por eso un movimiento grande puede venir de una cadena de “MEJOR/PEOR”, no de haber comparado ese personaje contra todos los puestos.';tools.insertAdjacentElement('afterend',info);}
  }
}

// ---------------------------------------------------------------------------
// Pulido Final engine.
// ---------------------------------------------------------------------------
function ft054SplitAlternating(ids){const a=[],b=[];(ids||[]).forEach((id,i)=>(i%2===0?a:b).push(String(id)));return [a,b];}
function ft054NewSession(tierId){
  const tier=gameTier(tierId),ids=(state?.project?.tierContents?.[tierId]||[]).map(String);
  if(!tier){ft030Toast('No pude encontrar ese tier.');return null;}if(ids.length<2){ft030Toast('Ese tier necesita al menos 2 personajes para usar Pulido Final.');return null;}
  const [leftIds,rightIds]=ft054SplitAlternating(ids);
  const s={schemaVersion:FT054_SCHEMA,engine:FT054_ENGINE,active:true,tierId:String(tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],leftIds,rightIds,leftIndex:0,rightIndex:0,merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null};
  ft054Root().session=s;ft054Root().lastRun=null;queueSave();return s;
}
function ft054Candidate(side,s=ft054Session()){if(!s)return null;return side==='left'?s.leftIds[s.leftIndex]||null:s.rightIds[s.rightIndex]||null;}
function ft054Remaining(s=ft054Session()){if(!s)return 0;return Math.max(0,s.leftIds.length-s.leftIndex)+Math.max(0,s.rightIds.length-s.rightIndex);}
function ft054ProposedOrder(s=ft054Session()){
  if(!s)return [];
  const out=[...(s.merged||[])];
  if(s.finished){out.push(...s.leftIds.slice(s.leftIndex),...s.rightIds.slice(s.rightIndex));return out;}
  // During play the unresolved tail remains in its original relative order for display only.
  const unresolved=new Set([...s.leftIds.slice(s.leftIndex),...s.rightIds.slice(s.rightIndex)]);
  out.push(...s.baseOrder.filter(id=>unresolved.has(String(id))));return out;
}
function ft054Choose(side){
  const s=ft054Session();if(!s||s.finished)return;side=side==='right'?'right':'left';const id=ft054Candidate(side,s);if(!id)return;
  const decision={side,id:String(id),leftIndexBefore:s.leftIndex,rightIndexBefore:s.rightIndex,at:gameNow()};
  s.merged.push(String(id));if(side==='left')s.leftIndex++;else s.rightIndex++;s.decisions.push(decision);s.comparisonsCompleted=s.decisions.length;s.updatedAt=gameNow();
  if(s.leftIndex>=s.leftIds.length||s.rightIndex>=s.rightIds.length){s.finished=true;s.finishedAt=gameNow();}
  queueSave();ft054Render();
}
function ft054UndoDecision(){
  const s=ft054Session();if(!s?.decisions?.length){ft030Toast('Todavía no hay un duelo para deshacer.');return;}
  const d=s.decisions.pop();s.leftIndex=d.leftIndexBefore;s.rightIndex=d.rightIndexBefore;s.merged.pop();s.comparisonsCompleted=s.decisions.length;s.finished=false;s.finishedAt=null;s.updatedAt=gameNow();queueSave();ft054Render();
}
function ft054CancelSession(){
  const root=ft054Root(),s=root?.session;if(!s)return;if(s.decisions?.length&&!language.confirm('Cancelar Pulido Final?\n\nLas decisiones de esta sesión se perderán. La Tier List real no ha sido modificada.'))return;
  root.lastRun={tierId:s.tierId,tierName:s.tierName,comparisons:s.decisions?.length||0,finished:false,cancelled:true,endedAt:gameNow()};root.session=null;queueSave();ft054Render();ft054RefreshHubStatus();
}

function ft054PreviewData(){
  return orderingPreview(ft054Session(),true);
}
function ft054PreviewMove(id,d){const a=d.beforeRank.get(String(id))||0,b=d.afterRank.get(String(id))||0,x=a-b;if(!x)return {cls:'same',text:'sin cambio'};return x>0?{cls:'up',text:`↑ ${x}`}:{cls:'down',text:`↓ ${Math.abs(x)}`};}
function ft054PreviewRow(id,rank,d){const move=ft054PreviewMove(id,d),changed=move.cls!=='same';return `<div class="ft051-preview-row ft054-preview-row ${changed?'changed':''}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small></span><span class="ft051-preview-move ${move.cls}">${move.text}</span></div>`;}
function ft054RenderPreview(){
  const d=ft054PreviewData();if(!d)return;const {s,before,after,changedIds,maxMove,sameMembers,sourceUnchanged}=d;
  const sub=document.querySelector('#ft054PreviewSubtitle');if(sub)sub.textContent=`${s.tierName} · ${s.decisions.length} comparaciones · reconstrucción completa`;
  const stats=document.querySelector('#ft054PreviewStats');if(stats)stats.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes del tier</span></div><div class="ft051-preview-stat"><strong>${changedIds.length}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${s.decisions.length}</strong><span>duelos realizados</span></div>`;
  const warn=document.querySelector('#ft054PreviewWarning');if(warn){const ok=sameMembers&&sourceUnchanged;warn.hidden=ok;warn.textContent=ok?'':'No se puede aplicar: la Tier List cambió desde que comenzó Pulido Final. Cancela esta sesión y empieza otra para no mezclar un orden antiguo con uno nuevo.';}
  const aIds=ft054PreviewOnlyChanges?before.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):before,bIds=ft054PreviewOnlyChanges?after.filter(id=>d.beforeRank.get(id)!==d.afterRank.get(id)):after;
  const a=document.querySelector('#ft054PreviewOriginal'),b=document.querySelector('#ft054PreviewProposed');if(a)a.innerHTML=aIds.length?aIds.map(id=>ft054PreviewRow(id,d.beforeRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';if(b)b.innerHTML=bIds.length?bIds.map(id=>ft054PreviewRow(id,d.afterRank.get(id),d)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const check=document.querySelector('#ft054PreviewOnlyChanges');if(check)check.checked=ft054PreviewOnlyChanges;const apply=document.querySelector('#ft054PreviewApply');if(apply)apply.disabled=!(sameMembers&&sourceUnchanged&&s.finished);
  const cols=document.querySelector('#ft054MergePreviewDialog .ft051-preview-columns');if(cols)cols.classList.add('ft053-shared-preview');
}
function ft054OpenPreview(){const s=ft054Session();if(!s)return;if(!s.finished){ft030Toast('Termina primero el Pulido Final para construir un orden completo.');return;}ft054PreviewOnlyChanges=false;ft054RenderPreview();const d=document.querySelector('#ft054MergePreviewDialog');if(d&&!d.open)d.showModal();}
async function ft054CommitPreview(){
  const session=ft054Session();
  if(session?.mixScope)return ft057FinishRound('polish',session);
  const d=ft054PreviewData();if(!d||!d.s.finished||!d.sameMembers||!d.sourceUnchanged)return;const s=d.s;state.project.tierContents[s.tierId]=[...d.after];const root=ft054Root();root.lastRun={tierId:s.tierId,tierName:s.tierName,comparisons:s.decisions.length,changed:d.changedIds.length,finished:true,endedAt:gameNow()};root.session=null;
  await persistGameResult('ft054MergePreviewDialog',null);
}

function ft054QueueHtml(ids,start){const q=(ids||[]).slice(start+1,start+4);return q.length?q.map(id=>`<div class="ft054-queue-item"><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span>${ft030Esc(gameName(id))}</span></div>`).join(''):'<span class="ft054-queue-empty">No quedan más detrás.</span>';}
function ft054CandidateHtml(side,id,s){const label=side==='left'?'A':'B',index=side==='left'?s.leftIndex:s.rightIndex,total=side==='left'?s.leftIds.length:s.rightIds.length;if(!id)return `<section class="ft054-lane"><div class="ft054-lane-head"><strong>BLOQUE ${label}</strong><span>agotado</span></div><div class="ft044-vault-empty">Este bloque ya no tiene candidatos.</div></section>`;return `<section class="ft054-lane"><div class="ft054-lane-head"><strong>BLOQUE ${label}</strong><span>${index+1} / ${total}</span></div><button type="button" class="ft054-candidate" data-ft054-choose="${side}"><img src="${ft030Esc(gameMedia(id))}" alt="" decoding="async"><div class="ft054-candidate-meta"><strong>${ft030Esc(gameName(id))}</strong><small>${ft030Esc(gameFranchise(id))}</small><span class="ft054-candidate-key">${side==='left'?'A / ←':'D / →'} · va primero</span></div></button><div class="ft054-queue">${ft054QueueHtml(side==='left'?s.leftIds:s.rightIds,index)}</div></section>`;}
function ft054BuiltHtml(s){const ids=(s.merged||[]).slice(-10);return `<div class="ft054-built"><div class="ft054-built-head"><span>Últimos colocados en el resultado</span><span>${s.merged.length} decididos · ${ft054Remaining(s)} aún sin resolver</span></div><div class="ft054-built-list">${ids.length?ids.map(id=>`<div class="ft054-built-chip"><img src="${ft030Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><span>${ft030Esc(gameName(id))}</span></div>`).join(''):'<span class="ft054-queue-empty">Todavía no elegiste ningún ganador.</span>'}</div></div>`;}
function ft054RenderStage(s){
  const stage=document.querySelector('#ft054Stage');if(!stage)return;
  if(s.finished){const auto=ft054Remaining(s);stage.innerHTML=`<div class="ft054-finished"><h2>Fusión completada ✓</h2><p>Ya reconstruiste <strong>${ft030Esc(s.tierName)}</strong> usando ${s.decisions.length} comparaciones directas. ${auto?`Los ${auto} personajes restantes del bloque no agotado entran automáticamente porque ya conservan su orden interno.`:''}</p><div class="ft054-finished-actions"><button class="btn secondary" type="button" data-ft054-action="undo">↶ Deshacer último duelo</button><button class="btn" type="button" data-ft054-action="preview">Ver resultado y aplicar</button></div></div>`;return;}
  const a=ft054Candidate('left',s),b=ft054Candidate('right',s);
  stage.innerHTML=`<div class="ft054-arena">${ft054CandidateHtml('left',a,s)}<div class="ft054-vs">VS</div>${ft054CandidateHtml('right',b,s)}</div><div class="ft054-controls"><div class="ft054-help"><strong>¿Quién debe ir más arriba?</strong><br>A / ← elige BLOQUE A · D / → elige BLOQUE B · Z / Backspace deshace.</div><div class="ft054-control-actions"><button class="btn secondary" type="button" data-ft054-action="undo" ${s.decisions.length?'':'disabled'}>↶ Deshacer duelo</button></div></div>${ft054BuiltHtml(s)}`;
}
function ft054FillTierSelect(){fillOrderingTierSelect('#ft054TierSelect');}
function ft054Render(){
  const panel=document.querySelector('#ft054Panel');if(!panel||!ft054Open)return;ft054FillTierSelect();const s=ft054Session(),setup=document.querySelector('#ft054Setup'),run=document.querySelector('#ft054Run'),cancel=document.querySelector('#ft054Cancel'),status=document.querySelector('#ft054Status');if(setup)setup.hidden=!!s;if(run)run.hidden=!s;if(cancel)cancel.hidden=!s;
  if(!s){if(status)status.textContent=ft054Root()?.lastRun?.tierName?`Última sesión: ${ft054Root().lastRun.tierName}`:'Selecciona un tier para comenzar.';return;}
  if(status)status.textContent=`${s.tierName} · ${s.decisions.length} duelos`;const p=document.querySelector('#ft054Progress');if(p)p.innerHTML=`<div><strong>${s.finished?'Fusión completada':`Duelo ${s.decisions.length+1}`}</strong><span>${s.finished?`${s.baseOrder.length} personajes listos para previsualizar.`:`${s.merged.length} posiciones ya decididas de ${s.baseOrder.length}.`}</span></div><span>Máximo teórico: ${Math.max(1,s.baseOrder.length-1)} comparaciones</span>`;ft054RenderStage(s);
}
function ft054Hide(){ft054Open=false;const p=document.querySelector('#ft054Panel');if(p)p.hidden=true;}
function ft054Show(){ft049aHideAllPreferenceViews?.();try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}ft054Open=true;const p=document.querySelector('#ft054Panel');if(p)p.hidden=false;ft054Render();}

function ft054InjectUi(){
  if(document.querySelector('#ft054Panel'))return;const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('beforeend',`<section id="ft054Panel" class="ft054-panel" hidden>
    <div class="ft054-topbar"><div><span class="pg-phase-chip">Pulido Final</span><strong>Fusionar dos órdenes sin empezar de cero</strong><span id="ft054Status" class="muted">Selecciona un tier para comenzar.</span></div><div class="ft054-actions"><button id="ft054Back" class="btn secondary" type="button">← Preference Games</button><button id="ft054Cancel" class="btn secondary" type="button" hidden>Cancelar sesión</button></div></div>
    <div class="ft054-note"><strong>Cómo funciona:</strong> el orden actual se reparte en dos carriles manteniendo el orden interno de cada uno: BLOQUE A recibe los puestos 1, 3, 5… y BLOQUE B los 2, 4, 6…. Solo comparas la primera carta disponible de cada carril y eliges cuál debe aparecer antes. El carril elegido avanza. Cuando uno se vacía, el resto del otro entra automáticamente. <strong>Nada toca la Tier List hasta la vista previa final.</strong></div>
    <div id="ft054Setup" class="ft054-setup"><label>Tier a trabajar<select id="ft054TierSelect"></select></label><button id="ft054Start" class="btn" type="button">Comenzar Pulido Final</button></div>
    <div id="ft054Run" hidden><div id="ft054Progress" class="ft054-progress"></div><div id="ft054Stage"></div></div>
  </section>`);
  if(!document.querySelector('#ft054MergePreviewDialog'))document.body.insertAdjacentHTML('beforeend',`<dialog id="ft054MergePreviewDialog" class="modal ft054-preview-dialog"><form method="dialog">
    <div class="dialog-head-row"><div><h2>Vista previa de Pulido Final</h2><div id="ft054PreviewSubtitle" class="muted">—</div></div><button class="btn secondary" value="cancel">Cerrar</button></div>
    <div id="ft054PreviewStats" class="ft051-preview-stats"></div><div id="ft054PreviewWarning" class="notice" hidden></div>
    <div class="ft054-info"><strong>Qué significa:</strong> el orden interno de cada bloque se conserva; tus duelos deciden cómo se intercalan ambos bloques. Esta vista ya es el resultado completo de esa fusión.</div>
    <div class="ft051-preview-tools"><span>La izquierda es el orden guardado; la derecha es el resultado de la fusión.</span><label class="check"><input id="ft054PreviewOnlyChanges" type="checkbox"> Solo cambios</label></div>
    <div class="ft051-preview-columns ft053-shared-preview"><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>ORIGINAL / ACTUAL</strong><span>Orden guardado</span></div><div id="ft054PreviewOriginal" class="ft054-preview-list"></div></section><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>PROPUESTO</strong><span>Pulido Final</span></div><div id="ft054PreviewProposed" class="ft054-preview-list"></div></section></div>
    <div class="modal-actions spread"><button value="cancel" class="btn secondary">Volver sin aplicar</button><div class="ft054-preview-actions"><button id="ft054PreviewApply" type="button" class="btn">Aplicar y finalizar sesión</button></div></div>
  </form></dialog>`);
  const d=document.querySelector('#ft054MergePreviewDialog');if(d){const update=()=>document.body.classList.toggle('ft054-preview-open',!!d.open);new MutationObserver(update).observe(d,{attributes:true,attributeFilter:['open']});d.addEventListener('close',update);}
}

function ft054Keyboard(e){
  if(!ft054Open||document.querySelector('#ft054MergePreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft054Session();if(!s)return;const k=String(e.key||'').toLowerCase();
  if(!s.finished&&(k==='a'||k==='arrowleft')){e.preventDefault();e.stopImmediatePropagation();ft054Choose('left');}
  else if(!s.finished&&(k==='d'||k==='arrowright')){e.preventDefault();e.stopImmediatePropagation();ft054Choose('right');}
  else if((k==='z'||k==='backspace')&&s.decisions?.length){e.preventDefault();e.stopImmediatePropagation();ft054UndoDecision();}
  else if(s.finished&&k==='enter'){e.preventDefault();e.stopImmediatePropagation();ft054OpenPreview();}
}

function ft054PatchHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;const cards=[...hub.querySelectorAll('.ft049a-game-card')],card=cards.find(x=>language.source(x.querySelector('h2'))==='Pulido Final');
  if(card){card.classList.remove('soon');card.classList.add('primary');const tag=card.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.4';const p=card.querySelector('p');if(p)p.textContent='Divide el orden actual en dos carriles que conservan su orden interno y los fusiona mediante duelos A/B. No empieza desde cero.';let st=card.querySelector('.ft049a-game-status');if(!st){st=document.createElement('div');st.id='ft054HubStatus';st.className='ft049a-game-status';card.querySelector('.ft049a-game-actions')?.before(st);}else st.id='ft054HubStatus';const actions=card.querySelector('.ft049a-game-actions');if(actions)actions.innerHTML='<button class="btn" type="button" data-ft054-open="merge">Abrir Pulido Final</button>';}
  const bw=cards.find(x=>language.source(x.querySelector('h2'))==='Mejor / Peor');if(bw){const tag=bw.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.3';}
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.4 · Pulido Final';const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Preference Games ya incluye A/B, Torre, Pivot Rush, Mesa, Mejor / Peor y Pulido Final. Cada herramienta obtiene información distinta del ranking antes del futuro Mix.';const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.4 añade <strong>Pulido Final</strong>, regreso de mesa confirmada y una explicación más clara de Mejor / Peor. <strong>v0.6.0</strong> sigue reservado para Mix.';ft054RefreshHubStatus();
}
function ft054RefreshHubStatus(){const s=ft054Session(),el=document.querySelector('#ft054HubStatus');if(!el)return;if(s)el.textContent=`Sesión activa · ${s.tierName} · ${s.decisions?.length||0} duelos`;else{const last=ft054Root()?.lastRun;el.textContent=last?.tierName?`Última sesión: ${last.tierName}`:'Sin sesión activa.';}}
function ft054InstallNavigation(){
  if(typeof ft049aHideAllPreferenceViews==='function'&&!ft049aHideAllPreferenceViews.ft054Wrapped){const base=ft049aHideAllPreferenceViews;const wrapped=function(){const r=base.apply(this,arguments);ft054Hide();return r;};wrapped.ft054Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
  if(typeof ft049aRefreshHub==='function'&&!ft049aRefreshHub.ft054Wrapped){const base=ft049aRefreshHub;const wrapped=function(){const r=base.apply(this,arguments);ft054RefreshHubStatus();return r;};wrapped.ft054Wrapped=true;ft049aRefreshHub=wrapped;}
  const workspace=document.querySelector('#preferenceWorkspace');if(workspace&&!workspace.dataset.ft054Bound){workspace.dataset.ft054Bound='1';workspace.addEventListener('click',e=>{const open=e.target.closest('[data-ft054-open="merge"]');if(open){e.preventDefault();ft054Show();return;}const choose=e.target.closest('[data-ft054-choose]');if(choose){e.preventDefault();ft054Choose(choose.dataset.ft054Choose);return;}const act=e.target.closest('[data-ft054-action]');if(act){e.preventDefault();const a=act.dataset.ft054Action;if(a==='undo')ft054UndoDecision();else if(a==='preview')ft054OpenPreview();}});}
  document.querySelector('#ft054Back')?.addEventListener('click',()=>{ft054Hide();ft049aShowHub?.();});document.querySelector('#ft054Start')?.addEventListener('click',()=>{const id=document.querySelector('#ft054TierSelect')?.value;if(id&&ft054NewSession(id))ft054Render();});document.querySelector('#ft054Cancel')?.addEventListener('click',ft054CancelSession);document.querySelector('#ft054PreviewOnlyChanges')?.addEventListener('change',e=>{ft054PreviewOnlyChanges=!!e.target.checked;ft054RenderPreview();});document.querySelector('#ft054PreviewApply')?.addEventListener('click',ft054CommitPreview);
}

function ft054SetBrand(){const sub=document.querySelector('.brand-sub'),label='v0.5.4 · local';if(sub&&sub.textContent!==label)sub.textContent=label;}
function ft054InstallVersion(){
  try{if(typeof ft053BrandObserver!=='undefined'&&ft053BrandObserver){ft053BrandObserver.disconnect();ft053BrandObserver=null;}}catch(_){}ft054SetBrand();const sub=document.querySelector('.brand-sub');if(sub&&!ft054BrandObserver){ft054BrandObserver=new MutationObserver(()=>ft054SetBrand());ft054BrandObserver.observe(sub,{childList:true,characterData:true,subtree:true});}queueSave();
}
function ft054ResumeAfterReload(){let applied=false;try{applied=sessionStorage.getItem('ft054AppliedToast')==='1';sessionStorage.removeItem('ft054AppliedToast');}catch(_){}if(applied)setTimeout(()=>ft030Toast('Pulido Final aplicado al tier y sesión finalizada.'),160);}

function ft054Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')||!document.querySelector('#ft049aPreferenceHub')||typeof ft053Session!=='function'||typeof ft052Session!=='function'){
    if(attempt<260)setTimeout(()=>ft054Init(attempt+1),75);return;
  }
  ft054InjectStyle();ft054InjectUi();ft054PatchMesaUndo();ft054PatchBestWorstExplanation();ft054PatchHub();ft054InstallNavigation();ft054InstallVersion();ft054FillTierSelect();window.addEventListener('keydown',ft054Keyboard,true);ft054ResumeAfterReload();console.info('[Furry Tier Maker v0.5.4] Pulido Final active:',FT054_ENGINE);
}
ft054Init();
