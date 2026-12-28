function ft022ValidSort(value){
  return ['alpha-asc','alpha-desc','count-desc','count-asc'].includes(value) ? value : 'alpha-asc';
}
function ft022SortMode(){
  return ft022ValidSort(state.project?.settings?.franchiseOrganizerSort);
}
function ft022SyncSortControl(){
  const select=$('#franchiseOrganizerSort');
  if(select)select.value=ft022SortMode();
}

// Furry Tier Maker v0.2.2
// Manual multi-franchise organizer. All franchises are visible by default;
// the user can open a dropdown and choose any subset with checkboxes.

const ft021BaseNormalizeProject = normalizeProject;
const ft021BaseApplySettings = applySettings;

const ft021BaseProgressNumbers = progressNumbers;

let ft021DraftSelection = null;

function ft021AvailableFranchises(){
  return allKnownFranchises();
}
function ft021FranchiseCounts(){
  const counts=new Map();
  for(const c of state.characters){
    if(c.missing||isArchived(c.id))continue;
    for(const f of characterFranchises(c))counts.set(f,(counts.get(f)||0)+1);
  }
  return counts;
}
function ft021Settings(){
  const s=state.project?.settings||{};
  return {
    mode:s.franchiseSelectionMode==='selected'?'selected':'all',
    selected:Array.isArray(s.selectedFranchises)?s.selectedFranchises:[]
  };
}
let ft021SelectionCacheKey='';
let ft021SelectionCache=new Set();
function ft021SelectedSet(){
  const {mode,selected}=ft021Settings();
  if(mode==='all')return null;
  const key=selected.join('\u0001');
  if(key!==ft021SelectionCacheKey){
    ft021SelectionCacheKey=key;
    ft021SelectionCache=new Set(selected);
  }
  return ft021SelectionCache;
}
function ft021CharacterVisible(c){
  const {mode}=ft021Settings();
  if(mode==='all')return true;
  const selected=ft021SelectedSet();
  if(!selected||!selected.size)return false;
  return characterFranchises(c).some(f=>selected.has(f));
}
function ft021SelectionSummary(){
  const available=ft021AvailableFranchises();
  const {mode}=ft021Settings();
  if(mode==='all')return {selected:available.length,total:available.length,all:true};
  return {selected:(ft021SelectedSet()?.size||0),total:available.length,all:false};
}

normalizeProject = function(p=state.project){
  ft021BaseNormalizeProject(p);
  if(!p)return;
  p.settings ||= {};
  if(p.settings.franchiseSelectionMode!=='selected')p.settings.franchiseSelectionMode='all';
  if(!Array.isArray(p.settings.selectedFranchises))p.settings.selectedFranchises=[];
  const valid=new Set(ft021AvailableFranchises());
  p.settings.selectedFranchises=[...new Set(p.settings.selectedFranchises.map(x=>String(x||'').trim()).filter(x=>x&&valid.has(x)))];
  p.settings.franchiseOrganizerSort=ft022ValidSort(p.settings.franchiseOrganizerSort);
};

function ft021UpdateOrganizerButton(){
  const btn=$('#franchiseOrganizerBtn');if(!btn)return;
  const s=ft021SelectionSummary();
  btn.textContent=s.all?'Franquicias: todas':`Franquicias: ${s.selected}`;
  btn.classList.toggle('active-filter',!s.all);
  btn.title=s.all?'Todas las franquicias están visibles':`${s.selected} de ${s.total} franquicias visibles`;
}

applySettings = function(){
  ft021BaseApplySettings();
  ft021UpdateOrganizerButton();
  ft022SyncSortControl();
};


progressNumbers = function(franchise=''){
  if(franchise)return ft021BaseProgressNumbers(franchise);
  const archived=archivedSet();
  const valid=state.characters.filter(c=>!c.missing&&!archived.has(c.id)&&ft021CharacterVisible(c));
  const activeIds=new Set(valid.map(c=>c.id));let classified=0;
  for(const id of allPlacedIds())if(activeIds.has(id))classified++;
  return {total:valid.length,classified,uncategorized:Math.max(0,valid.length-classified),archived:archiveState().ids.length};
};

