const V019_TIERS = [
  ['marry-me','MARRY ME (Love forever 🖤🖤🖤)','#ff7b83'],
  ['awooga','AWOOGA (Strong crush for them)','#ffbd7d'],
  ['big-crush','Big Crush (Almost husbando material)','#f7c989'],
  ['husbandos','Husbandos (Beloved ones, yes please)','#ffdf82'],
  ['hotties','Hotties (Very attractive!)','#ffff7f'],
  ['definitely-my-type','Definitely my type (Checks most of my boxes)','#d7ff75'],
  ['sexy','Sexy (Seductive)','#b6ff77'],
  ['handsome','Handsome (Would consider dating)','#6eeff0'],
  ['attractive','Attractive (Would give them a chance)','#80d8f2'],
  ['not-bad','Not bad (Fair for me)','#77b5f0'],
  ['cuties','Cuties (Cuddly ones, not the best for me)','#7a7cf5'],
  ['could-grow','Maybe / Could grow on me (Needs more time or context)','#b58af2'],
  ['not-likely','Not likely (Very improbable)','#f067e9'],
  ['neutral','Neutral / No spark (No strong feeling either way)','#d9b4d9'],
  ['not-interested','Not interested (Little to no attraction)','#cfcfcf'],
  ['hard-pass','Hard pass (Definitely not for me)','#a7a7a7'],
  ['who-are-they','THEY LOOK HOT AF, WHO ARE THEY? (Instant attraction)','#ffff7b'],
  ['okay-who-is-that','Okay... who is THAT? (Very strong first impression)','#d9ff72'],
  ['unknown-attractive',"Don't know them but they look attractive (Alluring)",'#68fb80'],
  ['caught-my-eye','They caught my eye (Interesting first impression)','#69e7b4'],
  ['want-to-know','Would like to know them (Eager to discover them)','#bd7cbd'],
  ['need-more-context','Maybe, need more context (Could go either way)','#c49bd5'],
  ['not-my-vibe-yet','Not really my vibe yet (Weak first impression)','#c9b5ce'],
  ['unknown-not-appealing','Instant nope (No attraction at first sight)','#f5f5f5'],
].map(([id,name,color],order)=>({id,name,color,order}));

const V019_OLD_DEFAULT_NAMES = {
  'definitely-my-type':'Definitely my type',
  'could-grow':'Maybe / Could grow on me',
  'neutral':'Neutral / No spark',
  'not-interested':'Not interested (The Worst)',
  'hard-pass':'Hard pass',
  'who-are-they':'THEY LOOK HOT AF, WHO ARE THEY? (Eye-catching!)',
  'unknown-not-appealing':"Don't know them (Not so appealing at first sight)"
};

const ft019BaseNormalizeProject = normalizeProject;
const ft019BaseRenderDetail = renderDetail;
normalizeProject = function(p=state.project){
  ft019BaseNormalizeProject(p);
  if(!p)return;
  const existing=new Map((p.tiers||[]).map(t=>[t.id,t]));
  const canonicalIds=new Set(V019_TIERS.map(t=>t.id));
  const migrated=[];
  if(needsLegacyTiers(p)){
    for(const def of V019_TIERS){
      const old=existing.get(def.id);
      if(!old){migrated.push({...def});p.tierContents[def.id] ||= [];continue;}
      const prev=V019_OLD_DEFAULT_NAMES[def.id];
      const name=(!old.name||old.name===prev)?def.name:old.name;
      migrated.push({...def,...old,name,order:migrated.length});
      p.tierContents[def.id] ||= [];
    }
    const custom=(p.tiers||[]).filter(t=>!canonicalIds.has(t.id)).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    for(const t of custom){migrated.push({...t,order:migrated.length});p.tierContents[t.id] ||= [];}
    p.tiers=migrated;
  }
  p.settings ||= {};
  p.settings.collapsedTiers=[...new Set((p.settings.collapsedTiers||[]).filter(id=>p.tiers.some(t=>t.id===id)))];
  p.identificationBatches=Array.isArray(p.identificationBatches)?p.identificationBatches:[];
  
};

progressNumbers = function(franchise=''){
  const archived=archivedSet();
  const valid=state.characters.filter(c=>!c.missing&&!archived.has(c.id)&&characterHasFranchise(c,franchise));
  const activeIds=new Set(valid.map(c=>c.id));let classified=0;
  for(const id of allPlacedIds())if(activeIds.has(id))classified++;
  return {total:valid.length,classified,uncategorized:Math.max(0,valid.length-classified),archived:archiveState().ids.length};
};

renderDetail = function(){
  ft019BaseRenderDetail();
  const c=state.characterMap.get(state.selectedCharacterId);
  if(els.detailImage){els.detailImage.draggable=false;els.detailImage.classList.toggle('detail-draggable',!!c&&!c.missing);}
  if($('#floatingDetailImage'))$('#floatingDetailImage').draggable=false;
  updateDetailNavButtons();
};

