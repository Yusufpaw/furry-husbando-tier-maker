// Storage schema is independent of project JSON and application versions.
function webLibrary(){
  const scope='furry-tier-maker:'+new URL('.',location.href).pathname;
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(scope):null;
  const tab=crypto.randomUUID(), peers=new Set();
  const fresh=()=>({schemaVersion:1,appVersion:APP_VERSION,tiers:[],tierContents:{},settings:{panelPosition:initialPanelPosition()}});
  const item=(name='',id=crypto.randomUUID())=>({id,name});
  let db, index, release, ready=false, switching=false, disabled=false;
  let request=null, recovered=false;
  const primary=()=>!!release&&!disabled;
  const tell=(type,target)=>channel?.postMessage({type,tab,target});
  function claim(){
    if(!navigator.locks||!channel||disabled)return Promise.resolve(false);
    return new Promise(resolve=>navigator.locks.request(scope,{ifAvailable:true},lock=>{
      if(!lock)return resolve(false);
      return new Promise(done=>{release=done;resolve(true)});
    }).catch(()=>resolve(false)));
  }
  function leave(){
    release?.();release=null;
    tell('left');
  }
  function stop(){
    document.body.inert=false;
    disabled=true;
    db?.close();
    leave();
    notice();
  }
  function open(){
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open(scope,1);
      r.onupgradeneeded=event=>{
        if(event.oldVersion===0)r.result.createObjectStore('library');
      };
      r.onblocked=()=>{disabled=true;reject(Error('Blocked'))};
      r.onerror=()=>reject(r.error);
      r.onsuccess=()=>{
        db=r.result;
        if(disabled){db.close();return}
        db.onversionchange=stop;
        db.onclose=stop;
        resolve();
      };
    });
  }
  // Check the manifest revision inside the same transaction as every mutation.
  function transact(keys,mutate){
    return new Promise((resolve,reject)=>{
      if(mutate&&!primary())throw Error('Read only');
      const tx=db.transaction('library',mutate?'readwrite':'readonly');
      const store=tx.objectStore('library');
      let next,error,values;
      const head=store.get('index');
      head.onsuccess=()=>{
        next=head.result;
        const reads=keys.map(k=>store.get(k));
        const apply=()=>{
          try{
            values=reads.map(r=>r.result);
            if(!mutate)return;
            if(!primary()||next?.revision!==index?.revision)throw Error('Revision conflict');
            next=mutate(store,next,...values)||next;
            next.revision=(next.revision||0)+1;
            store.put(next,'index');
          }catch(e){error=e;tx.abort()}
        };
        if(reads.length)reads.at(-1).onsuccess=apply;
        else apply();
      };
      tx.onabort=()=>reject(error||tx.error||Error('Abort'));
      tx.oncomplete=()=>{if(mutate)index=next;resolve([next,...values])};
    });
  }
  async function load(){
    try{
      if(ready){
        if(!primary())return structuredClone(state.project);
        const [,saved]=await transact([index.active]);
        return saved;
      }
      await open();
      await claim();
      [index]=await transact([]);
      if(!index&&primary()){
        const first=item();
        await transact([],s=>{
          s.put(fresh(),first.id);
          return {active:first.id,lists:[first]};
        });
      }
      if(!index)return fresh();
      const id=index.active;
      const [,p,prev,backup]=await transact([id,'prev:'+id,'backup:'+id]);
      for(const value of [p,prev,backup]){
        try{
          const result=parseProjectBackup(JSON.stringify(value));
          if(value!==p){recovered=true;toast('Recuperada la última copia válida')}
          return result;
        }catch(e){console.warn(e)}
      }
      throw Error('No valid project');
    }catch(e){console.error(e);stop();return fresh()}
  }
  async function write(body){
    if(switching)throw Error('Switch pending');
    if(!primary()){

      notice();
      if(disabled)throw Error('Unavailable');
      return;
    }
    const id=index.active, candidate=JSON.parse(body);
    validateRanking(candidate);
    await transact([id],(s,m,old)=>{
      if(m.active!==id)throw Error('Wrong project');
      if(!recovered&&JSON.stringify(old)!==body)s.put(old,'prev:'+id);
      s.put(candidate,id);
    });
    recovered=false;
  }
  function notice(){
    if(!ready)return;
    const bar=document.querySelector('#tabNotice');
    bar.replaceChildren();
    bar.hidden=primary()&&!peers.size;
    document.querySelector('#listTabs')?.toggleAttribute('inert',!primary());
    if(bar.hidden)return;
    bar.append(language.translate(disabled?'Almacenamiento no disponible. Exporta un JSON y vuelve a abrir la página.':primary()?
      'Otra pestaña abierta. Esta guarda los cambios. Puedes gestionar varias listas aquí.':
      'Modo temporal. Los cambios se perderán al cerrar o recargar. Exporta JSON o gestiona varias listas en la pestaña principal.'));
    if(!primary()&&!disabled&&navigator.locks&&channel){
      const b=document.createElement('button');
      b.textContent=language.translate('Tomar control');
      b.onclick=take;
      bar.append(b);
    }
  }
  async function flush(){
    while(unsaved){
      if(state.saveTimer||!state.saving){if(!await saveProject())throw Error('Save failed')}
      await writeTail;
      if(unsaved&&!state.saving&&!state.saveTimer)throw Error('Save failed');
    }
  }
  async function take(){
    if(request||switching||primary())return;
    await flush();
    const choice=await choose('Tomar control',['Guardar como lista nueva','Descartar y leer la última versión']);
    if(choice<0)return;
    await flush();
    request={choice};
    document.body.inert=true;
    if(await claim())return transfer();
    tell('take');
    setTimeout(()=>{if(request&&!primary()){document.body.inert=false;request=null;toast('No se pudo tomar el control. Reintenta.')}},5000);
  }
  async function transfer(){
    const {choice}=request;
    request=null;
    switching=true;document.body.inert=true;
    try{
      await writeTail;
      [index]=await transact([]);
      if(!index)throw Error('Reload');
      if(choice===0){
        const entry=item(language.translate('Copia temporal'));
        const copy=structuredClone(state.project);
        validateRanking(copy);
        await transact([],(s,m)=>{s.add(copy,entry.id);m.lists.push(entry);m.active=entry.id});
      }
      reload();
    }catch(e){document.body.inert=false;leave();switching=false;notice();toast('No se pudo tomar el control. Reintenta.')}
  }
  function reload(){
    switching=true;
    clearTimeout(state.saveTimer);
    unsaved=false;
    location.reload();
  }
  if(channel)channel.onmessage=async({data:{tab:id,type,target}})=>{
    if(type==='left')peers.delete(id);else peers.add(id);
    if(type==='hello')tell('here');
    if(type==='take'&&primary()&&ready&&!switching&&!document.body.inert){
      try{
        await flush();
        if(unsaved||switching)return;
        leave();
        setSave('Modo temporal');
        tell('grant',id);
      }catch{toast('Cambios sin guardar. Pulsa el estado para reintentar.')}
    }
    if(type==='grant'&&target===tab&&request&&await claim())return transfer();
    notice();
  };
  const nameOf=e=>e.name||language.translate('Mi lista de tiers');
  const current=()=>index.lists.find(e=>e.id===index.active);
  const historyKey=id=>scope+':undo:'+id;
  function historyForList(){
    if(!primary())return;
    try{
      const key=historyKey(index.active);
      const data=JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      if(data?.current===timeline.current){
        timeline.undo=data.undo.slice(-HISTORY_LIMIT);timeline.redo=data.redo.slice(-HISTORY_LIMIT);updateHistoryButtons();
      }
    }catch(e){console.warn(e)}
  }
  async function change(keys,fn,reset=false){
    if(switching||!primary())throw Error('Read only');
    document.body.inert=true;
    try{
      await flush();
      switching=true;
      const id=index.active;
      if(!reset&&timeline.current){
        try{
          const {current,undo,redo}=timeline;
          sessionStorage.setItem(historyKey(id),JSON.stringify({current,undo,redo}));
        }catch{if(!language.confirm('No cabe el historial temporal. ¿Continuar?'))throw Error('Cancelled')}
      }
      await transact(keys,fn);
      reload();
    }catch(e){
      document.body.inert=false;switching=false;
      console.error(e);toast('No se pudo cambiar de lista');throw e;
    }
  }
  async function checkpoint(){
    if(!primary())return;
    await flush();
    const id=index.active;
    await transact([],s=>{s.put(structuredClone(state.project),'backup:'+id)});
  }
  function append(entries,active=0){
    return change([],(s,m)=>{
      const items=entries.map(({name,project})=>{
        const entry=item(name);
        s.add(project,entry.id);
        return entry;
      });
      m.lists.push(...items);
      m.active=items[active].id;
    });
  }
  function restore(){
    return change([], (s,m)=>{
      const {entry,position}=m.trash;
      m.lists.splice(position,0,entry);
      m.active=entry.id;
      delete m.trash;
    });
  }
  async function remove(){
    const last=index.lists.length===1;
    if(!await backupChoice(last?'¿Restablecer la última lista?':'¿Eliminar la lista activa?'))return;
    await change([], (s,m)=>{
      if(m.trash){
        const old=m.trash.entry.id;
        for(const key of [old,'prev:'+old,'backup:'+old])s.delete(key);
      }
      const position=m.lists.findIndex(e=>e.id===m.active);
      m.trash={entry:m.lists.splice(position,1)[0],position};
      if(last){const entry=item();s.add(fresh(),entry.id);m.lists.push(entry)}
      m.active=m.lists[Math.max(0,position-1)].id;
    });
  }
  function editList(rename=false){
    const dialog=document.createElement('dialog');
    dialog.className='modal list-choice';
    dialog.innerHTML='<form><h2></h2><label>Nombre de lista<input class="search" maxlength="100" autocomplete="off" required></label>'+
      (rename?'':'<fieldset><label><input type="radio" name="source" value="blank" checked>Lista vacía</label><label><input type="radio" name="source" value="file">Importar JSON</label><label><input type="radio" name="source" value="author">Ranking del autor</label></fieldset>')+
      '<p role="alert"></p><button class="btn secondary" type="button">Cancelar</button><button class="btn" type="submit"></button></form>';
    const form=dialog.firstElementChild,input=form.querySelector('.search'),action=rename?'Renombrar':'Crear lista';
    form.querySelector('h2').textContent=form.querySelector('[type=submit]').textContent=action;
    input.value=rename?nameOf(current()):language.translate('Mi lista de tiers')+' '+(index.lists.length+1);
    form.querySelector('[type=button]').onclick=()=>dialog.close();
    form.onsubmit=async event=>{
      event.preventDefault();
      const name=input.value.trim(),error=form.querySelector('p');
      if(!name){error.textContent='Escribe un nombre';input.focus();return}
      if(!primary()||switching){error.textContent='Modo temporal';return}
      if(dialog.ariaBusy==='true')return;
      dialog.ariaBusy='true';
      try{
        if(rename){
          await flush();
          await transact([],(_,m)=>{m.lists.find(e=>e.id===m.active).name=name});
          tabs();
        }else if(form.elements.source.value==='file'){
          // Keep this selection scoped to the dialog, even on file picker cancellation.
          const picker=document.createElement('input');
          picker.type='file';picker.accept='application/json,.json';picker.hidden=true;
          form.querySelector('input[type=file]')?.remove();
          form.append(picker);
          picker.onchange=async()=>{
            const file=picker.files[0];
            if(!file||!dialog.open||picker.disabled)return;
            picker.disabled=true;dialog.ariaBusy='true';
            const submit=form.querySelector('[type=submit]');
            submit.disabled=true;
            try{
              const text=await file.text();
              if(!dialog.open)return;
              if(!primary()||switching)throw Error('Modo temporal');
              await importLists(text,name);
              dialog.close();
            }catch(e){console.error(e);error.textContent='No se pudo leer el respaldo'}
            finally{dialog.ariaBusy='false';submit.disabled=false;picker.remove()}
          };
          picker.click();
          return;
        }else if(form.elements.source.value==='author'){
          await loadAuthorRanking(name);
        }else{
          await append([{name,project:fresh()}]);
        }
        dialog.close();
      }catch(e){console.error(e);error.textContent='No se pudo cambiar de lista'}finally{dialog.ariaBusy='false'}
    };
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    input.select();
  }
  function tabs(){
    let bar=document.querySelector('#listTabs');
    if(!bar){
      bar=document.createElement('nav');bar.id='listTabs';
      document.querySelector('.catalog-global-search').after(bar);
    }
    bar.replaceChildren();
    if(!primary()||!index)return;
    function button(parent,text,title,fn){
      const b=document.createElement('button');
      b.type='button';b.className='btn secondary';b.textContent=text;
      b.title=parent===strip?title:language.translate(title);b.setAttribute('aria-label',b.title);b.onclick=()=>Promise.resolve().then(fn).catch(e=>{console.error(e);toast('No se pudo cambiar de lista')});
      parent.append(b);return b;
    }
    const strip=document.createElement('div');bar.append(strip);
    for(const e of index.lists){
      const b=button(strip,nameOf(e),nameOf(e),()=>e.id!==index.active&&change([],(_,m)=>{m.active=e.id}));
      b.setAttribute('translate','no');
      if(e.id===index.active){b.setAttribute('aria-current','page');strip.scrollLeft=b.offsetLeft-strip.offsetLeft}
    }
    button(bar,'+','Crear lista',()=>editList());
    button(bar,'✎','Renombrar',()=>editList(true));
    button(bar,'🗑','Eliminar lista',remove);
    if(index.trash)button(bar,'↶','Recuperar lista eliminada',restore);
    button(bar,'⟲','Recuperar copia anterior',async()=>{
      const id=index.active;
      const [,backup,prev]=await transact(['backup:'+id,'prev:'+id]);
      if(!backup&&!prev)return toast('Sin respaldo');
      const p=parseProjectBackup(JSON.stringify(backup||prev));
      await append([{name:nameOf(current())+' ↶',project:p}]);
    });
  }
  async function exportLists(){
    if(!primary()||index.lists.length===1)return downloadProject();
    const entries=[current(),...index.lists.filter(e=>e.id!==index.active)];
    const n=await choose('Exportar JSON',[...entries.map(nameOf),'Todas las listas']);
    if(n<0)return;
    if(n===0)return downloadProject();
    const all=n===entries.length;
    const selected=all?index.lists:[entries[n]];
    const [, ...data]=await transact(selected.map(e=>e.id));
    const lists=selected.map((e,i)=>({...e,project:e.id===index.active?state.project:data[i]}));
    downloadProject(all?{format:'ftm-lists',version:1,active:index.active,lists}:lists[0].project);
  }
  async function importLists(text,asNew=''){
    let doc;try{doc=JSON.parse(text)}catch{throw Error('No se pudo leer el respaldo')}
    if(doc?.format==='ftm-lists'){
      if(!primary()||doc.version!==1||!Array.isArray(doc.lists)||!doc.lists.length)throw Error('Respaldo múltiple inválido');
      const seen=new Set();
      const entries=doc.lists.map(e=>{
        if(!validKey(e.id)||seen.has(e.id)||typeof e.name!=='string'||e.name.length>100)throw Error('Listado inválido');
        seen.add(e.id);
        return {name:e.name,project:parseProjectBackup(JSON.stringify(e.project))};
      });
      if(!seen.has(doc.active))throw Error('Lista activa inválida');
      if(language.confirm('¿Añadir todas como listas nuevas?'))await append(entries,doc.lists.findIndex(e=>e.id===doc.active));
      return;
    }
    const p=parseProjectBackup(text);
    const direct=!asNew&&canReplaceEmptyList(state.project,{replacingProject:true});
    const n=direct?1:asNew?0:await choose('Importar JSON',['Guardar como lista nueva','Sustituir lista activa']);
    if(n===0)return append([{name:asNew||language.translate('Lista importada'),project:p}]);
    if(n===1&&(direct||await backupChoice('¿Sustituir la lista activa?'))){
      await change([], (s,m)=>{
        if(direct&&!canReplaceEmptyList(state.project,{replacingProject:true}))throw Error('La lista activa ha cambiado');
        s.put(state.project,'backup:'+m.active);
        s.put(p,m.active);
      },true);
    }
  }
  async function backupChoice(title){
    const n=await choose(title,['Guardar respaldo JSON y continuar','Continuar sin descargar']);
    if(n===0)downloadProject();
    return n>=0;
  }
  function start(){
    tabs();historyForList();showCatalogChanges();
    document.addEventListener('tiermaker:language',tabs);

    ready=true;
    document.body.insertAdjacentHTML('afterbegin','<aside id="tabNotice" hidden></aside>');
    tell('hello');notice();
    document.addEventListener('tiermaker:language',notice);
    addEventListener('pagehide',leave);
    document.addEventListener('freeze',()=>{
      if(primary()&&!unsaved&&!switching){leave();notice();setSave('Modo temporal')}
    });
    document.addEventListener('resume',()=>{peers.clear();tell('hello');notice()});
    addEventListener('pageshow',e=>{if(e.persisted){peers.clear();tell('hello');notice();setSave('Modo temporal')}});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.saveTimer)saveProject()});
    document.addEventListener('pointerdown',()=>{if(primary())navigator.storage?.persist?.().catch(()=>{})},{once:true});
  }
  return {load,write,primary,start,flush,checkpoint,append,backupChoice,change,exportLists,importLists,runtime:async()=>({runId:state.project.mixRuntime?.runId||index?.active||tab})};
}

function choose(title,options){
  const dialog=document.createElement('dialog');
  const heading=document.createElement('h3');
  heading.textContent=language.translate(title);
  dialog.append(heading);
  for(const [i,label] of [...options,'Cancelar'].entries()){
    const button=document.createElement('button');
    button.className='btn secondary';
    button.textContent=language.translate(label);
    button.onclick=()=>dialog.close(String(i===options.length?-1:i));
    dialog.append(button);
  }
  document.body.append(dialog);
  dialog.className="modal list-choice";dialog.showModal();
  return new Promise(resolve=>dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue?Number(dialog.returnValue):-1)});
}