function ft021PositionPopover(){
  const btn=$('#franchiseOrganizerBtn'),pop=$('#franchiseOrganizerPopover');if(!btn||!pop||pop.hidden)return;
  const r=btn.getBoundingClientRect();
  const width=Math.min(520,Math.max(330,window.innerWidth-20));
  pop.style.width=`${width}px`;
  const left=Math.min(Math.max(10,r.left),Math.max(10,window.innerWidth-width-10));
  pop.style.left=`${left}px`;
  pop.style.top=`${Math.min(window.innerHeight-80,r.bottom+7)}px`;
}
function ft021ClosePopover(){const pop=$('#franchiseOrganizerPopover');if(pop)pop.hidden=true;ft021DraftSelection=null;}
function ft021OpenPopover(){
  const pop=$('#franchiseOrganizerPopover');if(!pop)return;
  const current=ft021SelectedSet();
  ft021DraftSelection=current?new Set(current):new Set(ft021AvailableFranchises());
  pop.hidden=false;
  $('#franchiseOrganizerSearch').value='';
  ft021RenderOrganizerList();
  ft021PositionPopover();
  $('#franchiseOrganizerSearch').focus();
}
function ft021RenderOrganizerList(){
  const box=$('#franchiseOrganizerList');if(!box)return;
  const counts=ft021FranchiseCounts();
  const q=($('#franchiseOrganizerSearch')?.value||'').trim().toLowerCase();
  const mode=ft022SortMode();
  const values=ft021AvailableFranchises().filter(x=>!q||x.toLowerCase().includes(q));
  const alpha=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
  values.sort((a,b)=>{
    if(mode==='alpha-desc')return alpha(b,a);
    if(mode==='count-desc')return (counts.get(b)||0)-(counts.get(a)||0)||alpha(a,b);
    if(mode==='count-asc')return (counts.get(a)||0)-(counts.get(b)||0)||alpha(a,b);
    return alpha(a,b);
  });
  box.innerHTML=values.map(x=>`<label class="franchise-organizer-option"><input type="checkbox" value="${escapeHtml(x)}" ${ft021DraftSelection?.has(x)?'checked':''}><span>${escapeHtml(x)}</span><small>${(counts.get(x)||0).toLocaleString()}</small></label>`).join('') || '<div class="franchise-organizer-empty">No hay franquicias que coincidan.</div>';
  const total=ft021AvailableFranchises().length,selected=ft021DraftSelection?.size||0;
  $('#franchiseOrganizerSummary').textContent=`${selected.toLocaleString()} de ${total.toLocaleString()} seleccionadas`;
};

function ft021ApplyDraft(){
  if(!ft021DraftSelection)return;
  const available=ft021AvailableFranchises();
  if(ft021DraftSelection.size===available.length){
    state.project.settings.franchiseSelectionMode='all';
    state.project.settings.selectedFranchises=[];
  }else{
    state.project.settings.franchiseSelectionMode='selected';
    state.project.settings.selectedFranchises=available.filter(x=>ft021DraftSelection.has(x));
  }
  state.visibleLimit=240;
  ft021ClosePopover();
  render();queueSave();
  const s=ft021SelectionSummary();
  toast(s.all?'Mostrando todas las franquicias':`Mostrando ${s.selected} franquicia${s.selected===1?'':'s'}`);
}
function ft021BindOrganizer(){
  const btn=$('#franchiseOrganizerBtn'),pop=$('#franchiseOrganizerPopover');if(!btn||!pop)return;
  btn.addEventListener('click',e=>{e.stopPropagation();if(pop.hidden)ft021OpenPopover();else ft021ClosePopover();});
  pop.addEventListener('click',e=>e.stopPropagation());
  $('#franchiseOrganizerSearch')?.addEventListener('input',ft021RenderOrganizerList);
  $('#franchiseOrganizerList')?.addEventListener('change',e=>{
    const cb=e.target.closest('input[type=checkbox]');if(!cb||!ft021DraftSelection)return;
    if(cb.checked)ft021DraftSelection.add(cb.value);else ft021DraftSelection.delete(cb.value);
    ft021RenderOrganizerList();
  });
  $('#franchiseOrganizerAll')?.addEventListener('click',()=>{ft021DraftSelection=new Set(ft021AvailableFranchises());ft021RenderOrganizerList();});
  $('#franchiseOrganizerNone')?.addEventListener('click',()=>{ft021DraftSelection=new Set();ft021RenderOrganizerList();});
  $('#franchiseOrganizerCancel')?.addEventListener('click',ft021ClosePopover);
  $('#franchiseOrganizerApply')?.addEventListener('click',ft021ApplyDraft);
  document.addEventListener('click',()=>{if(!pop.hidden)ft021ClosePopover();});
  window.addEventListener('resize',ft021PositionPopover);
  window.addEventListener('scroll',ft021PositionPopover,true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden)ft021ClosePopover();});
  $('#franchiseOrganizerSort')?.addEventListener('change',event=>{
    if(!state.project)return;
    state.project.settings.franchiseOrganizerSort=ft022ValidSort(event.target.value);
    ft021RenderOrganizerList();
    queueSave();
  });
  ft021UpdateOrganizerButton();
}

ft021BindOrganizer();

const FT045_SPECIES={
  'Canine':['Dog','Wolf','Fox','Coyote','Other Canine'],
  'Feline':['Cat','Lion','Tiger','Panther / Leopard','Other Feline'],
  'Bear':[],
  'Panda':[],
  'Rabbit / Hare':[],
  'Rodent':['Mouse / Rat','Squirrel','Beaver','Capybara','Other Rodent'],
  'Primate':['Chimpanzee / Bonobo','Gorilla','Orangutan','Mandrill','Baboon / Gelada','Lemur / Aye-aye','Capuchin','Monkey','Other Primate'],
  'Other Mammal':['Raccoon','Hedgehog','Bat','Hyena','Elephant','Kangaroo / Marsupial','Otter','Skunk','Badger','Koala','Weasel','Giraffe','Rhinoceros','Hippopotamus','Llama / Alpaca','Platypus','Other Mammal'],
  'Hoofed':['Horse / Pony','Deer','Cow / Bull','Pig / Boar','Goat / Sheep','Bison','Other Hoofed'],
  'Bird':['Duck','Penguin','Chicken / Rooster','Eagle / Hawk','Falcon','Owl','Parrot','Crow / Raven','Toucan','Other Bird'],
  'Reptile':['Crocodile / Alligator','Turtle','Snake','Lizard','Chameleon','Komodo Dragon','Other Reptile'],
  'Amphibian':['Frog / Toad','Salamander','Other Amphibian'],
  'Aquatic':['Shark','Fish','Dolphin / Whale','Seal / Sea Lion','Ray','Eel','Lobster / Crustacean','Other Aquatic'],
  'Dragon':['Dragon','Eastern Dragon','Western Dragon','Wyvern'],
  'Dinosaur':[],
  'Insect':[],
  'Arachnid':['Spider','Scorpion','Other Arachnid'],
  'Alien':[],
  'Pokémon':[],
  'Digimon':[],
  'Machine':['Animatronic','Robot / Machine'],
  'Supernatural':['Demon','Spirit / Ghost','Other Supernatural'],
  'Monster / Kaiju':[],
  'Hybrid':[],
  'Other / Unknown':['Other','Unknown']
};