function openTier(id) {
  const t=state.project.tiers.find(x=>x.id===id); if(!t)return;
  const row=els.tiers.querySelector('[data-tier-row="'+CSS.escape(id)+'"]');
  row?.classList.add('tool-open');
  els.tierDialog.addEventListener('close',()=>row?.classList.remove('tool-open'),{once:true});
  $('#restartRanking').checked=t.restartRanking===true; $('#tierId').value=t.id; $('#tierName').value=t.name; $('#tierColor').value=t.color; $('#deleteTierBtn').hidden=false; els.tierDialog.showModal();
}
function newTier(){ $('#restartRanking').checked=false; $('#tierId').value=''; $('#tierName').value='Nuevo tier'; $('#tierColor').value='#8b5cf6'; $('#deleteTierBtn').hidden=true; els.tierDialog.showModal(); }

function moveTier(delta) {
  const id=$('#tierId').value; if(!id)return;
  const tiers=[...state.project.tiers].sort((a,b)=>a.order-b.order);
  const i=tiers.findIndex(t=>t.id===id); const j=i+delta;
  if(i<0||j<0||j>=tiers.length)return;
  [tiers[i],tiers[j]]=[tiers[j],tiers[i]]; tiers.forEach((t,k)=>t.order=k);
  state.project.tiers=tiers; render(); queueSave();
}
function collapsedTierSet(){return new Set(state.project?.settings?.collapsedTiers||[]);}
function setAllCollapsed(collapse){
  const set=collapsedTierSet(),old=set.size;
  for(const t of state.project.tiers)collapse?set.add(t.id):set.delete(t.id);
  if(old!==set.size)applyCollapsed(set);
}
function collapsedMessage(n){
  return n.toLocaleString()+(n===1?' personaje visible':' personajes visibles')+' · suelta aquí para añadir';
}
function toggleTierCollapsed(id){
  const keyboard=document.activeElement?.matches('.tier-collapse');
  const set=collapsedTierSet();
  if(set.has(id))set.delete(id);else set.add(id);
  applyCollapsed(set);
  if(keyboard)els.tiers.querySelector('[data-tier-row="'+CSS.escape(id)+'"] .tier-collapse')?.focus({preventScroll:true});
}
function applyCollapsed(set){
  state.project.settings.collapsedTiers=[...set];
  renderTiers();queueSave();
}

function ft021VisibleIdsInTier(tierId, archived=archivedSet(), selected=ft021SelectedSet()){
  return (state.project.tierContents[tierId]||[]).filter(id=>{
    const c=state.characterMap.get(id);
    return c&&!archived.has(id)&&(!selected||characterFranchises(c).some(f=>selected.has(f)));
  });
}

function renderTiers(){
  els.tiers.innerHTML='';
  const collapsed=collapsedTierSet();
  const tiers=[...state.project.tiers].sort((a,b)=>a.order-b.order);
  const archived=archivedSet(), selected=ft021SelectedSet();
  for(const t of tiers){
    const visibleIds=ft021VisibleIdsInTier(t.id,archived,selected);
    const row=document.createElement('section');row.className='tier-row'+(collapsed.has(t.id)?' tier-row-collapsed':'');row.dataset.tierRow=t.id;
    const label=document.createElement('div');label.className='tier-label';label.style.background=t.color;
    label.innerHTML=`<span class="tier-label-name">${escapeHtml(t.name)}</span><span class="tier-label-count">${visibleIds.length.toLocaleString()}</span><div class="tier-label-tools"><button class="tier-collapse" type="button" title="${collapsed.has(t.id)?'Expandir':'Colapsar'} tier">${collapsed.has(t.id)?'▸':'▾'}</button><button class="tier-menu" type="button" title="Editar tier">⋮</button></div>`;
    label.querySelector('.tier-menu').onclick=e=>{e.stopPropagation();openTier(t.id)};
    label.querySelector('.tier-collapse').onclick=e=>{e.stopPropagation();toggleTierCollapsed(t.id)};
    label.ondblclick=e=>{if(!e.target.closest('button'))openTier(t.id)};
    let zone;
    if(collapsed.has(t.id)){
      zone=document.createElement('div');zone.className='tier-collapsed-drop dropzone';zone.dataset.tier=t.id;
      const hint=document.createElement('span');hint.textContent=collapsedMessage(visibleIds.length);zone.append(hint);
    }else{
      zone=document.createElement('div');zone.className='tier-cards dropzone';zone.dataset.tier=t.id;
      for(const id of visibleIds){const c=state.characterMap.get(id);if(c)zone.append(cardFor(c));}
    }
    setupDropzone(zone,t.id);
    row.append(label,zone);els.tiers.append(row);
  }
};

function beginImageDrag(e,id){
  const c=state.characterMap.get(id);if(!c||c.missing){e.preventDefault();return;}
  state.draggedId=id;selectCharacter(id);document.body.classList.add('character-drag-active');
  e.currentTarget?.classList?.add('dragging-detail');
  e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);
}
function endImageDrag(e){
  state.draggedId=null;document.body.classList.remove('character-drag-active');e.currentTarget?.classList?.remove('dragging-detail');
  $$('.drag-over').forEach(x=>x.classList.remove('drag-over'));
}

