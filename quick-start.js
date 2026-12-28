let quickSelection=[], quickVisible=0, quickPendingScope=null;
function quickOverride(id){return quickPendingScope?.has(id);}
const quickBatch=80;


const nameOrder=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const byName=(a,b)=>nameOrder.compare(a.name||a.rawLabel||'',b.name||b.rawLabel||'');
let pendingOrder=null, quickSample=[];
function shuffled(items){
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}
function orderPending(pool){
  const ordered=baseOrderPending(pool);
  if(!state.project.priorityIds?.length)return ordered;
  const first=new Set(state.project.priorityIds);
  return ordered.sort((a,b)=>Number(first.has(b.id))-Number(first.has(a.id)));
}
function baseOrderPending(pool){
  if(!pendingOrder)return pool.sort(byName);
  return pool.sort((a,b)=>(pendingOrder.get(a.id)??Infinity)-(pendingOrder.get(b.id)??Infinity));
}
function populateQuickFilters(){
  for(const key of ['Source','Category','Franchise','Identity']){
    const el=$('#q'+key),old=el.value;
    el.replaceChildren(...Array.from(els[key.toLowerCase()].options,o=>new Option(language.source(o),o.value)));
    el.value=old;
  }
  const all=state.characters.filter(c=>!c.missing);
  function fill(id,first,entries){
    const select=$(id),old=select.value;
    select.replaceChildren(new Option(first,''),...Array.from(new Map(entries),([k,v])=>new Option(v,k)).sort((a,b)=>a.text.localeCompare(b.text)));
    select.value=old;
  }
  fill('#qCompany','Todas las compañías',all.flatMap(c=>(c.companies||[]).map(x=>[x,x])));
  fill('#qSpecies','Todas las especies',all.flatMap(({speciesGroup:g,species:s})=>g?
    [[ft045GroupKey(g),g],...(s?[[ft045SpeciesKey(g,s),g+' · '+s]]:[])]:[]));
}
function quickCandidates(){
  if(!state.project)return [];
  const pending=$('#quickPending').checked,placed=allPlacedIds();
  const inputs={source:$('#qSource'),category:$('#qCategory'),franchise:$('#qFranchise'),identity:$('#qIdentity')};
  const company=$('#qCompany').value,species=$('#qSpecies').value;
  const meta={companySelectionMode:company?'selected':'all',selectedCompanies:[company],
    speciesSelectionMode:species?'selected':'all',selectedSpeciesFilters:[species]};
  const tokens=ft031NormalizeSearch($('#qSearch').value).split(' ').filter(Boolean);
  return activeCharacters().filter(c=>(!pending||!placed.has(c.id))&&matchesCatalogInputs(c,'',inputs)&&ft045MatchesMetadata(c,meta)&&
    tokens.every(token=>ft031NormalizeSearch(ft031CharacterMetadataText(c.id)).includes(token)));
}
function presentSample(){
  quickSelection=quickSample.slice();
  if($('#quickAlpha').checked)quickSelection.sort(byName);
  quickVisible=0;
  $('#quickCards').replaceChildren();
  addQuickCards();
  refreshQuickStatus();
}

function refreshQuickStatus(){
  if(!state.project)return;
  const options=quickCandidates().length;
  const placed=allPlacedIds();
  const pending=quickSelection.filter(c=>!placed.has(c.id)&&!isArchived(c.id)).length;
  $('#quickStatus').textContent=quickSelection.length
    ? quickSelection.length+' en la selección · '+pending+' pendientes · '+options+' coinciden con las opciones actuales'
    : options+' personajes disponibles con estas opciones';
  $('#quickRank').disabled=!pending;
  $('#quickShuffle').disabled=!options;
}

function addQuickCards(){
  const next=quickSelection.slice(quickVisible,quickVisible+quickBatch);
  const nodes=document.createDocumentFragment();
  for(const c of next)nodes.append(cardFor(c,{open:openQuickCharacter}));
  $('#quickCards').append(nodes);
  quickVisible+=next.length;
  $('#quickMore').hidden=quickVisible>=quickSelection.length;
}

