/* SHOWLEX 1.3.55 – host-local multi-channel media player. */
(function(){
'use strict';
let cfg={items:[],playlists:[],channels:[],owner:null},loadedProfile=null,owned=false,claiming=null,dbPromise=null,ytPromise=null,filter='',folder='',favorites=false,scopeFilter='',destination='probe',playlistId='',lastError='',played=new Set(),busy=false,selected58=new Set(),selectionProfile58=null,importing58=false;
const runs=new Map(),clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0)),id=()=>crypto.randomUUID(),fmt=n=>mediaTime(n),byId=i=>cfg.items.find(x=>x.id===i),channel=i=>cfg.channels.find(x=>x.id===i),defaultId=()=>cfg.channels.find(x=>x.id==='probe')?.id||cfg.channels[0]?.id;
const err=e=>{lastError=String(e?.message||e);for(const n of document.querySelectorAll('[data-m54-error]'))n.textContent=lastError;};
const safe=fn=>async(...args)=>{try{lastError='';await fn(...args);}catch(e){err(e);}};
const defaultAudience=()=>({host:true,all:false,players:[],teams:[]});
function audience(r){return r.key==='preview'?defaultAudience():r.item?.audience||channel(r.key)?.audience||defaultAudience();}
function hasRemote(r){const a=audience(r);return a.all||a.players?.length||a.teams?.length;}
let limiter55;
function graph55(r,el,eligible){if(!eligible||!audioContext)return;try{
 if(!limiter55){limiter55=audioContext.createDynamicsCompressor();limiter55.threshold.value=-2;limiter55.knee.value=0;limiter55.ratio.value=20;limiter55.attack.value=.003;limiter55.release.value=.15;limiter55.connect(audioContext.destination);}
 r.source55=audioContext.createMediaElementSource(el);r.gain55=audioContext.createGain();r.source55.connect(r.gain55);r.gain55.connect(limiter55);
 }catch{}}