// Dragging over viewport edges scrolls the tier list even when Chromium suppresses wheel events during native DnD.
let dragPointerY=null,dragScrollFrame=null;
function dragScrollLoop(){
  if(!state.draggedId){dragScrollFrame=null;dragPointerY=null;return;}
  if(dragPointerY!=null){
    const edge=Math.min(150,Math.max(80,window.innerHeight*.14));let speed=0;
    if(dragPointerY<edge)speed=-Math.ceil((edge-dragPointerY)/edge*24);
    else if(dragPointerY>window.innerHeight-edge)speed=Math.ceil((dragPointerY-(window.innerHeight-edge))/edge*24);
    if(speed)window.scrollBy(0,speed);
  }
  dragScrollFrame=requestAnimationFrame(dragScrollLoop);
}
function ensureDragScrollLoop(){if(!dragScrollFrame&&state.draggedId)dragScrollFrame=requestAnimationFrame(dragScrollLoop);}
document.addEventListener('dragstart',()=>queueMicrotask(ensureDragScrollLoop),false);
document.addEventListener('dragover',e=>{if(state.draggedId){dragPointerY=e.clientY;ensureDragScrollLoop();}},true);
document.addEventListener('dragend',()=>{dragPointerY=null;document.body.classList.remove('character-drag-active');if(dragScrollFrame){cancelAnimationFrame(dragScrollFrame);dragScrollFrame=null;}},true);
function sameIds(first, second){
  return first===second || (first.length===second.length && first.every((id,i)=>id===second[i]));
}

function placementState(){
  return {tiers:state.project.tiers, tierContents:state.project.tierContents, archive:archiveState()};
}

function knownPlacements(view){
  const result=new Set(view.archive.ids);
  for(const ids of Object.values(view.tierContents))for(const id of ids)result.add(id);
  return result;
}

// Reorder existing nodes without rebuilding cards or rerunning their bindings.
function reconcileCards(zone, ids, create){
  const desired=new Set(ids);
  const current=new Map();
  for(const card of [...zone.children]){
    if(desired.has(card.dataset.id))current.set(card.dataset.id,card);
    else card.remove();
  }
  let cursor=zone.firstElementChild;
  for(const id of ids){
    const card=current.get(id)||create(id);
    if(card===cursor)cursor=cursor.nextElementSibling;
    else zone.insertBefore(card,cursor);
  }
}

function renderPlacementChange(before){
  const after=placementState();
  if(JSON.stringify(before.tiers)!==JSON.stringify(after.tiers)){
    paintProject();
    return;
  }
  const archived=new Set(after.archive.ids), selected=ft021SelectedSet();
  for(const row of els.tiers.children){
    const id=row.dataset.tierRow;
    if(sameIds(before.tierContents[id]||[],after.tierContents[id]||[]))continue;
    const ids=ft021VisibleIdsInTier(id,archived,selected);
    const zone=row.lastElementChild;
    row.querySelector('.tier-label-count').textContent=ids.length.toLocaleString();
    if(zone.classList.contains('tier-collapsed-drop')){
      zone.firstElementChild.textContent=collapsedMessage(ids.length);
    }else{
      reconcileCards(zone,ids,id=>cardFor(state.characterMap.get(id)));
    }
  }
  const previous=knownPlacements(before), current=knownPlacements(after);
  const pendingChanged=previous.size!==current.size || [...previous].some(id=>!current.has(id));
  const archiveChanged=!sameIds(before.archive.ids,after.archive.ids) ||
    JSON.stringify(before.archive.duplicateOf)!==JSON.stringify(after.archive.duplicateOf);
  if(pendingChanged)renderUncat({incremental:true,archiveChanged});
  else {
    if(archiveChanged)renderArchive();
    renderDetail();
  }
  if(pendingChanged||archiveChanged)renderStats();
  syncTierWelcome();
  // A hidden source tier can affect ranks without producing DOM mutations.
  ft041ScheduleTierRefresh();
}

function applyPlacement(ids, tierId, getIndex, label, {advance=false}={}){
  const before=placementState();
  const {archive}=before;
  const moving=new Set(ids);
  const next={...before.tierContents};
  for(const [id,order] of Object.entries(before.tierContents)){
    if(order.some(character=>moving.has(character)))next[id]=order.filter(character=>!moving.has(character));
  }
  let archived=archive.ids;
  let duplicateOf=archive.duplicateOf;
  if(tierId==='__archived'){
    archived=[...archive.ids,...ids.filter(id=>!archive.ids.includes(id))];
  }else if(archive.ids.some(id=>moving.has(id))){
    archived=archive.ids.filter(id=>!moving.has(id));
    duplicateOf={...duplicateOf};
    for(const id of ids)delete duplicateOf[id];
  }
  if(!tierId.startsWith('__')){
    const original=before.tierContents[tierId];
    if(!original)return false;
    const destination=[...next[tierId]];
    destination.splice(getIndex(destination,original),0,...ids);
    next[tierId]=destination;
  }
  if(sameIds(archived,archive.ids)&&Object.keys(next).every(tier=>sameIds(next[tier],before.tierContents[tier])))return false;

  const id=ids[0];
  const autoAdvance=advance && state.selectedCharacterId===id && tierId!=='__uncategorized' &&
    !archive.ids.includes(id) && !Object.values(before.tierContents).some(list=>list.includes(id));
  if(autoAdvance){
    const visible=filteredUncat();
    const index=visible.findIndex(c=>c.id===id);
    if(index>=0){
      state.selectedCharacterId=(visible[index+1]||visible[index-1])?.id||null;
      state.discoveryRevealed=false;
    }
  }
  recordHistory(label);
  state.project.tierContents=next;
  state.project.archive={...archive,ids:archived,duplicateOf};
  renderPlacementChange(before);
  return true;
}

