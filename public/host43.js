/* Category shortcuts, modular answer panels and the command-game interface. */
(function(){
const $43=id=>document.getElementById(id);
const call=(action,p={})=>qcall('host-command43',{action,...p});
const lab=(action,p={})=>qcall('host-testlab-bots',{action,...p});
const div=(parent,cls)=>{const x=qel('div',undefined,parent);if(cls)x.className=cls;return x;};
const row=p=>div(p,'controls');
const field=(p,label,value,type='text')=>{const x=advancedField(p,label,'input',value??'');x.type=type;if(type==='number')x.step='any';return x;};
const sel=(p,label,opts,value)=>deckSelect(p,label,opts,value);
const check=(p,label,value)=>{const l=qel('label',undefined,p);l.className='task-toggle';const x=qel('input',undefined,l);x.type='checkbox';x.checked=!!value;qel('span',label,l);return x;};
const detail=(p,title,open=false)=>{const d=qel('details',undefined,p);d.className='section43';qel('summary',title,d);d.open=open;return d;};
const fmtTime=n=>n==null?'—':(n/1000).toFixed(3).replace('.',',')+' s';
const escId=x=>String(x);
const btn=(root,text,fn,disabled=false)=>{const b=qb(root,text,fn);b.disabled=disabled;return b;};
const openCard=key=>{const card=document.querySelector('#dashboard .dash-card[data-card="'+key+'"]:not([data-origin])');if(!card)return;const id=card.dataset.tabId||activeWorkspaceId;if((card.classList.contains('panel-hidden')||card.classList.contains('panel-collapsed'))&&tabLocked46(id)){switchWorkspace(id);alert('Panel ist minimiert oder ausgeblendet. Bitte diesen Tab zuerst entsperren.');return;}switchWorkspace(id);if(card.classList.contains('panel-hidden')){setPanelHidden(card,false,false);if(!card.style.left||!card.style.top)placePanelHigh(card);}if(card.classList.contains('panel-collapsed'))setPanelCollapsed(card,false,false);card.scrollIntoView({block:'start'});updateDashboardHeight();saveDashboardLayout();};
window.openShowlexPanel46=openCard;
$43('command43Shortcut').onclick=()=>openCard('command43');

// Live category selection is shared by the test controller and all its shortcuts.
function categories(){return state.lab40?.categories||[];}
function activeCats(){return (state.lab40?.options?.category||[]).filter(c=>categories().includes(c));}
function favoriteCats(){return state.lab40?.favorites||[];}
function chooseCategories(values){return lab('options',{category:[...new Set(values)].filter(c=>categories().includes(c))});}
function categoryButtons(root,values,toggle){
 const line=div(root,'cat43-buttons');for(const c of values){const b=btn(line,c,()=>toggle(c));const on=activeCats().includes(c);b.classList.toggle('cat43-selected',on);b.setAttribute('aria-pressed',String(on));}return line;
}
let categorySig='';
function renderCategories(){
 const visible=role==='host'&&!!state.lab&&!!state.lab40;
 $43('float-category-btn').hidden=!visible;$43('quizCategory43').hidden=!visible;
 if(!visible){$43('float-category').hidden=true;return;}
 const sig=JSON.stringify([categories(),activeCats(),favoriteCats()]);if(sig===categorySig)return;categorySig=sig;
 const chosen=activeCats(),favs=favoriteCats(),all=categories(),label=chosen.length?chosen.join(' + '):'Allgemeinwissen (Standard)';
 $43('float-category-btn').textContent='🧠 '+(chosen.length>1?chosen.length+' Gebiete':chosen[0]||'Allgemeinwissen');$43('float-category-btn').title='Aktive Wissensgebiete: '+label;
 function paint(root,full){
  root.replaceChildren();qel('strong','🧠 '+label,root);
  const controls=row(root);btn(controls,'Standard',()=>chooseCategories([]));if(!full)btn(controls,'Wissensgebiete wählen',()=>{$43('float-category').hidden=false;});
  if(favs.length)categoryButtons(root,favs,c=>chooseCategories([c]));
  else if(!full)qel('p','Favoriten über die Kategorie-Blase festlegen.',root).className='small';
  if(full){qel('p','Mehrere Gebiete kombinieren – Auswahl gilt bis zur nächsten Änderung.',root).className='small';categoryButtons(root,all,c=>chooseCategories(chosen.includes(c)?chosen.filter(x=>x!==c):[...chosen,c]));
   const d=detail(root,'⭐ Favoriten verwalten');for(const c of all){const cb=check(d,c,favs.includes(c));cb.onchange=()=>lab('options',{favorites:cb.checked?[...favs,c]:favs.filter(x=>x!==c)});}
  }
 }
 paint($43('quizCategory43'),false);paint($43('floatCategoryContent43'),true);
 // The category field in the lab panel is rendered by host39, using this same state.
 if(dashboardInitialized)syncAllMirrors();
}
window.renderLabCategory43=function(root){
 const selected=activeCats();qel('strong','Aktuelles Wissensgebiet: '+(selected.join(' + ')||'Allgemeinwissen (Standard)'),root);
 const r=row(root);btn(r,'Kategorie-Schnellwahl',()=>{$43('float-category').hidden=false;});btn(r,'Standard',()=>chooseCategories([]));
 if(favoriteCats().length)categoryButtons(root,favoriteCats(),c=>chooseCategories([c]));
};
window.taskCategory43=function(root,catFields,selected){
 const box=div(root,'cat43-task');qel('strong','🧠 Wissensgebiete für Testkandidaten',box);const info=qel('p','',box);info.className='small';
 const use=check(box,'Globale Schnellwahl übernehmen',selected.length===0);const picker=div(box,'cat43-buttons');
 for(const c of categories()){
  const l=qel('label',undefined,picker);l.className='task-toggle cat43-check';const e=qel('input',undefined,l);e.type='checkbox';e.checked=selected.includes(c);qel('span',c,l);catFields.push([c,e]);e.onchange=()=>info.textContent='Eigene Auswahl: '+catFields.filter(x=>x[1].checked).map(x=>x[0]).join(' + ');
 }
 const refresh=()=>{picker.hidden=use.checked;for(const [c,e] of catFields){e.disabled=use.checked;if(use.checked)e.checked=false;}info.textContent=use.checked?'Aktive Schnellwahl: '+(activeCats().join(' + ')||'Allgemeinwissen'):'Abweichende Kategorien dieser Aufgabe auswählen.';};use.onchange=refresh;refresh();
 const btns=row(box);const quick=sel(btns,'Globale Schnellwahl',[['','Allgemeinwissen (Standard)'],...categories().map(c=>[c,c])],activeCats()[0]||'');quick.onchange=async()=>{if(await chooseCategories(quick.value?[quick.value]:[]))refresh();};btn(btns,'Mehrere globale Kategorien',()=>{const dialog=root.closest('dialog');if(dialog){const subs=qel('dialog',undefined,document.body);subs.className='task-editor';qel('h3','Globale Wissensgebiete',subs);const target=div(subs,'cat43-buttons');const current=new Set(activeCats());for(const c of categories()){const cb=check(target,c,current.has(c));cb.onchange=()=>cb.checked?current.add(c):current.delete(c);}btn(subs,'Übernehmen',async()=>{if(await chooseCategories([...current])){subs.close();subs.remove();refresh();}});btn(subs,'Abbrechen',()=>{subs.close();subs.remove();});subs.addEventListener('cancel',()=>subs.remove(),{once:true});subs.showModal();}});
 if(favoriteCats().length){const favLine=row(box);for(const c of favoriteCats())btn(favLine,c,async()=>{if(await chooseCategories([c])){use.checked=true;refresh();}});}
};

// Optional answer panels move the original controls, avoiding duplicate IDs and stale state.
const parts=['editor','queue','grade','options','obs','players'];
let settingsProfile=null,answerSettings={},answerMoving=false;
function saveAnswerSettings(){
 if(!profileId||answerMoving)return;for(const k of parts){const d=$43('answerPart43-'+k);if(d)answerSettings[k]={...(answerSettings[k]||{}),open:d.open,detached:d.parentElement?.id==='answerDock43-'+k};}
 try{labStorage.setItem('showlex-answer43-'+profileId,JSON.stringify(answerSettings));}catch{}
}
function setAnswerDock(k,detached,interactive=true){
 const d=$43('answerPart43-'+k),dock=$43('answerDock43-'+k),home=$43('answerHome43-'+k),c=dock?.closest('.dash-card');
 if(!d||!dock||!home||!c)return;
 if(interactive&&(layoutLocked||panelTabLocked46(c)||panelTabLocked46(home.closest('.dash-card')))){alert('Bitte Layout der beteiligten Tabs zuerst entsperren.');return;}
 answerMoving=true;
 if(detached){dock.append(d);d.open=true;if(interactive){c.dataset.tabId=activeWorkspaceId;setPanelHidden(c,false,false);c.classList.remove('workspace-off');setPanelCollapsed(c,false,false);placePanelHigh(c);}}
 else{home.append(d);if(interactive)setPanelHidden(c,true,false);}
 home.querySelector('.answer43-detached').hidden=!detached;
 d.querySelector('.answer43-move').textContent=detached?'↩ Ins Hauptpanel':'⇱ Als eigenes Panel';
 answerMoving=false;
 if(interactive){saveAnswerSettings();refreshHiddenPanelSelect();updateDashboardHeight();syncAllMirrors();saveDashboardLayout();}
}
function restoreAnswerSettings(){
 if(role!=='host'||!profileId||!dashboardInitialized||settingsProfile===profileId)return;settingsProfile=profileId;
 try{answerSettings=remoteLayout?.answer43||JSON.parse(labStorage.getItem('showlex-answer43-'+profileId)||'{}');}catch{answerSettings={};}
 answerMoving=true;
 for(const k of parts){const d=$43('answerPart43-'+k);if(!d)continue;const c=$43('answerDock43-'+k).closest('.dash-card');const preference=answerSettings[k];const detached=preference?.detached??(!c.classList.contains('panel-hidden'));if(detached)setAnswerDock(k,true,false);else setAnswerDock(k,false,false);if(preference?.open!==undefined)d.open=preference.open;else d.open=detached;}
 answerMoving=false;syncAllMirrors();updateDashboardHeight();
}
for(const k of parts){const d=$43('answerPart43-'+k),home=$43('answerHome43-'+k);if(!d)continue;d.querySelector('.answer43-move').onclick=()=>setAnswerDock(k,d.parentElement.id!=='answerDock43-'+k);d.addEventListener('toggle',()=>{if(settingsProfile===profileId&&!answerMoving){saveAnswerSettings();if(dashboardInitialized){syncAllMirrors();saveDashboardLayout();}}});home.querySelector('.answer43-detached').onclick=()=>openCard('answer43-'+k);}
window.answerLayout43=()=>Object.fromEntries(parts.map(k=>{const d=$43('answerPart43-'+k);return [k,{open:!!d?.open,detached:d?.parentElement?.id==='answerDock43-'+k}];}));
window.restoreAnswer43=restoreAnswerSettings;
const restorePanel43=$43('restorePanel');restorePanel43.addEventListener('click',()=>{const choose=$43('hiddenPanelSelect').value;if(!layoutLocked&&choose.startsWith('answer43-')){const k=choose.slice(9),card=$43('answerDock43-'+k)?.closest('.dash-card'),home=$43('answerHome43-'+k)?.closest('.dash-card');if(!panelTabLocked46(card)&&!panelTabLocked46(home))queueMicrotask(()=>{setAnswerDock(k,true,false);saveAnswerSettings();syncAllMirrors();saveDashboardLayout();});}},true);

// ------------------------------------ Command game ------------------------------------
let commandSig='',boardSig='',playerNonce=0,liveCommand=null,lastFeedbackRound='';
function commandData(){return state.command43||{};}
function commandSolution45(expected,board){return (expected||[]).map(x=>{const labels=(x.keys||[x.key]).map(k=>board?.find(b=>b.id===k)?.label||k);return labels.length>1?'('+labels.join(' / ')+')':labels[0];}).join(' → ')||'Keine Aktion';}
window.commandActionStatus44=function(data,id){
 const r=data?.round,x=r?.rows?.find(v=>v.id===id);if(!x)return null;
 const actions=(x.actions||[]).map(a=>a.key==='text'?'Text: „'+a.value+'“':a.label||data.board?.find(b=>b.id===a.key)?.label||a.key);
 const settled=r.phase==='settled',last=settled&&data.lastResult?.index===data.index?data.lastResult.rows?.find(y=>y.id===id):null;
 const status=x.error||last?.error||(x.done?'Fertig · '+fmtTime(x.time):settled&&!r.expected?.length?'Keine Aktion erforderlich':settled?'Nicht abgeschlossen':r.phase==='pending'?'Auswertung folgt':'Wartet');
 return {actions:actions.length?actions.join(' → '):'Keine Aktion'+(!settled?' (bis jetzt)':''),status,failed:!!(x.error||last?.error)};
};
function cmdDialog(title){return advancedDialog(title);}
const options43={slow:[['none','Nur Zeitlimit'],['fastest','Abstand zum Schnellsten'],['previous','Abstand zum Vorletzten'],['always','Langsamster verliert immer']],timeout:[['all','Alle ohne vollständige Aktion'],['manual','SL entscheidet']],reveal:[['after','Nach Ablauf'],['instant','Sofort bei eindeutigem Fehler'],['secret','Geheim – SL gibt frei']]};
function commandConfig(){
 const data=commandData(),c=data.config;if(!c)return;const a=cmdDialog('Auf mein Kommando! – Spieleinstellungen');if(!a)return;const {d,f}=a;const cfg={...c};let fields={};
 const add=(p,k,label,type='text')=>fields[k]=field(p,label,c[k],type);const select=(p,k,label,opts)=>fields[k]=sel(p,label,opts,c[k]);const flag=(p,k,label)=>fields[k]=check(p,label,c[k]);
 const base=div(f,'fields39');add(base,'name','Spielname');add(base,'prefix','Befehlsformulierung');select(base,'mode','Wertungsmodus',[['lives','Leben'],['points','Punkteabzug']]);select(base,'metric','Währung (bei Punkteabzug)',metricChoices().filter(([id])=>id==='round'||state.metrics.find(m=>m.id===id)?.scope==='player'));add(base,'lives','Startleben','number');add(base,'maxLives','Max. Leben','number');add(base,'penalty','Abzug pro Fehler','number');
 const time=detail(f,'Reaktion & Auswertung',true),t=div(time,'fields39');add(t,'seconds','Reaktionszeit (Sekunden)','number');select(t,'slow','Langsamste korrekte Antwort',options43.slow);add(t,'tolerance','Toleranz (Sekunden)','number');select(t,'timeout','Zeitüberschreitungen',options43.timeout);select(t,'reveal','Auflösung',options43.reveal);
 const reward=detail(f,'Belohnungen und Wiederbelebung'),r=div(reward,'fields39');add(r,'streak','Fehlerfreie Serie (0 = aus)','number');add(r,'streakReward','Belohnung für Serie','number');add(r,'trapReward','Belohnung bei gemeinsamer Falle (0 = aus)','number');flag(reward,'specialReward','Spezialanweisungen dürfen Leben/Punkte belohnen');flag(reward,'revive','Ausgeschiedene wiederbeleben erlauben');
 const difficulty=detail(f,'Schwierigkeit & Ablenkung'),x=div(difficulty,'fields39');add(x,'autoShorten','Zeit nach jeder Anweisung verkürzen (Sek.; 0 = aus)','number');add(x,'background','Hintergrund / Bedingungsfarbe','color');for(const [k,l] of [['autoComplex','Zufallsanweisungen zunehmend komplexer'],['shuffle','Buttonpositionen mischen'],['decoys','Ablenkungsbuttons hinzufügen'],['shuffleColors','Buttonfarben mischen'],['shuffleLabels','Beschriftungen innerhalb der Gruppe vertauschen'],['hideUnused','Nicht benötigte Buttons teilweise ausblenden'],['mislead','Irreführendes Signal anzeigen'],['mixDelivery','Mündliche und schriftliche Zufallsanweisungen mischen']])flag(difficulty,k,l);
 const show=detail(f,'Sichtbarkeit für Spieler / OBS');for(const [k,l] of [['showTimes','Reaktionszeiten'],['showActions','Fehlerhafte Aktionen'],['showOthers','Leben anderer Spieler'],['showSolution','Erwartete Aktion nach Auswertung']])flag(show,k,l);
 if(state.lab){const aa=detail(f,'Testlabor-Automatik'),g=div(aa,'fields39');add(g,'autoMin','Min. Pause (Sek.)','number');add(g,'autoMax','Max. Pause (Sek.)','number');}
 btn(f,'Speichern',async()=>{for(const [k,e] of Object.entries(fields))cfg[k]=e.type==='checkbox'?e.checked:e.type==='number'?Number(e.value):e.value;if(await call('settings',{config:cfg}))d.close();});btn(f,'Abbrechen',()=>d.close());d.showModal();
}
function commandBoard(){
 const data=commandData(),c=data.config;if(!c)return;const a=cmdDialog('Aktionsfeld bearbeiten');if(!a)return;const {d,f}=a;let b=structuredClone(c.board),list=div(f,'command43-board-edit');
 qel('p','Die ID bestimmt die Aktion. Gruppierung, Text, Farbe, Breite, Sichtbarkeit und Reihenfolge sind frei einstellbar. Ausgeblendete Buttons erscheinen bei Bedarf.',f).className='small';
 function paint(){list.replaceChildren();b.forEach((v,i)=>{const r=div(list,'lab40-card'),g=div(r,'fields39');const id=field(g,'ID',v.id),label=field(g,'Beschriftung',v.label),group=field(g,'Gruppe',v.group),color=field(g,'Farbe',v.color,'color'),size=field(g,'Breite (1–4)',v.size,'number');const hide=check(r,'Nur bei Bedarf anzeigen',v.hidden);for(const [k,e] of Object.entries({id,label,group,color,size,hidden:hide}))e.oninput=()=>v[k]=k==='hidden'?e.checked:k==='size'?+e.value:e.value;const buttons=row(r);btn(buttons,'↑',()=>{if(i>0){[b[i-1],b[i]]=[b[i],b[i-1]];paint();}});btn(buttons,'↓',()=>{if(i<b.length-1){[b[i+1],b[i]]=[b[i],b[i+1]];paint();}});btn(buttons,'Entfernen',()=>{b.splice(i,1);paint();});});}
 paint();const actions=row(f);btn(actions,'+ Button',()=>{b.push({id:'custom-'+Date.now(),label:'Neuer Button',group:'Eigene',color:'#334155',size:1});paint();});btn(actions,'A–Z hinzufügen',()=>{for(const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')if(!b.some(x=>x.id==='letter-'+l))b.push({id:'letter-'+l,label:l,group:'Buchstaben',color:'#334155',size:1,hidden:false});paint();});
 const name=field(f,'Vorlagenname','');btn(f,'Als Vorlage speichern',()=>call('saveTemplate',{name:name.value,board:b}));for(const t of data.templates||[]){const rr=row(f);qel('strong',t.name,rr);btn(rr,'Laden',()=>{b=structuredClone(t.board);paint();});btn(rr,'Löschen',async()=>{if(confirm('Vorlage löschen?')&&await call('deleteTemplate',{name:t.name}))rr.remove();});}
 btn(f,'Aktionsfeld übernehmen',async()=>{if(await call('settings',{config:{...c,board:b}}))d.close();});btn(f,'Schließen',()=>d.close());d.showModal();
}
function instructionEditor(saved={},onSaved){
 const data=commandData(),c=data.config;if(!c)return;const a=cmdDialog(saved.id?'Anweisung bearbeiten / starten':'Anweisung erstellen');if(!a)return;const {d,f}=a;
 const text=advancedField(f,'Anweisungstext (ohne Befehlsformulierung)','textarea',saved.text||'');const prefix=check(f,'Mit „'+c.prefix+'“ einleiten',saved.prefix!==false);const delivery=sel(f,'Übermittlung',[['written','Schriftlich'],['oral','Mündlich – SL liest vor']],saved.delivery||'written');
 const literal=check(f,'Erwartete Aktion exakt übernehmen (Dauerregeln nicht automatisch anwenden)',saved.literal);const neg=field(f,'Anzahl Verneinungen (ungerade = andere Aktion derselben Gruppe)',saved.negations||0,'number');
 const options=c.board.map(b=>[b.id,b.group+' · '+b.label+' ('+b.id+')']);
 const condition=check(f,'Bedingung anhand der Hintergrundfarbe',!!saved.condition),conditionColor=field(f,'Wenn Hintergrund diese Farbe hat',saved.condition||c.background,'color');
 const build=(root,start)=>{const items=[],list=div(root);function add(x={}){const rr=div(list,'lab40-card'),g=div(rr,'fields39');const key=sel(g,'Aktion',options,x.key||options[0]?.[0]),value=field(g,'Erwarteter Text (nur Freitext)',x.value||''),hold=field(g,'Mindest-Haltezeit (Sek.)',x.hold||0,'number'),repeat=field(g,'Wiederholungen',x.repeat||1,'number'),negation=sel(g,'Verneinung dieser Aktion',[['','Wie Anweisung'],['0','Normal'],['1','Nicht (andere Aktion)']],x.negations==null?'':String(+x.negations%2)),entry={rr,key,value,hold,repeat,negation};items.push(entry);const ar=row(rr);btn(ar,'↑',()=>{const i=items.indexOf(entry);if(i>0){[items[i-1],items[i]]=[items[i],items[i-1]];list.insertBefore(rr,items[i+1].rr);}});btn(ar,'↓',()=>{const i=items.indexOf(entry);if(i<items.length-1){[items[i],items[i+1]]=[items[i+1],items[i]];list.insertBefore(items[i].rr,rr);}});btn(ar,'Entfernen',()=>{items.splice(items.indexOf(entry),1);rr.remove();});}for(const x of start)add(x);btn(root,'+ Aktion hinzufügen',()=>add());return ()=>items.flatMap(x=>Array.from({length:Math.max(1,Math.min(10,+x.repeat.value||1))},()=>({key:x.key.value,value:x.value.value,hold:+x.hold.value||0,...(x.negation.value!==''?{negations:+x.negation.value}:{})})));};
 const main=detail(f,'Erwartete Aktionskette',true),getSteps=build(main,saved.steps||[]),other=detail(f,'SONST – alternative Aktionskette',true),getOther=build(other,saved.otherwise||[]);const refresh=()=>{other.hidden=conditionColor.parentElement.hidden=!condition.checked;};condition.onchange=refresh;refresh();qel('p','Ohne Befehlsformulierung: keine Aktion. Ungerade Verneinung: andere Aktion derselben Gruppe. Gerade Verneinung: genannte Aktion. Für einzelne Kettenschritte lässt sich die Verneinung abweichend einstellen.',f).className='small';
 const g=div(f,'fields39'),seconds=field(g,'Zeit je Aktion (0 = allgemeine Reaktionszeit)',saved.seconds||0,'number'),reward=field(g,'Belohnung (optional)',saved.reward||0,'number'),difficulty=field(g,'Schwierigkeit (1–10)',saved.difficulty||1,'number');
 const payload=()=>({id:saved.id,text:text.value,prefix:prefix.checked,delivery:delivery.value,literal:literal.checked,negations:+neg.value,steps:getSteps(),condition:condition.checked?conditionColor.value:'',otherwise:condition.checked?getOther():[],seconds:+seconds.value,reward:+reward.value,difficulty:+difficulty.value});
 const actions=row(f);btn(actions,delivery.value==='oral'?'Start / Zeitmessung':'Anweisung starten',async()=>{if(await call('instruction',{instruction:payload()}))d.close();},!data.active||data.ended||data.round&&data.round.phase!=='settled');
 btn(actions,'In Bibliothek speichern',async()=>{if(await call('saveInstruction',{instruction:payload()})){d.close();onSaved?.();}});btn(actions,'Abbrechen',()=>d.close());d.showModal();
}
function commandLibrary(){const data=commandData(),a=cmdDialog('Anweisungsbibliothek');if(!a)return;const {d,f}=a;const search=field(f,'Anweisungen suchen',''),list=div(f);const paint=()=>{list.replaceChildren();for(const ins of (commandData().library||[]).filter(x=>x.text.toLocaleLowerCase().includes(search.value.toLocaleLowerCase()))){const rr=div(list,'lab40-card');qel('strong',(ins.prefix?data.config.prefix+': ':'')+ins.text,rr);qel('p','Schwierigkeit '+ins.difficulty+' · '+ins.steps.length+' Aktionen · '+(ins.delivery==='oral'?'Mündlich':'Schriftlich'),rr).className='small';const br=row(rr);btn(br,'Starten',async()=>{if(await call('instruction',{instruction:ins}))d.close();},!data.active||data.ended||data.round&&data.round.phase!=='settled');btn(br,'Bearbeiten',()=>{d.close();instructionEditor(ins,commandLibrary);});btn(br,'Löschen',async()=>{if(confirm('Anweisung löschen?')&&await call('deleteInstruction',{id:ins.id}))paint();});}if(!list.children.length)qel('p','Keine passenden Anweisungen.',list);};search.oninput=paint;paint();btn(f,'+ Anweisung vorbereiten',()=>{d.close();instructionEditor({},commandLibrary);});btn(f,'Schließen',()=>d.close());d.showModal();}
function ruleEditor(saved={}){
 const data=commandData(),c=data.config,a=cmdDialog('Dauerhafte Regel einführen');if(!a)return;const {d,f}=a;
 const text=advancedField(f,'Dauerhafte Regel:','textarea',saved.text||''),kind=sel(f,'Automatische Auswirkung',[['swap','Bedeutung zweier Buttons tauschen'],['repeat','Jede Aktion mehrfach'],['reverse','Aktionsfolge umkehren'],['append','Zusätzliche Aktion anhängen'],['forbid','Button verboten'],['shift','Zahl um Wert verschieben'],['delay','Vor Aktion warten'],['invert','Befehlsformulierung umkehren'],['manual','Eigene Regel – SL hinterlegt erwartete Aktion']],saved.kind||'swap');
 const opts=c.board.map(b=>[b.id,b.label+' · '+b.id]),one=sel(f,'Button A',opts,saved.a||opts[0]?.[0]),two=sel(f,'Button B',opts,saved.b||opts[1]?.[0]),n=field(f,'Anzahl / Sekunden',saved.n??2,'number'),update=()=>{one.parentElement.hidden=!['swap','append','forbid'].includes(kind.value);two.parentElement.hidden=kind.value!=='swap';n.parentElement.hidden=!['repeat','shift','delay'].includes(kind.value);};kind.onchange=update;update();
 const payload=()=>({id:saved.id,text:text.value,kind:kind.value,a:one.value,b:two.value,n:+n.value});
 btn(f,'Regel bekanntgeben',async()=>{const rule=payload(),r=await call('rule',{rule});if(!r)return;if(r.conflict?.length){const msg='Konflikt mit:\n'+r.conflict.join('\n')+'\n\nOK = neue Regel hat Vorrang (alte werden aufgehoben). Abbrechen = alte Regeln bleiben.';if(confirm(msg)){if(await call('rule',{rule,conflict:'replace'}))d.close();}return;}d.close();},!data.active||data.ended||data.round&&data.round.phase!=='settled');btn(f,'Regel speichern',async()=>{if(await call('saveRule',{rule:payload()}))d.close();});const lib=detail(f,'Vorbereitete Dauerregeln');for(const r of data.ruleLibrary||[]){const rr=row(lib);qel('span',r.text,rr);btn(rr,'Bearbeiten / verwenden',()=>{d.close();ruleEditor(r);});btn(rr,'Löschen',async()=>{if(confirm('Vorlage löschen?')&&await call('deleteRule',{id:r.id}))rr.remove();});}btn(f,'Abbrechen',()=>d.close());d.showModal();
}
function commandStart(){const data=commandData(),a=cmdDialog('Spiel starten – Teilnehmer');if(!a)return;const {d,f}=a,inputs=state.players.filter(p=>p.online!==false).map(p=>[p.id,check(f,p.name,true)]);btn(f,'Spiel beginnen',async()=>{if(await call('start',{targets:inputs.filter(x=>x[1].checked).map(x=>x[0]),config:data.config}))d.close();});btn(f,'Abbrechen',()=>d.close());d.showModal();}
function paintCommandHost(){
 const root=$43('command43Content'),data=commandData();if(!data.config)return;const r=data.round,c=data.config;
 const sig=JSON.stringify(data);if(sig===commandSig)return;commandSig=sig;root.replaceChildren();
 const settings=row(root);btn(settings,'Spieleinstellungen',commandConfig);btn(settings,'Aktionsfeld',commandBoard);btn(settings,'Anweisungsbibliothek',commandLibrary);btn(settings,'Regeln vorbereiten',()=>ruleEditor());
 if(!data.active){qel('h3',c.name,root);qel('p','Start: '+c.lives+' Leben · '+c.seconds+' s Reaktionszeit · '+(c.mode==='lives'?'Lebenssystem':'Punkteabzug'),root);btn(root,'▶ Spiel starten',commandStart);if(dashboardInitialized)syncAllMirrors();return;}
 qel('h3',c.name+' · '+(data.ended?'Beendet':'Anweisung '+data.index),root);
 const timer=row(root);qel('strong',c.seconds.toLocaleString('de-AT')+' s Reaktionszeit',timer);for(const delta of [-5,-1,-.5,.5,1,5])btn(timer,(delta>0?'+':'')+delta,()=>call('time',{seconds:Math.max(.5,c.seconds+delta)}));qel('p','Änderungen gelten ab der nächsten Anweisung.',root).className='small';
 if(data.notice&&Date.now()<data.noticeUntil)qel('p',data.notice,root).className='command43-notice';
 const actions=row(root),running=r&&r.phase!=='settled';btn(actions,'Neue Anweisung',()=>instructionEditor(),running||data.ended);btn(actions,'Zufallsanweisung',()=>call('random'),running||data.ended);if(state.lab)btn(actions,data.auto?'⏸ Automatik stoppen':'▶ Automatik starten',()=>call('auto',{enabled:!data.auto}),data.ended);
 if(r){const status=div(root,'command43-round');qel('strong',r.text,status);qel('p','Gesamtzeit: '+(r.seconds??(r.deadline-r.started)/1000).toLocaleString('de-AT')+' s',status).className='small';const countdown=qel('p','',status);countdown.dataset.cmdDeadline=r.phase==='open'?String(r.deadline):'';countdown.textContent=r.phase==='open'?'Läuft …':r.phase==='pending'?'Zeit abgelaufen – SL entscheidet':'Ausgewertet';if(r.signal)qel('p','Ablenkung: '+r.signal,status);if(r.expected)qel('p','Erwartet: '+(commandSolution45(r.expected,data.board)),status);
  if(r.phase==='open')btn(status,'Jetzt auswerten',()=>{if(confirm('Zeit vorzeitig beenden und auswerten?'))call('settle');});
  if(r.phase==='pending'){const choices=(r.pending||[]).map(id=>[id,check(status,data.members.find(m=>m.id===id)?.name||id,true)]);btn(status,'Ausgewählte bestrafen',()=>call('settle',{ids:choices.filter(x=>x[1].checked).map(x=>x[0])}));}
 }
 const players=div(root,'lab40-grid');for(const m of data.members||[]){const p=div(players,'lab40-card'),rr=r?.rows?.find(x=>x.id===m.id);qel('strong',m.name,p);qel('p',c.mode==='lives'?(m.out?'Ausgeschieden':'♥ '+m.lives+'/'+c.maxLives):'Punktewertung',p);if(rr){const a=window.commandActionStatus44(data,m.id);qel('p','Aktion: '+a.actions,p).className='small command44-action';qel('p',a.status,p).style.color=a.failed?'#fca5a5':'';}const x=row(p);btn(x,'−1',()=>call('adjust',{id:m.id,delta:-1}),!!running||data.ended);btn(x,'+1',()=>call('adjust',{id:m.id,delta:1}),!!running||data.ended);if(data.lastResult?.penalties?.includes(m.id))p.style.borderColor='#ef4444';}
 if(data.lastResult){qel('p','Letzte Auswertung: '+data.lastResult.reason+' · '+(data.lastResult.penalties.map(id=>data.members.find(m=>m.id===id)?.name||id).join(', ')||'Keine Strafe'),root);}
 if(c.reveal==='secret')btn(root,'Geheime Auswertung freigeben',()=>call('publish'));
 const rules=detail(root,'Dauerhafte Regeln ('+(data.rules?.length||0)+')',true);for(const rule of data.rules||[]){const rr=row(rules);qel('span',rule.text,rr);btn(rr,'Aufheben',()=>call('removeRule',{id:rule.id}),running||data.ended);}btn(rules,'+ Dauerhafte Regel',()=>ruleEditor(),running||data.ended);btn(rules,'Alle aufheben',()=>{if(confirm('Alle dauerhaften Regeln aufheben?'))call('clearRules');},running||data.ended);
 if(data.ended){qel('h3','Gewinner: '+(data.winner?.map(id=>data.members.find(m=>m.id===id)?.name||id).join(', ')||'—'),root);btn(root,'Spielansicht entfernen',()=>call('clear'));btn(root,'Neu starten',commandStart);}else btn(root,'Spiel manuell beenden',()=>{if(confirm('Spiel jetzt beenden?'))call('end');});if(dashboardInitialized)syncAllMirrors();
}
function sendAction(key,type,value,id){
 const q=commandData();if(!q.round||q.round.id!==id||q.round.phase!=='open'||q.round.ownLocked||!q.eligible)return;
 rpc('command43-act',{id,key,type,value,nonce:++playerNonce}).catch(e=>{const el=$43('command43PlayerInfo');if(el)el.textContent=e.message;});
}
function paintCommandPlayer(){
 const data=commandData(),root=$43('command43Player');root.hidden=!data.active;playerView.classList.toggle('command43-active',!!data.active);if(!data.active){boardSig='';return;}
 liveCommand=data;const r=data.round;root.style.background=data.background||'#202938';
 $43('command43PlayerTitle').textContent=data.name;
 const own=data.own;$43('command43PlayerLives').textContent=!own?'Zuschauer':data.mode==='lives'?(own.out?'Ausgeschieden':'♥ '+own.lives+' Leben'):'Punktewertung';
 const notice=$43('command43PlayerNotice');notice.textContent=data.notice||'';notice.hidden=!data.notice||Date.now()>=data.noticeUntil;notice.dataset.noticeUntil=data.noticeUntil||'';
 const msg=$43('command43PlayerPrompt');msg.textContent=data.ended?'Spiel beendet':r?r.text:'Warte auf die erste Anweisung …';
 $43('command43PlayerSignal').textContent=r?.phase==='open'?r.signal||'':'';
 $43('command43PlayerClock').dataset.cmdDeadline=r?.phase==='open'?String(r.deadline):'';$43('command43PlayerClock').textContent=r?.phase==='open'?'…':r?.phase==='pending'?'Auswertung folgt':r?'Anweisung abgeschlossen':'';
 const info=$43('command43PlayerInfo');info.textContent=data.ended?'Gewinner: '+(data.winner?.map(id=>data.members.find(x=>x.id===id)?.name||state.players.find(x=>x.id===id)?.name||'Spieler').join(', ')||'—'):!data.eligible?'Du schaust zu.':r?.phase==='open'?(r.ownLocked?'Aktionen erfasst – warte auf die Auswertung.':r.ownActions?r.ownActions+' Aktion(en) erfasst.':'Bereit'):'';
 if(r?.ownOutcome&&lastFeedbackRound!==r.id){lastFeedbackRound=r.id;playSoundboard(r.ownOutcome);}
 const result=$43('command43PlayerResults');result.replaceChildren();
 if(data.settings?.showOthers&&data.mode==='lives'){const a=div(result,'cat43-buttons');for(const m of data.members||[])qel('span',m.name+' · '+(m.out?'Aus':'♥ '+m.lives),a);}
 if(r?.phase==='settled'&&data.lastResult){const res=data.lastResult;const penalized=res.penalties||[],my=penalized.includes(playerSocketId);qel('p',my?'Du verlierst '+(res.amount??1)+(data.mode==='lives'?' Leben.':' Punkte.'):penalized.length?'Bestrafung: '+penalized.map(id=>data.members.find(x=>x.id===id)?.name||state.players.find(x=>x.id===id)?.name||'Spieler').join(', '):'Keine Bestrafung.',result);if(data.settings?.showSolution&&r.expected)qel('p','Erwartet: '+(commandSolution45(r.expected,data.board)),result);for(const x of res.rows||[]){const lines=[];if(data.settings?.showTimes&&x.time!=null)lines.push(fmtTime(x.time));if(data.settings?.showActions&&x.error)lines.push(x.error);if(lines.length)qel('p',x.name+': '+lines.join(' · '),result);}}
 const enabled=!!(r&&r.phase==='open'&&data.eligible&&!data.ended&&!r.ownLocked),sig=JSON.stringify([r?.id,enabled,data.board]);if(sig===boardSig)return;boardSig=sig;const board=$43('command43PlayerBoard');board.replaceChildren();if(!data.board)return;const groups=[...new Set(data.board.map(b=>b.group))];for(const g of groups){const group=div(board,'command43-group');const grid=div(group,'command43-buttons');for(const b of data.board.filter(b=>b.group===g)){if(b.id==='text'){const box=div(grid,'command43-text');box.style.gridColumn='span '+Math.min(4,b.size||2);const input=qel('input',undefined,box);input.placeholder='Text eingeben';input.disabled=!enabled;const submit=btn(box,'Einloggen',()=>{sendAction(b.id,'text',input.value,r.id);input.value='';},!enabled);input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit.click();}};continue;}const item=btn(grid,b.label,()=>{},!enabled);item.style.background=b.color;item.style.gridColumn='span '+Math.min(4,b.size||1);item.style.touchAction='none';item.onpointerdown=e=>{if(e.button!==0||!enabled)return;e.preventDefault();item.setPointerCapture?.(e.pointerId);item.classList.add('pressed43');sendAction(b.id,'down','',r.id);};item.onpointerup=e=>{if(!item.classList.contains('pressed43'))return;item.classList.remove('pressed43');sendAction(b.id,'up','',r.id);};item.onpointercancel=()=>{item.classList.remove('pressed43');sendAction(b.id,'cancel','',r.id);};item.onclick=e=>{if(e.detail===0&&enabled&&!item.classList.contains('pressed43'))sendAction(b.id,'click','',r.id);};}}
}
setInterval(()=>{const now=Date.now();for(const e of document.querySelectorAll('[data-cmd-deadline]'))if(e.dataset.cmdDeadline)e.textContent=Math.max(0,(+e.dataset.cmdDeadline-now)/1000).toFixed(1).replace('.',',')+' s';const e=$43('command43PlayerNotice');if(e?.dataset.noticeUntil&&now>=+e.dataset.noticeUntil)e.hidden=true;},100);
socket.on('state',()=>{if(role==='host'){renderCategories();paintCommandHost();restoreAnswerSettings();}else if(role==='player')paintCommandPlayer();});socket.on('host-auth-result',r=>{if(r.ok)setTimeout(()=>{renderCategories();paintCommandHost();restoreAnswerSettings();},120);});
setInterval(()=>{if(role==='host'&&dashboardInitialized)restoreAnswerSettings();},500);
})();
