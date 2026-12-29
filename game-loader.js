// Furry Tier Maker v0.6.5-r1 — loader aislado y seguro para el arranque.
// IMPORTANTE: no usa MutationObserver sobre la marca de versión. Los parches antiguos
// también escriben esa marca durante su inicialización; dos observadores compitiendo
// pueden entrar en un bucle de mutaciones y bloquear el hilo principal antes de que
// Chromium termine de cargar/decodificar las imágenes del Tier List.
(() => {
  const LABEL=editionLabel;
  let loading=false,loaded=false;

  function setBrand(){
    const sub=document.querySelector('.brand-version');
    if(sub&&sub.textContent!==LABEL)sub.textContent=LABEL;
  }

  function settleBrand(){
    // v0.5.6 ya considera estos observadores legacy y los desconecta. Repetimos esa
    // limpieza de forma finita por si el proyecto grande hace que alguno se instale tarde.
    try{ft056StopLegacyBrandObservers?.();}catch(_){}
    setBrand();
  }

  function loadScript(src,id){
    return new Promise((resolve,reject)=>{
      const old=document.getElementById(id);
      if(old){
        if(old.dataset.loaded==='1')return resolve();
        old.remove();
      }
      const s=document.createElement('script');
      s.id=id;
      s.src=src;
      s.async=false;
      s.onload=()=>{s.dataset.loaded='1';resolve();};
      s.onerror=()=>{s.remove();reject(new Error('No se pudo cargar '+src));};
      document.body.appendChild(s);
    });
  }

  async function loadRuntime(){
    if(loaded||loading)return;
    loading=true;
    try{
      await loadScript('./mix-director.js?v=0.6.5-r1','ft060Runtime');
      await loadScript('./location.js?v=0.6.5-r1','ft061r3Runtime');
      loaded=true;
      setBrand();
    }catch(err){
      console.error('[Furry Tier Maker v0.6.5-r1] No se pudo cargar Preference Games',err);
      const toast=document.querySelector('#toast');
      if(toast){toast.textContent='No se pudieron cargar los juegos. Vuelve a abrir esta página.';toast.hidden=false;}
    }finally{loading=false;}
  }

  // Escrituras finitas: permiten que los parches antiguos terminen de inicializarse
  // sin crear un observador que compita con sus observadores legacy.
  [0,250,800,1600,3200,5200].forEach(ms=>setTimeout(settleBrand,ms));

  // Manual and programmatic activation share the same lazy entry point.
  document.addEventListener('tiermaker:view',event=>{
    if(event.detail.preference)loadRuntime();
  });

  // Si una recarga restaura Preference Games ya abierto, espera a que el documento
  // haya terminado su carga inicial y da margen al Tier List/base estable.
  window.addEventListener('load',()=>{
    setTimeout(()=>{
      settleBrand();
      const ws=document.querySelector('#preferenceWorkspace');
      if(ws&&!ws.hidden)loadRuntime();
    },1200);
  },{once:true});

  console.info('[Furry Tier Maker v0.6.5-r1] Loader seguro activo; runtime v0.6.x diferido');
})();