function moveCharacter(id,tierId,clientX,clientY,zone){
  if(!id||!state.characterMap.has(id))return;
  const label=tierId==='__archived'?'Archivar repetido':tierId==='__uncategorized'?'Mover a Sin clasificar':'Mover personaje';
  const moving=[id];
  const insertion=(destination,original)=>dropIndex(dropSlot(zone,moving,clientX,clientY),destination,original,moving);
  if(applyPlacement([id],tierId,insertion,label,{advance:true}))queueSave();
}

// Wheel-friendly pointer drag for cards and previews.
let ft020Drag = null;
let singleDropZone=null;
let ft020SuppressClickUntil = 0;
let ft020EdgeFrame = null;

function ft020DropTargetAt(x,y){
  const hit=document.elementFromPoint(x,y);
  const zone=hit?.closest?.('.dropzone');
  if(!zone)return null;
  let tier=zone.dataset.tier||'';
  if(!tier&&zone.id==='uncatGrid')tier='__uncategorized';
  if(!tier&&zone.id==='archiveGrid')tier='__archived';
  return tier?{zone,tier}:null;
}
function ft020ClearDropHighlight(){
  singleDropZone?.classList.remove('drag-over');
  singleDropZone=null;
  clearDropSlot();
}
function ft020UpdateDropHighlight(){
  if(!ft020Drag?.active)return;
  const {x,y,ids}=ft020Drag;
  const zone=ft020DropTargetAt(x,y)?.zone;
  if(zone!==singleDropZone){
    singleDropZone?.classList.remove('drag-over');
    zone?.classList.add('drag-over');
    singleDropZone=zone;
  }
  previewDropSlot(zone,ids,x,y);
}
function ft020MakeGhost(id,x,y){
  const c=state.characterMap.get(id); if(!c)return null;
  const ghost=document.createElement('div');ghost.className='pointer-drag-ghost';
  const img=document.createElement('img');img.src=mediaUrl(c);img.alt='';img.draggable=false;ghost.append(img);
  document.body.append(ghost);
  ghost.style.left=`${x+16}px`;ghost.style.top=`${y+16}px`;
  return ghost;
}
function ft020PositionGhost(){
  if(!ft020Drag?.ghost)return;
  ft020Drag.ghost.style.left=`${ft020Drag.x+16}px`;
  ft020Drag.ghost.style.top=`${ft020Drag.y+16}px`;
}
function ft020StartActiveDrag(){
  if(!ft020Drag||ft020Drag.active)return;
  const c=state.characterMap.get(ft020Drag.id);if(!c||c.missing)return;
  ft020Drag.active=true;
  state.draggedId=ft020Drag.id;
  selectCharacter(ft020Drag.id);
  document.body.classList.add('character-drag-active','pointer-character-drag');
  document.body.style.userSelect='none';
  ft020Drag.source?.classList?.add('custom-drag-source');
  ft020Drag.ghost=ft020MakeGhost(ft020Drag.id,ft020Drag.x,ft020Drag.y);
  ft020UpdateDropHighlight();
  ft020EnsureEdgeLoop();
}
function ft020FinishDrag({drop=false}={}){
  const d=ft020Drag;if(!d)return;
  if(d.active&&drop){
    const target=ft020DropTargetAt(d.x,d.y);
    if(target)moveCharacter(d.id,target.tier,d.x,d.y,target.zone);
  }
  if(d.active)ft020SuppressClickUntil=performance.now()+220;
  d.ghost?.remove();d.source?.classList?.remove('custom-drag-source');
  ft020ClearDropHighlight();
  document.body.classList.remove('character-drag-active','pointer-character-drag');
  document.body.style.userSelect='';
  state.draggedId=null;
  ft020Drag=null;
  if(ft020EdgeFrame){cancelAnimationFrame(ft020EdgeFrame);ft020EdgeFrame=null;}
}
function ft020EdgeLoop(){
  if(!ft020Drag?.active){ft020EdgeFrame=null;return;}
  if(dragScrollAt(ft020Drag.x,ft020Drag.y))ft020UpdateDropHighlight();
  ft020EdgeFrame=requestAnimationFrame(ft020EdgeLoop);
}
function ft020EnsureEdgeLoop(){if(!ft020EdgeFrame)ft020EdgeFrame=requestAnimationFrame(ft020EdgeLoop);}