// Fictional umbrella groups can carry a second, morphological species label.
// Example: Pokémon · Rabbit / Hare, Digimon · Dinosaur, Alien · Canine.
const FT048_UMBRELLA_GROUPS=new Set(['Pokémon','Digimon','Alien','Monster / Kaiju','Hybrid']);
const FT048_SKIP_AS_MORPH_GROUPS=new Set(['Pokémon','Digimon','Alien','Monster / Kaiju','Hybrid','Machine','Supernatural','Other / Unknown']);

function ft048UniqueSorted(values){
  return [...new Set((values||[]).map(v=>String(v??'').trim()).filter(Boolean))]
    .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
}
function ft048MorphologyOptions(){
  const out=[];
  try{
    for(const [group,kids] of Object.entries(FT045_SPECIES||{})){
      if(FT048_SKIP_AS_MORPH_GROUPS.has(group))continue;
      out.push(group,...(Array.isArray(kids)?kids:[]));
    }
  }catch(_){}
  // These are useful morphologies even though their primary groups are structural.
  out.push('Machine','Animatronic','Robot / Machine','Supernatural','Demon','Spirit / Ghost','Other Supernatural','Other','Unknown');
  return ft048UniqueSorted(out);
}
function ft048ObservedSpecies(group){
  try{
    const chars=typeof ft045Characters==='function'?ft045Characters():[];
    return ft048UniqueSorted(chars.filter(c=>String(c?.speciesGroup||'').trim()===group)
      .map(c=>String(c?.species||'').trim()).filter(sp=>sp&&sp!==group));
  }catch(_){return [];}
}

    function ft045SpeciesOptionsForGroup(group){
      group=String(group||'').trim();
      if(!group)return [];
      let base=[];
      try{
        base=FT048_UMBRELLA_GROUPS.has(group)?ft048MorphologyOptions():((FT045_SPECIES&&FT045_SPECIES[group])||[]);
      }catch(_){base=[];}
      return ft048UniqueSorted([...base,...ft048ObservedSpecies(group)]);
    };
const FT045_COMPANY_AREAS={
  'Movies':[
    'Disney','Pixar','DreamWorks Animation','Warner Bros.','Sony Pictures Animation','Universal','Illumination',
    'Blue Sky Studios','20th Century Studios','Paramount','MGM','Aardman Animations','Skydance Animation',
    'Marvel','Lucasfilm','DC','Toho'
  ],
  'Anime':[
    'Toei Animation','Studio Pierrot','OLM','Orange','Bones','MAPPA','Trigger','Madhouse','Studio Chizu',
    'TMS Entertainment','White Fox','A-1 Pictures','Fanworks','WIT Studio'
  ],
  'Cartoon':[
    'Cartoon Network Studios','Hanna-Barbera','Warner Bros. Animation','Nickelodeon','Disney Television Animation',
    'Ludo Studio','Hasbro','WildBrain','Xilam Animation','SpindleHorse','Glitch Productions','Sanrio'
  ],
  'Videogames':[
    'Nintendo','The Pokémon Company','SEGA','Capcom','Bandai Namco','Square Enix','Konami',
    'Sony Interactive Entertainment','Microsoft / Xbox','Rare','Activision','Blizzard Entertainment','Ubisoft',
    'Electronic Arts','PopCap','Riot Games','Epic Games','Bethesda','FromSoftware','Atlus','Koei Tecmo','SNK',
    'Supercell','Mojang','HoYoverse','Cygames','Lilith Games','Rayark','Hypergryph','LifeWonders','Hi-Rez Studios',
    'Studio MDHR','Team Cherry','Pocketpair','Larian Studios','Supergiant Games','Devsisters','Re-Logic',
    'Gears for Breakfast','Team Reptile','Telltale Games','Aether Studios','ScottGames / Steel Wool',
    'Thunder Lotus Games','Insomniac Games','Sucker Punch Productions'
  ],
  'Mascots':[
    "Kellogg's",'General Mills','Nestlé','PepsiCo / Frito-Lay','ICEE','Toys“R”Us','Arm & Hammer',
    'Duracell','Energizer','Bad Dragon','U.S. Forest Service','Sports Team / Organization'
  ],
  'Others':['Indie','Unknown']
};

