/* SHOWLEX 1.4.10 – Instant commands */
(function(){
'use strict';
const names={left:'Linksklick',right:'Rechtsklick',middle:'Mittelklick',double:'Doppelklick','wheel-up':'Mausrad hoch','wheel-down':'Mausrad runter',hold:'Gedrückt halten'};
const label=g=>g.split('+').map(x=>({ctrl:'Strg',shift:'Umschalt',alt:'Alt'}[x]||names[x])).join(' + ');
const gesture=(e,k)=>(e.ctrlKey?'ctrl+':'')+(e.shiftKey?'shift+':'')+(e.altKey?'alt+':'')+k;
const list=()=>state.instant147||[], find=id=>list().find(x=>x.id===id);
const available=()=>list().filter(x=>x.available);
let safeEdit=false,editEpoch=0,activeTab='',sig='',bubbleSig='',latestProfile='';
const pending=new Set(),views=new Set(),closed=new Set(),voiceStatus148=new Map(),cooldownClock149=new Map();
function syncCooldown149(d){
 const max=Math.max(0,Number(d.cooldown)||0)*1000,now=performance.now();
 const relative=Number.isFinite(d.cooldownRemainingMs)?d.cooldownRemainingMs:Math.max(0,(d.until||0)-Date.now());
 const remaining=Math.max(0,Math.min(max,relative)),token=d.cooldownToken149??d.until??0,previous=cooldownClock149.get(d.id);
 // Same execution: repeated state updates must not restart/extend the displayed timer.
 let deadline=now+remaining;if(previous&&previous.token===token)deadline=Math.min(previous.deadline,deadline);
 cooldownClock149.set(d.id,{token,deadline});
}
function cooldownWait149(d){
 if(!(Number(d.cooldown)>0))return 0;
 const token=d.cooldownToken149??d.until??0;let entry=cooldownClock149.get(d.id);
 if(!entry||entry.token!==token){syncCooldown149(d);entry=cooldownClock149.get(d.id);}
 return Math.max(0,entry.deadline-performance.now())/1000;
}
function node(root,tag,text){const e=root.ownerDocument.createElement(tag);if(text!==undefined)e.textContent=text;root.append(e);return e;}
function button(root,text,fn){const b=node(root,'button',text);b.type='button';b.onclick=fn;return b;}
function manage(action,data={}){return rpc('host-instant147',{action,...data});}
async function effect(fn,win=window){try{await fn();}catch(e){win.alert(e.message||e);}}
function setSafe(v){safeEdit=v;editEpoch++;paint(true);for(const view of views)updateTile(view);}
function valueOf(d){
 if(d.display==='counter')return (state.counters47||[]).find(c=>c.id===d.target)?.value;
 if(d.display==='score'){const target=(d.target==='subject1413'||String(d.target||'').startsWith('alias:'))?d.liveTarget1423:d.target;if(!target)return undefined;return d.metric==='round'?(state.players.find(p=>p.id===target)||state.teams.find(t=>t.id===target))?.score:(state.metrics||[]).find(m=>m.id===d.metric)?.values?.find(v=>v.id===target)?.value;}
 if(d.display==='variable')return deckVariables[d.target]??0;
 if(d.display==='timer'){if(d.target==='main'){const t=generalTimerView;return t?Math.max(0,(t.remaining+(t.running?(t.mode==='up'?1:-1)*(performance.now()-generalTimerAt):0))/1000):undefined;}const t=extraTimerList.find(t=>t.id===d.target);return t?extraTimerValue(t)/1000:undefined;}
}
function desc(b){return b.type==='deck'?(deckItems.find(x=>x.id===b.deckId)?.name||'Steuerungsbutton (nicht gefunden)'):b.steps.map(x=>deckCatalog.actions.find(a=>a.id===x.action)?.label||x.action).join(' → ');}
function updateTile(root){
 if(!root.isConnected){views.delete(root);return;}
 const d=find(root.dataset.instant147);if(!d)return;
 const gameCount=state.activeQuestionCount1425,limit=d.maxSource1425==='game'?gameCount:d.max,threshold=d.thresholdSource1425==='game'?gameCount:d.threshold,validLimit=Number.isFinite(limit)&&limit>d.min,validThreshold=Number.isFinite(threshold);
 const t=root.querySelector('.i147-trigger'),n=valueOf(d),wait=cooldownWait149(d),blocked=!d.available||!d.enabled||d.locked||!d.allowed||pending.has(d.id)||d.busy||wait>0;
 t.dataset.id=d.id;t.dataset.tooltip=Object.entries(d.bindings).map(([g,b])=>label(g)+': '+desc(b)).join('\n');t.title=t.dataset.tooltip;
 t.style.setProperty('--instant-color',d.dynamic&&Number.isFinite(n)&&validThreshold&&n>=threshold?d.highColor:d.color);
 const set=(sel,text)=>{const e=root.querySelector(sel);if(e.textContent!==text)e.textContent=text;};
 const alias=d.aliasLabel1426;set('.i147-name',(d.icon?d.icon+' ':'')+(alias?(alias.player||'Nicht zugewiesen'):d.name));
 set('.i147-alias',alias?alias.alias:'');
 set('.i147-value',d.display==='none'?'':Number.isFinite(n)?d.display==='timer'?timerSeconds(n*1000):formatNumber(n)+(d.progress&&d.maxSource1425==='game'&&validLimit?' / '+formatNumber(limit):''):'–');
 const voice=voiceStatus148.get(d.id);if(voice&&voice.until<Date.now())voiceStatus148.delete(d.id);
 set('.i147-status',safeEdit?'Bearbeitungsmodus':!d.available?'Anderes Spiel':!d.enabled?'Deaktiviert':d.locked?'Gesperrt':!d.allowed?(d.aliasMissing1424?'Alias nicht zugewiesen':'Bedingung nicht erfüllt'):pending.has(d.id)||d.busy?'Läuft …':wait>0?'Cooldown '+Math.ceil(wait)+' s':voice&&voice.until>=Date.now()?voice.text:d.liveTargetError1423||((d.progress&&d.maxSource1425==='game'&&!validLimit||d.dynamic&&d.thresholdSource1425==='game'&&!validThreshold)?'Fragenanzahl nicht festgelegt / ungültig':'Bereit'));
 t.setAttribute('aria-disabled',String(blocked||safeEdit));root.classList.toggle('i147-safe',safeEdit);root.classList.toggle('i147-blocked',blocked);
 const progress=root.querySelector('progress');progress.hidden=!d.progress||!Number.isFinite(n)||!validLimit;if(d.progress&&validLimit){progress.max=limit-d.min;progress.value=Math.max(0,Math.min(progress.max,(n??d.min)-d.min));}
 root.querySelector('.i147-undo').hidden=!d.undo;
}
async function fire(root,g){const d=find(root.dataset.instant147),win=root.ownerDocument.defaultView;if(!d||role!=='host'||safeEdit||!root.isConnected||!d.available||!d.enabled||d.locked||!d.allowed||d.busy||pending.has(d.id)||cooldownWait149(d)>0||!d.bindings[g])return;
 if(d.confirm&&!win.confirm(d.name+' · '+label(g)+' ausführen?'))return;
 pending.add(d.id);voiceStatus148.delete(d.id);for(const v of views)updateTile(v);
 try{
  let activationError='';
  try{await window.prepareInstantMedia148?.(d.bindings[g]);}catch(e){activationError=e.message||String(e);}
  // A failed audio activation must not prevent the counter itself from changing.
  const result=await rpc('host-instant-fire147',{id:d.id,gesture:g,confirmed:d.confirm});
  if(activationError||result?.media143Error||result?.media143){
   const text=activationError?'Audio: '+activationError:result.media143Error?'Voiceover: '+result.media143:'Voiceover: '+result.media143;
   voiceStatus148.set(d.id,{text,until:Date.now()+6500});
  }
 }catch(e){win.alert(e.message||e);}finally{pending.delete(d.id);for(const v of views)updateTile(v);}
}
// Distinguish single / double / hold, never call a second action for the same gesture.
function bind(root){
 if(root._instant147)return;root._instant147=true;views.add(root);
 const t=root.querySelector('.i147-trigger'),win=root.ownerDocument.defaultView;
 let hold=null,held=false,down=null,lastWheel=0;const clicks=new Map();
 const has=g=>!!find(root.dataset.instant147)?.bindings[g],cancelHold=()=>{clearTimeout(hold);hold=null;};
 const cancelClick=g=>{clearTimeout(clicks.get(g));clicks.delete(g);};
 t.addEventListener('pointerdown',e=>{if(e.button!==0)return;cancelHold();held=false;down={x:e.clientX,y:e.clientY};const g=gesture(e,'hold');if(has(g)&&!safeEdit){const epoch=editEpoch;hold=setTimeout(()=>{if(!root.isConnected||safeEdit||epoch!==editEpoch)return;held=true;fire(root,g);},600);}});
 t.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){cancelHold();held=true;}});
 for(const ev of ['pointerup','pointercancel','pointerleave'])t.addEventListener(ev,()=>{cancelHold();down=null;});
 t.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(held){held=false;return;}if(safeEdit)return;const g=gesture(e,'left'),dg=gesture(e,'double');if(has(dg)&&e.detail!==0){if(clicks.has(g)){cancelClick(g);fire(root,dg);}else {const epoch=editEpoch;clicks.set(g,setTimeout(()=>{clicks.delete(g);if(epoch===editEpoch)fire(root,g);},350));}}else fire(root,g);});
 t.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();});
 t.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();fire(root,gesture(e,'right'));});
 t.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();e.stopPropagation();fire(root,gesture(e,'middle'));}});
 t.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();});
 t.addEventListener('wheel',e=>{const g=gesture(e,e.deltaY<0?'wheel-up':'wheel-down');if(!e.deltaY||!has(g)||safeEdit)return;e.preventDefault();e.stopPropagation();if(Date.now()-lastWheel<120)return;lastWheel=Date.now();fire(root,g);},{passive:false});
 root.querySelector('.i147-edit').onclick=e=>{e.stopPropagation();const d=find(root.dataset.instant147);if(d){window.focus();editor(d);}};
 root.querySelector('.i147-tools button:last-child').onclick=e=>{e.stopPropagation();const d=find(root.dataset.instant147);if(d){window.focus();window.popoutInstant147?.(d.id,d.name);}};
 root.querySelector('.i147-undo').onclick=e=>{e.stopPropagation();if(safeEdit)return;const d=find(root.dataset.instant147);if(!d||d.confirm&&!win.confirm('Letzte Änderung rückgängig machen?'))return;effect(()=>rpc('host-instant-fire147',{id:root.dataset.instant147,undo:true,confirmed:d.confirm}),win);};
 updateTile(root);
}
window.bindInstant147=root=>{if(root.matches?.('[data-instant147]'))bind(root);for(const e of root.querySelectorAll('[data-instant147]'))bind(e);};
function tile(root,d,mode='normal'){
 const box=node(root,'div');box.className='i147-tile '+(mode==='bubble'?'i147-bubble':'');box.dataset.instant147=d.id;
 if(mode==='bubble')box.dataset.bubbleKey49='instant:'+d.id;
 const t=button(box,'',()=>{});t.className='i147-trigger';node(t,'span').className='i147-name';node(t,'span').className='i147-alias';node(t,'strong').className='i147-value';node(t,'small').className='i147-status';node(t,'progress');
 const tools=node(box,'div');tools.className='i147-tools';const gear=button(tools,'⚙',()=>{});gear.className='i147-edit';gear.title='Instant-Befehl bearbeiten';const undo=button(tools,'↶',()=>{});undo.className='i147-undo';undo.title='Letzte eigene Wertungs- / Counteränderung rückgängig';undo.hidden=true;
 const pop=button(tools,'↗',()=>window.popoutInstant147?.(d.id,d.name));pop.title='In Browser-Tab oder Regiefenster öffnen';
 bind(box);return box;
}
function moveGroup(groupIds,otherIds,down){return effect(async()=>{const ordered=[...list()].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'de')).map(d=>d.id);const wanted=new Set(groupIds),other=new Set(otherIds),slots=ordered.map((id,i)=>wanted.has(id)||other.has(id)?i:-1).filter(i=>i>=0);const first=ordered.filter(id=>wanted.has(id)),second=ordered.filter(id=>other.has(id)),replacement=down?[...second,...first]:[...first,...second];slots.forEach((v,i)=>ordered[v]=replacement[i]);await manage('reorder',{ids:ordered});});}
function groupArrows(summary,groups,i){if(!safeEdit)return;for(const [delta,text] of [[-1,'↑'],[1,'↓']]){const b=button(summary,text,e=>{e.preventDefault();e.stopPropagation();if(groups[i+delta])moveGroup(groups[i],groups[i+delta],delta>0);});b.className='i147-group-sort';b.disabled=!groups[i+delta];b.title='Gruppe verschieben';}}
function collector(root,regie=false){
 root.replaceChildren();const tools=node(root,'div');tools.className='i147-toolbar';
 button(tools,'＋ Neuer Befehl',()=>{window.focus();editor();});button(tools,safeEdit?'✓ Bearbeiten beenden':'⚙ Bearbeitungsmodus',()=>setSafe(!safeEdit));button(tools,'Verwalten',()=>{window.focus();manager();});
 if(safeEdit)node(root,'p','Sicherer Bearbeitungsmodus: keine Mausbelegung führt einen Befehl aus.');
 const items=available().sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'de'));
 const tabs=[...new Set(items.map(d=>d.tab))];if(!tabs.includes(activeTab))activeTab=tabs[0]||'';
 const nav=node(root,'div');nav.className='i147-tabs';for(const name of tabs){const b=button(nav,name,()=>{activeTab=name;paint(true);if(regie)collector(root,true);});b.classList.toggle('i147-tab-active',name===activeTab);}
 if(!items.length){node(root,'p','Noch keine Instant-Befehle für dieses Spiel. Erstelle einen eigenen Befehl.');return;}
 const groups=new Map();for(const d of items.filter(x=>x.tab===activeTab)){if(!groups.has(d.category))groups.set(d.category,new Map());const group=groups.get(d.category);if(!group.has(d.subcategory))group.set(d.subcategory,[]);group.get(d.subcategory).push(d);}
 const groupRows=[...groups.values()].map(g=>[...g.values()].flat().map(d=>d.id));let gi=0;for(const [category,subs] of groups){const key=profileId+'|'+activeTab+'|'+category,details=node(root,'details');details.className='i147-group';details.open=!closed.has(key);const sum=node(details,'summary',category);groupArrows(sum,groupRows,gi++);details.ontoggle=()=>{if(details.open)closed.delete(key);else closed.add(key);};
  const subRows=[...subs.values()].map(rows=>rows.map(d=>d.id));let si=0;for(const [sub,rows] of subs){let group=details;if(sub){const k=key+'|'+sub;group=node(details,'details');group.open=!closed.has(k);const sum=node(group,'summary',sub);groupArrows(sum,subRows,si);group.ontoggle=()=>{if(group.open)closed.delete(k);else closed.add(k);};}si++;const grid=node(group,'div');grid.className='i147-grid';for(const d of rows)tile(grid,d);}
 }
}
function createMini(d){
 const board=$('dashboard'),c=node(board,'section');c.className='dash-card panel-hidden';c.dataset.card=c.dataset.instance='instant147-'+d.id;c.dataset.size='small';c.dataset.optional43='';c.dataset.instantMini147=d.id;c.style.width='280px';c.style.height='190px';
 const h=node(c,'div');h.className='dash-head';node(h,'h3',d.name);const tools=node(h,'div');tools.className='dash-tools';node(tools,'span','⠿').className='drag-handle';const body=node(c,'div');body.className='i147-mini-root';tile(body,d);return c;
}
window.prepareInstantPanels147=()=>{for(const d of list().filter(d=>d.mini))if(!document.querySelector('[data-instant-mini147="'+d.id+'"]'))createMini(d);};
function minis(){
 if(!dashboardInitialized)return;let changed=false;const board=$('dashboard'),saved=readLayoutState()?.panels||{};
 for(const c of [...board.querySelectorAll('[data-instant-mini147]')]){const d=find(c.dataset.instantMini147);if(!d?.mini){c.remove();changed=true;continue;}if(!c.dataset.origin)c.querySelector('h3').textContent=d.name;const hide=!d.available||!panelAvailable52(c.dataset.card);if(c.classList.contains('panel-unavailable52')!==hide)changed=true;c.classList.toggle('panel-unavailable52',hide);}
 for(const d of list().filter(d=>d.mini)){if(board.querySelector('[data-instant-mini147="'+d.id+'"]'))continue;const c=createMini(d),item=saved[c.dataset.instance];c.dataset.tabId=workspaceTabs.some(t=>t.id===item?.tabId)?item.tabId:activeWorkspaceId;installPanelControls(c);installCardInteraction(c);
  if(item){applyPanelDesign(c,item.design||{});c.style.width=(item.width||280)+'px';c.style.height=(item.expandedHeight||190)+'px';c.style.left=(item.x||0)+'px';c.style.top=(item.y||0)+'px';if(item.collapsed)setPanelCollapsed(c,true,false);c.classList.toggle('panel-hidden',!!item.hidden);}
  else{c.classList.remove('panel-hidden');placePanelHigh(c,true);}
  c.classList.toggle('workspace-off',c.dataset.tabId!==activeWorkspaceId);c.classList.toggle('panel-unavailable52',!d.available||!panelAvailable52(c.dataset.card));fixPanelGeometry46(c);changed=true;
 }
 if(changed){refreshHiddenPanelSelect();updateDashboardHeight();applyLayoutLock();saveDashboardLayout();}
}
window.instantPanelAvailable147=key=>typeof key!=='string'||!key.startsWith('instant147-')||find(key.slice(11))?.available===true;
function paint(force=false){
 if(role!=='host')return;if(latestProfile!==profileId){latestProfile=profileId;activeTab='';safeEdit=false;sig=bubbleSig='';cooldownClock149.clear();}
 const root=$('instant147Root'),items=list();if(!root)return;for(const d of items)syncCooldown149(d);for(const id of cooldownClock149.keys())if(!items.some(d=>d.id===id))cooldownClock149.delete(id);
 const config=JSON.stringify(items.map(({until,undo,busy,allowed,cooldownRemainingMs,cooldownToken149,...rest})=>rest));const next=JSON.stringify([config,activeTab,safeEdit]);
 if(force||sig!==next){sig=next;collector(root);minis();if(dashboardInitialized)syncAllMirrors();}
 const bs=JSON.stringify(available().filter(d=>d.bubble).map(d=>d.id));if(bubbleSig!==bs||force){bubbleSig=bs;const r=$('instant147Bubbles');r.replaceChildren();for(const d of available().filter(d=>d.bubble))tile(r,d,'bubble');applyBubbles49();}
 for(const v of views)updateTile(v);
}
window.renderInstantRegie147=(body,id,kind)=>{
 const d=id==='instant147'?null:find(id.replace(/^instant:|^instant147-/,''));
 if(id!=='instant147'&&!d?.available){if(body.dataset.i147Sig!=='missing'){body.dataset.i147Sig='missing';body.textContent='Befehl ist hier nicht verfügbar.';}return;}
 const isCollector=id==='instant147',s=isCollector?JSON.stringify([list().map(({until,undo,busy,allowed,cooldownRemainingMs,cooldownToken149,...r})=>r),safeEdit,activeTab]):JSON.stringify([d.id,d.available]);
 if(body.dataset.i147Sig!==s){body.dataset.i147Sig=s;body.replaceChildren();if(isCollector)collector(body,true);else tile(body,d);}
 for(const v of body.querySelectorAll('[data-instant147]'))updateTile(v);
};
function checkbox(root,text,v){const l=qel('label',undefined,root);l.className='task-toggle';const c=qel('input',undefined,l);c.type='checkbox';c.checked=!!v;qel('span',text,l);return c;}
function conditionFields(root,initial=[],logicValue='and'){
 const logic=deckSelect(root,'Bedingungen',[['and','Alle erfüllt'],['or','Mindestens eine erfüllt']],logicValue),rows=[],box=qel('div',undefined,root);
 const sources=[['variable','Variable'],['counter','Counter'],['score','Wertung'],['timer-remaining','Timer (Sek.)'],['players','Verbundene Spieler'],['buzz-count','Buzzes'],['quiz-open','Aufgabe offen (1/0)'],['buzzer-open','Buzzer offen (1/0)'],['correct-count','Richtige Antworten'],['wrong-count','Falsche Antworten'],['answered-count','Antworten']];
 function add(c={}){if(rows.length>=10)return;const row=qel('div',undefined,box);row.className='special-row special-form';const source=deckSelect(row,'Quelle',sources,c.source||'counter'),variable=advancedField(row,'Variable','input',c.variable||''),metric=deckSelect(row,'Wertung',metricChoices(),c.metric||'round'),target=deckSelect(row,'Teilnehmer',targetChoices('player'),c.target||'first'),counter=deckSelect(row,'Counter',(state.counters47||[]).map(x=>[x.id,x.name]),c.target),timer=deckSelect(row,'Timer',[['main','Allgemeiner Timer'],...extraTimerList.map(x=>[x.id,x.name])],c.target||'main'),op=deckSelect(row,'Vergleich',[['eq','='],['ne','≠'],['gt','>'],['gte','≥'],['lt','<'],['lte','≤']],c.op||'gte'),val=advancedField(row,'Wert','input',c.value??0);val.type='number';val.step='any';const change=()=>{variable.parentElement.hidden=source.value!=='variable';metric.parentElement.hidden=target.parentElement.hidden=source.value!=='score';counter.parentElement.hidden=source.value!=='counter';timer.parentElement.hidden=source.value!=='timer-remaining';};source.onchange=change;change();const get=()=>({source:source.value,variable:variable.value,metric:metric.value,target:source.value==='counter'?counter.value:source.value==='timer-remaining'?timer.value:target.value,op:op.value,value:Number(val.value)});rows.push(get);qb(row,'Entfernen',()=>{rows.splice(rows.indexOf(get),1);row.remove();});}
 for(const c of initial)add(c);qb(root,'＋ Bedingung',()=>add());return ()=>({logic:logic.value,conditions:rows.map(f=>f())});
}
function actionFields(root,initial=[]){
 const box=qel('div',undefined,root),rows=[];
 function add(saved={action:'counter-add'}){if(rows.length>=30)return;const row=qel('section',undefined,box);row.className='special-row special-form';const action=deckSearchSelect(row,'Aktion',groupOptions(deckCatalog.actions),saved.action),fields=qel('div',undefined,row);fields.className='deck-editor-grid';let fs={};
 const refresh=(old={})=>{fields.replaceChildren();fs={};for(const f of deckCatalog.actions.find(a=>a.id===action.value)?.fields||[]){const e=deckField(fields,f,old[f.key]);if(['player','target'].includes(f.type)&&e.tagName==='SELECT'){const existing=[...e.options].filter(o=>o.value==='subject1413');if(existing.length){existing[0].textContent='Spieler betreffend';existing.slice(1).forEach(o=>o.remove());}else e.add(new Option('Spieler betreffend','subject1413'));if(old[f.key]==='subject1413')e.value='subject1413';}fs[f.key]=e;}};refresh(saved);action.onchange=()=>refresh();
 const obj={row,get:()=>({action:action.value,...Object.fromEntries(Object.entries(fs).map(([k,e])=>[k,e.type==='number'?Number(e.value):e.value]))})};rows.push(obj);const tools=qel('div',undefined,row);tools.className='controls';
 const move=delta=>{const i=rows.indexOf(obj),j=i+delta;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];for(const r of rows)box.append(r.row);};
 qb(tools,'↑',()=>move(-1));qb(tools,'↓',()=>move(1));qb(tools,'Entfernen',()=>{rows.splice(rows.indexOf(obj),1);row.remove();});
 }
 for(const s of initial)add(s);qb(root,'＋ Aktion',()=>add());return ()=>rows.map(r=>r.get());
}
async function editor(d={}){
 if(role!=='host')return;await deckLoad();const x=advancedDialog(d.id?'Instant-Befehl bearbeiten':'Neuer Instant-Befehl');if(!x)return;const {d:dialog,f}=x;dialog.classList.add('i147-editor');f.noValidate=true;
 const name=advancedField(f,'Name','input',d.name||''),nameSubject=checkbox(f,'Name als „Spieler betreffend“ verwenden',d.subjectName1418===true),icon=advancedField(f,'Symbol / Emoji','input',d.icon||''),color=advancedField(f,'Farbe','input',d.color||'#2563eb');name.required=true;color.type='color';const legacySubject=String(d.subject1413||'').trim();qel('small','Bei Aktionen und Live-Anzeige als Ziel „Spieler betreffend“ wählen; feste Ziele bleiben unverändert.',f);if(legacySubject){const hint=qel('small','Die bisherige Spielerzuordnung bleibt bei deaktivierter Checkbox erhalten.',f);const refreshLegacy=()=>hint.hidden=nameSubject.checked;nameSubject.onchange=refreshLegacy;refreshLegacy();}
 const scope=deckSelect(f,'Gültigkeit',[['show','Diese Show'],['global','Alle Shows'],['game','Bestimmtes Spiel']],d.scope||'show'),game=deckSelect(f,'Bibliotheksspiel',[['','Spielname manuell eingeben'],...libraryGames.map(x=>[x.id,x.name])],d.gameId||state.activeLibraryGame146||''),gameName=advancedField(f,'Spielname','input',d.game||state.currentGameName||'');
 const scopeChange=()=>{game.parentElement.hidden=scope.value!=='game';gameName.parentElement.hidden=scope.value!=='game'||!!game.value;};scope.onchange=game.onchange=scopeChange;scopeChange();
 const tab=advancedField(f,'Eigener Tab','input',d.tab||'Allgemein'),category=advancedField(f,'Kategorie','input',d.category||'Befehle'),subcategory=advancedField(f,'Unterkategorie','input',d.subcategory||''),order=advancedField(f,'Sortiernummer (kleiner = weiter vorne)','input',d.order??0);order.type='number';
 for(const [input,key] of [[tab,'tab'],[category,'category'],[subcategory,'subcategory']]){const dat=qel('datalist',undefined,f);dat.id='instant147-'+key+'-'+Date.now();for(const v of new Set(list().map(x=>x[key]).filter(Boolean))){const o=qel('option',undefined,dat);o.value=v;}input.setAttribute('list',dat.id);}
 const mini=checkbox(f,'Eigenes verschiebbares Mini-Panel',d.mini),bubble=checkbox(f,'Bubble unten anzeigen',d.bubble),enabled=checkbox(f,'Aktiviert',d.enabled!==false),locked=checkbox(f,'Klicks gesperrt',d.locked),confirm=checkbox(f,'Vor Ausführung nachfragen',d.confirm),cooldown=advancedField(f,'Cooldown (Sekunden; 0 = aus)','input',d.cooldown??0);cooldown.type='number';cooldown.min=0;cooldown.max=3600;cooldown.step='any';
 const cond=qel('details',undefined,f);qel('summary','Bedingte Deaktivierung',cond);cond.open=!!d.conditions?.length;const condition=conditionFields(cond,d.conditions,d.logic);
 const display=deckSelect(f,'Live-Anzeige',[['none','Keine'],['counter','Counter'],['score','Wertung'],['timer','Timer'],['variable','Variable']],d.display||'none'),metric=deckSelect(f,'Wertung',metricChoices(),d.metric||'round'),target=deckSelect(f,'Ziel',[],d.target),variable=advancedField(f,'Variable','input',d.target||'');
 const liveHint=qel('small','',f);let lastDisplay=display.value,lastMetric=metric.value;
 const refresh=()=>{const v=target.value||'',same=lastDisplay===display.value&&lastMetric===metric.value;let opts=[];
 if(display.value==='counter')opts=(state.counters47||[]).map(c=>[c.id,c.name]);
 if(display.value==='score'){const m=(state.metrics||[]).find(m=>m.id===metric.value);opts=m?m.values.map(v=>[v.id,v.name]):[...state.players.map(p=>[p.id,p.name]),...state.teams.map(t=>[t.id,t.name+' (Team)'])];opts.unshift(...aliasChoices1424());opts.unshift(['subject1413',nameSubject.checked?'Spieler betreffend (Name des Befehls)':'Spieler betreffend']);}
 if(display.value==='timer')opts=[['main','Allgemeiner Timer'],...extraTimerList.map(t=>[t.id,t.name])];
 if(v&&!opts.some(x=>x[0]===v)&&same&&!['none','variable'].includes(display.value))opts.push([v,'Nicht verfügbar: '+v]);
 if(!opts.some(x=>x[0]===v)&&!same)opts.unshift(['','Ziel auswählen …']);
 target.replaceChildren(...opts.map(([id,n])=>new Option(n,id)));if(opts.some(x=>x[0]===v))target.value=v;
 target.parentElement.hidden=['none','variable'].includes(display.value);metric.parentElement.hidden=display.value!=='score';variable.parentElement.hidden=display.value!=='variable';
 lastDisplay=display.value;lastMetric=metric.value;hint();};
 function hint(){liveHint.hidden=display.value!=='score'||target.value!=='subject1413';liveHint.textContent=nameSubject.checked?'Die Live-Anzeige folgt automatisch dem Spielernamen des Befehls.':legacySubject?'Die bisherige Zuordnung wird verwendet.':'Aktiviere oben „Name als Spieler betreffend verwenden“.';
 }
 display.onchange=metric.onchange=refresh;nameSubject.addEventListener('change',refresh);target.addEventListener('change',hint);refresh();
 const progress=checkbox(f,'Fortschrittsbalken',d.progress),min=advancedField(f,'Minimum','input',d.min??0),max=advancedField(f,'Maximum','input',d.max??100),dynamic=checkbox(f,'Dynamische Farbe ab Schwelle',d.dynamic),threshold=advancedField(f,'Schwelle','input',d.threshold??0),highColor=advancedField(f,'Farbe ab Schwelle','input',d.highColor||'#16a34a');for(const e of [min,max,threshold]){e.type='number';e.step='any';}highColor.type='color';
 const sources1425=[['fixed','Fester Wert'],['game','Fragenanzahl des aktuellen Spiels']];
 const maxSource=deckSelect(f,'Maximum – Quelle',sources1425,d.maxSource1425||'fixed'),thresholdSource=deckSelect(f,'Schwellenwert – Quelle',sources1425,d.thresholdSource1425||'fixed');
 max.parentElement.before(maxSource.parentElement);threshold.parentElement.before(thresholdSource.parentElement);
 const refreshLimits=()=>{max.parentElement.hidden=maxSource.value==='game';threshold.parentElement.hidden=thresholdSource.value==='game';};maxSource.onchange=thresholdSource.onchange=refreshLimits;refreshLimits();
 qel('small','Bei variabler Fragenanzahl bleibt der automatische Balken ausgeblendet und die automatische Schwellenfarbe inaktiv. Die Befehle bleiben bedienbar.',f);
 qel('h3','Mausbelegungen',f);const rows=[],box=qel('div',undefined,f);
 function add(g='left',b={type:'steps',steps:[{action:'counter-add'}]}){if(rows.length>=56)return;const row=qel('details',undefined,box);row.className='i147-binding';row.open=true;const title=qel('summary',label(g),row),base=deckSelect(row,'Geste',Object.entries(names),g.split('+').at(-1)),ctrl=checkbox(row,'Strg',g.includes('ctrl+')),shift=checkbox(row,'Umschalt',g.includes('shift+')),alt=checkbox(row,'Alt',g.includes('alt+'));const gest=()=> (ctrl.checked?'ctrl+':'')+(shift.checked?'shift+':'')+(alt.checked?'alt+':'')+base.value;for(const e of [base,ctrl,shift,alt])e.onchange=()=>title.textContent=label(gest());
 const type=deckSelect(row,'Ausführung',[['steps','Eigene Aktionsfolge'],['deck','Vorhandener Steuerungsbutton']],b.type),decks=deckItems.filter(x=>x.trigger==='manual'),deck=deckSelect(row,'Steuerungsbutton',decks.map(x=>[x.id,x.name]),b.deckId||''),actions=qel('div',undefined,row),getSteps=actionFields(actions,b.steps||[]);
 const conditions=qel('details',undefined,actions);qel('summary','Bedingungen dieser Belegung (optional)',conditions);conditions.open=!!b.conditions?.length;const getConditions=conditionFields(conditions,b.conditions,b.logic);const otherwise=qel('details',undefined,actions);qel('summary','SONST-Aktionen',otherwise);otherwise.open=!!b.elseSteps?.length;const getElse=actionFields(otherwise,b.elseSteps||[]);
 const change=()=>{actions.hidden=type.value==='deck';deck.parentElement.hidden=type.value!=='deck';};type.onchange=change;change();
 const obj={get:()=>[gest(),type.value==='deck'?{type:'deck',deckId:deck.value}:{type:'steps',steps:getSteps(),elseSteps:getElse(),...getConditions()}]};rows.push(obj);qb(row,'Belegung entfernen',()=>{rows.splice(rows.indexOf(obj),1);row.remove();});
 }
 if(d.bindings)for(const [g,b] of Object.entries(d.bindings))add(g,b);else add();qb(f,'＋ Mausbelegung',()=>add('right'));
 const status=qel('p','',f),save=qel('button','Speichern',f);save.type='submit';qb(f,'Abbrechen',()=>dialog.close());
 f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const bindings=Object.fromEntries(rows.map(r=>r.get()));if(Object.keys(bindings).length!==rows.length)throw Error('Eine Mausgeste darf nur einmal belegt sein.');if(display.value==='score'&&target.value==='subject1413'&&!nameSubject.checked&&!legacySubject)throw Error('Aktiviere „Name als Spieler betreffend verwenden“ oder wähle ein festes Ziel.');if(display.value==='score'&&!target.value)throw Error('Bitte ein Ziel für die Live-Anzeige auswählen.');if(!nameSubject.checked&&!legacySubject&&Object.values(bindings).some(b=>b.type==='steps'&&[...(b.steps||[]),...(b.elseSteps||[])].some(step=>(deckCatalog.actions.find(a=>a.id===step.action)?.fields||[]).some(f=>['player','target'].includes(f.type)&&step[f.key]==='subject1413'))))throw Error('Aktiviere „Name als Spieler betreffend verwenden“ oder wähle ein festes Ziel.');await manage('save',{id:d.id,item:{name:name.value,subjectName1418:nameSubject.checked,subject1413:legacySubject,icon:icon.value,color:color.value,scope:scope.value,gameId:scope.value==='game'?game.value:'',game:scope.value==='game'?(libraryGames.find(x=>x.id===game.value)?.name||gameName.value):'',tab:tab.value,category:category.value,subcategory:subcategory.value,order:Number(order.value),mini:mini.checked,bubble:bubble.checked,enabled:enabled.checked,locked:locked.checked,confirm:confirm.checked,cooldown:Number(cooldown.value),...condition(),display:display.value,metric:metric.value,target:display.value==='variable'?variable.value:target.value,progress:progress.checked,min:Number(min.value),max:Number(max.value),maxSource1425:maxSource.value,dynamic:dynamic.checked,threshold:Number(threshold.value),thresholdSource1425:thresholdSource.value,highColor:highColor.value,bindings}});dialog.close();}catch(err){status.textContent=err.message;}finally{save.disabled=false;}};
 dialog.showModal();
}
function manager(){
 const x=advancedDialog('Instant-Befehle verwalten');if(!x)return;const {d,f}=x;const tools=qel('div',undefined,f);tools.className='controls';
 qb(tools,'＋ Erstellen',()=>{d.close();editor();});qb(tools,'Alle exportieren',()=>downloadJSON('SHOWLEX-Instant-Befehle.json',{version:1,items:list().map(({available,allowed,until,undo,busy,cooldownRemainingMs,cooldownToken149,...r})=>r)}));const file=qel('input',undefined,tools);file.type='file';file.accept='.json,application/json';file.onchange=()=>effect(async()=>{if(!file.files[0])return;const obj=JSON.parse(await file.files[0].text());if(!Array.isArray(obj.items))throw Error('Ungültiger Instant-Export');if(!confirm(obj.items.length+' Befehle zusätzlich importieren?'))return;await manage('import',{items:obj.items});d.close();manager();});
 const rows=[...list()].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'de'));
 for(const item of rows){const row=qel('div',undefined,f);row.className='special-row';qel('strong',(item.icon||'')+' '+item.name,row);qel('small',[item.scope==='global'?'Global':item.scope==='game'?'Spiel: '+item.game:'Show',item.tab,item.category,item.subcategory].filter(Boolean).join(' · '),row);const a=qel('div',undefined,row);a.className='controls';qb(a,'Bearbeiten',()=>{d.close();editor(item);});qb(a,'Duplizieren',()=>effect(async()=>{const r=await manage('duplicate',{id:item.id});d.close();const copy=r.items?.find(v=>v.id===r.duplicatedId1418);if(copy?.subjectName1418)editor(copy);else manager();}));qb(a,'Exportieren',()=>downloadJSON('SHOWLEX-Instant-Befehl.json',{version:1,items:[item]}));qb(a,'Löschen',()=>effect(async()=>{if(!confirm(item.name+' löschen?'))return;await manage('delete',{id:item.id});d.close();manager();}));if(item.mini&&item.available)qb(a,'Mini-Panel öffnen',()=>{d.close();openPanel61('instant147-'+item.id);});}
 qb(f,'Schließen',()=>d.close());d.showModal();
}
socket.on('state',()=>paint());socket.on('instant-status147',rows=>{for(const r of rows||[]){const d=find(r.id);if(d){Object.assign(d,r);syncCooldown149(d);}}for(const v of views)updateTile(v);});socket.on('automation-state',()=>{for(const v of views)updateTile(v);});setInterval(()=>{if(role==='host'){if(dashboardInitialized&&list().some(d=>d.mini&&!document.querySelector('[data-instant-mini147="'+d.id+'"]')))minis();for(const v of views)updateTile(v);}},200);
window.paintInstant147=paint;
})();