function bindWheelFriendlyCharacterDrag(el,getId){
  if(!el||el.dataset.pointerDragBound==='1')return;
  el.dataset.pointerDragBound='1';
  el.draggable=false;el.querySelectorAll?.('img').forEach(img=>img.draggable=false);
  el.addEventListener('dragstart',e=>e.preventDefault(),true);
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('button,input,select,textarea,a,label'))return;
    const id=getId();const c=state.characterMap.get(id);if(!id||!c||c.missing)return;
    ft020FinishDrag();
    ft020Drag={id,ids:[id],source:el,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,active:false,ghost:null};
    try{el.setPointerCapture?.(e.pointerId);}catch{}
  });
  el.addEventListener('click',e=>{if(performance.now()<ft020SuppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
}

window.addEventListener('pointermove',e=>{
  if(!ft020Drag||e.pointerId!==ft020Drag.pointerId)return;
  ft020Drag.x=e.clientX;ft020Drag.y=e.clientY;
  if(!ft020Drag.active&&Math.hypot(e.clientX-ft020Drag.startX,e.clientY-ft020Drag.startY)>=6)ft020StartActiveDrag();
  if(ft020Drag.active){ft020PositionGhost();ft020UpdateDropHighlight();}
},{capture:true});
window.addEventListener('pointerup',e=>{if(ft020Drag&&e.pointerId===ft020Drag.pointerId)ft020FinishDrag({drop:ft020Drag.active});},{capture:true});
window.addEventListener('pointercancel',e=>{if(ft020Drag&&e.pointerId===ft020Drag.pointerId)ft020FinishDrag();},{capture:true});
window.addEventListener('blur',()=>ft020FinishDrag());
window.addEventListener('wheel',e=>{
  // Chromium suppresses wheel during native HTML5 drag. v0.2.0 avoids native DnD;
  // while the mouse button is held, the first wheel tick promotes the pointer hold
  // to a custom drag and scrolls the page normally.
  if(!ft020Drag)return;
  if(!ft020Drag.active)ft020StartActiveDrag();
  if(!ft020Drag?.active)return;
  dragScrollAt(ft020Drag.x,ft020Drag.y,e.deltaY);
  ft020UpdateDropHighlight();
  e.preventDefault();
},{passive:false,capture:true});

// Bind the already-created preview elements once; future cards are bound in cardFor().
bindWheelFriendlyCharacterDrag(els.detailImage,()=>state.selectedCharacterId);
bindWheelFriendlyCharacterDrag($('#floatingDetailImage'),()=>state.selectedCharacterId);


let ft035Selection = new Set();
let ft035SelectionAnchor = null;
let ft035GroupDrag = null;
let ft035SelectionObserver = null;
let ft035SelectionRefreshQueued = false;
function ft035CardId(card){
  if(!card)return null;
  try{if(typeof ft032CardCharacterId==='function'){const id=ft032CardCharacterId(card);if(id)return String(id);}}catch(_){}
  try{if(typeof ft031CardCharacterId==='function'){const id=ft031CardCharacterId(card);if(id)return String(id);}}catch(_){}
  const ds=card.dataset||{};
  return String(ds.id||ds.characterId||ds.character||ds.charId||card.getAttribute('data-id')||card.getAttribute('data-character-id')||card.getAttribute('data-character')||card.getAttribute('data-char-id')||'')||null;
}

function ft035CardContainer(card){return card?.closest?.('.tier-cards,#uncatGrid,#archiveGrid')||null;}
function ft035ContainerKey(container){return container?.dataset?.tier||container?.id||null;}
function ft035CardVisible(card){return !!card&&card.isConnected&&!card.hidden&&!card.classList.contains('ft031-search-hidden')&&getComputedStyle(card).display!=='none';}

function ft035CardsInContainer(container){return [...(container?.querySelectorAll?.('.character-card')||[])].filter(ft035CardVisible);}

function ft035QueueSelectionRefresh(){
  if(ft035SelectionRefreshQueued)return;ft035SelectionRefreshQueued=true;
  requestAnimationFrame(()=>{ft035SelectionRefreshQueued=false;ft035RefreshSelectionUi();});
}

function ft035RefreshSelectionUi(){
  const liveIds=new Set();
  document.querySelectorAll('#workspace .character-card').forEach(card=>{
    const id=ft035CardId(card);if(!id)return;liveIds.add(id);card.classList.toggle('ft035-multi-selected',ft035Selection.has(id));
    if(ft035Selection.has(id))card.setAttribute('aria-selected','true');else card.removeAttribute('aria-selected');
  });
  for(const id of [...ft035Selection])if(!liveIds.has(id)&&!ft035ProjectHasId(id))ft035Selection.delete(id);
  const bar=document.querySelector('#ft035MultiSelectionBar');
  if(bar){
    const count=ft035Selection.size;bar.hidden=!count;
    const strong=bar.querySelector('strong');if(strong)strong.textContent=`${count} seleccionado${count===1?'':'s'}`;
    const hint=bar.querySelector('span');if(hint)hint.textContent=count>1?'Arrastra cualquiera de los seleccionados para mover el grupo.':'Ctrl añade/quita · Shift selecciona un rango.';
  }
}

function ft035ProjectHasId(id){
  if(!state?.project)return false;
  if((state.project.archive?.ids||[]).includes(id))return true;
  return Object.values(state.project.tierContents||{}).some(ids=>(ids||[]).includes(id));
}

function ft035ClearSelection(){ft035Selection.clear();ft035SelectionAnchor=null;ft035RefreshSelectionUi();}

function ft035SetAnchor(card){
  const id=ft035CardId(card),container=ft035CardContainer(card);if(!id||!container)return;
  ft035SelectionAnchor={id,containerKey:ft035ContainerKey(container)};
}

function ft035HandleCardClick(e){
  if(ft030UiMode==='preference')return;
  const card=e.target.closest?.('#workspace .character-card');
  if(!card){
    if(e.target.closest?.('#workspace')&&!e.target.closest?.('button,input,select,textarea,label,a,.tier-top-footer,.tier-label'))ft035ClearSelection();
    return;
  }
  if(e.target.closest?.('button,input,select,textarea,a'))return;
  const id=ft035CardId(card),container=ft035CardContainer(card);if(!id||!container)return;
  const ctrl=e.ctrlKey||e.metaKey,shift=e.shiftKey;

  if(shift){
    const cards=ft035CardsInContainer(container),ids=cards.map(ft035CardId).filter(Boolean);
    const key=ft035ContainerKey(container);
    const anchor=(ft035SelectionAnchor&&ft035SelectionAnchor.containerKey===key)?ft035SelectionAnchor.id:null;
    const a=anchor?ids.indexOf(anchor):-1,b=ids.indexOf(id);
    if(!ctrl)ft035Selection.clear();
    if(a>=0&&b>=0){
      const lo=Math.min(a,b),hi=Math.max(a,b);for(let i=lo;i<=hi;i++)ft035Selection.add(ids[i]);
    }else ft035Selection.add(id);
    if(!ft035SelectionAnchor)ft035SetAnchor(card);
  }else if(ctrl){
    if(ft035Selection.has(id))ft035Selection.delete(id);else ft035Selection.add(id);
    ft035SetAnchor(card);
  }else{
    ft035Selection.clear();
    ft035SetAnchor(card);
  }
  setTimeout(ft035RefreshSelectionUi,0);
}

function ft035InstallSelectionBar(){
  if(document.querySelector('#ft035MultiSelectionBar'))return;
  const toolbar=document.querySelector('.tier-toolbar');if(!toolbar)return;
  const bar=document.createElement('div');bar.id='ft035MultiSelectionBar';bar.className='ft035-multi-selection-bar';bar.hidden=true;
  bar.innerHTML='<strong>0 seleccionados</strong><span>Ctrl añade/quita · Shift selecciona un rango.</span><button type="button" class="mini-btn">Limpiar</button>';
  bar.querySelector('button').addEventListener('click',ft035ClearSelection);
  toolbar.append(bar);
}

function ft035OrderedSelectedIds(){
  const out=[],seen=new Set();
  for(const card of document.querySelectorAll('#tiers .character-card,#uncatGrid .character-card,#archiveGrid .character-card')){
    const id=ft035CardId(card);if(id&&ft035Selection.has(id)&&!seen.has(id)){seen.add(id);out.push(id);}
  }
  for(const id of ft035Selection)if(!seen.has(id)){seen.add(id);out.push(id);}
  return out;
}

function ft035FindDropzone(target){return target?.closest?.('.dropzone[data-tier],.tier-cards[data-tier]')||null;}

async function ft035MoveSelection(zone,event){
  const ids=ft035GroupDrag?.ids;
  const tierId=zone.dataset.tier;
  if(!ids?.length||!tierId)return;
  const insertion=(destination,original)=>dropIndex(dropSlot(zone,ids,event.clientX,event.clientY),destination,original,ids);
  if(!applyPlacement(ids,tierId,insertion,'Mover grupo'))return;
  state.project.settings.lastMultiMoveAt=new Date().toISOString();
  ft035ClearSelection();
  await ft030PersistNow();
  ft030Toast(ids.length+' personajes movidos juntos');
}

function ft035InstallMultiSelection(){
  ft035InstallSelectionBar();
  document.addEventListener('click',ft035HandleCardClick);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&ft035Selection.size&&!e.target.closest?.('input,textarea,select,[contenteditable="true"]'))ft035ClearSelection();
  });
  const workspace=document.querySelector('#workspace');
  if(workspace){ft035SelectionObserver=new MutationObserver(ft035QueueSelectionRefresh);ft035SelectionObserver.observe(workspace,{childList:true,subtree:true});}
}