let ft045FilterRaf=0;
let ft045DomObserver=null;
let ft045CompanyDraft=new Set();
let ft045SpeciesDraft=new Set();
let ft045SpeciesExpanded=new Set(['Canine','Feline','Primate','Other Mammal','Hoofed','Bird','Aquatic','Dragon','Arachnid','Pokémon','Digimon','Machine']);

function ft045Esc(v=''){
  if(typeof escapeHtml==='function')return escapeHtml(String(v??''));
  return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function ft045Norm(v=''){
  return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
}
function ft045Character(id){
  try{
    if(typeof ft030Character==='function')return ft030Character(String(id));
    return state?.characterMap?.get?.(String(id))||(state?.characters||[]).find(c=>String(c.id)===String(id))||null;
  }catch(_){return null;}
}
function ft045Characters(){
  try{return (state?.characters||[]).filter(c=>c&&!c.missing);}catch(_){return [];}
}
function ft045CardId(card){
  if(!card)return null;
  if(typeof ft031CardCharacterId==='function')return ft031CardCharacterId(card);
  const ds=card.dataset||{};
  return ds.id||ds.characterId||ds.character||ds.charId||card.getAttribute('data-id')||card.getAttribute('data-character-id')||null;
}
function ft045Settings(){
  if(!state?.project)return null;
  state.project.settings ||= {};
  const s=state.project.settings;
  if(!['all','selected'].includes(s.companySelectionMode))s.companySelectionMode='all';
  if(!Array.isArray(s.selectedCompanies))s.selectedCompanies=[];
  if(!['alpha-asc','alpha-desc','count-desc','count-asc'].includes(s.companyOrganizerSort))s.companyOrganizerSort='alpha-asc';
  if(!['all','selected'].includes(s.speciesSelectionMode))s.speciesSelectionMode='all';
  if(!Array.isArray(s.selectedSpeciesFilters))s.selectedSpeciesFilters=[];
  return s;
}
function ft045QueueSave(){
  try{if(typeof queueSave==='function')queueSave();else if(typeof ft030SaveQueued==='function')ft030SaveQueued();}catch(_){}
}
function ft045Toast(msg){if(typeof toast==='function')toast(msg);else console.info(msg);}

function ft045CompanyArea(name){
  for(const [area,items] of Object.entries(FT045_COMPANY_AREAS))if(items.includes(name))return area;
  return 'Others';
}
function ft045AllCompanyNames(){
  const dynamic=ft045Characters().flatMap(c=>Array.isArray(c.companies)?c.companies:[]).filter(Boolean);
  const fixed=Object.values(FT045_COMPANY_AREAS).flat();
  return [...new Set([...fixed,...dynamic].map(x=>String(x).trim()).filter(Boolean))];
}
function ft045CompanyCounts(){
  const m=new Map();
  for(const c of ft045Characters())for(const x of (Array.isArray(c.companies)?c.companies:[]))m.set(x,(m.get(x)||0)+1);
  return m;
}
function ft045SpeciesCounts(){
  const groups=new Map(),species=new Map();
  for(const c of ft045Characters()){
    const g=String(c.speciesGroup||'').trim(),sp=String(c.species||'').trim();
    if(g)groups.set(g,(groups.get(g)||0)+1);
    if(g&&sp)species.set(`${g}::${sp}`,(species.get(`${g}::${sp}`)||0)+1);
  }
  return {groups,species};
}
function ft045SpeciesKey(group,species){return `s:${group}::${species}`;}
function ft045GroupKey(group){return `g:${group}`;}
function ft045SpeciesFiltersAllSelected(set){return Object.keys(FT045_SPECIES).every(g=>set.has(ft045GroupKey(g)));}

function ft045MatchesMetadata(c,s=ft045Settings()){
  if(!s)return true;
  if(s.companySelectionMode==='selected'){
    const selected=new Set(s.selectedCompanies||[]),companies=Array.isArray(c?.companies)?c.companies:[];
    if(!companies.some(x=>selected.has(x)))return false;
  }
  if(s.speciesSelectionMode==='selected'){
    const selected=new Set(s.selectedSpeciesFilters||[]),g=String(c?.speciesGroup||'').trim(),sp=String(c?.species||'').trim();
    if(!g)return false;
    if(!selected.has(ft045GroupKey(g))&&!selected.has(ft045SpeciesKey(g,sp)))return false;
  }
  return true;
}
function ft045FiltersActive(){const s=ft045Settings();return !!s&&(s.companySelectionMode==='selected'||s.speciesSelectionMode==='selected');}
function ft045ApplyMetadataFilters(){
  const active=ft045FiltersActive();
  document.body.classList.toggle('ft045-metadata-filter-active',active);
  for(const card of document.querySelectorAll('#tiers .character-card,#uncatGrid .character-card')){
    const id=ft045CardId(card),c=ft045Character(id),hide=active&&!ft045MatchesMetadata(c)&&!(card.closest('#uncatGrid')&&quickOverride(id));
    card.classList.toggle('ft045-meta-hidden',hide);
  }
  for(const row of document.querySelectorAll('#tiers .tier-row')){
    if(!active){row.classList.remove('ft045-filter-empty');continue;}
    const cards=[...row.querySelectorAll('.character-card')];
    row.classList.toggle('ft045-filter-empty',cards.length>0&&!cards.some(x=>!x.classList.contains('ft045-meta-hidden')));
  }
  ft045UpdateButtons();
  try{if(typeof ft031QueueSearchApply==='function')ft031QueueSearchApply();}catch(_){}
}
function ft045QueueFilter(){if(ft045FilterRaf)return;ft045FilterRaf=requestAnimationFrame(()=>{ft045FilterRaf=0;ft045ApplyMetadataFilters();});}

function ft045UpdateButtons(){
  const s=ft045Settings();if(!s)return;
  const cb=document.querySelector('#ft045CompanyOrganizerBtn');
  const sb=document.querySelector('#ft045SpeciesOrganizerBtn');
  if(cb){
    const active=s.companySelectionMode==='selected';
    cb.classList.toggle('active-filter',active);
    cb.textContent=active?`Studio / Company: ${(s.selectedCompanies||[]).length}`:'Studio / Company: todos';
  }
  if(sb){
    const active=s.speciesSelectionMode==='selected';
    sb.classList.toggle('active-filter',active);
    sb.textContent=active?`Especies: ${(s.selectedSpeciesFilters||[]).length}`:'Especies: todas';
  }
}

function ft045PositionPopover(pop,button,width=560){
  const r=button.getBoundingClientRect(),pad=10,w=Math.min(width,window.innerWidth-pad*2);
  pop.style.width=`${w}px`;
  pop.style.left=`${Math.max(pad,Math.min(window.innerWidth-w-pad,r.left))}px`;
  pop.style.top=`${Math.min(window.innerHeight-120,r.bottom+7)}px`;
}
function ft045CloseOrganizers(){
  for(const id of ['ft045CompanyOrganizerPopover','ft045SpeciesOrganizerPopover']){const el=document.querySelector('#'+id);if(el)el.hidden=true;}
}

function ft045SortCompanies(items,sort,counts){
  const arr=[...items];
  const alpha=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'});
  if(sort==='alpha-desc')return arr.sort((a,b)=>alpha(b,a));
  if(sort==='count-desc')return arr.sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0)||alpha(a,b));
  if(sort==='count-asc')return arr.sort((a,b)=>(counts.get(a)||0)-(counts.get(b)||0)||alpha(a,b));
  return arr.sort(alpha);
}
function ft045RenderCompanyOrganizer(){
  const box=document.querySelector('#ft045CompanyOrganizerList');if(!box)return;
  const q=ft045Norm(document.querySelector('#ft045CompanyOrganizerSearch')?.value||'');
  const counts=ft045CompanyCounts(),s=ft045Settings(),sort=s?.companyOrganizerSort||'alpha-asc';
  const all=ft045AllCompanyNames();
  const grouped={};for(const area of Object.keys(FT045_COMPANY_AREAS))grouped[area]=[];
  for(const name of all){const area=ft045CompanyArea(name);(grouped[area]||= []).push(name);}
  let html='';
  for(const area of Object.keys(FT045_COMPANY_AREAS)){
    let items=ft045SortCompanies(grouped[area]||[],sort,counts).filter(name=>!q||ft045Norm(`${area} ${name}`).includes(q));
    if(!items.length)continue;
    html+=`<section class="ft045-company-area"><div class="ft045-area-title">${ft045Esc(area)}</div><div class="ft045-area-grid">`;
    html+=items.map(name=>`<label class="ft045-organizer-option ${(counts.get(name)||0)===0?'zero':''}"><input type="checkbox" data-ft045-company="${ft045Esc(name)}" ${ft045CompanyDraft.has(name)?'checked':''}><span>${ft045Esc(name)}</span><small>${(counts.get(name)||0).toLocaleString()}</small></label>`).join('');
    html+='</div></section>';
  }
  box.innerHTML=html||'<div class="ft045-organizer-empty">No hay coincidencias.</div>';
  const summary=document.querySelector('#ft045CompanyOrganizerSummary');if(summary)summary.textContent=`${ft045CompanyDraft.size.toLocaleString()} seleccionados`;
}
function ft045OpenCompanyOrganizer(){
  const pop=document.querySelector('#ft045CompanyOrganizerPopover'),btn=document.querySelector('#ft045CompanyOrganizerBtn'),s=ft045Settings();if(!pop||!btn||!s)return;
  ft045CloseOrganizers();
  const all=ft045AllCompanyNames();ft045CompanyDraft=new Set(s.companySelectionMode==='all'?all:s.selectedCompanies||[]);
  const sort=document.querySelector('#ft045CompanyOrganizerSort');if(sort)sort.value=s.companyOrganizerSort||'alpha-asc';
  const search=document.querySelector('#ft045CompanyOrganizerSearch');if(search)search.value='';
  ft045RenderCompanyOrganizer();pop.hidden=false;ft045PositionPopover(pop,btn,610);search?.focus();
}
function ft045ApplyCompanyOrganizer(){
  const s=ft045Settings(),all=ft045AllCompanyNames();if(!s)return;
  const allSelected=all.length>0&&all.every(x=>ft045CompanyDraft.has(x));
  s.companySelectionMode=allSelected?'all':'selected';s.selectedCompanies=allSelected?[]:[...ft045CompanyDraft];
  ft045QueueSave();document.querySelector('#ft045CompanyOrganizerPopover').hidden=true;ft045QueueFilter();
}

