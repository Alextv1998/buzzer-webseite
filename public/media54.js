/* SHOWLEX 1.3.55 – host-local multi-channel media player. */
(function(){
'use strict';
let cfg={items:[],playlists:[],channels:[],owner:null},loadedProfile=null,owned=false,claiming=null,dbPromise=null,ytPromise=null,filter='',folder='',favorites=false,scopeFilter='',destination='probe',playlistId='',lastError='',played=new Set(),busy=false,selected58=new Set(),selectionProfile58=null,importing58=false;
const runs=new Map(),clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0)),id=()=>crypto.randomUUID(),fmt=n=>mediaTime(n),byId=i=>cfg.items.find(x=>x.id===i),channel=i=>cfg.channels.find(x=>x.id===i),defaultId=()=>cfg.channels.find(x=>x.id==='probe')?.id||cfg.channels[0]?.id;
const err=e=>{lastError=String(e?.message||e);console.error('[SHOWLEX Medien]',e);for(const n of document.querySelectorAll('[data-m54-error]'))n.textContent=lastError;};
function attempt141(fn){try{return fn();}catch(e){err(e);}}
const safe=fn=>async(...args)=>{try{lastError='';await fn(...args);}catch(e){err(e);}};
const defaultAudience=()=>({host:true,all:false,players:[],teams:[]});
function audience(r){return r.key==='preview'?defaultAudience():r.item?.audience||channel(r.key)?.audience||defaultAudience();}
function hasRemote(r){const a=audience(r);return a.all||a.players?.length||a.teams?.length;}
let limiter55;
let tab140='Bibliothek',type140='',history140='',solo140=new Set(),eventTimers140=new Set(),eventIndex140=new Map(),eventPriority140=new Map(),editorId140='',waveToken140=0;
const studio140=()=>{const v=cfg.studio140||{};return {master:v.master??100,duck:v.duck??25,mix:v.mix||{},events:Array.isArray(v.events)?v.events:[],profiles:Array.isArray(v.profiles)?v.profiles:[],history:Array.isArray(v.history)?v.history:[]};};
function record140(item){if(!item?.id)return;const st=studio140();st.history=[...st.history,item.id].slice(-200);cfg.studio140=st;if(owned)rpc('host-media54-save',{action:'history140',id:item.id}).catch(err);}

function graph55(r,el,eligible){if(!eligible||!audioContext)return;try{
 if(!limiter55){limiter55=audioContext.createDynamicsCompressor();limiter55.threshold.value=-2;limiter55.knee.value=0;limiter55.ratio.value=20;limiter55.attack.value=.003;limiter55.release.value=.15;limiter55.connect(audioContext.destination);}
 r.source55=audioContext.createMediaElementSource(el);r.gain55=audioContext.createGain();r.eq140=['lowshelf','peaking','highshelf'].map((type,i)=>{const f=audioContext.createBiquadFilter();f.type=type;f.frequency.value=[120,1000,6000][i];return f;});
 r.comp140=audioContext.createDynamicsCompressor();r.comp140.knee.value=12;r.comp140.threshold.value=0;r.comp140.ratio.value=1;
 r.meter140=audioContext.createAnalyser();r.meter140.fftSize=256;
 r.source55.connect(r.eq140[0]);r.eq140[0].connect(r.eq140[1]);r.eq140[1].connect(r.eq140[2]);r.eq140[2].connect(r.comp140);r.comp140.connect(r.gain55);r.gain55.connect(r.meter140);r.meter140.connect(limiter55);
 }catch{}}