let ft036PointerDrag = null;
let ft036DropZone = null;
let ft036PointerGhost = null;
let ft036RestoreDraggable = new Map();
let ft036SuppressClickUntil = 0;
let ft036AutoScrollFrame = 0;
let ft036ResizeObserver = null;

function ft036InteractiveTarget(target){
  return !!target?.closest?.('button,input,select,textarea,a,label,[contenteditable="true"],.card-edit');
}

function ft036MultiCandidateFromTarget(target){
  if(typeof ft030UiMode!=='undefined' && ft030UiMode==='preference')return null;
  if(ft036InteractiveTarget(target))return null;
  const card=target?.closest?.('#workspace .character-card');
  if(!card)return null;
  const id=ft035CardId(card);
  if(!id || !ft035Selection?.has(id) || ft035Selection.size<2)return null;
  return {card,id};
}

function ft036BlockNativeDraggable(){
  ft036RestoreNativeDraggable();
  for(const card of document.querySelectorAll('#workspace .character-card')){
    const id=ft035CardId(card);
    if(!id || !ft035Selection.has(id))continue;
    ft036RestoreDraggable.set(card,card.getAttribute('draggable'));
    card.setAttribute('draggable','false');
  }
}

function ft036RestoreNativeDraggable(){
  for(const [card,value] of ft036RestoreDraggable){
    if(!card?.isConnected)continue;
    if(value==null)card.removeAttribute('draggable');
    else card.setAttribute('draggable',value);
  }
  ft036RestoreDraggable.clear();
}