function ft045GroupSelectionState(group,set){
  const kids=ft045SpeciesOptionsForGroup(group);
  if(set.has(ft045GroupKey(group)))return {checked:true,indeterminate:false};
  if(!kids.length)return {checked:false,indeterminate:false};
  const n=kids.filter(sp=>set.has(ft045SpeciesKey(group,sp))).length;
  return {checked:n===kids.length&&n>0,indeterminate:n>0&&n<kids.length};
}
function ft045RenderSpeciesOrganizer(){
  const box=document.querySelector('#ft045SpeciesOrganizerList');if(!box)return;
  const q=ft045Norm(document.querySelector('#ft045SpeciesOrganizerSearch')?.value||''),counts=ft045SpeciesCounts();
  let html='';
  for(const group of Object.keys(FT045_SPECIES)){
    const kids=ft045SpeciesOptionsForGroup(group);
    const matchingKids=kids.filter(sp=>!q||ft045Norm([group,sp,language.taxonomy(group),language.taxonomy(sp)].join(" ")).includes(q));
    const groupMatches=!q||ft045Norm(group+" "+language.taxonomy(group)).includes(q);
    if(!groupMatches&&!matchingKids.length)continue;
    const state=ft045GroupSelectionState(group,ft045SpeciesDraft),expand=q?true:ft045SpeciesExpanded.has(group);
    html+=`<section class="ft045-species-group" data-ft045-group-section="${ft045Esc(group)}">`;
    html+=`<div class="ft045-species-group-row">${kids.length?`<button type="button" class="ft045-chevron" data-ft045-toggle-group="${ft045Esc(group)}">${expand?'▾':'▸'}</button>`:'<span class="ft045-chevron-spacer"></span>'}<label><input type="checkbox" data-ft045-group="${ft045Esc(group)}" ${state.checked?'checked':''}><strong>${ft045Esc(group)}</strong><small>${(counts.groups.get(group)||0).toLocaleString()}</small></label></div>`;
    if(kids.length&&expand){
      const shown=q?matchingKids:kids;
      html+=`<div class="ft045-species-children">${shown.map(sp=>`<label class="ft045-organizer-option ${(counts.species.get(`${group}::${sp}`)||0)===0?'zero':''}"><input type="checkbox" data-ft045-species-group="${ft045Esc(group)}" data-ft045-species="${ft045Esc(sp)}" ${(ft045SpeciesDraft.has(ft045GroupKey(group))||ft045SpeciesDraft.has(ft045SpeciesKey(group,sp)))?'checked':''}><span>${ft045Esc(sp)}</span><small>${(counts.species.get(`${group}::${sp}`)||0).toLocaleString()}</small></label>`).join('')}</div>`;
    }
    html+='</section>';
  }
  box.innerHTML=html||'<div class="ft045-organizer-empty">No hay coincidencias.</div>';
  for(const input of box.querySelectorAll('[data-ft045-group]')){const st=ft045GroupSelectionState(input.dataset.ft045Group,ft045SpeciesDraft);input.indeterminate=st.indeterminate;}
  const summary=document.querySelector('#ft045SpeciesOrganizerSummary');if(summary)summary.textContent=`${ft045SpeciesDraft.size.toLocaleString()} filtros seleccionados`;
}
function ft045OpenSpeciesOrganizer(){
  const pop=document.querySelector('#ft045SpeciesOrganizerPopover'),btn=document.querySelector('#ft045SpeciesOrganizerBtn'),s=ft045Settings();if(!pop||!btn||!s)return;
  ft045CloseOrganizers();
  ft045SpeciesDraft=new Set(s.speciesSelectionMode==='all'?Object.keys(FT045_SPECIES).map(ft045GroupKey):s.selectedSpeciesFilters||[]);
  const search=document.querySelector('#ft045SpeciesOrganizerSearch');if(search)search.value='';
  ft045RenderSpeciesOrganizer();pop.hidden=false;ft045PositionPopover(pop,btn,590);search?.focus();
}
function ft045ApplySpeciesOrganizer(){
  const s=ft045Settings();if(!s)return;
  const all=ft045SpeciesFiltersAllSelected(ft045SpeciesDraft);
  s.speciesSelectionMode=all?'all':'selected';s.selectedSpeciesFilters=all?[]:[...ft045SpeciesDraft];
  ft045QueueSave();document.querySelector('#ft045SpeciesOrganizerPopover').hidden=true;ft045QueueFilter();
}
function ft045ToggleSpeciesGroup(group,checked){
  const gk=ft045GroupKey(group),kids=ft045SpeciesOptionsForGroup(group);
  ft045SpeciesDraft.delete(gk);for(const sp of kids)ft045SpeciesDraft.delete(ft045SpeciesKey(group,sp));
  if(checked)ft045SpeciesDraft.add(gk);
}
function ft045ToggleSpeciesLeaf(group,sp,checked){
  const gk=ft045GroupKey(group),kids=ft045SpeciesOptionsForGroup(group);
  if(ft045SpeciesDraft.has(gk)){
    ft045SpeciesDraft.delete(gk);
    for(const child of kids)if(child!==sp||checked)ft045SpeciesDraft.add(ft045SpeciesKey(group,child));
  }else{
    const key=ft045SpeciesKey(group,sp);if(checked)ft045SpeciesDraft.add(key);else ft045SpeciesDraft.delete(key);
  }
  if(kids.length&&kids.every(child=>ft045SpeciesDraft.has(ft045SpeciesKey(group,child)))){
    for(const child of kids)ft045SpeciesDraft.delete(ft045SpeciesKey(group,child));ft045SpeciesDraft.add(gk);
  }
}

