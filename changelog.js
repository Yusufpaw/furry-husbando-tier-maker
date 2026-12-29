// Base versions only. Dates from the private changelog and owner confirmations.
const publicChanges=[
  [
    "0.6.5",
    "",
    [
      "Diálogos adaptables con cierre mediante Escape o clic en el fondo.",
      "Panel de pendientes adaptado al espacio inicial de la ventana.",
      "Fichas con franquicia, compañía, especie, grupo y categoría.",
      "Catálogo web: filtros por nombre descriptivo.",
    "Lista de tiers: etiquetas más legibles e indicadores de posición sobre la imagen.",
      "Lista de tiers: reinicios de numeración por tier, también en exportaciones visuales.",
      "Lista de tiers: expandir y colapsar todos los tiers y controles contextuales.",
      "Carga directa del ranking del autor o de una lista JSON individual cuando la clasificación está vacía.",
      "Juegos de preferencias: entrada al menú general sin abrir una partida."
    ],
    [
      "Responsive dialogs with Escape and backdrop dismissal.",
      "Initial unranked panel placement adapts to window space.",
      "Character details include franchise, company, species, group and category.",
      "Web catalog: filter characters by descriptive name.",
    "Tier List: clearer labels and rank badges on the image.",
      "Tier List: restart numbering at selected tiers, including in image exports.",
      "Tier List: expand or collapse all tiers and use contextual controls.",
      "Load the author’s ranking or an individual JSON backup directly when the tier list is empty.",
      "Preference Games: open the lobby without entering a game."
    ]
  ],
  [
    "0.6.4",
    "2026-12-28",
    [
      "Primera versión web disponible para el público.",
      "Guardado automático en el navegador.",
      "Inicio rápido: primera vista previa pública.",
      "Listas independientes con recuperación de la última lista eliminada.",
      "Modo temporal para trabajar en otra pestaña.",
      "Se conservan los puestos de fichas retiradas del catálogo.",
      "Lista de tiers: historial de 50 acciones.",
      "Diálogo para crear y renombrar listas, con opción de partir del ranking del autor."
    ],
    [
      "First web release available to the public.",
      "Automatic saving within the browser.",
      "Quick Start: first public preview.",
      "Independent lists with recovery of the last deleted list.",
      "Temporary mode for working in another tab.",
      "Removed characters keep their historical positions.",
      "Tier List: 50 actions in undo history.",
      "Create and rename lists in a dialog, with the option to start from the author's ranking."
    ]
  ],
  [
    "0.6.3",
    "2026-12-26",
    [
      "Interfaz en español e inglés.",
      "Tamaños de interfaz, botones y tarjetas personalizables.",
      "Ajuste de imagen para las tarjetas.",
      "Lista de tiers: panel inferior ajustable.",
      "Lista de tiers: indicador de inserción al arrastrar.",
      "Inicio rápido: primera implementación con filtros independientes y muestras aleatorias.",
      "Opción para cargar el ranking del autor."
    ],
    [
      "Added English and Spanish language support.",
      "Added customizable interface, button and card sizes.",
      "Image fit options for cards.",
      "Tier List: added an adjustable bottom panel.",
      "Tier List: added insertion preview.",
      "Quick Start: initial implementation with independent filters and random selections.",
      "Added the option to load the author's ranking."
    ]
  ],
  [
    "0.6.2",
    "2026-12-26",
    [
      "Lista de tiers: arrastre individual y grupal más rápido.",
      "Deshacer y rehacer en orden cronológico.",
      "Juegos de preferencias: Mejoras de navegación tras aplicar resultados.",
      "Juegos de preferencias: Correcciones de Intruso, Ubicación y Mix."
    ],
    [
      "Tier List: faster individual and group dragging.",
      "Chronological undo and redo.",
      "Preference Games: Improved navigation after applying results.",
      "Preference Games: Fixes for Odd One Out, Placement and Mix."
    ]
  ],
  [
    "0.6.1",
    "2026-10-10",
    [
      "Juegos de preferencias: Ubicación estima puestos mediante referencias.",
      "Exportación: ancho exacto y vista previa.",
      "Exportación: división de WebP por categorías completas."
    ],
    [
      "Preference Games: Placement estimates positions using reference characters.",
      "Export: exact image widths and preview.",
      "Export: split WebP images between complete tiers."
    ]
  ],
  [
    "0.6.0",
    "2026-10-10",
    [
      "Juegos de preferencias: Carga al abrir la pestaña.",
      "Juegos de preferencias: Nuevo juego Intruso.",
      "Juegos de preferencias: Mix admite varios tiers y revisión de resultados."
    ],
    [
      "Preference Games: Games load when opening the tab.",
      "Preference Games: Added Odd One Out.",
      "Preference Games: Multi-tier Mix and results review."
    ]
  ],
  [
    "0.5.9",
    "2026-10-09",
    [
      "Juegos de preferencias: Mejoras de teclado y edición del orden provisional.",
      "Juegos de preferencias: Pulido Final combina varios grupos."
    ],
    [
      "Preference Games: Keyboard and draft editing improvements.",
      "Preference Games: Final Polish merges multiple groups."
    ]
  ],
  [
    "0.5.8",
    "2026-10-09",
    [
      "Juegos de preferencias: Mix combina A/B y Tier Fights, y reutiliza referencias de rondas anteriores."
    ],
    [
      "Preference Games: Mix combines A/B and Tier Fights and carries references between rounds."
    ]
  ],
  [
    "0.5.7",
    "2026-10-08",
    [
      "Juegos de preferencias: Mix acumulativo con comparaciones de frontera entre categorías."
    ],
    [
      "Preference Games: Cumulative Mix with comparisons across tier boundaries."
    ]
  ],
  [
    "0.5.6",
    "2026-10-05",
    [
      "Juegos de preferencias: Mix puede recorrer una categoría completa."
    ],
    [
      "Preference Games: Mix can cover an entire tier."
    ]
  ],
  [
    "0.5.5",
    "2026-10-05",
    [
      "Juegos de preferencias: Primer modo Mix, que alterna minijuegos dentro de una categoría."
    ],
    [
      "Preference Games: First Mix mode, alternating games within a tier."
    ]
  ],
  [
    "0.5.4",
    "2026-10-05",
    [
      "Juegos de preferencias: Pulido Final combina dos bloques ordenados.",
      "Juegos de preferencias: Mesa añadió Deshacer."
    ],
    [
      "Preference Games: Final Polish merges two sorted groups.",
      "Preference Games: Table gained Undo."
    ]
  ],
  [
    "0.5.3",
    "2026-10-05",
    [
      "Juegos de preferencias: Mejor / Peor permite elegir los dos extremos de grupos pequeños."
    ],
    [
      "Preference Games: Best / Worst lets you choose both extremes of a small group."
    ]
  ],
  [
    "0.5.2",
    "2026-10-04",
    [
      "Juegos de preferencias: Mesa permite ordenar pequeños grupos de personajes."
    ],
    [
      "Preference Games: Table lets you rank small groups of characters."
    ]
  ],
  [
    "0.5.1",
    "2026-10-04",
    [
      "Juegos de preferencias: Pivot Rush ordena personajes comparándolos con un pivote."
    ],
    [
      "Preference Games: Pivot Rush ranks characters against a pivot."
    ]
  ],
  [
    "0.5.0",
    "2026-09-29",
    [
      "Juegos de preferencias: Mejoras de estabilidad para los juegos de preferencias."
    ],
    [
      "Preference Games: Stability improvements for Preference Games."
    ]
  ],
  [
    "0.4.9",
    "2026-09-29",
    [
      "Juegos de preferencias: Los minijuegos pasaron a contar con un centro de navegación común."
    ],
    [
      "Preference Games: A shared hub brought the ranking games together."
    ]
  ],
  [
    "0.4.4",
    "",
    [
      "Juegos de preferencias: Torre estima el puesto de un personaje mediante duelos sucesivos."
    ],
    [
      "Preference Games: Tower estimates a character’s rank through a series of duels."
    ]
  ],
  [
    "0.4.2",
    "",
    [
      "Juegos de preferencias: Una pausa evita repetir parejas recientes en los duelos."
    ],
    [
      "Preference Games: A cooldown spaces out repeat matchups."
    ]
  ],
  [
    "0.3.9",
    "",
    [
      "Juegos de preferencias: El resultado de una sesión utiliza las decisiones de esa sesión y conserva el historial de puntuaciones."
    ],
    [
      "Preference Games: Session results use the current choices while preserving rating history."
    ]
  ],
  [
    "0.3.6",
    "",
    [
      "Lista de tiers: arrastre grupal.",
      "Barra de herramientas fija."
    ],
    [
      "Tier List: group dragging.",
      "Sticky toolbar."
    ]
  ],
  [
    "0.3.5",
    "",
    [
      "Lista de tiers: selección múltiple con Ctrl y Mayús.",
      "Juegos de preferencias: Más opciones de frontera."
    ],
    [
      "Tier List: multi-select with Ctrl and Shift.",
      "Preference Games: More boundary options."
    ]
  ],
  [
    "0.3.3",
    "",
    [
      "Búsqueda global de personajes por metadatos.",
      "Primeros metadatos para filtrar por especie, franquicia y estudio."
    ],
    [
      "Global character search by metadata.",
      "Initial metadata for species, franchise and studio filters."
    ]
  ],
  [
    "0.3.0",
    "",
    [
      "Juegos de preferencias: Comparaciones A/B.",
      "Lista de tiers: rangos TOP editables y redistribución."
    ],
    [
      "Preference Games: A/B comparisons.",
      "Tier List: editable TOP ranges and rank redistribution."
    ]
  ],
  [
    "0.2.2",
    "",
    [
      "Selector y orden alfabético de franquicias en un organizador con preferencias persistentes."
    ],
    [
      "A franchise organizer with persistent selection and sort preferences."
    ]
  ],
  [
    "0.2.0",
    "",
    [
      "Vista ampliada de personajes en una ventana flotante."
    ],
    [
      "Enlarged character previews in a floating window."
    ]
  ],
  [
    "0.1.5",
    "",
    [
      "Altura del detalle ajustable.",
      "Visor ampliado con zoom.",
      "Importación inicial de aproximadamente 2.120 personajes de furry-husbandos-gigalist y male-furry-thoughts."
    ],
    [
      "Resizable details.",
      "Enlarged viewer with zoom.",
      "Initial import of approximately 2,120 characters from furry-husbandos-gigalist and male-furry-thoughts."
    ]
  ],
  [
    "0.1.0",
    "",
    [
      "Primera vista de Furry Tier Maker con una interfaz clásica similar a TierMaker."
    ],
    [
      "First Furry Tier Maker view with a classic interface similar to TierMaker."
    ]
  ]
];