function ft036BuildPointerGhost(ids){
  ft036PointerGhost?.remove();
  const ghost=document.createElement('div');
  ghost.className='ft036-pointer-ghost';
  const cards=[];
  for(const id of ids){
    const card=[...document.querySelectorAll('#workspace .character-card')].find(c=>ft035CardId(c)===id);
    if(card)cards.push(card);
    if(cards.length>=3)break;
  }
  const thumbs=document.createElement('div');thumbs.className='ft036-pointer-ghost-thumbs';
  for(const card of cards){
    const img=card.querySelector('img');if(!img?.src)continue;
    const mini=document.createElement('img');mini.src=img.src;mini.alt='';thumbs.append(mini);
  }
  if(thumbs.children.length)ghost.append(thumbs);
  const label=document.createElement('strong');label.textContent=`${ids.length} personajes`;
  ghost.append(label);
  document.body.append(ghost);ft036PointerGhost=ghost;
  return ghost;
}

function ft036MoveGhost(x,y){
  if(!ft036PointerGhost)return;
  ft036PointerGhost.style.transform=`translate3d(${Math.round(x+18)}px,${Math.round(y+18)}px,0)`;
}

function ft036SetDropZone(zone){
  if(zone===ft036DropZone)return;
  ft036DropZone?.classList?.remove('ft036-multi-drop-target');
  ft036DropZone=zone||null;
  ft036DropZone?.classList?.add('ft036-multi-drop-target');
}

function ft036DropZoneAtPoint(x,y){
  const el=document.elementFromPoint(x,y);if(!el)return null;
  let zone=ft035FindDropzone(el);
  if(zone)return zone;
  const row=el.closest?.('.tier-row');
  if(row){zone=row.querySelector?.('.tier-cards[data-tier],.dropzone[data-tier]');if(zone)return zone;}
  const panel=el.closest?.('#uncategorizedPanel');
  if(panel){
    const archive=el.closest?.('#archiveGrid');if(archive)return archive;
    const uncat=panel.querySelector?.('#uncatGrid');if(uncat)return uncat;
  }
  return null;
}

function ft036ClearDragVisuals(){
  clearDropSlot();
  document.body.classList.remove('ft036-pointer-drag-active','ft035-group-drag-active');
  document.querySelectorAll('.ft035-group-dragging').forEach(c=>c.classList.remove('ft035-group-dragging'));
  ft036SetDropZone(null);
  ft036PointerGhost?.remove();ft036PointerGhost=null;
  if(ft036AutoScrollFrame){cancelAnimationFrame(ft036AutoScrollFrame);ft036AutoScrollFrame=0;}
}

function ft036BeginVisualDrag(drag){
  if(drag.dragging)return;
  drag.dragging=true;
  ft035GroupDrag={sourceId:drag.sourceId,ids:[...drag.ids]};
  document.body.classList.add('ft036-pointer-drag-active','ft035-group-drag-active');
  for(const card of document.querySelectorAll('#workspace .character-card')){
    const id=ft035CardId(card);if(id&&ft035Selection.has(id))card.classList.add('ft035-group-dragging');
  }
  ft036BuildPointerGhost(drag.ids);ft036MoveGhost(drag.x,drag.y);
  ft036UpdateDropFromPointer();
  ft036StartAutoScroll();
}

function ft036UpdateDropFromPointer(){
  const drag=ft036PointerDrag;if(!drag?.dragging)return;
  const zone=ft036DropZoneAtPoint(drag.x,drag.y);
  ft036SetDropZone(zone);
  previewDropSlot(zone,drag.ids,drag.x,drag.y);
  ft036MoveGhost(drag.x,drag.y);
}


function ft036StartAutoScroll(){
  if(ft036AutoScrollFrame)return;
  const tick=()=>{
    ft036AutoScrollFrame=0;
    const drag=ft036PointerDrag;if(!drag?.dragging)return;
    if(dragScrollAt(drag.x,drag.y))ft036UpdateDropFromPointer();
    ft036AutoScrollFrame=requestAnimationFrame(tick);
  };
  ft036AutoScrollFrame=requestAnimationFrame(tick);
}

