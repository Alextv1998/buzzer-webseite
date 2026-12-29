/* Host-only shared player alias administration. */
(()=>{'use strict';
let sig='',busy=false;
const root=$('aliases1424Root');
const call=async(action,extra={})=>{if(busy)return;busy=true;try{await rpc('host-alias1424',{action,...extra});}catch(e){alert(e.message||e);}finally{busy=false;paint(true);}};
function paint(force=false){
 if(role!=='host'||!root)return;
 const items=state.playerAliases1424||[],profiles=state.playerLibraryInfo1422?.profiles||[],assign=state.playerLibraryInfo1422?.assignments||[];
 const key=JSON.stringify([profileId,items,profiles,state.players.map(p=>[p.id,p.name,p.online]),assign]);if(!force&&key===sig)return;sig=key;
 root.replaceChildren();
 const toolbar=qel('div',undefined,root);toolbar.className='alias1424-tools';
 qb(toolbar,'＋ Alias erstellen',()=>{let name=prompt('Name des Alias','Spieler '+(items.length+1));if(name?.trim())call('save',{name});});
 qel('p','Aliase einmal zuweisen und in Instant-Befehlen, Baukästen und OBS-Spielerplätzen als Ziel verwenden.',root).className='small';
 if(!items.length){qel('p','Noch keine Aliase vorhanden.',root);return;}
 const options=new Map();for(const p of state.players){const pr=assign.find(x=>x.id===p.id)?.profileId;options.set(pr?'p:'+pr:'s:'+p.id,p.name+(p.online===false?' (offline)':''));}
 for(const p of profiles)if(!p.inactive&&!options.has('p:'+p.id))options.set('p:'+p.id,p.name+' (Profil · nicht verbunden)');
 for(const a of items){
  const row=qel('section',undefined,root);row.className='alias1424-row';
  const head=qel('div',undefined,row);head.className='alias1424-tools';qel('strong',a.name,head);
  const status=qel('small',a.playerId?'Zugewiesen':'Nicht zugewiesen',head);status.className=a.playerId?'alias1424-ready':'alias1424-wait';
  const line=qel('div',undefined,row);line.className='alias1424-tools';
  const sel=qel('select',undefined,line);sel.setAttribute('aria-label','Spieler für '+a.name);sel.add(new Option('Nicht zugewiesen',''));for(const [v,n] of options)sel.add(new Option(n,v));if(a.ref&&!options.has(a.ref))sel.add(new Option('Nicht verbunden',a.ref));sel.value=a.ref||'';sel.onchange=()=>call('assign',{id:a.id,ref:sel.value});
  qb(line,'Umbenennen',()=>{const name=prompt('Aliasname',a.name);if(name?.trim())call('save',{id:a.id,name});});
  qb(line,'Löschen',()=>{if(confirm('Alias „'+a.name+'“ löschen? Verknüpfte Befehle bleiben gespeichert, sind aber nicht mehr ausführbar.'))call('delete',{id:a.id});});
 }
 if(dashboardInitialized)syncAllMirrors();
}
$('openAliases1424').onclick=()=>{openPanel61('aliases1424');paint(true);};
$('openCounters1424')?.addEventListener('click',()=>{openPanel61('counters1424');window.paintCounters1424?.();});
socket.on('state',()=>paint());socket.on('host-auth-result',r=>{if(r.ok)setTimeout(()=>{paint(true);window.paintCounters1424?.();},0);});
})();