function openRankWorkspace(){
  ft030SwitchMode('tier');
  changePanelSettings({panelCollapsed:false,bottomPanelCompact:false});
}

function openQuickCharacter(id){
  const pending=!allPlacedIds().has(id);
  if(pending){quickPendingScope=new Set([id]);}
  openRankWorkspace();
  renderUncat({incremental:true,archiveChanged:false});
  selectCharacter(id);
  const card=document.querySelector('#workspace .character-card[data-id="'+CSS.escape(id)+'"]');
  const dock=els.uncatPanel.getBoundingClientRect();
  if(card?.closest('#uncatGrid')){
    const grid=els.workspace.classList.contains('panel-bottom')?$('#pendingPane'):els.uncatGrid;
    grid.scrollTop+=card.getBoundingClientRect().top-grid.getBoundingClientRect().top-6;
  }else if(card&&card.getBoundingClientRect().top>dock.top&&els.workspace.classList.contains('panel-bottom')){
    card.scrollIntoView({block:'center'});
  }else card?.scrollIntoView({block:'nearest'});
}

function syncTierWelcome(){
  const first=els.tiers.firstElementChild;
  if(!first)return;
  const welcome=first.querySelector('.tier-welcome');
  if(allPlacedIds().size){
    welcome?.remove();
    return;
  }
  if(welcome)return;
  const line=document.createElement('p');
  line.className='tier-welcome';
  line.append('¿No sabes por dónde empezar? Explora ');
  const quick=document.createElement('button');
  quick.type='button';quick.className='link-btn';quick.textContent='Inicio rápido';quick.onclick=()=>ft030SwitchMode('quick');
  line.append(quick,' para descubrir personajes, prueba selecciones aleatorias o diviértete con los minijuegos de ');
  const games=document.createElement('button');
  games.type='button';games.className='link-btn';games.textContent='Preference Games';games.onclick=()=>ft030SwitchMode('preference');
  line.append(games,'.');
  first.querySelector('.dropzone').append(line);
}

function bindQuickStart(){
  $('#quickStartTab').onclick=()=>{if(state.project)ft030SwitchMode('quick');};

  for(const id of ['quickPending','quickCount'])document.getElementById(id).onchange=refreshQuickStatus;
  $('#quickFilters').oninput=refreshQuickStatus;
  $('#qReset').onclick=()=>{
    for(const el of document.querySelectorAll('#quickFilters input,#quickFilters select'))el.value='';
    refreshQuickStatus();
  };
  $('#quickWide').onchange=e=>$('#quickWorkspace').classList.toggle('wide',e.target.checked);
  $('#quickAlpha').onchange=presentSample;
  $('#quickShuffle').onclick=()=>{
    const pool=shuffled(quickCandidates()),size=$('#quickCount').value;
    quickSample=size==='all'?pool:pool.slice(0,Number(size));
    presentSample();
  };
  function reorder(random){
    pendingOrder=random?new Map(shuffled(activeCharacters()).map((c,i)=>[c.id,i])):null;
    renderUncat({incremental:true,archiveChanged:false});
  }
  $('#pendingShuffle').onclick=()=>reorder(true);
  $('#pendingAlpha').onclick=()=>reorder(false);
  $('#quickMore').onclick=addQuickCards;
  $('#quickRank').onclick=()=>{
    quickPendingScope=new Set(quickSelection.map(c=>c.id));
    
    openRankWorkspace();
    state.visibleLimit=240;
    renderUncat({incremental:true,archiveChanged:false});
  };
  $('#quickClearScope').onclick=()=>{
    if(!language.confirm('¿Limpiar la selección temporal sin cambiar la clasificación?'))return;
    quickSample=[];
    presentSample();
    quickPendingScope=null;
    renderUncat({incremental:true,archiveChanged:false});
  };
  $('#quickGames').onclick=()=>ft030SwitchMode('preference');
}
document.addEventListener('DOMContentLoaded',bindQuickStart,{once:true});