function ft036PointerDown(e){
  if(e.button!==0 || !e.isPrimary)return;
  const candidate=ft036MultiCandidateFromTarget(e.target);if(!candidate)return;
  const ids=ft035OrderedSelectedIds();if(ids.length<2)return;

  // Kill the single-card drag before it can begin. Group drag is pointer-driven from here.
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  ft036BlockNativeDraggable();

  ft036PointerDrag={
    pointerId:e.pointerId,sourceId:candidate.id,sourceCard:candidate.card,ids,
    startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,dragging:false
  };
  try{candidate.card.setPointerCapture?.(e.pointerId);}catch(_){ }
}

function ft036PointerMove(e){
  const drag=ft036PointerDrag;if(!drag || e.pointerId!==drag.pointerId)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.dragging){
    const dx=drag.x-drag.startX,dy=drag.y-drag.startY;
    if(Math.hypot(dx,dy)<6)return;
    ft036BeginVisualDrag(drag);
  }
  ft036UpdateDropFromPointer();
}

async function ft036FinishPointerDrag(e,cancel=false){
  const drag=ft036PointerDrag;if(!drag || (e && e.pointerId!==drag.pointerId))return;
  if(e){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();}
  ft036PointerDrag=null;
  try{drag.sourceCard?.releasePointerCapture?.(drag.pointerId);}catch(_){ }

  if(!drag.dragging || cancel){
    ft035GroupDrag=null;ft036ClearDragVisuals();ft036RestoreNativeDraggable();
    return;
  }

  ft036SuppressClickUntil=performance.now()+600;
  const zone=ft036DropZone || ft036DropZoneAtPoint(drag.x,drag.y);
  const target=document.elementFromPoint(drag.x,drag.y) || zone;
  const fakeEvent={target,clientX:drag.x,clientY:drag.y};
  ft036ClearDragVisuals();

  if(!zone){
    ft035GroupDrag=null;ft036RestoreNativeDraggable();
    ft030Toast('Movimiento grupal cancelado');
    return;
  }

  // ft035MoveSelection is the one persistence path. Keep the group alive until it reads it.
  ft035GroupDrag={sourceId:drag.sourceId,ids:[...drag.ids]};
  try{
    await ft035MoveSelection(zone,fakeEvent);
  }catch(err){
    ft030Toast('No se pudo mover la selección: '+(err?.message||err));
  }finally{
    ft035GroupDrag=null;ft036RestoreNativeDraggable();
  }
}

function ft036PointerUp(e){void ft036FinishPointerDrag(e,false);}
function ft036PointerCancel(e){void ft036FinishPointerDrag(e,true);}

function ft036BlockNativeGroupDrag(e){
  if(ft036PointerDrag || ft036MultiCandidateFromTarget(e.target)){
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  }
}

function ft036SuppressPostDragClick(e){
  if(performance.now()>ft036SuppressClickUntil)return;
  if(!e.target.closest?.('#workspace .character-card'))return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
}

function ft036CancelWithEscape(e){
  if(e.key!=='Escape'||!ft036PointerDrag)return;
  e.preventDefault();void ft036FinishPointerDrag(null,true);
}

function ft036InstallPointerGroupDrag(){
  // Remove the v0.3.5 native group handlers. Single-card legacy dragging remains untouched.

  // Capture phase lets the grouped gesture take ownership before the old one-card code.
  window.addEventListener('pointerdown',ft036PointerDown,true);
  window.addEventListener('pointermove',ft036PointerMove,true);
  window.addEventListener('pointerup',ft036PointerUp,true);
  window.addEventListener('pointercancel',ft036PointerCancel,true);
  window.addEventListener('dragstart',ft036BlockNativeGroupDrag,true);
  window.addEventListener('click',ft036SuppressPostDragClick,true);
  window.addEventListener('keydown',ft036CancelWithEscape,true);
}

function ft036UpdateStickyHeaderOffset(){
  const topbar=document.querySelector('.topbar');
  const h=Math.max(0,Math.ceil(topbar?.getBoundingClientRect?.().height||68));
  document.documentElement.style.setProperty('--ft036-topbar-h',`${h}px`);
}

function ft036InstallStickyToolbar(){
  document.body.classList.add('ft036-sticky-tier-toolbar');
  ft036UpdateStickyHeaderOffset();
  window.addEventListener('resize',ft036UpdateStickyHeaderOffset,{passive:true});
  const topbar=document.querySelector('.topbar');
  if(topbar && typeof ResizeObserver!=='undefined'){
    ft036ResizeObserver=new ResizeObserver(ft036UpdateStickyHeaderOffset);
    ft036ResizeObserver.observe(topbar);
  }
}


function setupTierInteractions(){
  normalizeBoundaryWindow();
  ft035InstallTopAdjust();
  ft035InstallMultiSelection();
  ft036InstallPointerGroupDrag();
  ft036InstallStickyToolbar();
}