function ft045InjectOrganizers(){
  if(document.querySelector('#ft045CompanyOrganizerBtn'))return;
  const franchiseBtn=document.querySelector('#franchiseOrganizerBtn'),search=document.querySelector('.catalog-global-search');if(!franchiseBtn)return;
  const companyBtn=document.createElement('button');companyBtn.id='ft045CompanyOrganizerBtn';companyBtn.type='button';companyBtn.className='btn secondary franchise-organizer-inline';companyBtn.textContent='Studio / Company: todos';
  const speciesBtn=document.createElement('button');speciesBtn.id='ft045SpeciesOrganizerBtn';speciesBtn.type='button';speciesBtn.className='btn secondary franchise-organizer-inline';speciesBtn.textContent='Especies: todas';
  const parent=franchiseBtn.parentNode;parent.insertBefore(companyBtn,search||franchiseBtn.nextSibling);parent.insertBefore(speciesBtn,search||companyBtn.nextSibling);
  document.body.insertAdjacentHTML('beforeend',`<div id="ft045CompanyOrganizerPopover" class="ft045-organizer-popover" hidden>
    <div class="franchise-organizer-head"><div><strong>Organizar por Studio / Company</strong><span id="ft045CompanyOrganizerSummary" class="muted">—</span></div><button id="ft045CompanyOrganizerClose" type="button" class="icon-btn">×</button></div>
    <input id="ft045CompanyOrganizerSearch" class="search" type="search" placeholder="Buscar Studio / Company…" />
    <div class="franchise-organizer-tools"><button id="ft045CompanyOrganizerAll" class="mini-btn" type="button">Seleccionar todas</button><button id="ft045CompanyOrganizerNone" class="mini-btn" type="button">Ninguna</button><label class="franchise-organizer-sort">Orden<select id="ft045CompanyOrganizerSort"><option value="alpha-asc">A → Z</option><option value="alpha-desc">Z → A</option><option value="count-desc">Más imágenes primero</option><option value="count-asc">Menos imágenes primero</option></select></label></div>
    <div id="ft045CompanyOrganizerList" class="ft045-organizer-list"></div>
    <div class="franchise-organizer-foot"><span class="muted">Las áreas solo organizan la lista: Movies, Anime, Cartoon, Videogames, Mascots y Others.</span><button id="ft045CompanyOrganizerApply" class="btn" type="button">Aplicar</button></div>
  </div>
  <div id="ft045SpeciesOrganizerPopover" class="ft045-organizer-popover" hidden>
    <div class="franchise-organizer-head"><div><strong>Organizar por especies</strong><span id="ft045SpeciesOrganizerSummary" class="muted">—</span></div><button id="ft045SpeciesOrganizerClose" type="button" class="icon-btn">×</button></div>
    <input id="ft045SpeciesOrganizerSearch" class="search" type="search" placeholder="Buscar grupo o especie…" />
    <div class="franchise-organizer-tools"><button id="ft045SpeciesOrganizerAll" class="mini-btn" type="button">Seleccionar todas</button><button id="ft045SpeciesOrganizerNone" class="mini-btn" type="button">Ninguna</button><button id="ft045SpeciesExpandAll" class="mini-btn" type="button">Expandir todo</button><button id="ft045SpeciesCollapseAll" class="mini-btn" type="button">Colapsar todo</button></div>
    <div id="ft045SpeciesOrganizerList" class="ft045-organizer-list ft045-species-list"></div>
    <div class="franchise-organizer-foot"><span class="muted">Marca un grupo completo o abre la flecha para elegir especies concretas.</span><button id="ft045SpeciesOrganizerApply" class="btn" type="button">Aplicar</button></div>
  </div>`);
}