function audioLevel55(r,v){try{if(r.yt)r.yt.setVolume(Math.min(100,v));else if(r.el&&r.el.tagName!=='IMG'){if(r.gain55){r.el.volume=1;r.gain55.gain.value=v/100;}else r.el.volume=Math.min(1,v/100);}}catch{}}
function disconnectGraph55(r){try{r.source55?.disconnect();r.gain55?.disconnect();r.eq140?.forEach(x=>x.disconnect());r.comp140?.disconnect();r.meter140?.disconnect();}catch{}r.source55=r.gain55=r.eq140=r.comp140=r.meter140=null;}
function relay(p,wait=false){p.profile=profileId;if(!wait){if(owned&&socket.connected)rawEmit('host-media55-relay',p);return;}return new Promise((resolve,reject)=>{if(!socket.connected)return reject(Error('Keine Verbindung zur Audioübertragung'));socket.timeout(20000);rawEmit('host-media55-relay',p,(e,a)=>e?reject(Error('Audioübertragung nicht bestätigt')):a?.ok?resolve(a):reject(Error(a?.error||'Audioübertragung fehlgeschlagen')));});}
function remoteState(r,seek=false){if(!r.remote55)return;const data={action:'state',channel:r.key,token:r.remote55,playing:r.playing,position:clamp(getPosition(r),0,86400),volume:r.level55||0,seek};const sig=[data.playing,Math.round(data.volume*10),seek].join(':');if(!seek&&sig===r.lastRemote55)return;r.lastRemote55=sig;relay(data);}
function stopRemote(r){if(r.remote55){relay({action:'stop',channel:r.key});r.remote55=null;r.lastRemote55=null;}}
const MB1421=1024*1024;
function mime1421(file,type){return file.type||({mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',mp4:'video/mp4',webm:'video/webm',gif:'image/gif',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}[String(file.name||'').split('.').pop().toLowerCase()])||type+'/octet-stream';}
function validateSize1421(file,type,channel=''){const mime=mime1421(file,type),max=(type==='audio'?(channel&&channel!=='background'?50:100):type==='video'?200:mime==='image/gif'?50:20)*MB1421;if(file.size<=0||file.size>max)throw Error('Datei '+(file.name||'')+': '+(file.size/MB1421).toFixed(2)+' MB; maximal '+max/MB1421+' MB pro Datei.');return mime;}
function uploadCall1421(p){return new Promise((resolve,reject)=>{if(!socket.connected)return reject(Error('Keine Verbindung für Medienupload'));socket.timeout(25000);rawEmit('host-media1421-upload',p,(err,r)=>err?reject(Error('Medienupload nicht bestätigt')):r?.ok?resolve(r):reject(Error(r?.error||'Upload fehlgeschlagen')));});}
async function uploadMedia1421(file,type,meta={},valid=()=>true){
 const mime=validateSize1421(file,type,meta.channel||'');let id=null;
 try{const u=await uploadCall1421({action:'begin',purpose:meta.purpose||'temporary',size:file.size,type,mime,...meta});id=u.id;for(let offset=0;offset<file.size;offset+=512*1024){if(!valid())throw Error('Medienupload abgebrochen');const bytes=await file.slice(offset,offset+512*1024).arrayBuffer();await uploadCall1421({action:'chunk',id,offset,bytes});}if(!valid())throw Error('Medienupload abgebrochen');return await uploadCall1421({action:'finish',id});}
 catch(e){if(id)uploadCall1421({action:'abort',id}).catch(()=>{});throw e;}
}
window.uploadMedia1421=uploadMedia1421;
async function startRemote(r,item,blob){if(!hasRemote(r)||r.key==='preview')return;
 if(!['audio','video'].includes(item.type))throw Error('Spieler-Ausgabe nur für Audio und direkte Videos verfügbar');
 const token=id(),runToken=r.token;let uploadId=null;
 if(blob){const upload=await uploadMedia1421(blob,item.type,{purpose:'relay',channel:r.key,itemId:item.id},()=>r.token===runToken);uploadId=upload.id;}
 if(runToken!==r.token)return;
 await relay({action:'play',channel:r.key,id:item.id,token,uploadId,volume:r.level55||0,audioGroup1424:r.audioGroup1424},true);
 if(runToken!==r.token){return;}r.remote55=token;r.lastRemote55=null;remoteState(r,true);
}
function preserveScroll55(fn){const x=window.scrollX,y=window.scrollY,positions=[...document.querySelectorAll('.m54-list,.panel-body46,#float-media,#media54Float')].map(e=>[e,e.scrollTop,e.scrollLeft,e.className,e.parentElement?.id,e.closest('.dash-card')?.dataset.card]);fn();for(const [e,t,l,cls,parent,card] of positions){const n=e.isConnected?e:(card?[...document.querySelectorAll('.dash-card')].find(x=>x.dataset.card===card)?.querySelector('.m54-list'):parent?document.getElementById(parent)?.querySelector('.m54-list'):null);if(n){n.scrollTop=t;n.scrollLeft=l;}}window.scrollTo(x,y);}
function storage(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('showlex-media54',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 return dbPromise;
}
async function blobPut(key,file){const db=await storage();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
async function blobDelete1413(key){const db=await storage();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function blobGet(key){const db=await storage();return new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function save(p){if(busy)throw Error('Bitte warten, Speicherung läuft.');busy=true;try{cfg=await rpc('host-media54-save',p);reconcile();paint();return cfg;}finally{busy=false;}}
let loading140=false,lastLoadAttempt141=0;
async function load(){if(loading140)return;if(role!=='host'||!sessionReady)return;loading140=true;lastLoadAttempt141=Date.now();attempt141(paintCenter140);mirrors141();try{const profile=profileId,result=await rpc('host-media54-get',{});if(profileId!==profile||role!=='host')return;if(loadedProfile!==profile){if(loadedProfile!==null)resetAll();played.clear();}cfg={...result,items:Array.isArray(result?.items)?result.items:[],playlists:Array.isArray(result?.playlists)?result.playlists:[],channels:Array.isArray(result?.channels)?result.channels:[]};loadedProfile=profile;for(const m of studio140().history)played.add(m);reconcile();paint();}catch(e){err(e);}finally{loading140=false;}}
function reconcile(){if(selectionProfile58!==profileId){selected58.clear();selectionProfile58=profileId;}for(const id of selected58)if(!byId(id))selected58.delete(id);if(folder&&folder!==unfiled142&&!folderList142().includes(folder))folder='';if(!channel(destination))destination=defaultId();for(const [key,r] of runs)if(key!=='preview'&&!channel(key)){dispose(r);runs.delete(key);}}
async function claim(){
 if(owned)return;if(claiming)return claiming;
 ensureAudio();claiming=rpc('host-media54-claim',{}).then(c=>{cfg=c;owned=true;reconcile();status();}).finally(()=>claiming=null);return claiming;
}
function backgroundConfig1412(){
 const v=cfg.background1412||{},audio=id=>byId(id)?.type==='audio',ids=x=>[...new Set((Array.isArray(x)?x:[]).filter(audio))];
 return {mode:['single','loop','random'].includes(v.mode)?v.mode:'single',single:audio(v.single)?v.single:'',ids:ids(v.ids),loopIds:ids(v.loopIds)};
}
function bgCycle1412(ids,last){
 const a=shuffle([...new Set(ids)].filter(id=>byId(id)?.type==='audio'));
 if(a.length>1&&a[0]===last){const j=1+Math.floor(Math.random()*(a.length-1));[a[0],a[j]]=[a[j],a[0]];}
 return a;
}
function bgSession1412(v,current){
 const ids=v.mode==='random'?v.ids:v.single?[v.single]:[];
 if(!ids.length)throw Error('Bitte Hintergrundmusik auswählen.');
 const pending=v.mode==='random'?bgCycle1412(ids,current).filter(id=>id!==current):[];
 return {mode:v.mode,ids:[...ids],pending,history:current?[current]:[],paused:false};
}
async function bgNext1412(r,delta=1){
 const bg=r.bg1412;if(!bg)throw Error('Keine Hintergrundmusik ausgewählt.');
 if(delta<0&&bg.mode==='random'&&bg.history.length>1){const last=bg.history.pop();if(byId(last))bg.pending.unshift(last);const prev=bg.history.at(-1);if(byId(prev)){bg.paused=false;await playItem(r.key,byId(prev));return;}}
 let target;
 if(bg.mode==='random'){
  bg.pending=bg.pending.filter(id=>bg.ids.includes(id)&&byId(id)?.type==='audio');
  if(!bg.pending.length)bg.pending=bgCycle1412(bg.ids,r.item?.id);
  target=bg.pending.shift();
 }else target=bg.ids[0];
 const item=byId(target);if(!item||item.type!=='audio')throw Error('Ausgewählte Hintergrundmusik fehlt.');
 bg.history.push(target);if(bg.history.length>100)bg.history.shift();bg.paused=false;
 await playItem(r.key,item);
}
async function bgStart1412(v){
 await claim();const r=getRun('background');if(!channel('background'))throw Error('Hintergrundmusik-Kanal fehlt.');
 r.bg1412=bgSession1412(v,null);r.mode='manual';r.event140=false;r.overrides140={};eventPriority140.delete(r.key);
 await bgNext1412(r);paintMixer();
}
function bgDirect1412(r,item){
 r.bg1412=null;
 if(r.key==='background'&&item?.type==='audio')r.bg1412=bgSession1412({mode:backgroundConfig1412().loopIds.includes(item.id)?'loop':'single',single:item.id},item.id);
}
function getRun(key){
 if(!runs.has(key))runs.set(key,{key,item:null,el:null,yt:null,objectUrl:'',node:null,token:0,queue:[],index:-1,mode:'manual',playing:false,volume:channel(key)?.volume??100,muted:false,rate:1,start:0,end:null,fade:null});
 return runs.get(key);
}
function getPosition(r){try{return r.yt?r.yt.getCurrentTime()||0:r.el?.currentTime||0;}catch{return 0;}}
function getDuration(r){try{return r.yt?r.yt.getDuration()||0:Number.isFinite(r.el?.duration)?r.el.duration:0;}catch{return 0;}}
function cancelFade(r){clearInterval(r.fade);r.fade=null;}
function dispose(r){stopRemote(r);r.token++;if(r.el){r.el.onplay=null;r.el.onpause=null;r.el.onended=null;r.el.ontimeupdate=null;r.el.onerror=null;}disconnectGraph55(r);cancelFade(r);try{r.el?.pause?.();r.yt?.destroy?.();}catch{}if(r.objectUrl)URL.revokeObjectURL(r.objectUrl);r.objectUrl='';r.node?.remove();r.node=null;r.yt=null;r.el=null;r.playing=false;r.item=null;}
function pause(r,internal=false){if(!internal&&r.bg1412)r.bg1412.paused=true;try{r.el?.pause?.();r.yt?.pauseVideo?.();}catch{}r.playing=false;applyVolumes();status();}
function seek(r,time){const n=clamp(time,0,getDuration(r)||86400);if(r.yt)r.yt.seekTo(n,true);else if(r.el&&r.el.tagName!=='IMG')r.el.currentTime=n;remoteState(r,true);}
function stop(r){r.sequenceStopped1414=r.token;pause(r);if(r.item?.type==='image'&&r.node)r.node.hidden=true;try{seek(r,r.start);}catch{}}
function applyVolumes(){const duck=[...runs.values()].some(r=>r.playing&&!r.muted&&r.volume>0&&r.key!=='preview'&&channel(r.key)?.duck);for(const r of runs.values()){
 const st=studio140(),m=st.mix[r.key]||{}, v=clamp((r.volume/100)*(r.item?.volume??100)*(r.key==='preview'?1:st.master/100)*(duck && !channel(r.key)?.duck && r.key!=='preview' ? st.duck/100 : 1)*(r.muted||(solo140.size&&!solo140.has(r.key)&&r.key!=='preview')?0:1),0,800);
 if(r.eq140)r.eq140.forEach((f,i)=>f.gain.value=[m.bass||0,m.mid||0,m.treble||0][i]);if(r.comp140){r.comp140.threshold.value=m.compress?-20:0;r.comp140.ratio.value=m.compress?4:1;}
 r.level55=v;audioLevel55(r,audience(r).host===false?0:v);remoteState(r);
}}
async function resume(r){if(r.bg1412)r.bg1412.paused=false;const token=r.token;if(!r.item)throw Error('Kein Medium geladen.');if(!r.remote55&&hasRemote(r)&&['audio','video'].includes(r.item.type))await startRemote(r,r.item,r.item.source==='local'?await blobGet(r.item.blobId||r.item.id):null);if(r.token!==token||r.bg1412?.paused)return;if(r.item.type==='image'&&r.node)r.node.hidden=false;if(r.end!=null&&getPosition(r)>=r.end-.05)seek(r,r.start);if(r.yt){r.yt.playVideo();}else if(r.el&&r.el.tagName!=='IMG'){await r.el.play();}if(r.token!==token||r.bg1412?.paused){if(r.token===token)pause(r);return;}r.playing=true;applyVolumes();status();}
function ytAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);if(ytPromise)return ytPromise;
 ytPromise=new Promise((resolve,reject)=>{const previous=window.onYouTubeIframeAPIReady;let timer=setTimeout(()=>{ytPromise=null;reject(Error('YouTube-Player konnte nicht geladen werden.'));},15000);
 window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);previous?.();resolve(window.YT);};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{clearTimeout(timer);ytPromise=null;script.remove();reject(Error('YouTube ist nicht erreichbar.'));};document.head.append(script);});return ytPromise;
}
function youtubeID(value){const str=value.trim();if(/^[a-zA-Z0-9_-]{11}$/.test(str))return str;const u=new URL(str);const h=u.hostname.toLowerCase();let v;if(h==='youtu.be')v=u.pathname.split('/')[1];else if(['www.youtube.com','youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h))v=u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];if(!/^[a-zA-Z0-9_-]{11}$/.test(v||''))throw Error('Gültigen YouTube-Videolink angeben.');return v;}
function openFloat(){const e=$('float-media');if(e.hidden)$('float-media-btn').click();}
async function finish(r){
 if(!r.item||r.finishing||r.bg1412?.paused)return;
 if(r.clips140?.length>r.clip140+1){const next=r.clips140[++r.clip140];r.start=next.start;r.end=next.end;seek(r,r.start);if(r.el?.paused)resume(r).catch(err);return;}
 r.finishing=true;const item=r.item,token=r.token,bg=r.bg1412;r.sequenceEnded1414=token;pause(r,true);if(bg?.mode!=='loop')stopRemote(r);if(r.key!=='preview'){played.add(item.id);if(owned&&sessionReady&&!r.event140)rpc('host-media54-ended',{id:item.id,channel:r.key}).catch(()=>{});}
 try{
  if(bg&&r.token===token&&r.bg1412===bg&&!bg.paused){
   if(bg.mode==='loop'&&bg.ids[0]===item.id){r.clip140=0;r.start=r.clips140?.length?r.clips140[0].start:item.start||0;r.end=r.clips140?.length?r.clips140[0].end:item.end;seek(r,r.start);await resume(r);}
   else if(bg.mode!=='single')await bgNext1412(r);
  }else if(!bg&&r.key!=='preview'&&r.queue.length){
   if(r.mode==='auto'&&r.index<r.queue.length-1)await next(r,1,true);
   else if(r.mode==='repeat')await next(r,1,true,true);
   else if(r.mode==='shuffle'&&r.index<r.queue.length-1)await next(r,1,true);
 }}catch(e){err(e);}finally{r.finishing=false;if(!r.playing&&r.event140)eventPriority140.delete(r.key);status();markPlayed55();}
}
async function playItem(key,item,autoplay=true,group1424=''){
 if(!item)throw Error('Medium fehlt.');if(!channel(key)&&key!=='preview')throw Error('Kanal fehlt.');
 const r=getRun(key);dispose(r);r.audioGroup1424=group1424|| (r.event140?'effects':'');r.item=item;r.start=item.start||0;r.end=item.end;r.rate=item.rate||1;r.clips140=(item.type!=='image'&&!hasRemote(r)?item.clips||[]:[]);r.clip140=0;if(r.clips140.length){r.start=r.clips140[0].start;r.end=r.clips140[0].end;}const token=r.token;r.finishing=false;
 const node=qel('div',undefined,$('media54Stage'));node.className='m54-visual';r.node=node;node.hidden=item.type==='audio';if(!node.hidden){qel('strong',(channel(key)?.name||'Vorschau')+' · '+item.name,node);openFloat();}
 try{
  if(item.type==='youtube'){
   if(hasRemote(r))throw Error('YouTube-Ausgabe an Spieler ist noch nicht verfügbar.');
   const api=await ytAPI();if(r.token!==token)return;
   const mount=qel('div',undefined,node);await new Promise((resolve,reject)=>{let ready=false;let watchdog=setTimeout(()=>reject(Error('YouTube-Videoplayer antwortet nicht.')),12000);r.yt=new api.Player(mount,{width:'100%',height:240,videoId:item.url,playerVars:{autoplay:0,playsinline:1,start:Math.floor(r.start),origin:location.origin},events:{
    onReady:()=>{clearTimeout(watchdog);if(r.token!==token){resolve();return;}ready=true;try{r.yt.cueVideoById({videoId:item.url,startSeconds:r.start});r.yt.setPlaybackRate(r.rate);}catch{}applyVolumes();resolve();},
    onError:e=>{clearTimeout(watchdog);const error=Error('YouTube: Video nicht abspielbar ('+e.data+').');if(!ready)reject(error);else{pause(r);err(error);}},
    onStateChange:e=>{if(r.token!==token)return;r.playing=e.data===1;if(e.data===0)finish(r);applyVolumes();status();}
   }});});if(r.token!==token)return;if(autoplay&&!r.bg1412?.paused)await resume(r);
  }else{
   let url=item.source==='temporary'?(window.showlexLabPrefix||'')+item.url:item.url,blob=null;if(item.source==='local'){blob=await blobGet(item.blobId||item.id);if(!blob)throw Error('Lokale Datei nicht auf diesem Browser vorhanden. Bitte über Bearbeiten neu zuordnen.');if(r.token!==token)return;r.objectUrl=URL.createObjectURL(blob);url=r.objectUrl;}
   if(r.token!==token)return;const tag=item.type==='image'?'img':item.type==='video'?'video':'audio';const el=qel(tag,undefined,node);r.el=el;el.src=url;
   if(tag==='img'){if(hasRemote(r))throw Error('Bilder können nicht als Ton ausgegeben werden.');el.alt=item.name;el.onerror=()=>err('Bild kann nicht geladen werden.');r.playing=autoplay;}
   else{
    el.preload='auto';el.playsInline=true;graph55(r,el,item.source==='local'||item.source==='temporary'||new URL(url,location.href).origin===location.origin);el.controls=tag==='video';el.playbackRate=r.rate;
    el.addEventListener('loadedmetadata',()=>{if(r.token===token){try{seek(r,r.start);}catch{}status();}},{once:true});
    el.onplay=()=>{r.playing=true;applyVolumes();status();};el.onpause=()=>{r.playing=false;applyVolumes();status();};el.onended=()=>finish(r);
    el.onerror=()=>{r.sequenceStopped1414=token;r.playing=false;err('Medium kann nicht geladen werden: '+item.name);status();};
    el.ontimeupdate=()=>{if(r.end!=null&&el.currentTime>=r.end&&r.playing)finish(r);};
    applyVolumes();await startRemote(r,item,blob);if(r.token!==token)return;if(autoplay&&!r.bg1412?.paused)await resume(r);
   }
  }
  if(key!=='preview'&&autoplay){played.add(item.id);record140(item);}status();markPlayed55();
 }catch(e){if(r.token===token){pause(r);err(e);}throw e;}
}
async function next(r,delta,autoplay=true,wrap=false){if(!r.queue.length)throw Error('Warteschlange leer.');const n=r.index+delta;if(n<0||n>=r.queue.length){if(!wrap)throw Error('Ende der Warteschlange.');r.index=(n+r.queue.length)%r.queue.length;}else r.index=n;let item=byId(r.queue[r.index]);if(item&&r.overrides140?.[item.id]&&!hasRemote({...r,item})){const v=r.overrides140[item.id];item={...item,...v,clips:[]};}if(!item)throw Error('Medium in Warteschlange nicht verfügbar.');await playItem(r.key,item,autoplay);}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
async function startPlaylist(key,p){if(!p)throw Error('Playlist fehlt.');const r=getRun(key);r.bg1412=null;r.event140=false;r.queue=p.filter?cfg.items.filter(m=>[m.name,m.tags,m.folder].join(' ').toLowerCase().includes(p.filter.toLowerCase())).map(x=>x.id):p.ids.filter(i=>byId(i));r.overrides140=p.settings||{};r.mode=p.mode;if(r.mode==='shuffle'){const pending=r.queue.map(i=>({i,k:-Math.log(Math.max(Number.EPSILON,Math.random()))/(p.settings?.[i]?.weight||1),played:played.has(i)}));pending.sort((a,b)=>Number(a.played)-Number(b.played)||a.k-b.k);r.queue=pending.map(x=>x.i);}r.index=-1;await next(r,1,true);}
function resetAll(){cancelVoiceovers1416();solo140.clear();for(const t of eventTimers140)clearTimeout(t);eventTimers140.clear();eventPriority140.clear();eventIndex140.clear();for(const r of runs.values())dispose(r);owned=false;runs.clear();status();paint();}
async function exec(p){
 if(p.action==='all-stop'){cancelVoiceovers1416();window.YouTube1413?.stopAll?.();for(const r of runs.values())stop(r);eventPriority140.clear();for(const t of eventTimers140)clearTimeout(t);eventTimers140.clear();return;}
 const key=p.channel||defaultId();if(!channel(key))throw Error('Medienkanal fehlt.');const r=getRun(key);
 switch(p.action){
 case 'play':bgDirect1412(r,byId(p.id));r.mode='manual';eventPriority140.delete(key);r.event140=false;r.overrides140={};await playItem(key,byId(p.id),true);break;
 case 'playlist':await startPlaylist(key,cfg.playlists.find(x=>x.id===p.id));break;
 case 'pause':pause(r);break;case 'resume':await resume(r);break;case 'stop':stop(r);eventPriority140.delete(key);break;
 case 'next':if(r.bg1412)await bgNext1412(r);else await next(r,1,true,r.mode==='repeat');break;case 'previous':if(r.bg1412)await bgNext1412(r,-1);else await next(r,-1,true,r.mode==='repeat');break;
 case 'seek':seek(r,p.value);break;case 'volume':cancelFade(r);r.volume=clamp(p.value,0,400);applyVolumes();break;
 case 'fade':{cancelFade(r);const from=r.volume,to=clamp(p.value,0,400),duration=clamp(p.seconds,0,60)*1000,start=performance.now();if(!duration){r.volume=to;applyVolumes();break;}r.fade=setInterval(()=>{const t=Math.min(1,(performance.now()-start)/duration);r.volume=from+(to-from)*t;applyVolumes();if(t===1){cancelFade(r);paint();}},50);break;}
 default:throw Error('Medienaktion unbekannt.');
 }status();paintMixer();
}
async function waitRun1421(r,token,valid=()=>true){
 const deadline=Date.now()+890000;
 while(Date.now()<deadline){
  if(!valid()||r.token!==token||r.sequenceStopped1414===token)throw Error('Medienwiedergabe abgebrochen');
  if(r.sequenceEnded1414===token)return;
  await new Promise(resolve=>setTimeout(resolve,80));
 }
 throw Error('Medienende nicht bestätigt (15 Minuten)');
}
socket.on('media54-command',async(p,ack)=>{try{
 if(!owned||role!=='host'||p.profile!==profileId)throw Error('SL-Medienplayer ist nicht aktiv.');
 if(p.wait1421&&p.action==='play'){
  const item=byId(p.id);if(!item||item.type==='image')throw Error('Für ein Bild gibt es kein Soundende.');
  const r=getRun(p.channel||defaultId()),token=r.token+1;await exec(p);if(r.bg1412)r.bg1412.mode='single';await waitRun1421(r,token);
 }else await exec(p);ack?.({ok:true});
 }catch(e){err(e);ack?.({ok:false,error:e.message});}});
socket.on('media54-buzz',p=>{if(owned&&p.profile===profileId)for(const r of runs.values())if(channel(r.key)?.buzz&&r.playing)pause(r);});
socket.on('media54-release',resetAll);
socket.on('disconnect',()=>{cancelVoiceovers1416();if(owned){owned=false;for(const r of runs.values())pause(r);status();}});
const incoming55=new Map();
let bgVol1413=100,bgMuted1413=false;try{const v=JSON.parse(localStorage.getItem('showlex-bg1413')||'{}');bgVol1413=Number.isFinite(v.volume)?clamp(v.volume,0,100):100;bgMuted1413=v.muted===true;}catch{}
const audioPrefs1424={media:{volume:100,muted:false},effects:{volume:100,muted:false}};
 try{const p=JSON.parse(localStorage.getItem('showlex-audio1424')||'{}');for(const k of Object.keys(audioPrefs1424))if(p[k])audioPrefs1424[k]={volume:clamp(p[k].volume??100,0,100),muted:p[k].muted===true};}catch{}
 window.playerAudioFactor1424=k=>{const p=audioPrefs1424[k];return p?(p.muted?0:p.volume/100):1;};
 function incomingLevel1413(r){return r.volume*((r.group||r.key)==='background'?(bgMuted1413?0:bgVol1413/100):window.playerAudioFactor1424(r.group|| (r.key==='voice'?'effects':'media')));}
 function syncAudio1424(k){const p=audioPrefs1424[k],id=k==='media'?'Media':'Effects',v=$('player'+id+'Volume1424'),m=$('player'+id+'Mute1424'),o=$('player'+id+'Percent1424'),n=p.muted?0:p.volume;v.value=n;v.style.setProperty('--music-level',n+'%');v.setAttribute('aria-valuetext',n+' Prozent');m.textContent=p.muted?'🔇':'🔊';m.setAttribute('aria-pressed',String(p.muted));o.textContent=n+' %';try{localStorage.setItem('showlex-audio1424',JSON.stringify(audioPrefs1424));}catch{}for(const r of incoming55.values())audioLevel55(r,incomingLevel1413(r));if(k==='effects'&&role==='player')for(const [sound,a] of Object.entries(customSoundPlayers))a.volume=clamp(volume47(sound),0,1);}
 for(const k of Object.keys(audioPrefs1424)){const id=k==='media'?'Media':'Effects';$('player'+id+'Volume1424').oninput=e=>{audioPrefs1424[k]={volume:clamp(e.target.value,0,100),muted:false};syncAudio1424(k);};$('player'+id+'Mute1424').onclick=()=>{audioPrefs1424[k].muted=!audioPrefs1424[k].muted;syncAudio1424(k);};syncAudio1424(k);}

function bgVolume1413(){
 const v=$('playerBgVolume1413'),m=$('playerBgMute1413'),p=$('playerBgPercent1413');if(!v||!m||!p)return;
 const level=bgMuted1413?0:bgVol1413;v.value=level;v.style.setProperty('--music-level',level+'%');v.setAttribute('aria-valuetext',level+' Prozent');
 m.textContent=bgMuted1413?'🔇':'🔊';m.setAttribute('aria-pressed',String(bgMuted1413));m.setAttribute('aria-label',bgMuted1413?'Hintergrundmusik einschalten':'Hintergrundmusik stummschalten');m.title=m.getAttribute('aria-label');p.textContent=level+' %';
 try{localStorage.setItem('showlex-bg1413',JSON.stringify({volume:bgVol1413,muted:bgMuted1413}));}catch{}
 for(const r of incoming55.values())if((r.group||r.key)==='background')audioLevel55(r,incomingLevel1413(r));
}
if($('playerBgVolume1413'))$('playerBgVolume1413').oninput=e=>{bgVol1413=clamp(e.target.value,0,100);bgMuted1413=false;bgVolume1413();};
if($('playerBgMute1413'))$('playerBgMute1413').onclick=()=>{bgMuted1413=!bgMuted1413;bgVolume1413();};bgVolume1413();

let ownProfilePrefSig1422='';socket.on('state',s=>{if(role!=='player')return;const pref=s.ownProfilePrefs1422,sig=JSON.stringify(pref||null);if(sig===ownProfilePrefSig1422)return;ownProfilePrefSig1422=sig;if(pref&&Number.isFinite(pref.musicVolume)){bgVol1413=clamp(pref.musicVolume,0,100);bgMuted1413=false;bgVolume1413();}});
function removeIncoming55(key){const r=incoming55.get(key);if(!r)return;r.el.pause();disconnectGraph55(r);if(r.objectUrl)URL.revokeObjectURL(r.objectUrl);incoming55.delete(key);}
const activate55=$('media55Activate'),notice55=$('media55Notice');
async function playIncoming55(r){
 try{await r.el.play();notice55.textContent='';return true;}
 catch{notice55.textContent='Audio blockiert – bitte Ton aktivieren.';activate55.hidden=false;return false;}
}
activate55.onclick=async()=>{
 activate55.disabled=true;
 try{
  if(!audioContext){const Ctx=window.AudioContext||window.webkitAudioContext;if(Ctx)audioContext=new Ctx();}const resume=audioContext&&['suspended','interrupted'].includes(audioContext.state)?audioContext.resume():Promise.resolve();
  const pending=[];for(const r of incoming55.values()){if(!r.gain55)graph55(r,r.el,r.eligible);audioLevel55(r,incomingLevel1413(r));if(r.playing){try{r.el.currentTime=r.position;}catch{}pending.push(playIncoming55(r));}}
  await resume;const results=await Promise.all(pending);if(results.includes(false)||audioContext&&['suspended','interrupted','closed'].includes(audioContext.state))throw Error('Audio blockiert');
  if(!audioContext&&!pending.length)throw Error('Audio nicht verfügbar');activate55.hidden=true;notice55.textContent='';
 }catch{activate55.hidden=false;notice55.textContent='Ton konnte nicht aktiviert werden. Bitte erneut versuchen.';}
 finally{activate55.disabled=false;}
};
socket.on('media55-output',p=>{
 if(role!=='player')return;
 const key=p.channel;
 if(p.action==='stop'){removeIncoming55(key);return;}
 if(p.action==='play'){removeIncoming55(key);const el=new Audio(),objectUrl=p.bytes?URL.createObjectURL(new Blob([p.bytes],{type:p.mime})):null,r={key,group:p.audioGroup1424,el,objectUrl,token:p.token,volume:p.volume,playing:false,eligible:!!objectUrl||new URL(p.url||location.href,location.href).origin===location.origin,end:p.end,position:p.start||0};incoming55.set(key,r);el.preload='auto';el.src=objectUrl||(p.url?.startsWith('/api/showlex-media/')?(window.showlexLabPrefix||'')+p.url:p.url);el.playbackRate=p.rate||1;graph55(r,el,r.eligible);audioLevel55(r,incomingLevel1413(r));el.onloadedmetadata=()=>{try{el.currentTime=r.position;}catch{}};el.ontimeupdate=()=>{if(r.end!=null&&el.currentTime>=r.end){el.pause();r.playing=false;}};el.onerror=()=>{notice55.textContent='Ton konnte nicht geladen werden.';};return;}
 const r=incoming55.get(key);if(!r||r.token!==p.token)return;
 r.volume=p.volume;audioLevel55(r,incomingLevel1413(r));r.position=p.position;
 if(p.seek||Math.abs(r.el.currentTime-p.position)>1.5){try{r.el.currentTime=p.position;}catch{}}
 r.playing=p.playing;if(r.playing){if(r.el.paused)playIncoming55(r);}else r.el.pause();
});
socket.on('disconnect',()=>{for(const key of incoming55.keys())removeIncoming55(key);});
window.media54Options=kind=>(cfg[kind]||[]).map(x=>[x.id,x.name]);
function panelButton(root,key,label){qb(root,label,()=>window.openShowlexPanel46?.(key));}
function status(){for(const el of document.querySelectorAll('[data-m54-status]')){
 const r=runs.get(el.dataset.m54Status);el.classList.toggle('m55-loud',!!r&&r.volume>100);el.textContent=r?.item?r.item.name+' · '+fmt(getPosition(r))+' / '+fmt(getDuration(r))+(r.playing?' · läuft':' · pausiert')+(r.bg1412?.mode==='random'?' · Zufalls-Loop':r.bg1412?.mode==='loop'?' · Loop':'')+' · '+Math.round(r.volume)+' %':'Kein Medium geladen'+(r?' · '+Math.round(r.volume)+' %':'');
 }for(const el of document.querySelectorAll('[data-m54-error]'))el.textContent=lastError;}
const tips55={'Audio aktivieren':'Aktiviert Browser-Audio und übernimmt die Mediensteuerung.','Alle Medien für alle stoppen':'Stoppt alle Medienkanäle.','＋ Kanal':'Neuen unabhängigen Mischpultkanal erstellen.','Medien laden':'Öffnet die Medienbibliothek.','＋ Link / Datei':'Ein Medium mit Link oder Datei hinzufügen.','＋ Playlist':'Neue Wiedergabeliste erstellen.','↻':'Bibliothek neu laden.','Gespielte zurücksetzen':'Entfernt die Markierungen bereits gespielter Medien.','Springen':'Springt zur eingetragenen Sekunde.','Leeren':'Leert die Warteschlange.','×':'Entfernen','↑':'Nach oben verschieben','↓':'Nach unten verschieben','★ Favoriten':'Nur Favoriten anzeigen oder Filter abschalten.','☆ Alle':'Favoritenfilter einschalten.'};
function tips(root){if(!root)return;for(const b of root.querySelectorAll('button'))if(!b.title)b.title=tips55[b.textContent.trim()]||b.textContent.trim();}
function buttons(root){const r=qel('div',undefined,root);r.className='m54-actions';return r;}
function select(root,label,opts,value){return deckSelect(root,label,opts,value);}
function listHeader(root){const a=buttons(root);qb(a,'Audio aktivieren',safe(claim));qb(a,'Alle Medien für alle stoppen',safe(async()=>{await claim();await exec({action:'all-stop'});}));const e=qel('p',lastError,root);e.dataset.m54Error='';e.className='m54-error';}
function mixerArea(root,compact){
 if(!root)return;root.replaceChildren();listHeader(root);let top=buttons(root);qb(top,'＋ Kanal',()=>channelEditor());qb(top,'Medien laden',()=>{panelButtonPlaceholder();});if(compact){panelButton(top,'medialibrary54','Bibliothek als Panel');panelButton(top,'mediamixer54','Mischpult als Panel');}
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
function panelButtonPlaceholder(){tab140='Bibliothek';window.openShowlexPanel46?.('medialibrary54');paintCenter140();}
const unfiled142='\u0000ohne';
const folder142=v=>String(v||'').split(/[\\/]/).map(x=>x.trim()).filter(Boolean).join(' / ');
const folderContains142=(path,parent)=>path===parent||path.startsWith(parent+' / ');
function folderList142(all=false){
 const paths=new Set();const add=v=>{const parts=folder142(v).split(' / ').filter(Boolean);for(let i=1;i<=parts.length;i++)paths.add(parts.slice(0,i).join(' / '));};
 for(const m of cfg.items)if(all||!scopeFilter||m.scope===scopeFilter)add(m.folder);
 for(const scope of ['show','global'])if(all||!scopeFilter||scopeFilter===scope)for(const v of cfg.folders142?.[scope]||[])add(v);
 return [...paths].sort((a,b)=>a.localeCompare(b,'de',{numeric:true}));
}
function confirmGlobal142(ids){return !ids.some(id=>byId(id)?.scope==='global')||confirm('Auch globale Medien für alle Shows ändern?');}
async function moveItems142(ids,to){if(!ids.length)return;if(!confirmGlobal142(ids))return;await save({action:'bulk-edit',ids,patch:{folder:to}});}
async function folderCommand142(kind,from,to){
 const scope=scopeFilter||'all';if(!scopeFilter||scopeFilter==='global'){if(!confirm('Diese Aktion kann auch globale Ordner betreffen. Fortfahren?'))return;}
 if(kind==='remove'&&!confirm('Ordner und Unterordner entfernen? Dateien bleiben erhalten und landen im übergeordneten Ordner.'))return;
 await save({action:'folder142',kind,scope,from,to});folder=kind==='move'?to:from.split(' / ').slice(0,-1).join(' / ');paintLists();
}
function folderExplorer142(root){
 const side=qel('aside',undefined,root);side.className='m142-folders';qel('strong','Ordner',side);
 const actions=buttons(side);qb(actions,'＋ Ordner',safe(async()=>{const name=prompt('Name des neuen Ordners / Unterordners');if(!name?.trim())return;const parent=folder&&folder!==unfiled142?folder:'';const to=folder142([parent,name].filter(Boolean).join(' / '));const scope=scopeFilter||'show';if(scope==='global'&&!confirm('Globalen Ordner erstellen?'))return;await save({action:'folder142',kind:'create',scope,to});folder=to;paintLists();}));
 const list=qel('div',undefined,side);list.className='m142-tree';
 const paths=folderList142(),current=folder;
 function row(path,name,depth,count){const r=qel('div',undefined,list);r.className='m142-folder-row';r.style.paddingLeft=(depth*9)+'px';const b=qb(r,name+' ('+count+')',()=>{folder=path;paintLists();});b.className='m142-folder-button';b.setAttribute('aria-pressed',String(path===current));
 if(path){r.ondragover=e=>{e.preventDefault();};r.ondrop=safe(async e=>{e.preventDefault();e.stopPropagation();const source=e.dataTransfer.getData('application/x-showlex-folder');if(source){if(path===unfiled142)await folderCommand142('move',source,source.split(' / ').pop());else await folderCommand142('move',source,path+' / '+source.split(' / ').pop());return;}const raw=e.dataTransfer.getData('application/x-showlex-media');if(raw){const ids=JSON.parse(raw);await moveItems142(ids,path===unfiled142?'':path);}});}
 if(path&&path!==unfiled142){r.draggable=true;r.ondragstart=e=>{e.dataTransfer.setData('application/x-showlex-folder',path);e.dataTransfer.effectAllowed='move';};}
 }
 const visibleItems=cfg.items.filter(m=>!scopeFilter||m.scope===scopeFilter);
 row('','Alle Medien',0,visibleItems.length);row(unfiled142,'Ohne Ordner',0,visibleItems.filter(m=>!folder142(m.folder)).length);
 for(const path of paths)row(path,'📁 '+path.split(' / ').pop(),path.split(' / ').length-1,visibleItems.filter(m=>folder142(m.folder)===path).length);
 if(current&&current!==unfiled142){const a=buttons(side);qb(a,'Umbenennen',safe(async()=>{const name=prompt('Neuer Ordnername',current.split(' / ').pop());if(!name?.trim())return;await folderCommand142('move',current,folder142([...current.split(' / ').slice(0,-1),name].join(' / ')));}));qb(a,'Verschieben',safe(async()=>{const parent=prompt('Zielordner (leer = oberste Ebene)',current.split(' / ').slice(0,-1).join(' / '));if(parent===null)return;await folderCommand142('move',current,folder142([parent,current.split(' / ').pop()].filter(Boolean).join(' / ')));}));qb(a,'Ordner entfernen',safe(()=>folderCommand142('remove',current,'')));}
}
function assignPlaylist142(ids){const x=editor('Medien zu Playlist hinzufügen');if(!x)return;const {d,f}=x;const pick=select(f,'Playlist',cfg.playlists.map(p=>[p.id,p.name+' · '+(p.scope==='global'?'Global':'Show')]));qel('p',ids.length+' Medien ausgewählt.',f);footer(f,d,async()=>{if(!pick.value)throw Error('Keine Playlist ausgewählt');await save({action:'playlist-add142',id:pick.value,ids});});}
function copyShows142(ids){const x=editor('Medien in andere Shows kopieren');if(!x)return;const {d,f}=x,targets=[...$('showProfile').options].filter(o=>o.value!==profileId).map(o=>[o.value,check(f,o.text,false)]);footer(f,d,async()=>{const chosen=targets.filter(([,c])=>c.checked).map(([v])=>v);if(!chosen.length)throw Error('Mindestens eine Zielshow auswählen');await save({action:'bulk-copy142',ids,targets:chosen});});}
function libraryArea(root,compact){
 if(!root)return;const listScroll=root.querySelector('.m54-list')?.scrollTop||0;root.replaceChildren();const a=buttons(root);qb(a,'＋ Link / Datei',()=>itemEditor());
 for(const dir of [false,true]){const label=qel('label',dir?'📁 Ordner importieren':'📂 Dateien importieren',a);label.className='m54-file';const files=qel('input',undefined,label);files.type='file';files.accept='audio/*,video/*,image/*,.mp3,.wav,.ogg,.mp4,.webm,.m4a,.flac';files.multiple=true;if(dir)files.webkitdirectory=true;files.onchange=safe(async()=>{try{await importFiles58([...files.files],dir);}finally{files.value='';}});}
 qb(a,'↻',safe(load));qb(a,'Gespielte zurücksetzen',()=>{played.clear();saveStudio140({history:[]}).catch(err);paintLists();});
 const target=select(root,'Zielkanal',cfg.channels.map(c=>[c.id,c.name]),destination);target.onchange=()=>{destination=target.value;paint();};
 const search=qel('input',undefined,root);search.type='search';search.placeholder='Name, Schlagwort, Ordner suchen';search.value=filter;search.oninput=()=>{filter=search.value;drawRows();};
 const row=buttons(root);
 const scope=select(row,'Bereich',[['','Alle'],['show','Diese Show'],['global','Global']],scopeFilter);scope.onchange=()=>{scopeFilter=scope.value;if(folder&&folder!==unfiled142&&!folderList142().includes(folder))folder='';paintLists();};qb(row,favorites?'★ Favoriten':'☆ Alle',()=>{favorites=!favorites;paintLists();});
 const types=select(row,'Typ',[['','Alle'],['audio','Audio'],['video','Video'],['youtube','YouTube'],['image','Bild']],type140);types.onchange=()=>{type140=types.value;drawRows();};
 const hist=select(row,'Verlauf',[['','Alle'],['new','Noch nicht gespielt'],['played','Gespielt']],history140);hist.onchange=()=>{history140=hist.value;drawRows();};
 const layout=qel('div',undefined,root);layout.className=compact?'m142-explorer m142-compact':'m142-explorer';folderExplorer142(layout);const files=qel('div',undefined,layout);files.className='m142-files';const selection=buttons(files),count=qel('strong','',selection);
 const visible=()=>cfg.items.filter(x=>(!type140||x.type===type140)&&(!history140||(history140==='played')===played.has(x.id))&&(!folder||(folder===unfiled142?!folder142(x.folder):folder142(x.folder)===folder))&&(!favorites||x.favorite)&&(!scopeFilter||x.scope===scopeFilter)&&[x.name,x.tags,x.folder].join(' ').toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 qb(selection,'Sichtbare auswählen',()=>{for(const m of visible())selected58.add(m.id);paintLists();});
 qb(selection,'Auswahl aufheben',()=>{selected58.clear();paintLists();});
 const mass=qb(selection,'Auswahl bearbeiten',()=>bulkEditor58([...selected58]));
 const move=qb(selection,'Verschieben',safe(async()=>{const to=prompt('Zielordner (leer = ohne Ordner)\n'+folderList142().join('\n'),folder&&folder!==unfiled142?folder:'');if(to!==null)await moveItems142([...selected58],folder142(to));}));
 const copy=qb(selection,'In Shows kopieren',()=>copyShows142([...selected58]));
 const del=qb(selection,'Auswahl löschen',safe(async()=>{const ids=[...selected58];if(!confirm(ids.length+' Medien aus der Bibliothek entfernen? Playlist-Einträge bleiben als nicht verfügbar erhalten.'))return;if(!confirmGlobal142(ids))return;await save({action:'bulk-delete142',ids});}));
 const list=qel('div',undefined,files);list.className='m54-list';
 function selectionStatus(){count.textContent=selected58.size+' ausgewählt';for(const b of [mass,move,copy,del])b.disabled=!selected58.size;}
 function drawRows(){list.replaceChildren();selectionStatus();for(const m of visible()){
 const line=qel('div',undefined,list);line.className='m54-row';line.draggable=true;line.ondragstart=e=>{if(e.target.closest?.('button,input,select')){e.preventDefault();return;}e.dataTransfer.setData('application/x-showlex-media',JSON.stringify(selected58.has(m.id)?[...selected58]:[m.id]));e.dataTransfer.effectAllowed='move';};const label=qel('label',undefined,line);label.className='m58-select';const c=qel('input',undefined,label);c.type='checkbox';c.checked=selected58.has(m.id);c.setAttribute('aria-label',m.name+' auswählen');c.onchange=()=>{if(c.checked)selected58.add(m.id);else selected58.delete(m.id);paintLists();};
 const info=qel('div',undefined,line);info.className='m58-info';const title=qel('strong',(played.has(m.id)?'✓ ':'')+m.name,info);title.dataset.m55Item=m.id;qel('small',[m.scope==='global'?'Global':'Show',m.source,m.folder,m.tags].filter(Boolean).join(' · '),info);
 const tools=buttons(line);qb(tools,'▶',safe(async()=>{await claim();await exec({action:'play',channel:destination,id:m.id});})).title='Abspielen';qb(tools,'＋',()=>{const r=getRun(destination);r.queue.push(m.id);paintMixer();}).title='In Warteschlange';qb(tools,'🎧',safe(async()=>{await claim();await playItem('preview',m);})).title='Vorschau (SL-Ton)';qb(tools,m.favorite?'★':'☆',safe(()=>save({action:'item',item:{...m,favorite:!m.favorite}}))).title='Favorit hinzufügen oder entfernen';qb(tools,'✎',()=>itemEditor(m)).title='Medium bearbeiten und Empfänger einstellen';qb(tools,'⇢',safe(async()=>{const options=[...$('showProfile').options].filter(x=>x.value!==profileId);const n=prompt('Ziel-Show auswählen:\n'+options.map((x,i)=>(i+1)+': '+x.text).join('\n'));const o=options[Number(n)-1];if(o)await save({action:'copy',id:m.id,target:o.value});})).title='Medium in andere Show kopieren';qb(tools,'×',safe(async()=>{if(confirm(m.name+' entfernen?'))await save({action:'delete',id:m.id});})).title='Medium aus Bibliothek entfernen';
 }if(!list.children.length)qel('p','Keine Medien gefunden.',list);}
 drawRows();list.scrollTop=listScroll;qb(root,'Vorschau stoppen',()=>{const r=runs.get('preview');if(r)dispose(r);});
}
function markPlayed55(){for(const e of document.querySelectorAll('[data-m55-item]')){const m=byId(e.dataset.m55Item);if(m)e.textContent=(played.has(m.id)?'✓ ':'')+m.name;}}
function mirrors141(){if(dashboardInitialized)attempt141(syncAllMirrors);}
function paintLists(){attempt141(()=>preserveScroll55(()=>{attempt141(()=>libraryArea($('media54Library'),false));const root=$('m54FloatLibrary');if(root)attempt141(()=>libraryArea(root,true));tips($('media54Library'));if(root)tips(root);}));mirrors141();}
let floatMediaTab1413='probe',floatMediaProfile1413=null;
function floatTab1413(v){floatMediaTab1413=v;try{localStorage.setItem('showlex-media-bubble1413:'+profileId,v);}catch{}}
function floatMedia1413(root){if(floatMediaProfile1413!==profileId){floatMediaProfile1413=profileId;try{floatMediaTab1413=localStorage.getItem('showlex-media-bubble1413:'+profileId)||'probe';}catch{floatMediaTab1413='probe';}}root.replaceChildren();listHeader(root);const tabs=qel('div',undefined,root);tabs.className='m1413-tabs';for(const c of cfg.channels){const b=qb(tabs,c.name,()=>{floatTab1413(c.id);floatMedia1413(root);status();mirrors141();});b.setAttribute('aria-selected',String(c.id===floatMediaTab1413));}const y=qb(tabs,'YouTube',()=>{floatTab1413('youtube');floatMedia1413(root);});y.setAttribute('aria-selected',String(floatMediaTab1413==='youtube'));if(floatMediaTab1413==='youtube'){window.YouTube1413?.panel(root);return;}const c=channel(floatMediaTab1413)||cfg.channels[0];if(!c)return;const r=getRun(c.id),st=qel('p','',root);st.dataset.m54Status=c.id;transport140(root,c.id,true);const v=field(root,'Lautstärke %',r.volume,'number');v.min=0;v.max=400;v.onchange=safe(async()=>{r.volume=clamp(v.value,0,400);applyVolumes();await save({action:'channels',items:cfg.channels.map(x=>x.id===c.id?{...x,volume:r.volume}:x)});});const pick=choose140(root,'Medium',cfg.items,r.item?.id);qb(root,'Abspielen',safe(async()=>{await claim();await exec({action:'play',channel:c.id,id:pick.value});}));if(c.id==='background')backgroundPlayer1412(root,r);}
function paintOptional141(){for(const [id,render] of [['media54Mixer',mixer140],['media140Player',player140],['media140Sound',sound140]]){const root=$(id);if(root)attempt141(()=>{render(root);tips(root);});}const root=$('m54FloatMixer');if(root)attempt141(()=>{floatMedia1413(root);tips(root);});}
function paintMixer(){attempt141(paintCenter140);attempt141(()=>preserveScroll55(paintOptional141));status();mirrors141();}
function paint(){if(role!=='host')return;attempt141(paintCenter140);attempt141(window.paintCounters1424);mirrors141();const root=$('media54Float');if(root&&!root.children.length){const mix=qel('div',undefined,root);mix.id='m54FloatMixer';const det=qel('details',undefined,root);det.open=false;qel('summary','🎵 Medienbibliothek',det);const lib=qel('div',undefined,det);lib.id='m54FloatLibrary';}paintLists();attempt141(()=>preserveScroll55(paintOptional141));status();mirrors141();}
function fileType(f){if(f.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name))return 'audio';if(f.type.startsWith('video/')||/\.(mp4|webm|mov)$/i.test(f.name))return 'video';if(f.type.startsWith('image/')||/\.(png|jpe?g|gif|webp)$/i.test(f.name))return 'image';throw Error('Dateityp nicht unterstützt: '+f.name);}
async function importFiles58(list,dir){
 if(!list.length)return;if(importing58||busy)throw Error('Bitte den laufenden Import abwarten.');
 if(list.length>2000)throw Error('Maximal 2000 Dateien pro Import.');
 const profile=profileId,items=[],unsupported=[];
 for(const file of list){let type;try{type=fileType(file);}catch(e){unsupported.push(file.name);continue;}validateSize1421(file,type);const key=id();items.push({file,item:{id:key,blobId:key,name:file.name.replace(/\.[^.]+$/,''),source:'local',type,scope:'show',start:0,end:null,rate:1,volume:100},relativePath:file.webkitRelativePath||''});}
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
 const dir=field(f,'Ordnername (leer = ohne Ordner)',folder&&folder!==unfiled142?folder:'');const dirUpdate=()=>dir.parentElement.hidden=dirMode.value!=='set';dirMode.onchange=dirUpdate;dirUpdate();
 qel('small','Automatische Zuordnung erkennt nummerierte Fragen, Gewinnstufen, Spiele und Versuche. Nicht erkannte Namen bleiben unverändert.',f);
 const volumeOn=check(f,'Lautstärke ändern',false),volume=field(f,'Lautstärke (%)',100,'number');volume.min=0;volume.max=400;
 const tagMode=select(f,'Schlagwörter',[['keep','Unverändert'],['replace','Ersetzen / leeren'],['add','Ergänzen'],['remove','Entfernen']], 'keep'),tags=field(f,'Schlagwörter (Komma)','');const tagUpdate=()=>tags.parentElement.hidden=tagMode.value==='keep';tagMode.onchange=tagUpdate;tagUpdate();
 const favorite=select(f,'Favoriten',[['keep','Unverändert'],['yes','Als Favorit markieren'],['no','Favorit entfernen']],'keep');
 const audienceOn=check(f,'Audioempfänger ändern',false),audienceBox=qel('div',undefined,f),getAudience=recipientsEditor(audienceBox,null,true);
 const update=()=>{volume.parentElement.hidden=!volumeOn.checked;audienceBox.hidden=!audienceOn.checked;};volumeOn.onchange=audienceOn.onchange=update;update();
 qel('small','Die Änderungen gelten ab der nächsten Wiedergabe. Lautstärke bis 400 % für lokale/servereigene Dateien.',f);
 footer(f,d,async()=>{
  if(profileId!==profile)throw Error('Showprofil wurde gewechselt.');
  const patch={};if(dirMode.value==='set')patch.folder=dir.value;else if(dirMode.value!=='keep')patch.autoFolder=dirMode.value;
  if(volumeOn.checked)patch.volume=Number(volume.value);
  if(tagMode.value!=='keep'){patch.tags=tags.value;patch.tagMode=tagMode.value;}
  if(audienceOn.checked)patch.audience=getAudience();if(favorite.value!=='keep')patch.favorite=favorite.value==='yes';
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
 const source=select(f,'Quelle',[['local','Lokale Datei (Browser-Speicher)'],['link','Direkter Medienlink'],['youtube','YouTube-Einbettung'],['temporary','Temporärer Server-Upload']],m.source||'local');
 const type=select(f,'Medientyp',[['audio','Audio'],['video','Video'],['image','Bild']],m.type==='youtube'?'video':m.type||'audio');
 const url=field(f,'URL / YouTube-Link',m.source==='youtube'?'https://www.youtube.com/watch?v='+m.url:m.url);
 const file=field(f,'Datei auswählen / neu zuordnen','','file');file.accept='audio/*,video/*,image/*';
 const scope=select(f,'Bibliothek',[['show','Nur diese Show'],['global','Global (alle Shows)']],m.scope||'show');
 const dir=field(f,'Ordner',m.folder),tags=field(f,'Schlagwörter (Komma)',m.tags),start=field(f,'Start (Sekunden)',m.start||0,'number'),end=field(f,'Ende (leer = gesamtes Medium)',m.end??'','number'),rate=field(f,'Geschwindigkeit (0,25–4)',m.rate||1,'number'),vol=field(f,'Medium-Lautstärke (%)',m.volume??100,'number'),favorite=check(f,'Favorit',m.favorite);
 qel('small','Bis 400 % bei lokalen und servereigenen Audiodateien. Externe Links/YouTube sind auf 100 % begrenzt. Audio bis 100 MB (Hörproben/Ansagen bei Spielerausgabe 50 MB), Bilder 20 MB, GIFs 50 MB, Videos 200 MB. Temporäre Serverdateien gehen bei einem Neustart verloren.',f);const getAudience=recipientsEditor(f,m.audience,true);vol.min=0;vol.max=400;
 const update=()=>{const kind=source.value;url.parentElement.hidden=!['link','youtube'].includes(kind);file.parentElement.hidden=!['local','temporary'].includes(kind);type.parentElement.hidden=kind==='youtube';};source.onchange=update;update();
 footer(f,d,async()=>{const entry={id:m.id||id(),name:name.value,source:source.value,type:type.value,scope:scope.value,folder:dir.value,tags:tags.value,start:Number(start.value),end:end.value===''?null:Number(end.value),rate:Number(rate.value),volume:Number(vol.value),audience:getAudience(),favorite:favorite.checked,clips:m.clips||[],pitch:m.pitch||0};
 const chosen=file.files[0];if(entry.source==='local'){entry.blobId=m.blobId||entry.id;if(chosen){entry.type=fileType(chosen);validateSize1421(chosen,entry.type);entry.blobId=id();await blobPut(entry.blobId,chosen);}else if(!m.blobId)throw Error('Bitte eine Datei auswählen.');}
 else if(entry.source==='youtube'){entry.type='youtube';entry.url=youtubeID(url.value);}
 else if(entry.source==='temporary'){if(chosen){entry.type=fileType(chosen);const uploaded=await uploadMedia1421(chosen,entry.type,{name:entry.name});entry.url=uploaded.url;}else if(m.source==='temporary')entry.url=m.url;else throw Error('Datei auswählen.');}
 else entry.url=url.value;await save({action:'item',item:entry,autoFolder:!m.id&&!entry.folder,relativePath:chosen?.webkitRelativePath||''});
 });
}
function channelEditor(c){const x=editor(c?'Kanal bearbeiten':'Kanal erstellen');if(!x)return;const {d,f}=x;const name=field(f,'Name',c?.name),volume=field(f,'Standardlautstärke (%)',c?.volume??100,'number'),buzz=check(f,'Beim ersten gültigen Buzz pausieren',c?.buzz),duck=check(f,'Andere Kanäle während Wiedergabe leiser machen',c?.duck);
 qel('small','Empfängeränderungen gelten ab der nächsten Wiedergabe. Bis 400 % nur bei lokalen/servereigenen Quellen. Zusammengenommene Verstärkung ist auf 800 % begrenzt.',f);const getAudience=recipientsEditor(f,c?.audience,false);volume.min=0;volume.max=400;
 if(c&&cfg.channels.length>1)qb(f,'Kanal löschen',safe(async()=>{if(!confirm('Kanal und seine laufende Wiedergabe entfernen?'))return;await save({action:'channels',items:cfg.channels.filter(x=>x.id!==c.id)});d.close();}));
 footer(f,d,async()=>{const v={id:c?.id||id(),name:name.value,volume:Number(volume.value),audience:getAudience(),buzz:buzz.checked,duck:duck.checked};await save({action:'channels',items:[...cfg.channels.filter(x=>x.id!==v.id),v]});getRun(v.id).volume=v.volume;applyVolumes();paint();});}
function playlistEditor(p={}){
 const x=editor(p.id?'Playlist bearbeiten':'Playlist erstellen');if(!x)return;const {d,f}=x;const name=field(f,'Name',p.name),scope=select(f,'Bibliothek',[['show','Diese Show'],['global','Global']],p.scope||'show'),mode=select(f,'Modus',[['manual','Nach jedem Medium warten'],['auto','Automatisch weiter'],['repeat','Wiederholen'],['shuffle','Zufällig weiter']],p.mode||'manual');const ids=(p.ids||[]).slice(),settings={...(p.settings||{})};const smart=field(f,'Dynamische Suche (leer = manuelle Liste)',p.filter||'');const picker=select(f,'Medium hinzufügen',cfg.items.map(x=>[x.id,x.name]));const list=qel('div',undefined,f);list.className='m54-list';
 function draw(){list.replaceChildren();ids.forEach((v,i)=>{const row=buttons(list);qel('span',(i+1)+'. '+(byId(v)?.name||'Nicht verfügbar'),row);qb(row,'↑',()=>{if(i>0){[ids[i],ids[i-1]]=[ids[i-1],ids[i]];draw();}}).disabled=i===0;qb(row,'↓',()=>{if(i<ids.length-1){[ids[i],ids[i+1]]=[ids[i+1],ids[i]];draw();}}).disabled=i===ids.length-1;qb(row,'✎',()=>{const m=byId(v),old=settings[v]||m||{};const start=prompt('Start in Sekunden',old.start||0);if(start===null)return;const end=prompt('Ende (leer = ganz)',old.end??'');if(end===null)return;const rate=prompt('Geschwindigkeit',old.rate||1);if(rate===null)return;const volume=prompt('Lautstärke %',old.volume??100);if(volume===null)return;const weight=prompt('Zufallsgewicht 1–100',old.weight||1);if(weight===null)return;settings[v]={start:Number(start),end:end===''?null:Number(end),rate:Number(rate),volume:Number(volume),weight:Number(weight)};});qb(row,'×',()=>{ids.splice(i,1);draw();});row.draggable=true;row.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i));row.ondragover=e=>e.preventDefault();row.ondrop=e=>{e.preventDefault();const n=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(n)&&n>=0&&n<ids.length){ids.splice(i,0,ids.splice(n,1)[0]);draw();}};});}
 qb(f,'＋ Zur Playlist',()=>{if(picker.value){ids.push(picker.value);draw();}});qb(f,'Alle Medien hinzufügen',()=>{ids.push(...cfg.items.map(x=>x.id).filter(i=>!ids.includes(i)));draw();});qb(f,'Aus Bibliotheksauswahl hinzufügen',()=>{ids.push(...[...selected58].filter(i=>byId(i)&&!ids.includes(i)));draw();});draw();
 footer(f,d,()=>save({action:'playlist',item:{id:p.id||id(),name:name.value,scope:scope.value,mode:mode.value,ids,settings,filter:smart.value}}));
}
async function saveStudio140(patch){const v={...studio140(),...patch};await save({action:'studio140',value:v});applyVolumes();}
function choose140(root,label,items,value){return select(root,label,items.map(x=>[x.id,x.name]),value);}
function transport140(root,key,mini=false){
 const r=getRun(key),a=buttons(root);
 for(const [act,label] of [['previous','⏮'],['resume','▶'],['pause','⏸'],['stop','■'],['next','⏭']])qb(a,label,safe(async()=>{await claim();await exec({action:act,channel:key});})).title=act;
 if(!mini){const pos=field(root,'Position (s)',getPosition(r).toFixed(1),'number');qb(a,'Springen',safe(async()=>{await claim();seek(r,Number(pos.value));}));}
}
function master140(root){
 const st=studio140(),a=buttons(root);const m=field(a,'Master %',st.master,'number');m.min=0;m.max=400;
 m.onchange=safe(()=>saveStudio140({master:clamp(m.value,0,400)}));
 qb(a,'Alle pausieren',()=>{for(const r of runs.values())pause(r);});qb(a,'Alle fortsetzen',safe(async()=>{await claim();for(const r of runs.values())if(r.item&&r.key!=='preview')await resume(r);}));
 qb(a,'Alle Medien für alle stoppen',()=>exec({action:'all-stop'}));
}
function backgroundPlayer1412(root,r){
 const v=backgroundConfig1412(),audio=cfg.items.filter(m=>m.type==='audio'),box=qel('div',undefined,root);box.className='m140-section';
 qel('strong','🔁 Hintergrundmusik',box);
 const mode=select(box,'Wiedergabe',[['single','Einmal'],['loop','Einzeltitel wiederholen'],['random','Zufalls-Loop (Auswahl)']],v.mode);
 const single=choose140(box,'Titel',audio,v.single||audio[0]?.id),multi=qel('div',undefined,box),search=field(multi,'Titel suchen','');
 const list=qel('div',undefined,multi);list.className='m54-list';list.style.maxHeight='200px';list.style.overflowY='auto';
 const chosen=new Set(v.ids),loopIds=new Set(v.loopIds),count=qel('small','',multi);
 function draw(){list.replaceChildren();for(const m of audio.filter(m=>[m.name,m.folder].join(' ').toLowerCase().includes(String(search.value||'').toLowerCase()))){const e=check(list,m.name,chosen.has(m.id));e.onchange=()=>{e.checked?chosen.add(m.id):chosen.delete(m.id);count.textContent=chosen.size+' Titel ausgewählt';};}count.textContent=chosen.size+' Titel ausgewählt';}
 search.oninput=draw;draw();
 const update=()=>{single.parentElement.hidden=mode.value==='random';multi.hidden=mode.value!=='random';};
 let lastSingle=single.value;
 mode.onchange=()=>{if(mode.value==='loop'&&single.value)loopIds.add(single.value);if(mode.value==='single')loopIds.delete(single.value);update();};
 single.onchange=()=>{if(mode.value==='loop')loopIds.add(lastSingle);else if(mode.value==='single')loopIds.delete(lastSingle);lastSingle=single.value;if(mode.value!=='random')mode.value=loopIds.has(single.value)?'loop':'single';update();};
 update();
 const value=()=>{if(mode.value==='loop'&&single.value)loopIds.add(single.value);if(mode.value==='single')loopIds.delete(single.value);return {mode:mode.value,single:single.value,ids:[...chosen],loopIds:[...loopIds]};};
 const saveSelection=async(start)=>{const v=value();if(start&&(v.mode==='random'?!v.ids.length:!v.single))throw Error('Bitte mindestens einen Musiktitel auswählen.');await save({action:'background1412',value:v});const saved=backgroundConfig1412();if(start)await bgStart1412(saved);else if(r.item?.type==='audio'&&!r.event140){const current=r.item.id,valid=saved.mode==='random'?saved.ids.length:!!saved.single;const next=bgSession1412(valid?saved:{mode:'single',single:current},current);next.paused=!r.playing;r.bg1412=next;paintMixer();}};
 const a=buttons(box);qb(a,'Auswahl speichern',safe(()=>saveSelection(false)));qb(a,'▶ Hintergrundmusik starten',safe(()=>saveSelection(true)));
 qel('small','Die Auswahl wird pro Show gespeichert. Zufalls-Loop: alle gewählten Titel einmal abspielen, dann neu mischen; bei mehreren Titeln keine direkte Wiederholung.',box);
}
function player140(root){
 root.replaceChildren();listHeader(root);master140(root);
 qb(root,'＋ Player / Kanal',()=>channelEditor());const grid=qel('div',undefined,root);grid.className='m54-grid';
 for(const c of cfg.channels){const r=getRun(c.id),box=qel('section',undefined,grid);box.className='m54-card';qel('strong',c.name,box);const st=qel('p','',box);st.dataset.m54Status=c.id;
 if(c.id==='background')backgroundPlayer1412(box,r);
 const pick=choose140(box,'Medium',cfg.items,r.item?.id);qb(box,'Laden und abspielen',safe(async()=>{await claim();await exec({action:'play',channel:c.id,id:pick.value});}));transport140(box,c.id);
 }
 const prev=qel('section',undefined,root);prev.className='m140-section';qel('h4','Medienregie · Vorschau / Live',prev);const pick=choose140(prev,'Medium',cfg.items),target=choose140(prev,'Live-Kanal',cfg.channels,destination);
 qb(prev,'🎧 Vorschau',safe(async()=>{await claim();await playItem('preview',byId(pick.value));}));qb(prev,'Vorschau stoppen',()=>{const r=runs.get('preview');if(r)dispose(r);});qb(prev,'▶ Live ausgeben',safe(async()=>{await claim();await exec({action:'play',channel:target.value,id:pick.value});}));const st=qel('p','',prev);st.dataset.m54Status='preview';qb(prev,'Video-/Bildausgabe öffnen',openFloat);
 qel('small','Live-Kanäle verwenden die vorhandenen Audioempfänger. Die Vorschau bleibt beim Moderator.',prev);
}
function mixer140(root){
 mixerArea(root,false);master140(root);const st=studio140();const duck=field(root,'Ducking: Restlautstärke %',st.duck,'number');duck.onchange=safe(()=>saveStudio140({duck:clamp(duck.value,0,100)}));
 const grid=qel('div',undefined,root);grid.className='m54-grid';
 for(const c of cfg.channels){const b=qel('section',undefined,grid);b.className='m54-card';qel('strong',c.name+' · Audioeffekte',b);const meter=qel('progress',undefined,b);meter.className='m140-meter';meter.max=1;meter.value=0;meter.dataset.m140meter=c.id;
 qb(b,solo140.has(c.id)?'Solo an':'Solo aus',()=>{solo140.has(c.id)?solo140.delete(c.id):solo140.add(c.id);applyVolumes();paintMixer();});
 const settings=st.mix[c.id]||{},fields={};for(const [k,l] of [['bass','Bass dB'],['mid','Mitten dB'],['treble','Höhen dB']]){fields[k]=field(b,l,settings[k]||0,'number');fields[k].min=-18;fields[k].max=18;}
 const comp=check(b,'Kompressor',settings.compress);qb(b,'Effekte speichern',safe(()=>saveStudio140({mix:{...studio140().mix,[c.id]:{...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,clamp(v.value,-18,18)])),compress:comp.checked}}})));
 const fade=field(b,'Ziel %',0,'number'),duration=field(b,'Fade in Sekunden',2,'number');qb(b,'Fade',safe(async()=>{await claim();await exec({action:'fade',channel:c.id,value:fade.value,seconds:duration.value});}));
 }
 qel('small','Pegel, EQ, Kompressor und Verstärkung sind nur für lokale bzw. servereigene Medien verfügbar. Externe Quellen können durch ihre Anbieter begrenzt sein.',root);
}
function meters140(){for(const el of document.querySelectorAll('[data-m140meter]')){const a=runs.get(el.dataset.m140meter)?.meter140;if(!a){el.value=0;continue;}const ar=new Float32Array(a.fftSize);a.getFloatTimeDomainData(ar);el.value=Math.min(1,Math.sqrt(ar.reduce((n,x)=>n+x*x,0)/ar.length)*2);}}
const eventNames140=[['first-buzz','Erster Buzzer'],['buzz','Buzzer'],['early-buzz','Frühstart'],['quiz-open','Neue Aufgabe'],['quiz-submit','Antwort eingeloggt'],['answer-revealed62','Antwort aufgedeckt'],['quiz-grade','Bewertung'],['timer-end','Timer abgelaufen'],['game-change','Spielwechsel'],['game-end','Spielende'],['media-end','Medium beendet'],['button-action','Steuerungsaktion'],['manual','Nur manuell']];
function playEvent140(e,number=0){
 if(!owned||!channel(e.channel))return;const profile=profileId,priority=eventPriority140.get(e.channel);
 if(priority!==undefined&&priority>e.priority)return;
 const t=setTimeout(()=>{eventTimers140.delete(t);if(!owned||profile!==profileId||(eventPriority140.get(e.channel)??-1)>e.priority)return;const valid=e.ids.filter(byId);if(!valid.length)return;
 const idx=e.mode==='number'?Math.max(0,number-1)%valid.length:e.mode==='sequence'?(eventIndex140.get(e.id)||0)%valid.length:Math.floor(Math.random()*valid.length);
 eventIndex140.set(e.id,idx+1);eventPriority140.set(e.channel,e.priority);const r=getRun(e.channel);r.bg1412=null;r.mode=e.mode==='chain'?'auto':'manual';r.queue=e.mode==='chain'?valid:[];r.index=e.mode==='chain'?0:-1;r.overrides140={};r.event140=true;playItem(e.channel,byId(valid[e.mode==='chain'?0:idx])).catch(error=>{err(error);eventPriority140.delete(e.channel);});
 },e.delay*1000);eventTimers140.add(t);
}
socket.on('media140-event',p=>{if(owned&&p.profile===profileId){const channels=new Set();for(const e of p.events){if(!channels.has(e.channel)){channels.add(e.channel);playEvent140(e,p.number);}}}});
function eventEditor140(e={}){
 const x=editor(e.id?'Soundereignis bearbeiten':'Soundereignis anlegen');if(!x)return;const {d,f}=x;const name=field(f,'Name',e.name),event=select(f,'Auslöser',eventNames140,e.event||'manual'),channel=choose140(f,'Ausgabekanal',cfg.channels,e.channel||destination),mode=select(f,'Wiedergabe',[['random','Zufällig'],['sequence','Fortlaufende Auswahl'],['chain','Alle nacheinander'],['number','Nach Ereignisnummer']],e.mode||'random'),delay=field(f,'Verzögerung (s)',e.delay||0,'number'),priority=field(f,'Priorität (0–100)',e.priority||0,'number'),condition=field(f,'Bedingung (Ereigniswert, optional)',e.condition||''),active=check(f,'Aktiv',e.enabled!==false);
 const ids=(e.ids||[]).slice(),pick=choose140(f,'Sound hinzufügen',cfg.items.filter(m=>m.type==='audio'||m.type==='video')),list=qel('div',undefined,f);
 function draw(){list.replaceChildren();ids.forEach((v,i)=>{const a=buttons(list);qel('span',byId(v)?.name||v,a);qb(a,'×',()=>{ids.splice(i,1);draw();});});}draw();qb(f,'Hinzufügen',()=>{if(pick.value){ids.push(pick.value);draw();}});
 footer(f,d,async()=>{if(!name.value.trim()||!ids.length)throw Error('Name und mindestens ein Sound erforderlich');const item={id:e.id||id(),name:name.value,event:event.value,channel:channel.value,mode:mode.value,delay:Number(delay.value),priority:Number(priority.value),condition:condition.value,enabled:active.checked,ids};await saveStudio140({events:[...studio140().events.filter(z=>z.id!==item.id),item]});});
}
function sound140(root){
 root.replaceChildren();const share=check(root,'Standard-Sounds auch bei Spielern', $('soundSharePlayers').checked);share.onchange=()=>{$('soundSharePlayers').checked=share.checked;};const a=buttons(root);for(const b of document.querySelectorAll('#float-sound [data-sound]'))qb(a,b.textContent,()=>b.click());
 qel('h4','Eigene Sounds und Ereignisse',root);qb(root,'＋ Soundereignis',()=>eventEditor140());for(const e of studio140().events){const b=qel('section',undefined,root);b.className='m140-section';qel('strong',e.name+(e.enabled?'':' (inaktiv)'),b);qel('small',(eventNames140.find(x=>x[0]===e.event)?.[1]||e.event)+' · '+e.ids.length+' Sounds',b);const a=buttons(b);qb(a,'▶ Test',safe(async()=>{await claim();playEvent140(e);}));qb(a,'Bearbeiten',()=>eventEditor140(e));qb(a,'Löschen',safe(async()=>{if(confirm(e.name+' löschen?'))await saveStudio140({events:studio140().events.filter(x=>x.id!==e.id)});}));}
 const settings=buttons(root);for(const [key,label] of [['revealSound62Btn','Einlogg-Geräusch'],['soundSettings47','Lautstärke'],['soundLinks47','Tastensounds']])qb(settings,label,()=>$(key).click());
}
function export140(data,name){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
// Play only the 1–3 media assigned to the current counter number.
const voiceoverJobs1416=new Map();
function cancelVoiceovers1416(){for(const v of voiceoverJobs1416.values())v.cancelled=true;voiceoverJobs1416.clear();}
function validVoiceover1416(job){return !job.cancelled&&owned&&role==='host'&&profileId===job.profile;}
async function playCounterVoiceover1416(p){
 const prior=voiceoverJobs1416.get(p.counter);if(prior)prior.cancelled=true;
 const job={profile:p.profile,cancelled:false};voiceoverJobs1416.set(p.counter,job);
 try{
  const fresh=await rpc('host-media54-get',{voiceoverRefresh1416:id()});if(!validVoiceover1416(job)){if(p.wait1421)throw Error('Voiceover abgebrochen');return;}cfg=fresh;reconcile();
  const ids=(Array.isArray(p.ids)&&p.ids.length?p.ids:[p.id]).slice(0,3);
  for(let i=0;i<ids.length;i++){
   if(!validVoiceover1416(job)){if(p.wait1421)throw Error('Voiceover abgebrochen');return;}
   const item=byId(ids[i]);if(!item)throw Error('Zugeordneter Sound fehlt');
   const r=getRun(p.channel),last=i===ids.length-1;
   bgDirect1412(r,item);if(r.bg1412&&!last)r.bg1412.mode='single';
   r.mode='manual';r.event140=false;r.overrides140={};eventPriority140.delete(r.key);
   const token=r.token+1;await playItem(r.key,item,true,'effects');
   if(last&&!p.wait1421)return;
   if(p.wait1421){if(r.bg1412)r.bg1412.mode='single';await waitRun1421(r,token,()=>validVoiceover1416(job));continue;}
   while(validVoiceover1416(job)&&r.token===token&&r.sequenceEnded1414!==token&&r.sequenceStopped1414!==token)await new Promise(resolve=>setTimeout(resolve,80));
   if(!validVoiceover1416(job)||r.token!==token||r.sequenceStopped1414===token)return;
  }
 }catch(e){if(validVoiceover1416(job))err(e);if(p.wait1421)throw e;}
 finally{if(voiceoverJobs1416.get(p.counter)===job)voiceoverJobs1416.delete(p.counter);}
}
function counterLinkEditor143(c){
 const x=editor('Voiceover · '+c.name);if(!x)return;const {d,f}=x,l=c.media143||{};
 const enabled=check(f,'Automatische Voiceover-Wiedergabe',l.enabled),useFolder=select(f,'Ordner',[['','Alle Ordner'],...folderList142(true).map(v=>[v,v])],l.folder||''),prefix=field(f,'Dateipräfix (z. B. Spiel)',l.prefix??c.name),out=choose140(f,'Ausgabekanal',cfg.channels,l.channel||cfg.channels.find(c=>c.id==='voice')?.id||destination),when=select(f,'Wiedergabe bei',[['up','Erhöhung'],['change','Jeder Änderung (Reset bleibt stumm)']],l.when||'up');
 qel('p','Dateinamen wie Spiel 1, Spiel_02 oder VO_Spiel_03 werden automatisch dem exakten Counterstand zugeordnet. Manuelle Zuordnungen haben Vorrang. Bei doppelten Treffern oder fehlendem Sound wird nichts abgespielt.',f);
 const mapping={...(l.mapping||{})},n=field(f,'Soundnummer',Math.max(0,Number(c.value)||0),'number');
 n.min=0;n.max=1e9;n.step=1;
 const opts=[['','Kein Sound'],...cfg.items.filter(m=>['audio','video'].includes(m.type)).map(m=>[m.id,m.name])];
 const idsFor=v=>Array.isArray(v)?v:v?[v]:[];
 const picks=[select(f,'Manueller Sound 1',opts,''),select(f,'Manueller Sound 2 (optional)',opts,''),select(f,'Manueller Sound 3 (optional)',opts,'')],rows=qel('div'),msg=qel('p');msg.className='m54-error';
 function fill(){const ids=idsFor(mapping[String(Number(n.value))]);picks.forEach((p,i)=>{const v=ids[i]||'';if(v&&![...p.options].some(o=>o.value===v))p.add(new Option('Nicht verfügbar · '+v,v));p.value=v;});msg.textContent='';}
 function draw(){rows.replaceChildren();for(const [v,raw] of Object.entries(mapping).sort((a,b)=>Number(a[0])-Number(b[0]))){const a=buttons(rows);qel('span',v+' → '+idsFor(raw).map(id=>byId(id)?.name||'Nicht verfügbar').join(' → '),a);qb(a,'Bearbeiten',()=>{n.value=v;fill();});qb(a,'×',()=>{delete mapping[v];if(Number(n.value)===Number(v))fill();draw();});}}
 n.onchange=fill;
 qb(f,'Nummer zuweisen',()=>{const v=Number(n.value),ids=picks.map(p=>p.value).filter(Boolean);if(n.value.trim()===''||!Number.isSafeInteger(v)||v<0||v>1e9||!picks[0].value){msg.textContent='Gültige Soundnummer und Sound 1 auswählen.';return;}mapping[String(v)]=ids.length===1?ids[0]:ids;msg.textContent='';draw();});
 f.append(msg,rows);fill();draw();
 qel('small','Die zugewiesenen Sounds laufen in der gewählten Reihenfolge auf dem oben ausgewählten Ausgabekanal. Änderungen mit „Nummer zuweisen“ übernehmen und anschließend speichern.',f);
 footer(f,d,async()=>{await rpc('host-counter47',{id:c.id,action:'media-link143',link:{enabled:enabled.checked,folder:useFolder.value,prefix:prefix.value,channel:out.value,when:when.value,mapping}});});
}
async function counterAct143(c,action,value){
 if((action==='media-test143'||(c.media143?.enabled&&['add','subtract','set'].includes(action)))&&!owned)await claim();
 const r=await rpc('host-counter47',{id:c.id,action,value});
 if(r.media143)for(const e of document.querySelectorAll('[data-counter143-status]'))e.textContent=r.media143;
 return r;
}
function counters143(root){
 root.replaceChildren();const a=buttons(root);qb(a,'＋ Counter',()=>counterEditor47());qb(a,'Audio aktivieren',safe(claim));qel('small','Die Counter sind dieselben wie im Steuerungs- und Regelbaukasten und in den Counter-Bubbles.',root);
 const status=qel('p','',root);status.dataset.counter143Status='';
 const list=state.counters47||[];if(!list.length)qel('p','Noch keine Counter. Erstelle z. B. einen Spiel-Counter mit Startwert 0 und Schrittweite 1.',root);
 for(const c of list){const b=qel('section',undefined,root);b.className='m140-section m143-counter';const head=buttons(b);qel('strong',c.name,head).style.color=c.color;const value=qel('strong',String(c.value),head);value.className='m143-counter-value';
 const a=buttons(b);qb(a,'−'+c.step,safe(()=>counterAct143(c,'subtract')));qb(a,'+'+c.step,safe(()=>counterAct143(c,'add')));qb(a,'Setzen',safe(async()=>{const v=prompt('Neuer Counterstand',c.value);if(v!==null&&v.trim()&&Number.isFinite(Number(v)))await counterAct143(c,'set',Number(v));}));qb(a,'Reset',safe(()=>counterAct143(c,'reset')));
 qb(a,'Bearbeiten',()=>counterEditor47(c));qb(a,'Duplizieren',safe(()=>counterAct143(c,'duplicate')));qb(a,'Voiceover konfigurieren',()=>counterLinkEditor143(c));if(c.media143?.enabled)qb(a,'🔊 Aktuellen Sound testen',safe(()=>counterAct143(c,'media-test143')));
 qb(a,bubbleVisible49('counter:'+c.id)?'Bubble ausblenden':'Bubble einblenden',()=>setBubbles49(['counter:'+c.id],!bubbleVisible49('counter:'+c.id)));
 qb(a,'Löschen',safe(async()=>{if(confirm(c.name+' löschen?'))await counterAct143(c,'delete');}));
 qel('small',c.media143?.enabled?'Voiceover aktiv · '+(c.media143.prefix||'Manuelle Zuordnung')+(c.media143.folder?' · '+c.media143.folder:''):'Voiceover aus',b);}
}
// Instant buttons share the same audio activation path as regular counters.
function instantMediaNeeded148(binding,seen=new Set()){
 if(!binding)return false;
 if(binding.type==='deck'){
  if(seen.has(binding.deckId))return false;
  seen.add(binding.deckId);
  const deck=deckItems.find(d=>d.id===binding.deckId);
  return !!deck&&instantMediaNeeded148(deck,seen);
 }
 return [...(binding.steps||[]),...(binding.elseSteps||[])].some(step=>{
  if(/^counter-(add|subtract|set|reset)$/.test(step.action))return (state.counters47||[]).some(c=>c.id===step.arg&&(c.media143?.enabled));
  if(step.action.startsWith('media54-'))return true;
  if(step.action==='deck-run')return instantMediaNeeded148({type:'deck',deckId:step.arg},seen);
  return false;
 });
}
window.prepareInstantMedia148=async binding=>{
 if(instantMediaNeeded148(binding)&&!owned)await claim();
};
window.counterLinkEditor143=counterLinkEditor143;window.counterAct143=counterAct143;
socket.on('media143-counter',async(p,ack)=>{try{if(!owned||role!=='host'||p.profile!==profileId)throw Error('Medienplayer nicht aktiv');await playCounterVoiceover1416(p);ack?.({ok:true});}catch(e){err(e);ack?.({ok:false,error:e.message});}});
window.paintCounters1424=()=>{const r=$('counters1424Root');if(role==='host'&&r)counters143(r);};
let counterSig143='';
socket.on('state',()=>{if(role!=='host')return;const sig=JSON.stringify([profileId,state.counters47,state.bubbleOverlay49]);if(sig===counterSig143)return;counterSig143=sig;if(tab140==='Counter')attempt141(paintCenter140);attempt141(window.paintCounters1424);mirrors141();});
function queue140(root){
 root.replaceChildren();for(const c of cfg.channels){const r=getRun(c.id),b=qel('section',undefined,root);b.className='m140-section';qel('strong',c.name,b);const a=buttons(b),pick=choose140(a,'Medium',cfg.items);qb(a,'＋',()=>{if(pick.value)r.queue.push(pick.value);paintMixer();});const mode=select(a,'Modus',[['manual','Manuell'],['auto','Automatisch'],['repeat','Wiederholung'],['shuffle','Zufällig']],r.mode);mode.onchange=()=>{r.mode=mode.value;if(r.mode==='shuffle'){const rest=r.queue.splice(r.index+1);r.queue.push(...shuffle(rest));}paintMixer();};qb(a,'Weiter',safe(async()=>{await claim();r.bg1412=null;await next(r,1,true,r.mode==='repeat');paintMixer();}));qb(a,'Leeren',()=>{r.queue=[];r.index=-1;paintMixer();});
 const move=(i,j)=>{if(j<0||j>=r.queue.length||i===j)return;const v=r.queue.splice(i,1)[0];r.queue.splice(j,0,v);if(r.index===i)r.index=j;else if(i<r.index&&j>=r.index)r.index--;else if(i>r.index&&j<=r.index)r.index++;paintMixer();};
 r.queue.forEach((v,i)=>{const a=buttons(b);qel('span',(i===r.index?'▶ ':'')+(i+1)+'. '+(byId(v)?.name||'Fehlt'),a);qb(a,'↑',()=>move(i,i-1));qb(a,'↓',()=>move(i,i+1));qb(a,'×',()=>{r.queue.splice(i,1);if(i<=r.index)r.index--;paintMixer();});a.draggable=true;a.ondragstart=e=>e.dataTransfer.setData('text/plain',c.id+':'+i);a.ondragover=e=>e.preventDefault();a.ondrop=e=>{e.preventDefault();const [key,index]=e.dataTransfer.getData('text/plain').split(':');if(key===c.id&&Number.isInteger(Number(index)))move(Number(index),i);};});
 }
}
async function wave140(canvas,m){
 const token=++waveToken140;if(!m?.blobId||m.type!=='audio')return;try{ensureAudio();const blob=await blobGet(m.blobId);if(!blob||blob.size>50*1024*1024)return;const buffer=await audioContext.decodeAudioData(await blob.arrayBuffer());if(token!==waveToken140||!canvas.isConnected)return;const data=buffer.getChannelData(0),ctx=canvas.getContext('2d');canvas.width=700;canvas.height=76;ctx.fillStyle='#102131';ctx.fillRect(0,0,700,76);ctx.strokeStyle='#7ed6fa';ctx.beginPath();for(let x=0;x<700;x++){let peak=0;for(let j=Math.floor(x*data.length/700);j<Math.floor((x+1)*data.length/700);j+=4)peak=Math.max(peak,Math.abs(data[j]));ctx.moveTo(x,38-peak*36);ctx.lineTo(x,38+peak*36);}ctx.stroke();}catch(e){err(e);}
}
async function reverse140(m){
 if(m.source!=='local'||m.type!=='audio')throw Error('Rückwärts nur für lokale Audiodateien');
 const blob=await blobGet(m.blobId||m.id);if(!blob||blob.size>25*1024*1024)throw Error('Datei fehlt oder größer als 25 MB');
 ensureAudio();const b=await audioContext.decodeAudioData(await blob.arrayBuffer());const channels=Math.min(2,b.numberOfChannels),frames=b.length,size=frames*channels*2;if(size>80*1024*1024)throw Error('Dekodiertes Audio zu groß');
 const out=new ArrayBuffer(44+size),v=new DataView(out),str=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};str(0,'RIFF');v.setUint32(4,36+size,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,size,true);
 const data=Array.from({length:channels},(_,i)=>b.getChannelData(i));for(let i=0;i<frames;i++)for(let c=0;c<channels;c++)v.setInt16(44+(i*channels+c)*2,Math.round(clamp(data[c][frames-i-1],-1,1)*32767),true);
 const key=id();await blobPut(key,new Blob([out],{type:'audio/wav'}));await save({action:'item',item:{...m,id:key,blobId:key,name:m.name+' – Rückwärts',start:0,end:null,clips:[]}});
}
function editor140(root){
 root.replaceChildren();const pick=choose140(root,'Medium',cfg.items,byId(editorId140)?editorId140:undefined);editorId140=pick.value;pick.onchange=()=>{editorId140=pick.value;editor140(root);};const m=byId(pick.value);if(!m)return;
 const canvas=qel('canvas',undefined,root);canvas.className='m140-wave';qb(root,'Wellenform laden (lokales Audio)',()=>wave140(canvas,m));const start=field(root,'Start (s)',m.start||0,'number'),end=field(root,'Ende (s)',m.end??'','number'),rate=field(root,'Tempo',m.rate||1,'number'),volume=field(root,'Verstärkung %',m.volume??100,'number');
 const clips=(m.clips||[]).map(x=>({...x})),list=qel('div',undefined,root);function draw(){list.replaceChildren();clips.forEach((x,i)=>{const a=buttons(list);const st=field(a,'Von',x.start,'number'),en=field(a,'Bis',x.end,'number');st.onchange=()=>x.start=Number(st.value);en.onchange=()=>x.end=Number(en.value);qb(a,'×',()=>{clips.splice(i,1);draw();});});}draw();
 qb(root,'＋ Ausschnitt',()=>{clips.push({start:0,end:5});draw();});const value=()=>({...m,start:Number(start.value),end:end.value===''?null:Number(end.value),rate:Number(rate.value),volume:Number(volume.value),clips});
 const a=buttons(root);qb(a,'🎧 Vorschau',safe(async()=>{await claim();await playItem('preview',value());}));qb(a,'Speichern',safe(()=>save({action:'item',item:value()})));qb(a,'Als neue Variante speichern',safe(()=>save({action:'item',item:{...value(),id:id(),name:m.name+' – Ausschnitt'}})));qb(a,'Quelle / Empfänger bearbeiten',()=>itemEditor(m));if(m.source==='local'&&m.type==='audio')qb(a,'Rückwärts-Kopie',safe(()=>reverse140(m)));qel('small','Ausschnitte ändern nur Metadaten; die Originaldatei bleibt unverändert. Mehrfachausschnitte werden lokal nacheinander abgespielt.',root);
}
function effects1413(root){
 root.replaceChildren();const audio=cfg.items.filter(m=>m.type==='audio'&&m.source==='local');qel('h4','Audioeffekte für eigene Dateien',root);if(!audio.length){qel('p','Bitte zuerst eine eigene Audiodatei in die Medienbibliothek importieren.',root);return;}
 const pick=choose140(root,'Audiodatei',audio),start=field(root,'Start (s)',0,'number'),end=field(root,'Ende (s; leer = bis zu 60 Sekunden)','', 'number'),amount=field(root,'Effektstärke %',50,'number'),pitch=field(root,'Tonhöhe (Halbtöne)',0,'number');amount.min=0;amount.max=100;pitch.min=-12;pitch.max=12;
 const checks={};for(const [k,n] of Object.entries(window.Effects1413.names))checks[k]=check(root,n,false);const options=()=>({effects:Object.keys(checks).filter(k=>checks[k].checked),amount:clamp(amount.value,0,100),pitch:clamp(pitch.value,-12,12)});
 const apply=v=>{for(const k of Object.keys(checks))checks[k].checked=v.effects.includes(k);amount.value=v.amount;pitch.value=v.pitch;};
 qb(root,'Zufällige Effektkombination',()=>{const keys=shuffle(Object.keys(checks));apply({effects:keys.slice(0,1+Math.floor(Math.random()*3)),amount:30+Math.round(Math.random()*60),pitch:Math.floor(Math.random()*13)-6});});
 const presets=cfg.effectPresets1413||[],pr=select(root,'Effektvorlage',[['','Auswählen'],...presets.map((x,i)=>[String(i),x.name])]);pr.onchange=()=>{if(pr.value!=='')apply(presets[+pr.value]);};const name=field(root,'Name der Vorlage','');qb(root,'Vorlage speichern',safe(async()=>{if(!name.value.trim())throw Error('Vorlagenname fehlt');await save({action:'effects1413',items:[...presets.filter(x=>x.name!==name.value.trim()),{name:name.value.trim(),...options()}]});}));qb(root,'Vorlage löschen',safe(async()=>{if(pr.value!=='')await save({action:'effects1413',items:presets.filter((_,i)=>i!==+pr.value)});}));
 async function render(){const profile=profileId,m=byId(pick.value);if(!m||m.source!=='local')throw Error('Eigene lokale Audiodatei erforderlich');const blob=await blobGet(m.blobId||m.id);if(!blob)throw Error('Datei fehlt auf diesem Browser');if(blob.size>50*1024*1024)throw Error('Datei zu groß (maximal 50 MB)');ensureAudio();const buffer=await audioContext.decodeAudioData(await blob.arrayBuffer());const from=clamp(start.value,0,buffer.duration),to=Math.min(buffer.duration,from+60,end.value===''?buffer.duration:Number(end.value));if(!(to>from))throw Error('Ungültiger Ausschnitt');const sr=24000,n=Math.max(1,Math.floor((to-from)*sr)),channels=[];for(let c=0;c<Math.min(buffer.numberOfChannels,2);c++){const src=buffer.getChannelData(c),x=new Float32Array(n);for(let i=0;i<n;i++){const pos=(from+i/sr)*buffer.sampleRate,j=Math.floor(pos),f=pos-j;x[i]=(src[j]||0)*(1-f)+(src[j+1]||0)*f;}channels.push(window.Effects1413.process(x,sr,options()));}if(profileId!==profile)throw Error('Show gewechselt');const key=id(),out=new Blob([window.Effects1413.wav(channels,sr)],{type:'audio/wav'});await blobPut(key,out);return {...m,id:key,blobId:key,name:m.name+' – Effekte',scope:'show',start:0,end:null,rate:1,clips:[]};}
 qb(root,'🎧 Effektvorschau',safe(async()=>{await claim();const item=await render();try{await playItem('preview',item);}finally{await blobDelete1413(item.blobId);}}));qb(root,'Als neue Audiodatei speichern',safe(async()=>{const item=await render();await save({action:'item',item});}));qel('small','Die Originaldatei bleibt unverändert. Maximal 60 Sekunden pro Variante; die gerenderte WAV-Datei lässt sich wie andere Medien ausgeben.',root);
}
function settings140(root){
 root.replaceChildren();const st=studio140();master140(root);const name=field(root,'Mixerprofil','');qb(root,'Aktuelle Mischung speichern',safe(()=>{if(!name.value.trim())throw Error('Profilname fehlt');return saveStudio140({profiles:[...st.profiles.filter(p=>p.name!==name.value),{name:name.value,master:st.master,duck:st.duck,mix:st.mix,volumes:Object.fromEntries(cfg.channels.map(c=>[c.id,getRun(c.id).volume]))}]});}));
 for(const p of st.profiles){const a=buttons(root);qel('strong',p.name,a);qb(a,'Laden',safe(async()=>{await save({action:'channels',items:cfg.channels.map(c=>({...c,volume:p.volumes[c.id]??c.volume}))});for(const c of cfg.channels)getRun(c.id).volume=c.volume;await saveStudio140({master:p.master,duck:p.duck,mix:p.mix||{}});}));qb(a,'Löschen',safe(()=>saveStudio140({profiles:st.profiles.filter(x=>x.name!==p.name)})));}
 qb(root,'Medien-Einstellungen exportieren',()=>export140(st,'SHOWLEX-Medien-Einstellungen.json'));const input=qel('input',undefined,root);input.type='file';input.accept='.json';input.onchange=safe(async()=>{if(input.files[0]&&confirm('Medien-Einstellungen dieser Show übernehmen?'))await saveStudio140(JSON.parse(await input.files[0].text()));});
 qel('h4','Verlauf',root);for(const i of st.history.slice(-25).reverse())qel('div',byId(i)?.name||i,root);qb(root,'Verlauf löschen',safe(async()=>{if(confirm('Medienverlauf löschen?')){played.clear();await saveStudio140({history:[]});}}));
 qel('small','Mediensteuerung über Steuerungs- und Regelbaukasten: Kanal, Medium, Playlist, Pause, Stop, Fade usw. Externe HTTP-Steuerung: POST /api/media-control mit Bearer-Schlüssel (Servervariable SHOWLEX_MEDIA_CONTROL_KEY, mindestens 24 Zeichen) und JSON action, channel, id, value, seconds. OBS-WebSocket bleibt deaktiviert.',root);
}
window.openMediaTab143=n=>{if(['Bibliothek','Player','Mixer','Soundboard','Counter','Warteschlange','Editor','Einstellungen','YouTube','Effekte'].includes(n)){tab140=n;paintCenter140();mirrors141();}};
function paintCenter140(){
 if(role!=='host')return;const root=$('media140Center');if(!root)return;
 const views={'Bibliothek':null,'Player':player140,'Mixer':mixer140,'Soundboard':sound140,'Counter':counters143,'Warteschlange':queue140,'Editor':editor140,'Einstellungen':settings140,'YouTube':r=>window.YouTube1413?.panel(r),'Effekte':effects1413,'Private Ausgabe':r=>{qel('p','Separate Musikausgabe für ausgewählte Kandidaten – ohne OBS und ohne den normalen Opera-Mixer.',r);qb(r,'Chrome-Link anzeigen',()=>window.privateMedia1427?.());}};
 root.replaceChildren();
 // Navigation is always the first element, independent of media data and optional panels.
 const tabs=qel('div',undefined,root);tabs.className='m140-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Medienbereiche');
 for(const n of Object.keys(views)){const b=qb(tabs,n,()=>{tab140=n;paintCenter140();mirrors141();});b.dataset.media141Tab=n;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(n===tab140));}
 const lib=$('media54Library');if(lib)lib.hidden=tab140!=='Bibliothek';
 const diag=qel('p',lastError,root);diag.dataset.m54Error='';diag.className='m54-error';diag.setAttribute('aria-live','polite');
 const mini=qel('div',undefined,root);mini.className='m140-mini';
 attempt141(()=>{const pick=choose140(mini,'Aktiver Player',cfg.channels,destination);pick.onchange=()=>{destination=pick.value;paint();};const st=qel('p','',mini);st.dataset.m54Status=destination||'';if(channel(destination))transport140(mini,destination,true);qb(mini,'Audio aktivieren',safe(claim));qb(mini,'Alle Medien für alle stoppen',()=>exec({action:'all-stop'}));});
 const body=qel('div',undefined,root);body.className='m140-body';body.setAttribute('role','tabpanel');
 if(loadedProfile!==profileId){qel('p','Mediendaten werden geladen oder sind noch nicht verfügbar.',body);qb(body,'Neu laden',safe(load));}
 if(views[tab140])attempt141(()=>views[tab140](body));status();
}
$('float-media-btn').addEventListener('click',()=>{if(!$('float-media').hidden){load();}});
socket.on('host-auth-result',r=>{if(r.ok){setTimeout(()=>{if(role==='host'){attempt141(paintCenter140);mirrors141();if(profileId)load();}},0);}});
setInterval(()=>{if(role!=='host'&&owned)resetAll();if(role==='host'&&sessionReady&&profileId&&loadedProfile!==profileId&&Date.now()-lastLoadAttempt141>1500){load();}for(const r of runs.values()){if(r.yt&&r.playing&&r.end!=null&&getPosition(r)>=r.end)finish(r);}status();meters140();},250);
})();
