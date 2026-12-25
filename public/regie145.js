/* SHOWLEX 1.4.10 – read-only player renderer and linked control windows */
(function(){
'use strict';
if(window.isPreview145){
 let loadedId=null;
 window.applyPlayerPreview145=view=>{
  if(!view||!view.events)return;
  if(loadedId!==view.id){loadedId=view.id;role='player';playerSocketId=view.id;playerName=view.name;sessionReady=true;playerMessages=[];$('helloPlayer').textContent='Spieler: '+view.name;show(playerView);$('playerView').inert=true;}
  for(const [event,value] of Object.entries(view.events))window.preview145Dispatch(event,value);
 };
 document.documentElement.classList.add('preview145-readonly');
 return;
}
const el=(tag,text,parent)=>qel(tag,text,parent);
const btn=(parent,text,fn)=>qb(parent,text,fn);
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const cardId=c=>c.dataset.instance||c.dataset.card;
const allCards=()=>[...document.querySelectorAll('#dashboard .dash-card')];
const original=c=>c.dataset.origin?allCards().find(x=>x.dataset.card===c.dataset.origin&&!x.dataset.origin)||c:c;
let pvMode='overview',pvSelected='',pvMulti=new Set(),pvSig='',pvBusy=false,pvData=new Map(),pvProfile=null;
const playerList=()=>state.players||[];
function previewURL(){return new URL('live-preview148.html',location.href).href;}
function applyFrames145(root){for(const fr of root.querySelectorAll('iframe[data-preview145-id]')){const v=pvData.get(fr.dataset.preview145Id);try{window.showlexLive148?.frame(fr,v);}catch{}}}
function paintLive148(){applyFrames145(document);}
socket.on('host-live-frame148',v=>{if(role!=='host'||v.profile!==profileId)return;const ids=pvMode==='single'?[pvSelected]:pvMode==='multi'?[...pvMulti]:[];if(!ids.includes(v.id))return;pvData.set(v.id,{frame:v.frame,at:Date.now()});paintLive148();});
function buildPreview(force=false){
 const root=$('preview145Root');if(!root||role!=='host')return;
 if(pvProfile!==profileId){pvProfile=profileId;pvSelected='';pvMulti.clear();pvData.clear();pvSig='';}
 const players=playerList();if(!players.some(p=>p.id===pvSelected))pvSelected=players[0]?.id||'';
 for(const id of pvMulti)if(!players.some(p=>p.id===id))pvMulti.delete(id);
 const signature=JSON.stringify([pvMode,pvSelected,[...pvMulti],players.map(p=>[p.id,p.name,p.online])]);
 if(!force&&pvSig===signature){paintOverview();return;}pvSig=signature;root.replaceChildren();
 const tabs=el('div',undefined,root);tabs.className='preview145-tabs';
 for(const [key,name] of [['overview','Übersicht'],['single','Einzelansicht'],['multi','Mehrfachansicht']]){
  const b=btn(tabs,name,()=>{pvMode=key;if(key==='multi'&&!pvMulti.size)for(const p of players.slice(0,4))pvMulti.add(p.id);buildPreview(true);pollPreview();});b.classList.toggle('active',pvMode===key);
 }
 el('small','Live-Spiegel der aktiven Spielerseite · inklusive noch nicht eingeloggter Eingaben',root);
 if(pvMode==='overview'){const sum=el('div',undefined,root);sum.id='preview145Summary';sum.className='preview145-summary';paintOverview();return;}
 if(!players.length){el('p','Noch keine Spieler verbunden.',root);return;}
 const choices=el('div',undefined,root);choices.className='preview145-tabs';
 if(pvMode==='single'){
  const select=el('select',undefined,choices);for(const p of players)select.add(new Option(p.name+(p.online===false?' (offline)':''),p.id));select.value=pvSelected;select.onchange=()=>{pvSelected=select.value;buildPreview(true);pollPreview();};
 }else for(const p of players){const label=el('label',undefined,choices),cb=el('input',undefined,label);cb.type='checkbox';cb.checked=pvMulti.has(p.id);el('span',p.name,label);cb.onchange=()=>{if(cb.checked&&pvMulti.size>=12){cb.checked=false;return;}if(cb.checked)pvMulti.add(p.id);else pvMulti.delete(p.id);buildPreview(true);pollPreview();};}
 const grid=el('div',undefined,root);grid.className='preview145-grid';
 const ids=pvMode==='single'?[pvSelected]:[...pvMulti];
 for(const id of ids){const p=players.find(p=>p.id===id);if(!p)continue;const tile=el('div',undefined,grid);tile.className='preview145-tile';el('strong',p.name+(p.online===false?' · offline':''),tile);el('small','Warte auf Live-Bild …',tile);const shell=el('div',undefined,tile);shell.className='preview148-shell';const fr=el('iframe',undefined,shell);fr.className='preview145-frame';fr.setAttribute('sandbox','allow-same-origin');fr.setAttribute('referrerpolicy','no-referrer');fr.title='Spielervorschau '+p.name;fr.dataset.preview145Id=id;fr.tabIndex=-1;fr.src=previewURL();fr.onload=()=>applyFrames145(tile);}
 const status=el('p','',root);status.id='preview145Status';applyFrames145(root);
}
let overviewSig='';
function paintOverview(){
 const r=$('preview145Summary');if(!r)return;
 const data=[state.currentGameName,state.currentGameRules,state.roundOpen,quizState?.question,quizState?.open,state.neutral?.active,playerList().map(p=>[p.id,p.name,p.online,p.buzzerLocked,p.lockRemainingMs>0]),state.prompter57?.active,state.teams];const sig=JSON.stringify(data);
 if(r.dataset.sig===sig)return;r.dataset.sig=sig;r.replaceChildren();
 const game=el('article',undefined,r);el('h3',state.currentGameName||'Kein Spiel eingeblendet',game);if(state.currentGameRules)el('p',state.currentGameRules,game);if(state.roundOpen)el('p','Buzzer-Runde geöffnet',game);
 if(state.neutral?.active)el('p','Neutrale Anzeige aktiv',game);if(quizState?.open&&quizState.question)el('p','Aufgabe: '+quizState.question,game);
 for(const p of playerList()){const row=el('article',undefined,r);el('strong',p.name,row);el('p',p.online===false?'Offline':p.buzzerLocked||p.lockRemainingMs>0||state.teams?.find(t=>t.id===p.teamId)?.buzzerLocked?'Buzzer gesperrt':'Verbunden',row);btn(row,'Spieleransicht öffnen',()=>{pvSelected=p.id;pvMode='single';buildPreview(true);pollPreview();});}
}
async function pollPreview(){
 if(role!=='host'||!sessionReady||pvBusy)return;
 const root=$('preview145Root');if(!root)return;
 const ids=pvMode==='single'?[pvSelected].filter(Boolean):pvMode==='multi'?[...pvMulti]:[];
 for(const id of pvData.keys())if(!ids.includes(id))pvData.delete(id);
 pvBusy=true;const profile=profileId;try{const r=await rpc('host-live-preview148',{ids});if(profile!==profileId)return;for(const v of r.views||[]){const current=pvData.get(v.id);if(!current||current.at<Date.now()-2000)pvData.set(v.id,{frame:v.frame,at:Date.now()-Math.max(0,v.age||0)});}for(const id of r.offline||[])pvData.delete(id);paintLive148();const st=$('preview145Status');if(st)st.textContent='';}catch(e){const st=$('preview145Status');if(st)st.textContent=e.message;paintLive148();}finally{pvBusy=false;}
}
socket.on('state',()=>{buildPreview();});socket.on('quiz-state',paintOverview);
setInterval(pollPreview,1000);

// Profile-local window definitions; the primary dashboard remains the sole host session.
const windows=new Map();let defs=[],templates=[],loadedProfile=null,managerSig='',autoRestore=false;
const key=()=> 'showlex-regie145-'+profileId;
function persist(){if(profileId!==loadedProfile||!profileId)return;try{labStorage.setItem(key(),JSON.stringify({defs,templates,autoRestore}));}catch{}}
function geometry(d,w){try{d.geometry={x:w.screenX,y:w.screenY,w:w.outerWidth,h:w.outerHeight};}catch{}}
function loadProfile(){
 if(role!=='host'||!profileId)return;
 if(loadedProfile===profileId)return;
 for(const {win} of windows.values())try{win.close();}catch{}windows.clear();loadedProfile=profileId;defs=[];templates=[];autoRestore=false;
 try{const x=JSON.parse(labStorage.getItem(key())||'{}');defs=Array.isArray(x.defs)?x.defs:[];templates=Array.isArray(x.templates)?x.templates:[];autoRestore=x.autoRestore===true;}catch{}
 managerSig='';paintManager();buildPreview(true);if(autoRestore)for(const d of defs.filter(d=>d.wasOpen))open(d,true);
}
function catalog(){
 const out=allCards().filter(c=>panelAvailable52(c.dataset.origin||c.dataset.card)).map(c=>({kind:'panel',id:cardId(c),name:panelTitle(c)}));
 for(const [id,name] of bubbles49())out.push({kind:'bubble',id,name});
 for(const d of state.instant147||[])if(d.available&&!out.some(x=>x.id==='instant:'+d.id))out.push({kind:'bubble',id:'instant:'+d.id,name:'⚡ '+d.name});
 return out;
}
function itemTitle(x){return catalog().find(v=>v.kind===x.kind&&v.id===x.id)?.name||x.name||x.id;}
function newDef(name,mode='tab'){return {id:uid(),name,mode,active:'main',tabs:[{id:'main',name:'Regie',items:[]}],geometry:null};}
function activeTab(d){return d.tabs.find(t=>t.id===d.active)||d.tabs[0];}
function addItem(d,target){const t=activeTab(d);if(!t.items.some(x=>x.kind===target.kind&&x.id===target.id))t.items.push({...target,uid:uid(),width:420,height:340});persist();refresh(d);}
function source(x){
 if(x.kind==='panel'){const c=allCards().find(c=>cardId(c)===x.id);if(!c||!panelAvailable52(c.dataset.origin||c.dataset.card))return null;return original(c).querySelector('.panel-body46')||original(c);}
 if(x.id.startsWith('timer:')){const id=x.id.slice(6),t=extraTimerList.find(t=>t.id===id);if(!t)return null;if(!timerWindows.has(id)){timerWindow(t);timerWindows.get(id).hidden=true;}return timerWindows.get(id)?.querySelector('.float-body');}
 if(x.id.startsWith('note:'))return window.noteSource146?.(x.id.slice(5))||null;
 if(x.id.includes(':')||x.id==='counter')return null;
 return $('float-'+x.id)?.querySelector('.float-body')||null;
}
function docBtn(doc,parent,text,fn){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;parent.append(b);return b;}
function docEl(doc,parent,tag,text){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;}
function error(w,e){try{w.alert(e.message||String(e));}catch{}}
function run(w,fn){try{Promise.resolve(fn()).catch(e=>error(w,e));}catch(e){error(w,e);}}
function popupStyles(doc){
 const base=doc.createElement('base');base.href=location.href;doc.head.append(base);
 for(const n of document.querySelectorAll('style,link[rel="stylesheet"]'))doc.head.append(doc.importNode(n,true));
 const css=doc.createElement('style');css.textContent='body{margin:0;padding:14px;background:#10131a;color:#f7f7fb;font:15px system-ui} .r145-toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px;position:sticky;top:0;background:#10131a;z-index:10;padding:8px 0}.r145-grid{display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px}.r145-item{background:#202938;border:1px solid #475569;border-radius:12px;padding:10px;display:flex;flex-direction:column;resize:both;overflow:hidden;min-width:240px;min-height:180px;max-width:100%;box-sizing:border-box}.r145-head{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.r145-head strong{flex:1}.r145-body{flex:1;overflow:auto;min-height:0}.r145-body .panel-body46{height:auto;overflow:visible}.r145-body .float-body{height:auto;overflow:visible}.r145-body img{max-width:100%}.r145-body iframe{max-width:100%}button,select{margin:2px}.r145-title{font-size:20px;margin:0 12px 0 0}.r145-status{font-size:12px;color:#aab8cb}';doc.head.append(css);
}
function open(d,silent=false){
 const existing=windows.get(d.id);if(existing&&!existing.win.closed){existing.win.focus();refresh(d);return;}
 const g=d.geometry||{},features=d.mode==='window'?'popup,width='+Math.max(500,g.w||1000)+',height='+Math.max(400,g.h||760)+(Number.isFinite(g.x)?',left='+g.x+',top='+g.y:''):'';
 const w=window.open('', 'showlex_regie_'+d.id.replace(/[^\w]/g,'_'),features);if(!w){if(!silent)alert('Opera hat das Öffnen blockiert. Bitte Pop-ups für SHOWLEX erlauben.');return;}
 try{w.document.open();w.document.write('<!doctype html><html lang="de"><head><meta charset="utf-8"><title>SHOWLEX Regie</title></head><body></body></html>');w.document.close();popupStyles(w.document);windows.set(d.id,{win:w,items:new Map()});d.wasOpen=true;persist();refresh(d);if(!silent)w.focus();}catch(e){error(window,e);}
 paintManager(true);
}
function close(d){d.wasOpen=false;const info=windows.get(d.id);if(info){geometry(d,info.win);try{info.win.close();}catch{}windows.delete(d.id);}persist();paintManager(true);}
function removeDef(d){close(d);defs=defs.filter(x=>x.id!==d.id);persist();paintManager(true);}
function chooseTarget(d,doc,bar){const select=docEl(doc,bar,'select');for(const x of catalog()){const o=doc.createElement('option');o.value=x.kind+'|'+x.id;o.textContent=(x.kind==='panel'?'Panel · ':'Bubble · ')+x.name;select.append(o);}docBtn(doc,bar,'＋ Hinzufügen',()=>{const x=catalog().find(x=>x.kind+'|'+x.id===select.value);if(x)addItem(d,x);});}
function transfer(d,x,to){activeTab(to).items.push(x);activeTab(d).items=activeTab(d).items.filter(i=>i.uid!==x.uid);if(!defs.includes(to))defs.push(to);persist();refresh(d);refresh(to);paintManager(true);}
function refresh(d){
 const info=windows.get(d.id);if(!info||info.win.closed)return;
 const w=info.win,doc=w.document;doc.title='SHOWLEX – '+d.name;doc.body.replaceChildren();info.items.clear();
 const bar=docEl(doc,doc.body,'div');bar.className='r145-toolbar';docEl(doc,bar,'strong',d.name).className='r145-title';
 for(const t of d.tabs){const b=docBtn(doc,bar,t.name,()=>{d.active=t.id;persist();refresh(d);});if(t.id===d.active)b.style.borderColor='#f97316';}
 docBtn(doc,bar,'＋ Tab',()=>{const name=w.prompt('Tabname','Regie');if(name?.trim()){const t={id:uid(),name:name.trim(),items:[]};d.tabs.push(t);d.active=t.id;persist();refresh(d);}});
 docBtn(doc,bar,'Tab bearbeiten',()=>{const t=activeTab(d),name=w.prompt('Tabname',t.name);if(name?.trim()){t.name=name.trim();persist();refresh(d);}});
 if(d.tabs.length>1)docBtn(doc,bar,'Tab entfernen',()=>{const t=activeTab(d);if(w.confirm('Tab und enthaltene Ansichten entfernen?')){d.tabs=d.tabs.filter(y=>y!==t);d.active=d.tabs[0].id;persist();refresh(d);}});
 chooseTarget(d,doc,bar);docBtn(doc,bar,'Hauptdashboard',()=>window.focus());docBtn(doc,bar,'Fenster schließen',()=>close(d));
 docEl(doc,doc.body,'div','Live verbunden mit der Host-Zentrale · Dialoge öffnen dort.').className='r145-status';
 const grid=docEl(doc,doc.body,'div');grid.className='r145-grid';
 for(const x of activeTab(d).items){
  const card=docEl(doc,grid,'section');card.className='r145-item';card.style.width=(x.width||420)+'px';card.style.height=(x.height||340)+'px';card.draggable=false;
  const header=docEl(doc,card,'div');header.className='r145-head';docEl(doc,header,'strong',itemTitle(x));header.draggable=true;header.ondragstart=e=>e.dataTransfer.setData('text/plain',x.uid);card.ondragover=e=>e.preventDefault();card.ondrop=e=>{e.preventDefault();const list=activeTab(d).items,from=list.findIndex(y=>y.uid===e.dataTransfer.getData('text/plain')),to=list.indexOf(x);if(from>=0&&from!==to){list.splice(to,0,list.splice(from,1)[0]);persist();refresh(d);}};
  const shift=delta=>{const a=activeTab(d).items,i=a.indexOf(x),j=i+delta;if(j>=0&&j<a.length){[a[i],a[j]]=[a[j],a[i]];persist();refresh(d);}};docBtn(doc,header,'←',()=>shift(-1));docBtn(doc,header,'→',()=>shift(1));
  if(x.kind==='panel')docBtn(doc,header,'Original ein-/ausblenden',()=>{const c=allCards().find(c=>cardId(c)===x.id);if(c)setPanelHidden(c,!c.classList.contains('panel-hidden'));});
  docBtn(doc,header,'Verschieben',()=>{const targets=defs.filter(y=>y!==d),raw=w.prompt('Ziel: '+targets.map((y,i)=>(i+1)+' '+y.name).join(' · ')+' · N = neues Fenster, T = anderer Tab','N');if(raw===null)return;if(raw.toUpperCase()==='N'){const n=newDef(x.name||'Regie',d.mode);transfer(d,x,n);open(n);}else if(raw.toUpperCase()==='T'){const options=d.tabs.filter(y=>y.id!==d.active);const n=Number(w.prompt('Ziel-Tab: '+options.map((y,i)=>(i+1)+' '+y.name).join(' · '),'1'));const t=options[n-1];if(t){activeTab(d).items=activeTab(d).items.filter(y=>y!==x);t.items.push(x);persist();refresh(d);}}else if(targets[Number(raw)-1])transfer(d,x,targets[Number(raw)-1]);});
  docBtn(doc,header,'×',()=>{activeTab(d).items=activeTab(d).items.filter(y=>y!==x);persist();refresh(d);});
  const body=docEl(doc,card,'div');body.className='r145-body';if(x.kind==='bubble'&&x.id==='chat')window.clearHostChat147?.();info.items.set(x.uid,{x,body,sig:'',map:new WeakMap()});
  try{const ro=new w.ResizeObserver(()=>{if(!card.isConnected){ro.disconnect();return;}const r=card.getBoundingClientRect();if(Math.abs((x.width||420)-r.width)>2||Math.abs((x.height||340)-r.height)>2){x.width=Math.round(r.width);x.height=Math.round(r.height);persist();}});ro.observe(card);}catch{}
 }
 tickWindow(info);
}
function proxy(w,e,originalNode){
 if(e.target.closest?.('[data-instant147]'))return;
 if(!originalNode?.isConnected)return;
 if(e.type==='input'||e.type==='change'){if(originalNode.type==='file')return;if('value'in e.target&&'value'in originalNode)originalNode.value=e.target.value;if('checked'in e.target&&'checked'in originalNode)originalNode.checked=e.target.checked;originalNode.dispatchEvent(new Event(e.type,{bubbles:true}));return;}
 if(e.type==='keydown'){if(e.key==='Enter'||e.key===' '){originalNode.dispatchEvent(new KeyboardEvent('keydown',{key:e.key,bubbles:true,cancelable:true}));}return;}
 if(e.target.matches('input[type=checkbox],input[type=radio]')){e.preventDefault();originalNode.click();return;}if(e.target.closest('input,select,textarea,label,summary'))return;
 const button=originalNode.closest('button,a,[role=button]')||originalNode;if(!button?.click)return;e.preventDefault();button.click();if(document.querySelector('dialog[open]'))window.focus();
}
function cloneBody(info,r,src){
 const {body}=r,doc=body.ownerDocument,w=info.win;
 const sig=JSON.stringify([src.outerHTML,[...src.querySelectorAll('input,select,textarea')].map(e=>[e.type==='file'?'':e.value,e.checked])]);
 if(r.sig!==sig&&!(body.contains(doc.activeElement)&&doc.activeElement.matches('input:not([type=button]):not([type=checkbox]):not([type=radio]),textarea,select'))){
  r.sig=sig;const top=body.scrollTop;body.replaceChildren();r.map=new WeakMap();const copy=doc.importNode(src,true);body.append(copy);window.bindInstant147?.(copy);
  const a=[src,...src.querySelectorAll('*')],b=[copy,...copy.querySelectorAll('*')];for(let i=0;i<a.length;i++){r.map.set(b[i],a[i]);if('value'in a[i]&&a[i].type!=='file'&&'value'in b[i])try{b[i].value=a[i].value;}catch{}if('checked'in a[i])b[i].checked=a[i].checked;if(b[i].type==='file'){b[i].disabled=true;b[i].title='Datei im Hauptdashboard wählen';}}
  for(const ev of ['click','input','change','keydown'])copy.addEventListener(ev,e=>proxy(w,e,r.map.get(e.target)),true);
  body.scrollTop=top;
 }
 const canvases=body.querySelectorAll('canvas');for(const dest of canvases){const srcCan=r.map.get(dest);try{if(srcCan){dest.width=srcCan.width;dest.height=srcCan.height;dest.getContext('2d').drawImage(srcCan,0,0);}}catch{}}
 applyFrames145(body);
}
function specialBubble(info,r){
 const {x,body}=r,w=info.win,doc=body.ownerDocument;
 if(x.id==='counter'){
  const list=state.counters47||[],sig=JSON.stringify(list);if(r.sig===sig)return;r.sig=sig;body.replaceChildren();
  docBtn(doc,body,'＋ Counter erstellen',()=>{counterEditor47();window.focus();});
  for(const c of list){const line=docEl(doc,body,'div');docEl(doc,line,'h3',c.name+' · '+formatNumber(c.value)).style.color=c.color;
   docBtn(doc,line,'−'+c.step,()=>run(w,()=>window.counterAct143(c,'subtract')));docBtn(doc,line,'+'+c.step,()=>run(w,()=>window.counterAct143(c,'add')));docBtn(doc,line,'Reset',()=>run(w,()=>window.counterAct143(c,'reset')));docBtn(doc,line,'Bearbeiten',()=>{counterEditor47(c);window.focus();});docBtn(doc,line,'Soundsequenzen',()=>{window.counterSequenceEditor1414(c);window.focus();});}
  return;
 }
 if(x.id.startsWith('counter:')){
  const c=(state.counters47||[]).find(c=>c.id===x.id.slice(8));const sig=JSON.stringify(c);if(r.sig===sig)return;r.sig=sig;body.replaceChildren();if(!c){docEl(doc,body,'p','Counter nicht mehr verfügbar.');return;}
  docEl(doc,body,'h2',formatNumber(c.value)).style.color=c.color;
  const act=(a,v)=>run(w,()=>window.counterAct143(c,a,v));docBtn(doc,body,'−'+c.step,()=>act('subtract'));docBtn(doc,body,'+'+c.step,()=>act('add'));docBtn(doc,body,'Setzen',()=>{const v=w.prompt('Neuer Counterstand',c.value);if(v!==null&&v.trim()&&Number.isFinite(Number(v)))act('set',Number(v));});docBtn(doc,body,'Reset',()=>act('reset'));docBtn(doc,body,'Bearbeiten',()=>{counterEditor47(c);window.focus();});docBtn(doc,body,'Voiceover',()=>{window.counterLinkEditor143(c);window.focus();});docBtn(doc,body,'Soundsequenzen',()=>{window.counterSequenceEditor1414(c);window.focus();});if(c.media143?.enabled)docBtn(doc,body,'🔊 Test',()=>act('media-test143'));return;
 }
 if(x.id.startsWith('link:')){const l=(state.links143||[]).find(y=>'link:'+y.id===x.id);const sig=JSON.stringify(l);if(r.sig===sig)return;r.sig=sig;body.replaceChildren();if(l)docBtn(doc,body,itemTitle(x),()=>{[...document.querySelectorAll('[data-bubble-key49]')].find(b=>b.dataset.bubbleKey49===x.id)?.click();window.focus();});else docEl(doc,body,'p','Link nicht verfügbar.');return;}
 if(r.sig!=='missing'){r.sig='missing';body.replaceChildren();docEl(doc,body,'p','Ziel nicht verfügbar.');}
}
function tickWindow(info){for(const r of info.items.values()){if(r.x.id==='instant147'||r.x.id.startsWith('instant:')||r.x.id.startsWith('instant147-')){window.renderInstantRegie147?.(r.body,r.x.id,r.x.kind);continue;}const src=source(r.x);if(src){try{cloneBody(info,r,src);}catch(e){if(r.sig!=='error'){r.sig='error';r.body.textContent='Ansicht nicht verfügbar: '+e.message;}}}else specialBubble(info,r);}}
function tick(){if(role!=='host'){for(const {win} of windows.values())try{win.close();}catch{}windows.clear();return;}loadProfile();for(const [id,info] of windows){if(info.win.closed){windows.delete(id);const d=defs.find(x=>x.id===id);if(d)d.wasOpen=false;persist();paintManager(true);continue;}try{tickWindow(info);const d=defs.find(x=>x.id===id);if(d)geometry(d,info.win);}catch{}}}
function targetDialog(target){
 loadProfile();const dialog=advancedDialog('Auslagern · '+target.name);if(!dialog)return;const {d,f}=dialog;
 const create=mode=>{const def=newDef(target.name,mode);defs.push(def);addItem(def,target);d.close();open(def);paintManager(true);};
 btn(f,'In neuem Browser-Tab öffnen',()=>create('tab'));btn(f,'In separatem Fenster öffnen',()=>create('window'));
 if(defs.length){const pick=deckSelect(f,'Bestehendes Regiefenster',defs.map(x=>[x.id,x.name]),defs[0].id);btn(f,'Hinzufügen',()=>{const def=defs.find(x=>x.id===pick.value);if(def){addItem(def,target);d.close();open(def);paintManager(true);}});}
 btn(f,'Abbrechen',()=>d.close());d.showModal();
}
window.hostChatOpen147=()=>[...windows.entries()].some(([id,info])=>{const d=defs.find(x=>x.id===id);return !info.win.closed&&info.win.document.visibilityState!=='hidden'&&d&&activeTab(d)?.items.some(x=>x.kind==='bubble'&&x.id==='chat');});
window.popoutInstant147=(id,name)=>targetDialog({kind:'bubble',id:'instant:'+id,name});
window.installPopout145=card=>{const tools=card.querySelector('.dash-tools');if(!tools||tools.querySelector('.popout145'))return;const b=btn(tools,'↗',()=>targetDialog({kind:'panel',id:cardId(card),name:panelTitle(card)}));b.className='panel-action popout145';b.title='In Browser-Tab oder Regiefenster öffnen';};
document.querySelector('.float-launch')?.addEventListener('contextmenu',e=>{if(e.target.closest?.('[data-instant147]'))return;const b=e.target.closest('button');if(!b)return;const id=b.dataset.bubbleKey49||b.id.match(/^float-(.+)-btn$/)?.[1];if(!id)return;e.preventDefault();targetDialog({kind:'bubble',id,name:bubbles49().find(x=>x[0]===id)?.[1]||b.textContent});});
function paintManager(force=false){
 const root=$('regie145Root');if(!root||role!=='host')return;
 const sig=JSON.stringify([loadedProfile,defs.map(d=>[d.id,d.name,d.mode,d.tabs.map(t=>[t.name,t.items.length]),windows.has(d.id)]),templates.map(t=>t.name)]);if(!force&&sig===managerSig)return;managerSig=sig;root.replaceChildren();
 const controls=el('div',undefined,root);controls.className='regie145-tools';btn(controls,'＋ Regiefenster',()=>{const n=prompt('Name des Regiefensters','Regie');if(!n?.trim())return;const d=newDef(n.trim());defs.push(d);persist();open(d);paintManager(true);});btn(controls,'Gespeicherte öffnen',()=>{for(const d of defs)open(d);});btn(controls,'Alle schließen',()=>{defs.forEach(close);});
 const restoreLabel=el('label',undefined,root),restore=el('input',undefined,restoreLabel);restore.type='checkbox';restore.checked=autoRestore;el('span','Zuletzt geöffnete Fenster automatisch wiederherstellen (sofern Opera es erlaubt)',restoreLabel);restore.onchange=()=>{autoRestore=restore.checked;persist();};
 el('small','Panel: ↗ · Bubble: Rechtsklick · Layouts werden pro Showprofil in diesem Browser gespeichert.',root);
 if(!defs.length)el('p','Noch keine Regiefenster.',root);
 for(const d of defs){const row=el('div',undefined,root);row.className='regie145-row';el('h4',d.name+' · '+(windows.has(d.id)?'offen':'geschlossen'),row);el('small',d.tabs.map(t=>t.name+' ('+t.items.length+')').join(' · '),row);const a=el('div',undefined,row);a.className='regie145-tools';btn(a,'Öffnen',()=>open(d));btn(a,'Schließen',()=>close(d));btn(a,'Umbenennen',()=>{const name=prompt('Name',d.name);if(name?.trim()){d.name=name.trim();persist();refresh(d);paintManager(true);}});btn(a,d.mode==='tab'?'Als Fenster öffnen':'Als Tab öffnen',()=>{close(d);d.mode=d.mode==='tab'?'window':'tab';persist();open(d);});btn(a,'Vorlage speichern',()=>{const name=prompt('Vorlagenname',d.name);if(name?.trim()){templates.push({name:name.trim(),window:JSON.parse(JSON.stringify(d))});persist();paintManager(true);}});btn(a,'Zusammenführen',()=>{const others=defs.filter(v=>v!==d);const n=Number(prompt('Ziel: '+others.map((v,i)=>(i+1)+' '+v.name).join(' · ')));const to=others[n-1];if(!to)return;for(const t of d.tabs)to.tabs.push({...t,id:uid()});removeDef(d);persist();refresh(to);paintManager(true);});btn(a,'Löschen',()=>{if(confirm(d.name+' löschen?'))removeDef(d);});}
 if(templates.length){el('h4','Vorlagen',root);for(const t of templates){const a=el('div',undefined,root);a.className='regie145-tools';el('span',t.name,a);btn(a,'Verwenden',()=>{const d=JSON.parse(JSON.stringify(t.window));d.id=uid();d.name=t.name;defs.push(d);persist();open(d);paintManager(true);});btn(a,'×',()=>{templates=templates.filter(x=>x!==t);persist();paintManager(true);});}}
}
window.initRegie145=()=>{loadProfile();for(const c of allCards())window.installPopout145(c);paintManager(true);buildPreview(true);};
socket.on('state',()=>{loadProfile();paintManager();});
setInterval(tick,400);setInterval(persist,3000);window.addEventListener('beforeunload',()=>{for(const d of defs){const info=windows.get(d.id);if(info)geometry(d,info.win);}persist();for(const {win} of windows.values())try{win.close();}catch{}});
})();