function renderChangelog(){
  const container=$('#changelogEntries');
  const locale=document.documentElement.lang==='es'?'es':'en';
  const expanded=new Set([...container.querySelectorAll('details[open]')].map(el=>el.dataset.version));
  const first=!container.children.length;
  const rows=document.createDocumentFragment();
  for(const [index,[version,date,es,en]] of publicChanges.entries()){
    const entry=document.createElement('details');
    entry.dataset.version=version;
    entry.open=first||expanded.has(version);
    const heading=document.createElement('summary');
    heading.append('v'+version);
    if(date){
      const time=document.createElement('time');
      time.dateTime=date;
      time.textContent=new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'UTC'}).format(new Date(date));
      heading.append(time);
    }
    const description=document.createElement('ul');
    description.lang=locale;
    description.setAttribute('translate','no');
    for(const text of locale==='es'?es:en){
      const li=document.createElement('li');
      li.textContent=text;
      description.append(li);
    }
    entry.append(heading,description);
    rows.append(entry);
  }
  const toggle=document.createElement('button');
  toggle.type='button';toggle.className='btn secondary';
  const entries=[...rows.children];
  const update=()=>toggle.textContent=entries.every(d=>d.open)?
    (locale==='es'?'Contraer todo':'Collapse all'):(locale==='es'?'Expandir todo':'Expand all');
  toggle.onclick=()=>{const open=entries.some(d=>!d.open);for(const d of entries)d.open=open;update()};
  for(const d of entries)d.ontoggle=update;
  container.replaceChildren(toggle,rows);
  update();
}
document.addEventListener('DOMContentLoaded',()=>{
  $('#changelogBtn').onclick=()=>{
    renderChangelog();
    $('#changelogDialog').showModal();
  };
  document.addEventListener('tiermaker:language',()=>{
    if($('#changelogDialog').open)renderChangelog();
  });
},{once:true});
