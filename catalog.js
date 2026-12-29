function characterFranchises(c){
  return [...new Set([c?.franchise,...(Array.isArray(c?.franchises)?c.franchises:[])].map(x=>String(x||'').trim()).filter(Boolean))];
}
function characterHasFranchise(c,franchise){ return !franchise || characterFranchises(c).includes(franchise); }

function fillFilters() {
  function fill(el, values, first) { const old=el.value; el.innerHTML=`<option value="">${first}</option>`+[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'})).map(x=>`<option>${escapeHtml(x)}</option>`).join(''); el.value=old; }
  const old=els.source.value; els.source.innerHTML='<option value="">Todas las fuentes</option>'+[...new Set(state.characters.map(c=>c.source))].sort().map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(prettySource(x))}</option>`).join(''); els.source.value=old;
  fill(els.category,state.characters.map(c=>c.category),'Todas las categorías');
  const values=[...new Set(state.characters.flatMap(c=>characterFranchises(c)))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
  const previous=els.franchise.value;
  els.franchise.innerHTML='<option value="">Todas las franquicias</option>'+values.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');
  if(values.includes(previous))els.franchise.value=previous;
  populateQuickFilters();
};

function hasDescriptiveName(c){
  const name=c.name?.trim();
  return Boolean(name&&!/^(?:unknown|desconocid[oa])(?:\s*#?\s*\d+)?$/iu.test(name));
}

function matchesCatalogInputs(c,query=els.search.value.trim().toLowerCase(),inputs=els){
  if(inputs.source.value&&c.source!==inputs.source.value)return false;
  if(inputs.category.value&&c.category!==inputs.category.value)return false;
  if(inputs.franchise.value&&!characterHasFranchise(c,inputs.franchise.value))return false;
  if(inputs.identity.value==='identified'&&!(publicPreview?hasDescriptiveName(c):c.identified))return false;
  if(inputs.identity.value==='review'&&(publicPreview?hasDescriptiveName(c):!c.needsReview))return false;
  return !query||[c.name,...characterFranchises(c),c.category,c.rawGroup,c.rawLabel,c.originalFileName,c.relativePath]
    .filter(Boolean).join(' ').toLowerCase().includes(query);
}

function filteredUncat(){
  const placed=allPlacedIds(), archived=archivedSet(), query=els.search.value.trim().toLowerCase();
  return orderPending(state.characters.filter(c=>{
    if(placed.has(c.id)||archived.has(c.id)||c.missing)return false;
    if(quickPendingScope)return quickPendingScope.has(c.id);
    return ft021CharacterVisible(c)&&matchesCatalogInputs(c,query);
  }));
}

function navigationIdsFor(id){
  if(!id)return[];
  if(isArchived(id))return (archiveState().ids||[]).filter(x=>state.characterMap.has(x));
  const placedTier=[...state.project.tiers].sort((a,b)=>a.order-b.order).find(t=>(state.project.tierContents[t.id]||[]).includes(id));
  if(placedTier)return ft021VisibleIdsInTier(placedTier.id);
  const uncat=filteredUncat();if(uncat.some(c=>c.id===id))return uncat.map(c=>c.id);
  return activeCharacters().filter(ft021CharacterVisible).map(c=>c.id);
};

function adjacentId(id,delta){const ids=navigationIdsFor(id),i=ids.indexOf(id);if(i<0)return null;return ids[i+delta]||null;}
function updateDetailNavButtons(){
  const id=state.selectedCharacterId;
  const prev=$('#detailPrevBtn'),next=$('#detailNextBtn');
  const ids=navigationIdsFor(id), index=ids.indexOf(id);
  if(prev)prev.disabled=index<=0;
  if(next)next.disabled=index<0||index>=ids.length-1;
}
function navigateDetail(delta){const next=adjacentId(state.selectedCharacterId,delta);if(!next)return;selectCharacter(next);setTimeout(()=>scrollUncatCardIntoView?.(next),20);}

function bindCatalog(){
  $('#detailPrevBtn')?.addEventListener('click',()=>navigateDetail(-1));
  $('#detailNextBtn')?.addEventListener('click',()=>navigateDetail(1));
  if(els.detailImage){els.detailImage.addEventListener('dragstart',e=>beginImageDrag(e,state.selectedCharacterId));els.detailImage.addEventListener('dragend',endImageDrag);}
  $('#floatingDetailImage')?.addEventListener('dragstart',e=>beginImageDrag(e,state.selectedCharacterId));
  $('#floatingDetailImage')?.addEventListener('dragend',endImageDrag);
}
document.addEventListener("DOMContentLoaded",bindCatalog,{once:true});

function allKnownFranchises(){
  const names=state.characters.flatMap(characterFranchises);
  return [...new Set([...names,...(state.editFranchiseSelection||[])].map(x=>String(x||"").trim().replace(/\s+/g," ")).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
}


// Furry Tier Maker v0.3.3
// Fixes Preference Game workspace visibility in Chromium/Vivaldi and adds
// a global Tier List search for character names + franchises.

const FT031_SEARCH_HIDDEN_CLASS = 'ft031-search-hidden';
let ft031SearchRaf = 0;
let ft031SearchObserver = null;

function ft031NormalizeSearch(value=''){
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .toLowerCase()
    .replace(/\s+/g,' ')
    .trim();
}

function ft031CardCharacterId(card){
  if(!card)return null;
  const ds=card.dataset||{};
  const direct=ds.id||ds.characterId||ds.character||ds.charId||card.getAttribute('data-id')||card.getAttribute('data-character-id')||card.getAttribute('data-character')||card.getAttribute('data-char-id');
  if(direct)return String(direct);
  const nested=card.querySelector('[data-character-id],[data-char-id],[data-id]');
  return nested?.dataset?.characterId||nested?.dataset?.charId||nested?.dataset?.id||null;
}

function ft031CharacterMetadataText(id){
  if(!id)return '';
  let c=null;
  try{
    if(typeof ft030Character==='function')c=ft030Character(id);
    else if(typeof state!=='undefined')c=state?.characterMap?.get?.(String(id))||(state?.characters||[]).find(x=>String(x.id)===String(id));
  }catch(_){c=null;}
  if(!c)return '';
  const franchises=[c.franchise,...(Array.isArray(c.franchises)?c.franchises:[])].filter(Boolean);
  return [c.name,c.displayName,c.title,...franchises].filter(Boolean).join(' ');
}

function ft031CardSearchText(card){
  if(!card)return '';
  const img=card.querySelector('img');
  const id=ft031CardCharacterId(card);
  return ft031NormalizeSearch([
    card.textContent,
    card.getAttribute('title'),
    card.getAttribute('aria-label'),
    img?.alt,
    img?.title,
    ft031CharacterMetadataText(id)
  ].filter(Boolean).join(' '));
}

function ft031Matches(card,tokens){
  if(!tokens.length)return true;
  const haystack=ft031CardSearchText(card);
  return tokens.every(token=>haystack.includes(token));
}

function ft031ApplyTierSearch(){
  const input=document.querySelector('#catalogGlobalSearch');
  if(!input)return;
  const raw=input.value||'';
  const normalized=ft031NormalizeSearch(raw);
  const tokens=normalized.split(' ').filter(Boolean);
  const active=!!tokens.length;
  document.body.classList.toggle('catalog-search-active',active);

  let tierMatches=0;
  document.querySelectorAll('#tiers .tier-row').forEach(row=>{
    let rowMatches=0;
    row.querySelectorAll('.character-card').forEach(card=>{
      const match=ft031Matches(card,tokens);
      card.classList.toggle(FT031_SEARCH_HIDDEN_CLASS,active&&!match);
      if(match)rowMatches++;
    });
    row.classList.toggle('ft031-search-empty',active&&rowMatches===0&&!row.querySelector('.tier-welcome'));
    tierMatches+=rowMatches;
  });

  // The right panel already has its own full-catalog search/pagination logic.
  // Mirror the global query there so matches are not limited to cards currently loaded in the DOM.
  const sideSearch=document.querySelector('#searchInput');
  if(sideSearch&&sideSearch.value!==raw){
    sideSearch.value=raw;
    sideSearch.dispatchEvent(new Event('input',{bubbles:true}));
  }

  // Re-apply visually to whatever the right panel has rendered at this moment.
  let uncatMatches=0;
  document.querySelectorAll('#uncatGrid .character-card').forEach(card=>{
    const match=quickOverride(card.dataset.id)||ft031Matches(card,tokens);
    card.classList.toggle(FT031_SEARCH_HIDDEN_CLASS,active&&!match);
    if(match)uncatMatches++;
  });

  const clear=document.querySelector('#catalogGlobalSearchClear');
  if(clear)clear.hidden=!active;
  const count=document.querySelector('#catalogGlobalSearchCount');
  if(count){
    count.hidden=!active;
    if(active)count.textContent=`${(tierMatches+uncatMatches).toLocaleString()} visibles`;
  }
}

function ft031QueueSearchApply(){
  if(ft031SearchRaf)return;
  ft031SearchRaf=requestAnimationFrame(()=>{
    ft031SearchRaf=0;
    ft031ApplyTierSearch();
  });
}

function ft031ClearSearch(){
  const input=document.querySelector('#catalogGlobalSearch');
  if(!input)return;
  input.value='';
  ft031ApplyTierSearch();
  input.focus();
}

function ft031Bind(){
  const search=document.querySelector('#catalogGlobalSearch');
  search?.addEventListener('input',ft031QueueSearchApply);
  search?.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&search.value){e.preventDefault();ft031ClearSearch();}
  });
  document.querySelector('#catalogGlobalSearchClear')?.addEventListener('click',ft031ClearSearch);

  const observerTarget=document.querySelector('#workspace');
  if(observerTarget){
    ft031SearchObserver=new MutationObserver(()=>{
      const input=document.querySelector('#catalogGlobalSearch');
      if(input?.value)ft031QueueSearchApply();
    });
    ft031SearchObserver.observe(observerTarget,{childList:true,subtree:true});
  }
}

ft031Bind();

// Park references before active-only normalization. Keep positions in the original order.
function reconcileCatalog(p){
  const parked=p.unavailable||{};
  const missing=id=>!state.characterMap.has(id);
  const tiers=p.tierContents, archived=p.archive?.ids||[];
  // Positions include previously parked IDs, even on staggered catalog updates.
  const occupied=new Set([...Object.values(tiers).flat(),...archived]);
  const history=Object.entries(parked).sort((a,b)=>a[1].position-b[1].position);
  const affected=[];
  function reconcileRow(list,tier){
    const full=list.slice(), isArchive=tier===null;
    for(const [id,ref] of history){
      if((isArchive?!ref.archived:ref.tier!==tier)||occupied.has(id))continue;
      full.splice(ref.position,0,id);
      if(!missing(id)){
        if(isArchive&&ref.duplicate&&!missing(ref.duplicate))(p.archive.duplicateOf??={})[id]=ref.duplicate;
        delete parked[id];
      }
    }
    full.forEach((id,position)=>{
      if(!missing(id))return;
      if(!parked[id])affected.push(id);
      parked[id]=isArchive?{archived:true,position,duplicate:parked[id]?.duplicate||p.archive?.duplicateOf?.[id]}:{tier,position};
    });
    return full.filter(id=>!missing(id));
  }
  for(const [tier,ids] of Object.entries(tiers))tiers[tier]=reconcileRow(ids,tier);
  if(p.archive)p.archive.ids=reconcileRow(archived,null);
  const games=p.preferenceGame;
  const affectedRun=value=>value&&JSON.stringify(value).match(/(?<=")[0-9a-f]{16}(?=")/g)?.some(missing);
  const pauseMix=affectedRun(p.mixRuntime);
  if(games){
    for(const [key,group] of [['comparison',games],...Object.entries(games)]){
      if(!group?.session||!(affectedRun(group.session)||(pauseMix&&group.session.mixScope)))continue;
      (p.pausedGames??=[]).push({key,session:group.session});
      group.session=null;
    }
  }
  if(affectedRun(p.manualGames)){
    (p.pausedGames??=[]).push({key:'manual',session:p.manualGames});
    delete p.manualGames;
  }
  if(pauseMix){
    (p.pausedGames??=[]).push({key:'mix',session:p.mixRuntime});
    delete p.mixRuntime;
  }
  p.unavailable=parked;
  if(affected.length&&p.catalogRevision!==state.catalogRevision)p.catalogNotice=affected;
  if(p.catalogNotice)p.catalogNotice=p.catalogNotice.filter(missing);
  p.catalogRevision=state.catalogRevision;
}
function showCatalogChanges(){
  const p=state.project;
  if(!p.catalogNotice?.length)return;
  const ids=p.catalogNotice;
  const replacements=ids.map(id=>state.replacements[id]).filter(id=>state.characterMap.has(id));
  const msg=language.translate('El catálogo retiró fichas. Se conservan sus puestos e historial. Revisa los IDs afectados.')+'\n'+ids.map(id=>id+' · '+(p.unavailable[id]?.tier||'—')).join('\n');
  language.alert(msg);
  if(replacements.length&&language.confirm('¿Priorizar los reemplazos confirmados en pendientes?')){
    p.priorityIds=replacements;
    renderUncat();
  }
  delete p.catalogNotice;
  queueSave();
}