function audioLevel55(r,v){try{if(r.yt)r.yt.setVolume(Math.min(100,v));else if(r.el&&r.el.tagName!=='IMG'){if(r.gain55){r.el.volume=1;r.gain55.gain.value=v/100;}else r.el.volume=Math.min(1,v/100);}}catch{}}
function disconnectGraph55(r){try{r.source55?.disconnect();r.gain55?.disconnect();}catch{}r.source55=r.gain55=null;}
function relay(p,wait=false){p.profile=profileId;if(!wait){if(owned&&socket.connected)rawEmit('host-media55-relay',p);return;}return new Promise((resolve,reject)=>{if(!socket.connected)return reject(Error('Keine Verbindung zur Audioübertragung'));socket.timeout(20000);rawEmit('host-media55-relay',p,(e,a)=>e?reject(Error('Audioübertragung nicht bestätigt')):a?.ok?resolve(a):reject(Error(a?.error||'Audioübertragung fehlgeschlagen')));});}
function remoteState(r,seek=false){if(!r.remote55)return;const data={action:'state',channel:r.key,token:r.remote55,playing:r.playing,position:clamp(getPosition(r),0,86400),volume:r.level55||0,seek};const sig=[data.playing,Math.round(data.volume*10),seek].join(':');if(!seek&&sig===r.lastRemote55)return;r.lastRemote55=sig;relay(data);}
function stopRemote(r){if(r.remote55){relay({action:'stop',channel:r.key});r.remote55=null;r.lastRemote55=null;}}
async function startRemote(r,item,blob){if(!hasRemote(r)||r.key==='preview')return;
 if(!['audio','video'].includes(item.type))throw Error('Spieler-Ausgabe nur für Audio und direkte Videos verfügbar');
 const token=id(),runToken=r.token;let bytes=null,mime='';
 if(blob){if(blob.size>6*1024*1024)throw Error('Datei für Spieler-Ausgabe zu groß (maximal 6 MB).');bytes=await blob.arrayBuffer();mime=blob.type||(/\.wav$/i.test(blob.name)?'audio/wav':/\.ogg$/i.test(blob.name)?'audio/ogg':'audio/mpeg');}
 if(runToken!==r.token)return;
 await relay({action:'play',channel:r.key,id:item.id,token,bytes,mime,volume:r.level55||0},true);
 if(runToken!==r.token){return;}r.remote55=token;r.lastRemote55=null;remoteState(r,true);
}
function preserveScroll55(fn){const x=window.scrollX,y=window.scrollY,positions=[...document.querySelectorAll('.m54-list,.panel-body46,#float-media,#media54Float')].map(e=>[e,e.scrollTop,e.scrollLeft,e.className,e.parentElement?.id,e.closest('.dash-card')?.dataset.card]);fn();for(const [e,t,l,cls,parent,card] of positions){const n=e.isConnected?e:(card?[...document.querySelectorAll('.dash-card')].find(x=>x.dataset.card===card)?.querySelector('.m54-list'):parent?document.getElementById(parent)?.querySelector('.m54-list'):null);if(n){n.scrollTop=t;n.scrollLeft=l;}}window.scrollTo(x,y);}
function storage(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('showlex-media54',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 return dbPromise;
}
async function blobPut(key,file){const db=await storage();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function blobGet(key){const db=await storage();return new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function save(p){if(busy)throw Error('Bitte warten, Speicherung läuft.');busy=true;try{cfg=await rpc('host-media54-save',p);reconcile();paint();return cfg;}finally{busy=false;}}
async function load(){if(role!=='host'||!sessionReady)return;try{const profile=profileId,result=await rpc('host-media54-get',{});if(profileId!==profile||role!=='host')return;cfg=result;loadedProfile=profile;reconcile();paint();}catch(e){err(e);}}
function reconcile(){if(selectionProfile58!==profileId){selected58.clear();selectionProfile58=profileId;}for(const id of selected58)if(!byId(id))selected58.delete(id);if(folder&&!cfg.items.some(x=>x.folder===folder))folder='';if(!channel(destination))destination=defaultId();for(const [key,r] of runs)if(key!=='preview'&&!channel(key)){dispose(r);runs.delete(key);}}
async function claim(){
 if(owned)return;if(claiming)return claiming;
 ensureAudio();claiming=rpc('host-media54-claim',{}).then(c=>{cfg=c;owned=true;reconcile();status();}).finally(()=>claiming=null);return claiming;
}
function getRun(key){
 if(!runs.has(key))runs.set(key,{key,item:null,el:null,yt:null,objectUrl:'',node:null,token:0,queue:[],index:-1,mode:'manual',playing:false,volume:channel(key)?.volume??100,muted:false,rate:1,start:0,end:null,fade:null});
 return runs.get(key);
}
function getPosition(r){try{return r.yt?r.yt.getCurrentTime()||0:r.el?.currentTime||0;}catch{return 0;}}
function getDuration(r){try{return r.yt?r.yt.getDuration()||0:Number.isFinite(r.el?.duration)?r.el.duration:0;}catch{return 0;}}
function cancelFade(r){clearInterval(r.fade);r.fade=null;}
function dispose(r){stopRemote(r);r.token++;if(r.el){r.el.onplay=null;r.el.onpause=null;r.el.onended=null;r.el.ontimeupdate=null;r.el.onerror=null;}disconnectGraph55(r);cancelFade(r);try{r.el?.pause?.();r.yt?.destroy?.();}catch{}if(r.objectUrl)URL.revokeObjectURL(r.objectUrl);r.objectUrl='';r.node?.remove();r.node=null;r.yt=null;r.el=null;r.playing=false;r.item=null;}
function pause(r){try{r.el?.pause?.();r.yt?.pauseVideo?.();}catch{}r.playing=false;applyVolumes();status();}
function seek(r,time){const n=clamp(time,0,getDuration(r)||86400);if(r.yt)r.yt.seekTo(n,true);else if(r.el&&r.el.tagName!=='IMG')r.el.currentTime=n;remoteState(r,true);}
function stop(r){pause(r);if(r.item?.type==='image'&&r.node)r.node.hidden=true;try{seek(r,r.start);}catch{}}
function applyVolumes(){const duck=[...runs.values()].some(r=>r.playing&&!r.muted&&r.volume>0&&r.key!=='preview'&&channel(r.key)?.duck);for(const r of runs.values()){
 const v=clamp((r.volume/100)*(r.item?.volume??100)*(duck && !channel(r.key)?.duck && r.key!=='preview' ? 0.25 : 1)*(r.muted?0:1),0,800);
 r.level55=v;audioLevel55(r,audience(r).host===false?0:v);remoteState(r);
}}
async function resume(r){if(!r.item)throw Error('Kein Medium geladen.');if(!r.remote55&&hasRemote(r)&&['audio','video'].includes(r.item.type))await startRemote(r,r.item,r.item.source==='local'?await blobGet(r.item.blobId||r.item.id):null);if(r.item.type==='image'&&r.node)r.node.hidden=false;if(r.end!=null&&getPosition(r)>=r.end-.05)seek(r,r.start);if(r.yt){r.yt.playVideo();}else if(r.el&&r.el.tagName!=='IMG'){await r.el.play();}r.playing=true;applyVolumes();status();}
function ytAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);if(ytPromise)return ytPromise;
 ytPromise=new Promise((resolve,reject)=>{const previous=window.onYouTubeIframeAPIReady;let timer=setTimeout(()=>{ytPromise=null;reject(Error('YouTube-Player konnte nicht geladen werden.'));},15000);
 window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);previous?.();resolve(window.YT);};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{clearTimeout(timer);ytPromise=null;script.remove();reject(Error('YouTube ist nicht erreichbar.'));};document.head.append(script);});return ytPromise;
}
function youtubeID(value){const str=value.trim();if(/^[a-zA-Z0-9_-]{11}$/.test(str))return str;const u=new URL(str);const h=u.hostname.toLowerCase();let v;if(h==='youtu.be')v=u.pathname.split('/')[1];else if(['www.youtube.com','youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h))v=u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];if(!/^[a-zA-Z0-9_-]{11}$/.test(v||''))throw Error('Gültigen YouTube-Videolink angeben.');return v;}
function openFloat(){const e=$('float-media');if(e.hidden)$('float-media-btn').click();}
async function finish(r){
 if(!r.item||r.finishing)return;r.finishing=true;const item=r.item,token=r.token;pause(r);stopRemote(r);if(r.key!=='preview'){played.add(item.id);if(owned&&sessionReady)rpc('host-media54-ended',{id:item.id,channel:r.key}).catch(()=>{});}
 try{if(r.key!=='preview'&&r.queue.length){
   if(r.mode==='auto'&&r.index<r.queue.length-1)await next(r,1,true);
   else if(r.mode==='repeat')await next(r,1,true,true);
   else if(r.mode==='shuffle'&&r.index<r.queue.length-1)await next(r,1,true);
 }}catch(e){err(e);}finally{r.finishing=false;status();markPlayed55();}
}
async function playItem(key,item,autoplay=true){
 if(!item)throw Error('Medium fehlt.');if(!channel(key)&&key!=='preview')throw Error('Kanal fehlt.');
 const r=getRun(key);dispose(r);r.item=item;r.start=item.start||0;r.end=item.end;r.rate=item.rate||1;const token=r.token;r.finishing=false;
 const node=qel('div',undefined,$('media54Stage'));node.className='m54-visual';r.node=node;node.hidden=item.type==='audio';if(!node.hidden){qel('strong',(channel(key)?.name||'Vorschau')+' · '+item.name,node);openFloat();}
 try{
  if(item.type==='youtube'){
   if(hasRemote(r))throw Error('YouTube-Ausgabe an Spieler ist noch nicht verfügbar.');
   const api=await ytAPI();if(r.token!==token)return;
   const mount=qel('div',undefined,node);await new Promise((resolve,reject)=>{let ready=false;let watchdog=setTimeout(()=>reject(Error('YouTube-Videoplayer antwortet nicht.')),12000);r.yt=new api.Player(mount,{width:'100%',height:240,videoId:item.url,playerVars:{autoplay:0,playsinline:1,start:Math.floor(r.start),origin:location.origin},events:{
    onReady:()=>{clearTimeout(watchdog);if(r.token!==token){resolve();return;}ready=true;try{r.yt.cueVideoById({videoId:item.url,startSeconds:r.start});r.yt.setPlaybackRate(r.rate);}catch{}applyVolumes();resolve();},
    onError:e=>{clearTimeout(watchdog);const error=Error('YouTube: Video nicht abspielbar ('+e.data+').');if(!ready)reject(error);else{pause(r);err(error);}},
    onStateChange:e=>{if(r.token!==token)return;r.playing=e.data===1;if(e.data===0)finish(r);applyVolumes();status();}
   }});});if(r.token!==token)return;if(autoplay)await resume(r);
  }else{
   let url=item.url,blob=null;if(item.source==='local'){blob=await blobGet(item.blobId||item.id);if(!blob)throw Error('Lokale Datei nicht auf diesem Browser vorhanden. Bitte über Bearbeiten neu zuordnen.');if(r.token!==token)return;r.objectUrl=URL.createObjectURL(blob);url=r.objectUrl;}
   if(r.token!==token)return;const tag=item.type==='image'?'img':item.type==='video'?'video':'audio';const el=qel(tag,undefined,node);r.el=el;el.src=url;
   if(tag==='img'){if(hasRemote(r))throw Error('Bilder können nicht als Ton ausgegeben werden.');el.alt=item.name;el.onerror=()=>err('Bild kann nicht geladen werden.');r.playing=autoplay;}
   else{
    el.preload='auto';el.playsInline=true;graph55(r,el,item.source==='local'||item.source==='temporary'||new URL(url,location.href).origin===location.origin);el.controls=tag==='video';el.playbackRate=r.rate;
    el.addEventListener('loadedmetadata',()=>{if(r.token===token){try{seek(r,r.start);}catch{}status();}},{once:true});
    el.onplay=()=>{r.playing=true;applyVolumes();status();};el.onpause=()=>{r.playing=false;applyVolumes();status();};el.onended=()=>finish(r);
    el.onerror=()=>{r.playing=false;err('Medium kann nicht geladen werden: '+item.name);status();};
    el.ontimeupdate=()=>{if(r.end!=null&&el.currentTime>=r.end&&r.playing)finish(r);};
    applyVolumes();await startRemote(r,item,blob);if(r.token!==token)return;if(autoplay)await resume(r);
   }
  }
  if(key!=='preview'&&autoplay)played.add(item.id);status();markPlayed55();
 }catch(e){if(r.token===token){pause(r);err(e);}throw e;}
}
async function next(r,delta,autoplay=true,wrap=false){if(!r.queue.length)throw Error('Warteschlange leer.');const n=r.index+delta;if(n<0||n>=r.queue.length){if(!wrap)throw Error('Ende der Warteschlange.');r.index=(n+r.queue.length)%r.queue.length;}else r.index=n;const item=byId(r.queue[r.index]);if(!item)throw Error('Medium in Warteschlange nicht verfügbar.');await playItem(r.key,item,autoplay);}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
async function startPlaylist(key,p){if(!p)throw Error('Playlist fehlt.');const r=getRun(key);r.queue=p.ids.filter(i=>byId(i));r.mode=p.mode;if(r.mode==='shuffle')shuffle(r.queue);r.index=-1;await next(r,1,true);}
function resetAll(){owned=false;for(const r of runs.values())dispose(r);runs.clear();status();paint();}
async function exec(p){
 if(p.action==='all-stop'){for(const r of runs.values())stop(r);return;}
 const key=p.channel||defaultId();if(!channel(key))throw Error('Medienkanal fehlt.');const r=getRun(key);
 switch(p.action){
 case 'play':r.mode='manual';await playItem(key,byId(p.id),true);break;
 case 'playlist':await startPlaylist(key,cfg.playlists.find(x=>x.id===p.id));break;
 case 'pause':pause(r);break;case 'resume':await resume(r);break;case 'stop':stop(r);break;
 case 'next':await next(r,1,true,r.mode==='repeat');break;case 'previous':await next(r,-1,true,r.mode==='repeat');break;
 case 'seek':seek(r,p.value);break;case 'volume':cancelFade(r);r.volume=clamp(p.value,0,400);applyVolumes();break;
 case 'fade':{cancelFade(r);const from=r.volume,to=clamp(p.value,0,400),duration=clamp(p.seconds,0,60)*1000,start=performance.now();if(!duration){r.volume=to;applyVolumes();break;}r.fade=setInterval(()=>{const t=Math.min(1,(performance.now()-start)/duration);r.volume=from+(to-from)*t;applyVolumes();if(t===1){cancelFade(r);paint();}},50);break;}
 default:throw Error('Medienaktion unbekannt.');
 }status();paintMixer();
}
socket.on('media54-command',async(p,ack)=>{try{if(!owned||role!=='host'||p.profile!==profileId)throw Error('SL-Medienplayer ist nicht aktiv.');await exec(p);ack?.({ok:true});}catch(e){err(e);ack?.({ok:false,error:e.message});}});
socket.on('media54-buzz',p=>{if(owned&&p.profile===profileId)for(const r of runs.values())if(channel(r.key)?.buzz&&r.playing)pause(r);});
socket.on('media54-release',resetAll);
socket.on('disconnect',()=>{if(owned){owned=false;for(const r of runs.values())pause(r);status();}});
const incoming55=new Map();
function removeIncoming55(key){const r=incoming55.get(key);if(!r)return;r.el.pause();disconnectGraph55(r);if(r.objectUrl)URL.revokeObjectURL(r.objectUrl);incoming55.delete(key);}
const activate55=$('media55Activate'),notice55=$('media55Notice');
async function playIncoming55(r){try{await r.el.play();notice55.textContent='';}catch{notice55.textContent='Audio blockiert – bitte Ton aktivieren.';activate55.hidden=false;}}
activate55.onclick=()=>{ensureAudio();activate55.textContent='🔊 Ton aktiviert';for(const r of incoming55.values()){if(!r.gain55)graph55(r,r.el,r.eligible);audioLevel55(r,r.volume);if(r.playing){try{r.el.currentTime=r.position;}catch{}playIncoming55(r);}}};
socket.on('media55-output',p=>{
 if(role!=='player')return;
 const key=p.channel;
 if(p.action==='stop'){removeIncoming55(key);return;}
 if(p.action==='play'){removeIncoming55(key);const el=new Audio(),objectUrl=p.bytes?URL.createObjectURL(new Blob([p.bytes],{type:p.mime})):null,r={el,objectUrl,token:p.token,volume:p.volume,playing:false,eligible:!!objectUrl||new URL(p.url||location.href,location.href).origin===location.origin,end:p.end,position:p.start||0};incoming55.set(key,r);el.preload='auto';el.src=objectUrl||p.url;el.playbackRate=p.rate||1;graph55(r,el,r.eligible);audioLevel55(r,r.volume);el.onloadedmetadata=()=>{try{el.currentTime=r.position;}catch{}};el.ontimeupdate=()=>{if(r.end!=null&&el.currentTime>=r.end){el.pause();r.playing=false;}};el.onerror=()=>{notice55.textContent='Ton konnte nicht geladen werden.';};return;}
 const r=incoming55.get(key);if(!r||r.token!==p.token)return;
 r.volume=p.volume;audioLevel55(r,r.volume);r.position=p.position;
 if(p.seek||Math.abs(r.el.currentTime-p.position)>1.5){try{r.el.currentTime=p.position;}catch{}}
 r.playing=p.playing;if(r.playing){if(r.el.paused)playIncoming55(r);}else r.el.pause();
});
socket.on('disconnect',()=>{for(const key of incoming55.keys())removeIncoming55(key);});
window.media54Options=kind=>(cfg[kind]||[]).map(x=>[x.id,x.name]);
function panelButton(root,key,label){qb(root,label,()=>window.openShowlexPanel46?.(key));}
function status(){for(const el of document.querySelectorAll('[data-m54-status]')){
 const r=runs.get(el.dataset.m54Status);el.classList.toggle('m55-loud',!!r&&r.volume>100);el.textContent=r?.item?r.item.name+' · '+fmt(getPosition(r))+(r.playing?' · läuft':' · pausiert')+' · '+Math.round(r.volume)+' %':'Kein Medium geladen'+(r?' · '+Math.round(r.volume)+' %':'');
 }for(const el of document.querySelectorAll('[data-m54-error]'))el.textContent=lastError;}
const tips55={'Audio aktivieren':'Aktiviert Browser-Audio und übernimmt die Mediensteuerung.','Alle stoppen':'Stoppt alle Medienkanäle.','＋ Kanal':'Neuen unabhängigen Mischpultkanal erstellen.','Medien laden':'Öffnet die Medienbibliothek.','＋ Link / Datei':'Ein Medium mit Link oder Datei hinzufügen.','＋ Playlist':'Neue Wiedergabeliste erstellen.','↻':'Bibliothek neu laden.','Gespielte zurücksetzen':'Entfernt die Markierungen bereits gespielter Medien.','Springen':'Springt zur eingetragenen Sekunde.','Leeren':'Leert die Warteschlange.','×':'Entfernen','↑':'Nach oben verschieben','↓':'Nach unten verschieben','★ Favoriten':'Nur Favoriten anzeigen oder Filter abschalten.','☆ Alle':'Favoritenfilter einschalten.'};
function tips(root){for(const b of root.querySelectorAll('button'))if(!b.title)b.title=tips55[b.textContent.trim()]||b.textContent.trim();}
function buttons(root){const r=qel('div',undefined,root);r.className='m54-actions';return r;}
function select(root,label,opts,value){return deckSelect(root,label,opts,value);}
function listHeader(root){const a=buttons(root);qb(a,'Audio aktivieren',safe(claim));qb(a,'Alle stoppen',safe(async()=>{await claim();await exec({action:'all-stop'});}));const e=qel('p',lastError,root);e.dataset.m54Error='';e.className='m54-error';}
function mixerArea(root,compact){
 if(!root)return;root.replaceChildren();listHeader(root);let top=buttons(root);qb(top,'＋ Kanal',()=>channelEditor());qb(top,'Medien laden',()=>{openFloat();panelButtonPlaceholder();});if(compact){panelButton(top,'medialibrary54','Bibliothek als Panel');panelButton(top,'mediamixer54','Mischpult als Panel');}
 const dest=select(root,'Zielkanal',cfg.channels.map(c=>[c.id,c.name]),destination);dest.onchange=()=>{destination=dest.value;paintLists();};
 const grid=qel('div',undefined,root);grid.className='m54-grid';
 for(const c of cfg.channels){const r=getRun(c.id),card=qel('section',undefined,grid);card.className='m54-card';qel('strong',c.name,card);const a55=c.audience||defaultAudience();qel('small',[a55.host?'SL':'',a55.all?'Alle Spieler':((a55.players?.length||0)+(a55.teams?.length||0)?'Ausgewählte Spieler/Teams':'')].filter(Boolean).join(' · ')||'Kein Empfänger',card);const st=qel('p','',card);st.dataset.m54Status=c.id;
 const a=buttons(card);for(const [act,label] of [['previous','⏮'],['resume','▶'],['pause','⏸'],['stop','■'],['next','⏭']])qb(a,label,safe(async()=>{await claim();await exec({action:act,channel:c.id});})).title=({previous:'Vorheriges Medium',resume:'Wiedergabe starten oder fortsetzen',pause:'Wiedergabe pausieren',stop:'Stoppen und zum Anfang zurücksetzen',next:'Nächstes Medium'})[act];
 const volume=qel('input',undefined,card);volume.type='range';volume.min=0;volume.max=400;volume.value=r.volume;volume.title='Kanal-Lautstärke (0–400 %)';volume.oninput=()=>{cancelFade(r);r.volume=Number(volume.value);applyVolumes();status();};volume.onchange=safe(async()=>{await save({action:'channels',items:cfg.channels.map(x=>x.id===c.id?{...x,volume:r.volume}:x)});});
 const b=buttons(card);qb(b,r.muted?'🔇 Stumm':'🔊 Ton',()=>{r.muted=!r.muted;applyVolumes();paintMixer();}).title='Kanal stummschalten oder Ton wieder aktivieren';qb(b,c.buzz?'⚡ Buzzer-Pause an':'⚡ Buzzer-Pause aus',safe(async()=>{await save({action:'channels',items:cfg.channels.map(x=>x.id===c.id?{...x,buzz:!x.buzz}:x)});})).title=c.buzz?'Aktiv: Pausiert beim ersten gültigen Buzz. Klicken zum Deaktivieren.':'Inaktiv: Klicken, um beim ersten gültigen Buzz automatisch zu pausieren.';qb(b,'⚙️',()=>channelEditor(c)).title='Kanaleinstellungen und Empfänger bearbeiten';
 const s=buttons(card);const pos=qel('input',undefined,s);pos.type='number';pos.min=0;pos.step=.1;pos.value=Number(getPosition(r).toFixed(1));pos.setAttribute('aria-label','Position in Sekunden');qb(s,'Springen',safe(async()=>{await claim();await exec({action:'seek',channel:c.id,value:Number(pos.value)});}));
 if(r.queue.length){qel('small','Warteschlange · '+Math.max(0,r.index+1)+'/'+r.queue.length+' · '+r.mode,card);const queue=qel('details',undefined,card);qel('summary','Warteschlange bearbeiten',queue);for(let i=0;i<r.queue.length;i++){const line=buttons(queue);qel('span',(i===r.index?'▶ ':'')+(byId(r.queue[i])?.name||'Nicht verfügbar'),line);qb(line,'×',()=>{r.queue.splice(i,1);if(i<=r.index)r.index--;paintMixer();});}qb(queue,'Leeren',()=>{r.queue=[];r.index=-1;paintMixer();});}
 }
}
function panelButtonPlaceholder(){}
function libraryArea(root,compact){
 if(!root)return;const listScroll=root.querySelector('.m54-list')?.scrollTop||0;root.replaceChildren();const a=buttons(root);qb(a,'＋ Link / Datei',()=>itemEditor());
 for(const dir of [false,true]){const label=qel('label',dir?'📁 Ordner importieren':'📂 Dateien importieren',a);label.className='m54-file';const files=qel('input',undefined,label);files.type='file';files.accept='audio/*,video/*,image/*,.mp3,.wav,.ogg,.mp4,.webm,.m4a,.flac';files.multiple=true;if(dir)files.webkitdirectory=true;files.onchange=safe(async()=>{try{await importFiles58([...files.files],dir);}finally{files.value='';}});}
 qb(a,'＋ Playlist',()=>playlistEditor());qb(a,'↻',safe(load));qb(a,'Gespielte zurücksetzen',()=>{played.clear();paintLists();});
 const target=select(root,'Zielkanal',cfg.channels.map(c=>[c.id,c.name]),destination);target.onchange=()=>{destination=target.value;paint();};
 const search=qel('input',undefined,root);search.type='search';search.placeholder='Name, Schlagwort, Ordner suchen';search.value=filter;search.oninput=()=>{filter=search.value;drawRows();};
 const row=buttons(root);const folders=select(row,'Ordner',[['','Alle'],...[...new Set(cfg.items.map(x=>x.folder).filter(Boolean))].sort().map(x=>[x,x])],folder);folders.onchange=()=>{folder=folders.value;drawRows();};
 const scope=select(row,'Bereich',[['','Alle'],['show','Diese Show'],['global','Global']],scopeFilter);scope.onchange=()=>{scopeFilter=scope.value;drawRows();};qb(row,favorites?'★ Favoriten':'☆ Alle',()=>{favorites=!favorites;paintLists();});
 const selection=buttons(root),count=qel('strong','',selection);
 const visible=()=>cfg.items.filter(x=>(!folder||x.folder===folder)&&(!favorites||x.favorite)&&(!scopeFilter||x.scope===scopeFilter)&&[x.name,x.tags,x.folder].join(' ').toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 qb(selection,'Sichtbare auswählen',()=>{for(const m of visible())selected58.add(m.id);paintLists();});
 qb(selection,'Auswahl aufheben',()=>{selected58.clear();paintLists();});
 const mass=qb(selection,'Auswahl bearbeiten',()=>bulkEditor58([...selected58]));
 const list=qel('div',undefined,root);list.className='m54-list';
 function selectionStatus(){count.textContent=selected58.size+' ausgewählt';mass.disabled=!selected58.size;}
 function drawRows(){list.replaceChildren();selectionStatus();for(const m of visible()){
 const line=qel('div',undefined,list);line.className='m54-row';const label=qel('label',undefined,line);label.className='m58-select';const c=qel('input',undefined,label);c.type='checkbox';c.checked=selected58.has(m.id);c.setAttribute('aria-label',m.name+' auswählen');c.onchange=()=>{if(c.checked)selected58.add(m.id);else selected58.delete(m.id);paintLists();};
 const info=qel('div',undefined,line);info.className='m58-info';const title=qel('strong',(played.has(m.id)?'✓ ':'')+m.name,info);title.dataset.m55Item=m.id;qel('small',[m.scope==='global'?'Global':'Show',m.source,m.folder,m.tags].filter(Boolean).join(' · '),info);
 const tools=buttons(line);qb(tools,'▶',safe(async()=>{await claim();getRun(destination).mode='manual';await playItem(destination,m);})).title='Abspielen';qb(tools,'＋',()=>{const r=getRun(destination);r.queue.push(m.id);paintMixer();}).title='In Warteschlange';qb(tools,'🎧',safe(async()=>{await claim();await playItem('preview',m);})).title='Vorschau (SL-Ton)';qb(tools,m.favorite?'★':'☆',safe(()=>save({action:'item',item:{...m,favorite:!m.favorite}}))).title='Favorit hinzufügen oder entfernen';qb(tools,'✎',()=>itemEditor(m)).title='Medium bearbeiten und Empfänger einstellen';qb(tools,'⇢',safe(async()=>{const options=[...$('showProfile').options].filter(x=>x.value!==profileId);const n=prompt('Ziel-Show auswählen:\n'+options.map((x,i)=>(i+1)+': '+x.text).join('\n'));const o=options[Number(n)-1];if(o)await save({action:'copy',id:m.id,target:o.value});})).title='Medium in andere Show kopieren';qb(tools,'×',safe(async()=>{if(confirm(m.name+' entfernen?'))await save({action:'delete',id:m.id});})).title='Medium aus Bibliothek entfernen';
 }if(!list.children.length)qel('p','Keine Medien gefunden.',list);}
 drawRows();list.scrollTop=listScroll;const pl=select(root,'Playlist',[['','Playlist auswählen'],...cfg.playlists.map(p=>[p.id,p.name+' ('+p.ids.length+')'])],playlistId);pl.onchange=()=>playlistId=pl.value;
 const play=buttons(root);qb(play,'Playlist starten',safe(async()=>{await claim();await startPlaylist(destination,cfg.playlists.find(x=>x.id===pl.value));}));qb(play,'Playlist bearbeiten',()=>{const p=cfg.playlists.find(x=>x.id===pl.value);if(p)playlistEditor(p);});qb(play,'Playlist löschen',safe(async()=>{if(pl.value&&confirm('Playlist löschen?'))await save({action:'delete-playlist',id:pl.value});}));qb(play,'Vorschau stoppen',()=>{const r=runs.get('preview');if(r)dispose(r);});
}
function markPlayed55(){for(const e of document.querySelectorAll('[data-m55-item]')){const m=byId(e.dataset.m55Item);if(m)e.textContent=(played.has(m.id)?'✓ ':'')+m.name;}}
function paintLists(){preserveScroll55(()=>{libraryArea($('media54Library'),false);const root=$('m54FloatLibrary');if(root)libraryArea(root,true);tips($('media54Library'));if(root)tips(root);if(dashboardInitialized)syncAllMirrors();});}
function paintMixer(){preserveScroll55(()=>{mixerArea($('media54Mixer'),false);const root=$('m54FloatMixer');if(root)mixerArea(root,true);tips($('media54Mixer'));if(root)tips(root);status();if(dashboardInitialized)syncAllMirrors();});}
function paint(){if(role!=='host')return;const root=$('media54Float');if(!root.children.length){const mix=qel('div',undefined,root);mix.id='m54FloatMixer';const det=qel('details',undefined,root);det.open=true;qel('summary','🎵 Medienbibliothek',det);const lib=qel('div',undefined,det);lib.id='m54FloatLibrary';}paintLists();paintMixer();}
function fileType(f){if(f.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name))return 'audio';if(f.type.startsWith('video/')||/\.(mp4|webm|mov)$/i.test(f.name))return 'video';if(f.type.startsWith('image/')||/\.(png|jpe?g|gif|webp)$/i.test(f.name))return 'image';throw Error('Dateityp nicht unterstützt: '+f.name);}
async function importFiles58(list,dir){
 if(!list.length)return;if(importing58||busy)throw Error('Bitte den laufenden Import abwarten.');
 if(list.length>2000)throw Error('Maximal 2000 Dateien pro Import.');
 const profile=profileId,items=[],unsupported=[];
 for(const file of list){let type;try{type=fileType(file);}catch(e){unsupported.push(file.name);continue;}const key=id();items.push({file,item:{id:key,blobId:key,name:file.name.replace(/\.[^.]+$/,''),source:'local',type,scope:'show',start:0,end:null,rate:1,volume:100},relativePath:file.webkitRelativePath||''});}
 if(unsupported.length&&!dir)throw Error('Nicht unterstützte Datei: '+unsupported[0]+' – es wurde nichts importiert.');
 if(!items.length)throw Error('Keine unterstützten Medien gefunden.');
 if(unsupported.length&&!confirm(unsupported.length+' nicht unterstützte Dateien überspringen und '+items.length+' Medien importieren?'))return;
 importing58=true;try{
  for(const entry of items){if(profileId!==profile)throw Error('Showprofil wurde gewechselt; Import abgebrochen.');await blobPut(entry.item.blobId,entry.file);}
  if(profileId!==profile)throw Error('Showprofil wurde gewechselt; Import abgebrochen.');
  await save({action:'import-files',items:items.map(({item,relativePath})=>({item,relativePath}))});
 }finally{importing58=false;}
}
function bulkEditor58(ids){
 const profile=profileId,chosen=ids.map(byId).filter(Boolean);if(!chosen.length)return;
 const x=editor(chosen.length+' Medien bearbeiten');if(!x)return;const {d,f}=x;
 qel('p',chosen.length+' ausgewählt, davon '+chosen.filter(m=>m.scope==='global').length+' global. Nur die ausdrücklich ausgewählten Felder werden geändert.',f);
 const dirMode=select(f,'Ordner',[['keep','Unverändert'],['set','Ordner setzen / leeren'],['unfiled','Automatisch – nur ohne Ordner'],['all','Automatisch – auch vorhandene Ordner ersetzen']], 'keep');
 const dir=field(f,'Ordnername (leer = ohne Ordner)','');const dirUpdate=()=>dir.parentElement.hidden=dirMode.value!=='set';dirMode.onchange=dirUpdate;dirUpdate();
 qel('small','Automatische Zuordnung erkennt nummerierte Fragen, Gewinnstufen, Spiele und Versuche. Nicht erkannte Namen bleiben unverändert.',f);
 const volumeOn=check(f,'Lautstärke ändern',false),volume=field(f,'Lautstärke (%)',100,'number');volume.min=0;volume.max=400;
 const tagMode=select(f,'Schlagwörter',[['keep','Unverändert'],['replace','Ersetzen / leeren'],['add','Ergänzen']], 'keep'),tags=field(f,'Schlagwörter (Komma)','');const tagUpdate=()=>tags.parentElement.hidden=tagMode.value==='keep';tagMode.onchange=tagUpdate;tagUpdate();
 const audienceOn=check(f,'Audioempfänger ändern',false),audienceBox=qel('div',undefined,f),getAudience=recipientsEditor(audienceBox,null,true);
 const update=()=>{volume.parentElement.hidden=!volumeOn.checked;audienceBox.hidden=!audienceOn.checked;};volumeOn.onchange=audienceOn.onchange=update;update();
 qel('small','Die Änderungen gelten ab der nächsten Wiedergabe. Lautstärke bis 400 % für lokale/servereigene Dateien.',f);
 footer(f,d,async()=>{
  if(profileId!==profile)throw Error('Showprofil wurde gewechselt.');
  const patch={};if(dirMode.value==='set')patch.folder=dir.value;else if(dirMode.value!=='keep')patch.autoFolder=dirMode.value;
  if(volumeOn.checked)patch.volume=Number(volume.value);
  if(tagMode.value!=='keep'){patch.tags=tags.value;patch.tagMode=tagMode.value;}
  if(audienceOn.checked)patch.audience=getAudience();
  if(!Object.keys(patch).length)throw Error('Bitte mindestens eine Änderung auswählen.');
  if(chosen.some(m=>m.scope==='global')&&!confirm('Auch globale Medien für alle Shows ändern?'))throw Error('Änderung abgebrochen.');
  await save({action:'bulk-edit',ids,patch});
 });
}
function editor(title){const x=advancedDialog(title);if(!x)return null;x.d.classList.add('panel-settings52');return x;}
function field(f,label,value,type='text'){const e=advancedField(f,label,'input',value??'');e.type=type;if(type==='number')e.step='any';return e;}
function check(f,label,on){const l=qel('label',undefined,f);l.className='task-toggle';const c=qel('input',undefined,l);c.type='checkbox';c.checked=!!on;qel('span',label,l);return c;}
function recipientsEditor(f,initial,allowInherit){
 const inherit=allowInherit?check(f,'Empfänger vom Kanal übernehmen',!initial):null,a=initial||defaultAudience();
 const section=qel('div',undefined,f);section.className='m54-card';qel('strong','Audioempfänger',section);
 const host=check(section,'Spielleiter',a.host!==false),all=check(section,'Alle Spieler',!!a.all);
 const players=[],teams=[];for(const p of (state.players||[]).filter(p=>!p.dummy&&!p.virtual))players.push([p.id,check(section,p.name,a.players?.includes(p.id))]);
 for(const t of state.teams||[])teams.push([t.id,check(section,'Team: '+t.name,a.teams?.includes(t.id))]);
 const extraPlayers=(a.players||[]).filter(id=>!players.some(x=>x[0]===id)),extraTeams=(a.teams||[]).filter(id=>!teams.some(x=>x[0]===id));
 const update=()=>{section.hidden=!!inherit?.checked;for(const [,e] of [...players,...teams])e.disabled=all.checked;};if(inherit)inherit.onchange=update;all.onchange=update;update();
 return ()=>inherit?.checked?null:{host:host.checked,all:all.checked,players:[...extraPlayers,...players.filter(x=>x[1].checked).map(x=>x[0])],teams:[...extraTeams,...teams.filter(x=>x[1].checked).map(x=>x[0])]};
}
function footer(f,d,fn){const status=qel('p','',f);status.className='m54-error';const a=buttons(f);const b=qel('button','Speichern',a);b.type='submit';qb(a,'Abbrechen',()=>d.close());f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await fn();d.close();}catch(e){status.textContent=e.message;}finally{b.disabled=false;}};d.showModal();}
function itemEditor(m={}){
 const x=editor(m.id?'Medium bearbeiten':'Medium hinzufügen');if(!x)return;const {d,f}=x;
 const name=field(f,'Name',m.name);name.required=true;
 const source=select(f,'Quelle',[['local','Lokale Datei (Browser-Speicher)'],['link','Direkter Medienlink'],['youtube','YouTube-Einbettung'],['temporary','Temporärer Server-Upload (max. 4 MB)']],m.source||'local');
 const type=select(f,'Medientyp',[['audio','Audio'],['video','Video'],['image','Bild']],m.type==='youtube'?'video':m.type||'audio');
 const url=field(f,'URL / YouTube-Link',m.source==='youtube'?'https://www.youtube.com/watch?v='+m.url:m.url);
 const file=field(f,'Datei auswählen / neu zuordnen','','file');file.accept='audio/*,video/*,image/*';
 const scope=select(f,'Bibliothek',[['show','Nur diese Show'],['global','Global (alle Shows)']],m.scope||'show');
 const dir=field(f,'Ordner',m.folder),tags=field(f,'Schlagwörter (Komma)',m.tags),start=field(f,'Start (Sekunden)',m.start||0,'number'),end=field(f,'Ende (leer = gesamtes Medium)',m.end??'','number'),rate=field(f,'Geschwindigkeit (0,25–4)',m.rate||1,'number'),vol=field(f,'Medium-Lautstärke (%)',m.volume??100,'number'),favorite=check(f,'Favorit',m.favorite);
 qel('small','Bis 400 % bei lokalen und servereigenen Audiodateien. Externe Links/YouTube sind auf 100 % begrenzt. Spieler-Ausgabe lokaler Dateien: maximal 6 MB.',f);const getAudience=recipientsEditor(f,m.audience,true);vol.min=0;vol.max=400;
 const update=()=>{const kind=source.value;url.parentElement.hidden=!['link','youtube'].includes(kind);file.parentElement.hidden=!['local','temporary'].includes(kind);type.parentElement.hidden=kind==='youtube';};source.onchange=update;update();
 footer(f,d,async()=>{const entry={id:m.id||id(),name:name.value,source:source.value,type:type.value,scope:scope.value,folder:dir.value,tags:tags.value,start:Number(start.value),end:end.value===''?null:Number(end.value),rate:Number(rate.value),volume:Number(vol.value),audience:getAudience(),favorite:favorite.checked};
 const chosen=file.files[0];if(entry.source==='local'){entry.blobId=m.blobId||entry.id;if(chosen){entry.type=fileType(chosen);entry.blobId=id();await blobPut(entry.blobId,chosen);}else if(!m.blobId)throw Error('Bitte eine Datei auswählen.');}
 else if(entry.source==='youtube'){entry.type='youtube';entry.url=youtubeID(url.value);}
 else if(entry.source==='temporary'){if(chosen){if(chosen.size>4*1024*1024)throw Error('Maximal 4 MB für temporäre Uploads.');entry.type=fileType(chosen);const pre=await rpc('host-media-list',{}),base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(chosen);});const r=await rpc('host-media-save',{name:entry.name,type:entry.type,start:0,end:null,volume:1,file:{mime:chosen.type,data:base64}});const uploaded=r.items.find(x=>x.temporary&&!pre.items.some(y=>y.id===x.id));if(!uploaded)throw Error('Upload nicht gefunden.');entry.url=uploaded.url;}else if(m.source==='temporary')entry.url=m.url;else throw Error('Datei auswählen.');}
 else entry.url=url.value;await save({action:'item',item:entry,autoFolder:!m.id&&!entry.folder,relativePath:chosen?.webkitRelativePath||''});
 });
}
function channelEditor(c){const x=editor(c?'Kanal bearbeiten':'Kanal erstellen');if(!x)return;const {d,f}=x;const name=field(f,'Name',c?.name),volume=field(f,'Standardlautstärke (%)',c?.volume??100,'number'),buzz=check(f,'Beim ersten gültigen Buzz pausieren',c?.buzz),duck=check(f,'Andere Kanäle während Wiedergabe leiser machen',c?.duck);
 qel('small','Empfängeränderungen gelten ab der nächsten Wiedergabe. Bis 400 % nur bei lokalen/servereigenen Quellen. Zusammengenommene Verstärkung ist auf 800 % begrenzt.',f);const getAudience=recipientsEditor(f,c?.audience,false);volume.min=0;volume.max=400;
 if(c&&cfg.channels.length>1)qb(f,'Kanal löschen',safe(async()=>{if(!confirm('Kanal und seine laufende Wiedergabe entfernen?'))return;await save({action:'channels',items:cfg.channels.filter(x=>x.id!==c.id)});d.close();}));
 footer(f,d,async()=>{const v={id:c?.id||id(),name:name.value,volume:Number(volume.value),audience:getAudience(),buzz:buzz.checked,duck:duck.checked};await save({action:'channels',items:[...cfg.channels.filter(x=>x.id!==v.id),v]});getRun(v.id).volume=v.volume;applyVolumes();paint();});}
