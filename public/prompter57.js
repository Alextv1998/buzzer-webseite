/* SHOWLEX 1.3.57 — server-controlled teleprompter, host-only solutions. */
(function(){
'use strict';
const TITLE='Da hab ich Prompter die Antwort vergessen!',W=1280,H=720;
const root=$('prompter57Host'),overlay=$('prompter57Player'),playerCanvas=$('prompter57Canvas'),playerMsg=$('prompter57Message');
let autoSound58=true;
const themes59=[{"id": "crime", "name": "Kriminalgeschichte"}, {"id": "adventure", "name": "Abenteuergeschichte"}, {"id": "fantasy", "name": "Fantasy & Märchen"}, {"id": "mystery", "name": "Horror & Mystery"}, {"id": "history", "name": "Historische Geschichte"}, {"id": "spy", "name": "Agentengeschichte"}, {"id": "survival", "name": "Überlebensgeschichte"}, {"id": "time", "name": "Zeitreise"}, {"id": "treasure", "name": "Schatzsuche"}, {"id": "comedy", "name": "Alltagskomödie"}, {"id": "absurd", "name": "Absurde Geschichte"}, {"id": "disaster", "name": "Katastrophengeschichte"}, {"id": "animals", "name": "Tiergeschichte"}, {"id": "news", "name": "Nachrichtensendung"}, {"id": "sport", "name": "Sportreportage"}, {"id": "show", "name": "Fernsehshow"}, {"id": "documentary", "name": "Dokumentation"}, {"id": "weather", "name": "Wetterbericht"}, {"id": "advert", "name": "Werbesendung"}, {"id": "cooking", "name": "Kochsendung"}, {"id": "politics", "name": "Politische Rede"}, {"id": "court", "name": "Gerichtsverhandlung"}, {"id": "manual", "name": "Gebrauchsanweisung"}, {"id": "museum", "name": "Museumsführung"}, {"id": "zoo", "name": "Zooführung"}, {"id": "school", "name": "Schulunterricht"}, {"id": "lecture", "name": "Universitätsvorlesung"}, {"id": "press", "name": "Pressekonferenz"}, {"id": "sales", "name": "Verkaufspräsentation"}, {"id": "awards", "name": "Preisverleihung"}, {"id": "radio", "name": "Radiomoderation"}, {"id": "auction", "name": "Auktion"}, {"id": "traffic", "name": "Verkehrsdurchsage"}, {"id": "magic", "name": "Zaubershow"}, {"id": "lab", "name": "Experiment im Labor"}, {"id": "eyewitness", "name": "Historischer Augenzeugenbericht"}, {"id": "standup", "name": "Stand-up-Comedy"}];
const defaultGen59=()=>({mode:'random',theme:'crime',enabled:themes59.map(t=>t.id),knowledge:'mixed',count:15,actualTheme:null});
let draft={title:'',text:'',speed:65,font:48,spacing:1.55,orange:true,theme:'random',difficulty:'mix',metric:'round',gen:defaultGen59()},templates=[],selectedTemplate='',selectedPlayers=new Map(),templatesProfile=null,v=null,receivedAt=0,mode='',signature='',busy=false,popup=null,popupCanvas=null;
const cfg=()=>({speed:Number(draft.speed),font:Number(draft.font),spacing:Number(draft.spacing),orange:draft.orange});
const row=p=>{const e=qel('div',undefined,p);e.className='controls p57-row';return e;};
const select=(p,label,values,current)=>{const e=advancedField(p,label,'select');for(const [id,name] of values)e.add(new Option(name,id));e.value=current;return e;};
const field=(p,label,tag,value)=>advancedField(p,label,tag,value);
const button=(p,label,fn,disabled=false)=>{const b=qb(p,label,fn);b.disabled=disabled;return b;};
const error=msg=>{const e=$('prompter57Error');if(e)e.textContent=String(msg||'');};
async function call(action,extra={}){if(busy)return null;busy=true;try{error('');const r=await rpc('host-prompter57',{action,...extra});return r;}catch(e){error(e.message);return null;}finally{busy=false;}}
async function readTemplates(force=false){if(role!=='host'||!sessionReady||!profileId||(!force&&templatesProfile===profileId))return;const profile=profileId;const r=await call('templates');if(!r||profileId!==profile||role!=='host')return;templatesProfile=profile;templates=r.templates||[];if(!v?.host)renderSetup(true);}
function loadDraft(t){const base=defaultGen59(),g=t.generator||{};draft={...draft,title:t.title||'',text:t.text||'',...(t.config||{}),gen:{...base,...g,enabled:Array.isArray(g.enabled)?g.enabled.filter(id=>themes59.some(t=>t.id===id)):base.enabled,count:Math.max(5,Math.min(30,Number(g.count)||15))}};}
const gaps59=text=>[...String(text).matchAll(/\[\[([^\[\]\n]+)\]\]/g)];
function draftGen59(){return {...draft.gen};}
function editorTools59(parent,text,count){
 const controls=row(parent),gaps=select(controls,'Wissenslücke austauschen',[],'0'),sections=select(controls,'Abschnitt neu generieren',[],'0');
 const edit=async(action,idx)=>{const index=Number(idx.value);if(!idx.value&&idx.value!=='0')return;if(!confirm(action==='replace-gap'?'Ausgewählte Wissensfrage samt Lösung ersetzen?':'Nur den ausgewählten Abschnitt neu generieren?'))return;
  const before=draft.text,r=await call(action,{text:before,generator:draftGen59(),index});
  if(r&&draft.text===before){draft.text=r.text;draft.gen={...draft.gen,...r.generator};text.value=r.text;refresh();error('Text aktualisiert.');updateMirrors();}
 };
 button(controls,'Lücke austauschen',()=>edit('replace-gap',gaps));button(controls,'Abschnitt neu generieren',()=>edit('replace-section',sections));
 const refresh=()=>{
  const gi=gaps.value,si=sections.value,ms=gaps59(draft.text);
  gaps.replaceChildren();for(const [i,m] of ms.entries())gaps.add(new Option((i+1)+'. '+m[1],String(i)));if(ms.some((m,i)=>String(i)===gi))gaps.value=gi;
  sections.replaceChildren();for(const [i,section] of draft.text.split(/\n[ \t]*\n(?:[ \t]*\n)*/).entries())sections.add(new Option((i+1)+'. '+section.replace(/\[\[.*?\]\]/g,'…').slice(0,65),String(i)));if([...sections.options].some(o=>o.value===si))sections.value=si;
  count.textContent=ms.length+' Wissenslücken · erlaubt: 5–30';
 };
 refresh();return refresh;
}
function updateMirrors(){if(dashboardInitialized)syncAllMirrors();}
function renderSetup(force=false){
 if(mode==='setup'&&!force){renderTargets();renderMetric58();return;}mode='setup';signature='';const previous=root.querySelector('.p57-scroll')?.scrollTop||0;root.replaceChildren();
 const bar=row(root);button(bar,'In Spielebibliothek aufnehmen',async()=>{if(await call('library')){await loadLibrary();error('Spiel ist in der Bibliothek verfügbar.');}});
 button(bar,'Gespeicherte Texte laden',()=>readTemplates(true));
 qel('p','Wählt eine Geschichte und die Teilnehmer aus. Jeder Kandidat bekommt denselben Text und dieselbe Darstellung; nur die aktive Person kann den Text in ihrer Spieleransicht sehen.',root).className='small';
 const choice=row(root),saved=select(choice,'Gespeicherte Geschichten',[['','– Text auswählen –'],...templates.map(t=>[t.id,t.title])],selectedTemplate);
 saved.onchange=()=>{selectedTemplate=saved.value;};button(choice,'Laden',()=>{const t=templates.find(x=>x.id===saved.value);if(!t)return;if(draft.text&&draft.text!==t.text&&!confirm('Aktuellen Entwurf durch gespeicherten Text ersetzen?'))return;loadDraft(t);selectedTemplate=t.id;renderSetup(true);});
 button(choice,'Löschen',async()=>{const t=templates.find(x=>x.id===saved.value);if(!t||!confirm('Gespeicherten Text „'+t.title+'“ löschen?'))return;const r=await call('delete-template',{template:t.id});if(r){templates=r.templates;selectedTemplate='';renderSetup(true);}});
 const gen=row(root),opt=draft.gen;
 const selection=select(gen,'Handlungsauswahl',[['random','Alle zufällig'],['direct','Gezielt auswählen'],['filtered','Aus aktivierten Typen zufällig']],opt.mode);
 const theme=select(gen,'Handlungstyp',themes59.map(t=>[t.id,t.name]),opt.theme==='random'?'crime':opt.theme);
 const knowledge=select(gen,'Wissensverteilung',[['thematic','Nur thematisch passend'],['general','Allgemeinwissen'],['mixed','Überwiegend thematisch + Allgemeinwissen']],opt.knowledge);
 const number=field(gen,'Wissenslücken (5–30)','input',opt.count);number.type='number';number.min=5;number.max=30;number.step=1;
 theme.onchange=()=>opt.theme=theme.value;knowledge.onchange=()=>opt.knowledge=knowledge.value;number.oninput=()=>opt.count=Number(number.value);
 const details=qel('details',undefined,root);details.className='p59-themes';details.open=opt.mode==='filtered';const headline=qel('summary','',details);
 const all=row(details),checklist=qel('div',undefined,details);checklist.className='p59-grid';
 const checks=[];function checkStatus(){headline.textContent=opt.enabled.length+' von '+themes59.length+' Handlungen aktiviert';}
 function enableAll(value){opt.enabled=value?themes59.map(t=>t.id):[];for(const [id,ck] of checks)ck.checked=value;checkStatus();}
 button(all,'Alle aktivieren',()=>enableAll(true));button(all,'Alle deaktivieren',()=>enableAll(false));
 for(const t of themes59){const l=qel('label',undefined,checklist);l.className='task-toggle';const c=qel('input',undefined,l);c.type='checkbox';c.checked=opt.enabled.includes(t.id);c.onchange=()=>{opt.enabled=c.checked?[...new Set([...opt.enabled,t.id])]:opt.enabled.filter(id=>id!==t.id);checkStatus();};checks.push([t.id,c]);qel('span',t.name,l);}
 function updateMode(){opt.mode=selection.value;if(opt.mode==='direct')opt.theme=theme.value;theme.parentElement.hidden=opt.mode!=='direct';details.hidden=opt.mode!=='filtered';if(opt.mode==='filtered')details.open=true;checkStatus();}
 selection.onchange=updateMode;updateMode();
 button(gen,'Neue Geschichte generieren',async()=>{if(draft.text&&!confirm('Aktuellen Entwurf durch die neue Geschichte ersetzen?'))return;const r=await call('generate',draftGen59());if(r){loadDraft(r);selectedTemplate='';renderSetup(true);}}).classList.add('primary');
 qel('small','Gemischte Schwierigkeit. Fragen werden erst beim ersten Start als gespielt gespeichert, showübergreifend.',root);
 if(opt.actualTheme)qel('small','Aktueller Text: '+(themes59.find(t=>t.id===opt.actualTheme)?.name||opt.actualTheme),root);
 const title=field(root,'Titel','input',draft.title);title.maxLength=100;title.oninput=()=>draft.title=title.value;
 qel('p','5 bis 30 Lösungen zwischen doppelte eckige Klammern schreiben, z. B. „Die Hauptstadt Österreichs ist [[Wien]].“',root).className='small';
 const text=field(root,'Text','textarea',draft.text);text.className='p57-editor';text.maxLength=22000;
 const count=qel('small','',root);const refreshEdit=editorTools59(root,text,count);text.oninput=()=>{draft.text=text.value;refreshEdit();};
 const saveRow=row(root);button(saveRow,'Als neuen Text speichern',async()=>{const r=await call('save-template',{title:draft.title,text:draft.text,config:cfg(),generator:draftGen59()});if(r){templates=r.templates;selectedTemplate=templates.at(-1)?.id||'';renderSetup(true);error('Text gespeichert.');}});
 button(saveRow,'Gespeicherten Text aktualisieren',async()=>{const t=templates.find(x=>x.id===selectedTemplate);if(!t){error('Zuerst einen gespeicherten Text auswählen.');return;}if(!confirm('„'+t.title+'“ überschreiben?'))return;const r=await call('save-template',{template:t.id,title:draft.title,text:draft.text,config:cfg(),generator:draftGen59()});if(r){templates=r.templates;renderSetup(true);error('Text aktualisiert.');}});
 button(saveRow,'Text exportieren',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({title:draft.title,text:draft.text,config:cfg(),generator:draftGen59()},null,2)],{type:'application/json'}));const a=qel('a',undefined,document.body);a.href=u;a.download='SHOWLEX-Prompter-Text.json';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);});
 const fileLabel=qel('label','Text importieren (.txt / .json)',saveRow),file=qel('input',undefined,fileLabel);file.type='file';file.accept='.txt,.json';file.onchange=async()=>{const f=file.files?.[0];if(!f)return;if(draft.text&&!confirm('Aktuellen Entwurf ersetzen?')){file.value='';return;}try{if(f.size>100000)throw Error('Datei ist zu groß.');const data=await f.text(),t=/\.json$/i.test(f.name)?JSON.parse(data):{text:data};if(typeof t.text!=='string')throw Error('Kein Teleprompter-Text.');loadDraft({title:t.title||f.name.replace(/\.[^.]+$/,''),text:t.text,config:t.config||{speed:t.speed??draft.speed,font:t.size??draft.font},generator:t.generator});selectedTemplate='';renderSetup(true);}catch(e){error(e.message);}};
 renderConfig(root,draft,(k,value)=>draft[k]=value,false);
 qel('h3','Wertung',root);qel('div',undefined,root).id='prompter58Metric';renderMetric58();
 qel('h3','Teilnehmer',root);qel('div',undefined,root).id='prompter57Targets';renderTargets();
 button(root,'Spiel vorbereiten',async()=>{const players=(state.players||[]).filter(p=>p.online!==false&&selectedPlayers.get(p.id)!==false).map(p=>p.id);if(!players.length){error('Mindestens einen verbundenen Kandidaten auswählen.');return;}await call('prepare',{title:draft.title,text:draft.text,config:cfg(),generator:draftGen59(),targets:players,metric:draft.metric});}).classList.add('primary');
 qel('p','',root).id='prompter57Error';$('prompter57Error').className='p57-error';
 const sc=root.querySelector('.p57-scroll');if(sc)sc.scrollTop=previous;updateMirrors();
}
function renderMetric58(){
 const area=$('prompter58Metric');if(!area)return;
 const choices=[['round','Rundenpunkte'],...(state.metrics||[]).map(m=>[m.id,m.name+(m.scope==='team'?' (Team)':'')])],sig=JSON.stringify(choices);
 if(area.dataset.sig===sig)return;area.dataset.sig=sig;area.replaceChildren();
 if(!choices.some(x=>x[0]===draft.metric))draft.metric='round';
 const e=select(area,'+1 Punkt pro richtiger Lücke auf',choices,draft.metric);e.onchange=()=>draft.metric=e.value;
 qel('small','Die gewählte Wertung gilt für alle Kandidaten und bleibt für dieses Spiel fest.',area);
}
function renderTargets(){
 const area=$('prompter57Targets');if(!area)return;const players=(state.players||[]).filter(p=>p.online!==false),sig=JSON.stringify(players.map(p=>[p.id,p.name,p.dummy]));if(area.dataset.sig===sig)return;area.dataset.sig=sig;area.replaceChildren();
 for(const p of players){const l=qel('label',undefined,area);l.className='task-toggle';const c=qel('input',undefined,l);c.type='checkbox';c.checked=selectedPlayers.get(p.id)!==false;selectedPlayers.set(p.id,c.checked);c.onchange=()=>selectedPlayers.set(p.id,c.checked);qel('span',p.name+(p.dummy?' (Dummy)':''),l);}
 if(!players.length)qel('p','Keine verbundenen Kandidaten.',area);
}
function renderConfig(parent,c,onValue,locked){
 const wrap=qel('div',undefined,parent);wrap.className='p57-settings';
 for(const [k,label,min,max,step] of [['speed','Tempo (px/s)',30,180,5],['font','Schriftgröße',34,70,2],['spacing','Zeilenabstand',1.15,2.2,.05]]){
  const e=field(wrap,label,'input',c[k]);e.type='number';e.min=min;e.max=max;e.step=step;e.disabled=locked;e.onchange=()=>{const n=Number(e.value);if(Number.isFinite(n)&&n>=min&&n<=max)onValue(k,n);else e.value=c[k];};
 }
 const l=qel('label',undefined,wrap);l.className='task-toggle';const ck=qel('input',undefined,l);ck.type='checkbox';ck.checked=c.orange!==false;ck.disabled=locked;ck.onchange=()=>onValue('orange',ck.checked);qel('span','Lücken orange',l);
}
function elapsed(){return Math.min(v?.duration||0,(v?.elapsed||0)+(v?.phase==='running'?Math.max(0,performance.now()-receivedAt):0));}
function stateLabel(phase){return {ready:'Bereit',running:'Läuft',paused:'Pausiert',finished:'Beendet'}[phase]||'Wartet';}
function clock(ms){const n=Math.max(0,Math.floor(ms/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function canvas(parent,attr){const c=qel('canvas',undefined,parent);c.width=W;c.height=H;c.dataset[attr]='';c.className='p57-canvas';return c;}
function activeCall(action,extra={}){return call(action,{id:v?.id,...extra});}
function sound58(grade){ensureAudio();playSoundboard(grade==='right'?'correct':'wrong');}
async function grade58(member,i,grade){
 const value=member.grades[i]===grade?null:grade;ensureAudio();
 await activeCall('grade',{target:member.id,index:i,value,hostSound1426:autoSound58});
}
function openPopup(){
 if(popup&&!popup.closed){popup.focus();return;}
 popup=window.open('','ShowlexPrompter57','popup,width=1120,height=650');if(!popup){error('Popup blockiert. Bitte Popups zulassen.');return;}
 const d=popup.document;d.title='SHOWLEX – Teleprompter';d.documentElement.lang='de';d.body.replaceChildren();d.body.style.cssText='margin:0;background:#131c2c;width:100vw;height:100vh;display:grid;place-items:center;overflow:hidden';popupCanvas=d.createElement('canvas');popupCanvas.width=W;popupCanvas.height=H;popupCanvas.style.cssText='width:min(100vw,177.7778vh);height:min(56.25vw,100vh);display:block';d.body.append(popupCanvas);drawCanvas(popupCanvas,v,elapsed());popup.focus();
}
function renderGame(){
 const nextSig=JSON.stringify({...v,elapsed:0});if(mode==='active'&&signature===nextSig)return;const scroll=root.closest('.panel-body46'),pos=scroll?.scrollTop||0;mode='active';signature=nextSig;root.replaceChildren();
 qel('h3',v.title,root);const member=v.members.find(m=>m.id===v.active),summary=qel('div',undefined,root);summary.className='p57-summary';
 qel('strong',member.name,summary);qel('span',stateLabel(v.phase),summary).className='p57-pill';
 canvas(root,'prompterPreview57');const progress=qel('progress',undefined,root);progress.max=v.duration;progress.dataset.prompterProgress57='';
 const time=qel('small','',root);time.dataset.prompterTime57='';
 const controls=row(root);button(controls,v.phase==='paused'?'▶ Fortsetzen':'▶ Starten',()=>activeCall('start'),!['ready','paused'].includes(v.phase)||!member.online);
 button(controls,'Ⅱ Pause',()=>activeCall('pause'),v.phase!=='running');
 button(controls,'↺ Scroll zurücksetzen',()=>{if(confirm('Scrollposition dieses Kandidaten auf den Anfang setzen? Die Bewertung bleibt erhalten.'))activeCall('reset');},v.phase==='ready');
 button(controls,'Durchgang beenden',()=>{if(confirm('Diesen Durchgang beenden?'))activeCall('finish');},v.phase==='finished');
 button(controls,'Kandidatenfenster',openPopup);
 renderConfig(root,v.config,(k,value)=>activeCall('settings',{config:{...v.config,[k]:value}}),v.locked);
 if(v.locked)qel('small','Tempo, Schrift und Zeilenabstand sind für alle Durchgänge gesperrt.',root);
 qel('p','Nur das Kandidatenfenster bzw. die Spieleransicht des aktiven Kandidaten teilen. Andere Kandidaten dürfen währenddessen weder zusehen noch zuhören.',root).className='small';
 qel('h3','Kandidaten',root);
 for(const m of v.members){const line=row(root);line.classList.add('p57-member');qel('strong',m.name+(m.online?'':' (offline)'),line);qel('span',m.score+' / '+v.answers.length+' · '+stateLabel(m.phase)+(v.scoreMode==='immediate'?' · '+m.awarded+' verbucht':m.awarded===null?' · nicht übertragen':' · '+m.awarded+' übertragen'),line);button(line,m.id===v.active?'Aktiv':'Auswählen',()=>activeCall('select',{target:m.id}),m.id===v.active||v.phase==='running');}
 const head=row(root);qel('h3','Auswertung – '+member.name,head);qel('strong',member.score+' / '+v.answers.length+' Punkte',head);
 qel('small',member.grades.filter(g=>g!==null).length+' / '+v.answers.length+' bewertet · '+v.metricName,root);
 const feedback=row(root);button(feedback,'🔊 Richtig-Sound',()=>sound58('right'));button(feedback,'🔊 Falsch-Sound',()=>sound58('wrong'));
 const soundLabel=qel('label',undefined,feedback);soundLabel.className='task-toggle';const soundCheck=qel('input',undefined,soundLabel);soundCheck.type='checkbox';soundCheck.checked=autoSound58;soundCheck.onchange=()=>autoSound58=soundCheck.checked;qel('span','Sounds automatisch',soundLabel);
 qel('small','Bei Bewertung hört der betroffene Kandidat den Sound; der Schalter steuert den Host-Sound. Die Sound-Tasten sind nur für den Host und ändern keine Punkte.',root);
 const answers=qel('div',undefined,root);answers.className='p57-grade';
 v.answers.forEach((a,i)=>{const line=qel('div',undefined,answers);line.className='p57-answer';const label=qel('div',undefined,line);qel('strong',(i+1)+'. '+a.value,label);if(a.context)qel('small','… '+a.context+' …',label);
 const tools=row(line);for(const [grade,text,title] of [['right','✓','Richtig (+1 Punkt)'],['wrong','✕','Falsch (0 Punkte)'],['skip','–','Übersprungen (0 Punkte)']]){const btn=button(tools,text,()=>grade58(member,i,grade));btn.title=title;btn.setAttribute('aria-label',title);btn.dataset.grade=grade;btn.setAttribute('aria-pressed',String(member.grades[i]===grade));}});
 const points=row(root);
 if(v.scoreMode!=='immediate')button(points,member.awarded===null?'Punkte übernehmen':'Punkte aktualisieren',()=>activeCall('award',{target:member.id}),member.phase!=='finished'||member.grades.some(x=>x===null)||!member.present||member.awarded===member.score);
 button(points,'Bewertung zurücksetzen',()=>{if(confirm(v.scoreMode==='immediate'?'Bewertung zurücksetzen und bereits dafür verbuchte Punkte abziehen?':'Bewertung dieses Kandidaten zurücksetzen? Bereits übertragene Punkte werden erst mit „Punkte aktualisieren“ angepasst.'))activeCall('clear-grades');},v.phase==='running');
 qel('p',v.scoreMode==='immediate'?'Jede richtige Lücke gibt sofort +1 auf '+v.metricName+'. Korrekturen passen den Punktestand direkt an.':'Älterer Spielstand: Je richtige Lücke +1 Rundenpunkt; Punkte manuell übernehmen oder aktualisieren.',root).className='small';
 button(root,'Teleprompter-Spiel schließen',()=>{const unsynced=v.members.some(m=>m.awarded!==m.score||m.grades.some(x=>x===null));if(confirm(unsynced?'Nicht alle Wertungen sind abgeschlossen oder übertragen. Spiel trotzdem schließen? Bereits verbuchte Punkte bleiben erhalten.':'Teleprompter-Spiel schließen? Bereits verbuchte Punkte bleiben erhalten.'))activeCall('close',{confirm:unsynced});},v.phase==='running');
 qel('p','',root).id='prompter57Error';$('prompter57Error').className='p57-error';
 if(scroll)scroll.scrollTop=pos;updateMirrors();
}
function drawCanvas(c,data,ms){
 if(!c||!c.isConnected)return;const ctx=c.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#131c2c';ctx.fillRect(0,0,W,H);ctx.textBaseline='top';ctx.textAlign='left';
 if(!data||data.waiting||data.phase==='ready'||data.phase==='finished'||!data.lines){ctx.fillStyle='#f5f7fb';ctx.font='36px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(!data?'Teleprompter':data.waiting?'Warte auf deinen Durchgang …':data.phase==='finished'?'Durchgang beendet':'Bereit',W/2,H/2);return;}
 const cfg=data.config,offset=H-ms/1000*cfg.speed,lh=Math.round(cfg.font*cfg.spacing);ctx.font=cfg.font+'px system-ui, sans-serif';
 for(const line of data.lines){const y=line.y+offset;if(y<-lh||y>H)continue;const width=ctx.measureText(line.text).width,scale=Math.min(1,1080/Math.max(1,width));ctx.save();ctx.translate(100,y);ctx.scale(scale,1);let x=0;
 for(const part of line.text.split(/(__________)/g)){ctx.fillStyle=part==='__________'&&cfg.orange?'#f97316':'#f5f7fb';ctx.fillText(part,x,0);x+=ctx.measureText(part).width;}ctx.restore();}
}
function frame(){
 if(role==='host'&&v?.host){const ms=elapsed();for(const c of document.querySelectorAll('canvas[data-prompter-preview57]'))if(c.getClientRects().length)drawCanvas(c,v,ms);if(popup&&!popup.closed&&popupCanvas)drawCanvas(popupCanvas,v,ms);for(const e of document.querySelectorAll('[data-prompter-progress57]'))e.value=ms;for(const e of document.querySelectorAll('[data-prompter-time57]'))e.textContent=clock(ms)+' / '+clock(v.duration);}
 if(role==='player'&&v?.own&&!overlay.hidden&&!playerCanvas.hidden)drawCanvas(playerCanvas,v,elapsed());
 requestAnimationFrame(frame);
}
function sync(){
 const incoming=state?.prompter57??null,old=v;
 if(role==='host'){
  v=incoming?.host?incoming:null;receivedAt=performance.now();if(v){renderGame();}else{if(old?.host){draft={...draft,title:old.title,text:old.text,...old.config,...(old.generator?{gen:old.generator}:{})};}if(popup&&!popup.closed){popup.close();popup=null;popupCanvas=null;}renderSetup();}
 }else if(role==='player'){
  v=incoming&&!incoming.host?incoming:null;receivedAt=performance.now();overlay.hidden=!v;playerCanvas.hidden=!v?.own;
  playerMsg.hidden=!!v?.own;playerMsg.textContent=v?.waiting?'Warte auf deinen Durchgang …':'';
 }else{v=null;overlay.hidden=true;}
}
window.prompterOpen57=()=>{if(role!=='host')return;window.openShowlexPanel46?.('prompter57');sync();readTemplates();};
$('prompter57Open').onclick=window.prompterOpen57;
socket.on('library-game-activated48',g=>{if(role==='host'&&g.answerMode==='prompter')window.prompterOpen57();});
socket.on('state',sync);
socket.on('disconnect',()=>{if(role==='player'&&v?.own&&v.phase==='running'){v={...v,phase:'paused',elapsed:elapsed()};receivedAt=performance.now();}if(role==='host'&&v?.host&&v.phase==='running'){v={...v,phase:'paused',elapsed:elapsed()};receivedAt=performance.now();renderGame();}});
window.addEventListener('beforeunload',()=>{try{if(popup&&!popup.closed)popup.close();}catch{}});
requestAnimationFrame(frame);
})();