function ft045Bind(){
  document.querySelector('#ft045CompanyOrganizerBtn')?.addEventListener('click',ft045OpenCompanyOrganizer);
  document.querySelector('#ft045SpeciesOrganizerBtn')?.addEventListener('click',ft045OpenSpeciesOrganizer);
  document.querySelector('#ft045CompanyOrganizerClose')?.addEventListener('click',()=>document.querySelector('#ft045CompanyOrganizerPopover').hidden=true);
  document.querySelector('#ft045SpeciesOrganizerClose')?.addEventListener('click',()=>document.querySelector('#ft045SpeciesOrganizerPopover').hidden=true);
  document.querySelector('#ft045CompanyOrganizerSearch')?.addEventListener('input',ft045RenderCompanyOrganizer);
  document.querySelector('#ft045CompanyOrganizerSort')?.addEventListener('change',e=>{const s=ft045Settings();if(s){s.companyOrganizerSort=e.target.value;ft045RenderCompanyOrganizer();}});
  document.querySelector('#ft045CompanyOrganizerList')?.addEventListener('change',e=>{const i=e.target.closest('[data-ft045-company]');if(!i)return;const name=i.dataset.ft045Company;if(i.checked)ft045CompanyDraft.add(name);else ft045CompanyDraft.delete(name);ft045RenderCompanyOrganizer();});
  document.querySelector('#ft045CompanyOrganizerAll')?.addEventListener('click',()=>{ft045CompanyDraft=new Set(ft045AllCompanyNames());ft045RenderCompanyOrganizer();});
  document.querySelector('#ft045CompanyOrganizerNone')?.addEventListener('click',()=>{ft045CompanyDraft.clear();ft045RenderCompanyOrganizer();});
  document.querySelector('#ft045CompanyOrganizerApply')?.addEventListener('click',ft045ApplyCompanyOrganizer);
  document.querySelector('#ft045SpeciesOrganizerSearch')?.addEventListener('input',ft045RenderSpeciesOrganizer);
  document.querySelector('#ft045SpeciesOrganizerList')?.addEventListener('click',e=>{const b=e.target.closest('[data-ft045-toggle-group]');if(!b)return;const g=b.dataset.ft045ToggleGroup;if(ft045SpeciesExpanded.has(g))ft045SpeciesExpanded.delete(g);else ft045SpeciesExpanded.add(g);ft045RenderSpeciesOrganizer();});
  document.querySelector('#ft045SpeciesOrganizerList')?.addEventListener('change',e=>{
    const g=e.target.closest('[data-ft045-group]');if(g){ft045ToggleSpeciesGroup(g.dataset.ft045Group,g.checked);ft045RenderSpeciesOrganizer();return;}
    const sp=e.target.closest('[data-ft045-species]');if(sp){ft045ToggleSpeciesLeaf(sp.dataset.ft045SpeciesGroup,sp.dataset.ft045Species,sp.checked);ft045RenderSpeciesOrganizer();}
  });
  document.querySelector('#ft045SpeciesOrganizerAll')?.addEventListener('click',()=>{ft045SpeciesDraft=new Set(Object.keys(FT045_SPECIES).map(ft045GroupKey));ft045RenderSpeciesOrganizer();});
  document.querySelector('#ft045SpeciesOrganizerNone')?.addEventListener('click',()=>{ft045SpeciesDraft.clear();ft045RenderSpeciesOrganizer();});
  document.querySelector('#ft045SpeciesExpandAll')?.addEventListener('click',()=>{ft045SpeciesExpanded=new Set(Object.keys(FT045_SPECIES).filter(g=>ft045SpeciesOptionsForGroup(g).length));ft045RenderSpeciesOrganizer();});
  document.querySelector('#ft045SpeciesCollapseAll')?.addEventListener('click',()=>{ft045SpeciesExpanded.clear();ft045RenderSpeciesOrganizer();});
  document.querySelector('#ft045SpeciesOrganizerApply')?.addEventListener('click',ft045ApplySpeciesOrganizer);
  document.addEventListener('pointerdown',e=>{for(const [pid,bid] of [['ft045CompanyOrganizerPopover','ft045CompanyOrganizerBtn'],['ft045SpeciesOrganizerPopover','ft045SpeciesOrganizerBtn']]){const p=document.querySelector('#'+pid);if(p&&!p.hidden&&!p.contains(e.target)&&!document.querySelector('#'+bid)?.contains(e.target))p.hidden=true;}},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')ft045CloseOrganizers();});
  window.addEventListener('resize',ft045CloseOrganizers);
}

function ft045PatchSearchMetadata(){
  try{
    if(typeof ft031CharacterMetadataText!=='function'||ft031CharacterMetadataText.ft045Wrapped)return;
    const base=ft031CharacterMetadataText;
    const wrapped=function(id){const c=ft045Character(id);return [base(id),...(c?.companies||[]),c?.speciesGroup,c?.species].filter(Boolean).join(' ');};
    wrapped.ft045Wrapped=true;ft031CharacterMetadataText=wrapped;
  }catch(_){}
}
function ft046NodeTouchesCatalog(node){
  if(!node||node.nodeType!==1)return false;
  if(node.matches?.('.character-card,.tier-row,#tiers,#uncatGrid'))return true;
  return !!node.querySelector?.('.character-card,.tier-row');
}
function ft046InstallLeanMetadataObserver(){
  try{
    if(typeof ft045DomObserver!=='undefined'&&ft045DomObserver){ft045DomObserver.disconnect();ft045DomObserver=null;}
    const target=document.querySelector('#workspace');if(!target||typeof MutationObserver==='undefined')return;
    ft045DomObserver=new MutationObserver(records=>{
      try{if(typeof ft045FiltersActive==='function'&&!ft045FiltersActive())return;}catch(_){}
      for(const r of records){
        const nodes=[...(r.addedNodes||[]),...(r.removedNodes||[])];
        if(nodes.some(ft046NodeTouchesCatalog)){try{ft045QueueFilter?.();}catch(_){}break;}
      }
    });
    ft045DomObserver.observe(target,{childList:true,subtree:true});
  }catch(e){console.warn('[v0.4.7] Could not install lean metadata observer',e);}
}

function bindMetadataFilters(){
  ft045InjectOrganizers();
  ft045Bind();
  ft045PatchSearchMetadata();
  ft046InstallLeanMetadataObserver();
}
bindMetadataFilters();