function playlistEditor(p={}){
 const x=editor(p.id?'Playlist bearbeiten':'Playlist erstellen');if(!x)return;const {d,f}=x;const name=field(f,'Name',p.name),scope=select(f,'Bibliothek',[['show','Diese Show'],['global','Global']],p.scope||'show'),mode=select(f,'Modus',[['manual','Nach jedem Medium warten'],['auto','Automatisch weiter'],['repeat','Wiederholen'],['shuffle','Zufällig weiter']],p.mode||'manual');const ids=(p.ids||[]).slice();const picker=select(f,'Medium hinzufügen',cfg.items.map(x=>[x.id,x.name]));const list=qel('div',undefined,f);list.className='m54-list';
 function draw(){list.replaceChildren();ids.forEach((v,i)=>{const row=buttons(list);qel('span',(i+1)+'. '+(byId(v)?.name||'Nicht verfügbar'),row);qb(row,'↑',()=>{if(i>0){[ids[i],ids[i-1]]=[ids[i-1],ids[i]];draw();}}).disabled=i===0;qb(row,'↓',()=>{if(i<ids.length-1){[ids[i],ids[i+1]]=[ids[i+1],ids[i]];draw();}}).disabled=i===ids.length-1;qb(row,'×',()=>{ids.splice(i,1);draw();});});}
 qb(f,'＋ Zur Playlist',()=>{if(picker.value){ids.push(picker.value);draw();}});qb(f,'Alle Medien hinzufügen',()=>{ids.push(...cfg.items.map(x=>x.id));draw();});draw();
 footer(f,d,()=>save({action:'playlist',item:{id:p.id||id(),name:name.value,scope:scope.value,mode:mode.value,ids}}));
}
$('float-media-btn').addEventListener('click',()=>{if(!$('float-media').hidden){load();}});
socket.on('host-auth-result',r=>{if(r.ok)setTimeout(()=>{if(role==='host'&&profileId)load();},1200);});
setInterval(()=>{if(role==='host'&&sessionReady&&profileId&&loadedProfile!==profileId){loadedProfile=profileId;load();}for(const r of runs.values()){if(r.yt&&r.playing&&$('float-media').hidden)pause(r);if(r.yt&&r.playing&&r.end!=null&&getPosition(r)>=r.end)finish(r);}status();},250);
})();
