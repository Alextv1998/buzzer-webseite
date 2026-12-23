/* SHOWLEX 1.4.7 – Last Buzz, notes, rules and game library metadata */
(function(){
'use strict';
const el=(tag,text,parent)=>qel(tag,text,parent),button=(root,text,fn)=>qb(root,text,fn);
const safe=fn=>async(...args)=>{try{return await fn(...args);}catch(e){alert(e.message||e);}};
const modes146={...qModes,trust:'Vertrauensfrage',wager:'Einsatzspiel'};
window.modeName146=k=>modes146[k]||k;
const canonical=(value,choices)=>choices.find(s=>s.toLocaleLowerCase('de')===value.toLocaleLowerCase('de'))||value;
const groupChoices=()=>[...new Set(libraryGames.flatMap(g=>g.groups||[]))].sort((a,b)=>a.localeCompare(b,'de'));
const categoryChoices=()=>[...new Set(libraryGames.map(g=>g.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'));
window.canonicalGroups146=value=>{const out=[];for(const raw of String(value).split(';')){const v=canonical(raw.trim(),groupChoices());if(v&&!out.some(x=>x.toLocaleLowerCase('de')===v.toLocaleLowerCase('de')))out.push(v);}return out;};
window.canonicalCategory146=value=>canonical(String(value).trim(),categoryChoices());
window.librarySuggestions146=(f,input,kind)=>{
 if(kind==='category'){const dat=el('datalist',undefined,f);dat.id='category-'+crypto.randomUUID();for(const v of categoryChoices()){const o=el('option',undefined,dat);o.value=v;}input.setAttribute('list',dat.id);return;}
 const wrap=el('div',undefined,f);wrap.className='library146-suggest';el('small','Bestehende Gruppen hinzufügen',wrap);
 const select=el('select',undefined,wrap);const add=button(wrap,'＋ Gruppe',()=>{if(!select.value)return;const parts=input.value.split(';'),tail=parts.at(-1).trim();if(tail&&!groupChoices().some(g=>g.toLocaleLowerCase('de')===tail.toLocaleLowerCase('de'))&&select.value.toLocaleLowerCase('de').includes(tail.toLocaleLowerCase('de')))parts.pop();input.value=window.canonicalGroups146(parts.join(';')+';'+select.value).join('; ');refresh();});
 function refresh(){const selected=window.canonicalGroups146(input.value);const term=input.value.split(';').at(-1).trim().toLocaleLowerCase('de');const all=groupChoices().filter(v=>!selected.some(x=>x.toLocaleLowerCase('de')===v.toLocaleLowerCase('de')));const matching=all.filter(v=>v.toLocaleLowerCase('de').includes(term));select.replaceChildren(new Option('Bestehende Gruppe auswählen',''),...(term&&matching.length?matching:all).map(v=>new Option(v,v)));add.disabled=!all.length;}
 input.addEventListener('input',refresh);refresh();
};
window.stageEditor146=(f,mode,g)=>{
 const root=el('section',undefined,f);root.className='library146-stages';
 el('strong','Verwendete Antwortmodi · optional',root);el('small','Reihenfolge der Stufen (Beschreibung der Spielbibliothek).',root);
 const list=el('div',undefined,root),row=el('div',undefined,root);row.className='controls';
 const pick=el('select',undefined,row);for(const [v,t] of Object.entries(modes146))if(v!=='multi')pick.add(new Option(t,v));
 let stages=(g.stageModes146||[]).filter(v=>v!=='multi'&&modes146[v]);f._stageModes146=stages;
 const move=(a,b)=>{if(b<0||b>=stages.length||a===b)return;stages.splice(b,0,stages.splice(a,1)[0]);draw();};
 function draw(){list.replaceChildren();stages.forEach((v,i)=>{const r=el('div',undefined,list);r.className='library146-stage controls';r.draggable=true;r.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i));r.ondragover=e=>e.preventDefault();r.ondrop=e=>{e.preventDefault();const n=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(n)&&n>=0&&n<stages.length)move(n,i);};el('span',(i+1)+'.',r);
 const selector=el('select',undefined,r);for(const [k,t] of Object.entries(modes146))if(k!=='multi')selector.add(new Option(t,k));selector.value=v;selector.onchange=()=>{stages[i]=selector.value;};button(r,'↑',()=>move(i,i-1)).disabled=i===0;button(r,'↓',()=>move(i,i+1)).disabled=i===stages.length-1;button(r,'×',()=>{stages.splice(i,1);draw();});});}
 button(row,'＋ Stufe',()=>{if(stages.length<30){stages.push(pick.value);draw();}});const toggle=()=>root.hidden=mode.value!=='multi';mode.addEventListener('change',toggle);toggle();draw();
};

// Rules collapse is local to each player. No server action and no global setting.
const rules=$('playerRules146');
if(rules){try{rules.open=labStorage.getItem('showlex-player-rules146')!=='closed';}catch{}rules.ontoggle=()=>{if(role==='player'&&!window.isPreview145)try{labStorage.setItem('showlex-player-rules146',rules.open?'open':'closed');}catch{}};}
let ruleSig='';
function paintRules(){
 if(role!=='host')return;const root=$('rulesHost146');if(!root)return;
 const game=libraryGames.find(g=>g.id===state.activeLibraryGame146)||libraryGames.find(g=>g.name===state.currentGameName);
 const sig=JSON.stringify([profileId,state.currentGameName,state.currentGameRules,game]);if(ruleSig===sig)return;ruleSig=sig;
 root.replaceChildren();el('h3',state.currentGameName||'Kein aktives Spiel',root);
 for(const [name,text] of [['Regeltext für Spieler',state.currentGameRules],['Spielregeln (Host)',game?.rules],['Punktevergabe',game?.points]])if(text){el('strong',name,root);const p=el('p',text,root);p.className='rules146-text';}
 if(!state.currentGameRules&&!game?.rules&&!game?.points)el('p','Keine Spielregeln hinterlegt.',root);
}

// Last Buzz panel
let hostSig='',playerSig='',lastReceived=performance.now(),lastTiming=null;
function lastCall(action,data={}){return rpc('host-lastbuzz146',{action,...data});}
window.openLastBuzz146=()=>{if(role==='host'){openPanel61('lastbuzz146');paintLast(true);}};
function configDialog(){
 const x=advancedDialog('Last Buzz – Rundeneinstellungen');if(!x)return;const {d,f}=x,c=state.lastBuzzConfig146||{};
 const check=(name,value)=>{const l=el('label',undefined,f);l.className='task-toggle';const cb=el('input',undefined,l);cb.type='checkbox';cb.checked=!!value;el('span',name,l);return cb;};
 const random=check('Zufällige Rundendauer',c.random),seconds=advancedField(f,'Feste Dauer (Sekunden)','input',c.seconds??45),min=advancedField(f,'Zufall: Minimum (Sekunden)','input',c.min??35),max=advancedField(f,'Zufall: Maximum (Sekunden)','input',c.max??55);
 const repeat=deckSelect(f,'Erneutes Buzzern',[['any','Jederzeit'],['other','Erst nach Antwort eines anderen'],['cooldown','Mit Buzzersperre']],c.repeat||'other'),cooldown=advancedField(f,'Buzzersperre nach Bewertung (Sekunden)','input',c.cooldown??3);
 const active=check('Aktuell antwortenden Spieler anzeigen',c.active),leader=check('Letzte richtige Antwort / Führenden anzeigen',c.leader),history=check('Antwortverlauf anzeigen',c.history),grading=check('Richtig/Falsch im Antwortverlauf anzeigen',c.grading);
 const metric=deckSelect(f,'Wertung',metricChoices(),c.metric||'round'),points=advancedField(f,'Punkte für den Gewinner','input',c.points??1);
 for(const [e,a,b] of [[seconds,1,3600],[min,1,3600],[max,1,3600],[cooldown,0,120],[points,0,999999]]){e.type='number';e.min=a;e.max=b;e.step='1';e.required=true;}
 const show=()=>{seconds.parentElement.hidden=random.checked;min.parentElement.hidden=max.parentElement.hidden=!random.checked;cooldown.parentElement.hidden=repeat.value!=='cooldown';};random.onchange=repeat.onchange=show;show();
 const get=()=>({random:random.checked,seconds:Number(seconds.value),min:Number(min.value),max:Number(max.value),repeat:repeat.value,cooldown:Number(cooldown.value),active:active.checked,leader:leader.checked,history:history.checked,grading:grading.checked,metric:metric.value,points:Number(points.value)});
 const status=el('p','',f),save=el('button','Speichern',f);save.type='submit';button(f,'Abbrechen',()=>d.close());f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await lastCall('configure',{config:get()});d.close();}catch(e){status.textContent=e.message;}finally{save.disabled=false;}};d.showModal();
}
function renderLastHost(force=false){
 const r=state.lastBuzz146,root=$('lastBuzzHost146');if(!root)return;
 const sig=JSON.stringify([profileId,r?.phase,r?.pending,r?.history,r?.awarded,r?.config,state.lastBuzzConfig146]);if(!force&&sig===hostSig)return;hostSig=sig;root.replaceChildren();
 const c=state.lastBuzzConfig146||{};el('small','Verdeckte Zeit – ausschließlich der Host sieht den Timer.',root);
 const controls=el('div',undefined,root);controls.className='controls';
 if(!r||r.phase==='confirmed'){button(controls,'⚙ Einstellungen',configDialog);button(controls,'▶ Runde starten',safe(()=>lastCall('start')));el('p',(c.random?'Zufallsdauer '+c.min+'–'+c.max:'Feste Dauer '+(c.seconds??45))+' s · '+(c.points??1)+' Punkt(e)',root);}
 if(!r)return;
 button(controls,r.phase==='confirmed'?'Anzeige schließen':'Runde abbrechen / schließen',safe(async()=>{if(r.phase==='confirmed'||confirm('Runde ohne weitere Punktevergabe schließen?'))await lastCall('close');}));
 const time=el('strong','',root);time.id='lastBuzzTime146';time.className='timer-display';el('p',({running:'Runde läuft',overtime:'Zeit abgelaufen – letzte Antwort noch bewerten',finished:'Runde beendet – Punkte bestätigen',confirmed:'Punktevergabe bestätigt'})[r.phase]||'',root);
 const lead=r.leader;el('h3',lead?'Führend: '+lead.name:'Noch keine richtige Antwort',root);
 if(r.pending){const box=el('section',undefined,root);box.className='last146-box';el('h3',r.pending.name+' antwortet',box);const answer=el('input',undefined,box);answer.placeholder='Antwort notieren (optional)';answer.maxLength=200;const a=el('div',undefined,box);a.className='controls';button(a,'✅ Richtig',safe(()=>lastCall('grade',{grade:'right',answer:answer.value,pending:r.pending.buzzedAt,player:r.pending.id})));button(a,'❌ Falsch',safe(()=>lastCall('grade',{grade:'wrong',answer:answer.value,pending:r.pending.buzzedAt,player:r.pending.id})));}
 if(r.phase==='finished')button(root,lead?'Punkte an '+lead.name+' bestätigen':'Ohne Gewinner bestätigen',safe(()=>lastCall('confirm')));
 if(r.phase==='confirmed')el('p',lead?'Gewinner: '+lead.name:'Kein Gewinner',root);
 const history=el('div',undefined,root);for(const a of [...(r.history||[])].reverse()){const row=el('p',undefined,history);row.className='last146-line';el('strong',(a.correct?'✓ ':'✕ ')+a.name,row).style.color=a.correct?'#4ade80':'#f87171';el('span',(a.answer?' · '+a.answer:'')+' · '+((a.buzzedAt-r.started)/1000).toFixed(2)+' s',row);}
}
function sendBuzz(){if(role==='player'&&sessionReady&&!window.isPreview145&&state.lastBuzz146?.canBuzz){ensureAudio();socket.emit('buzz');}}
function renderLastPlayer(){
 const r=state.lastBuzz146,root=$('lastBuzzPlayer146');if(!root)return;playerView.classList.toggle('last146-active',!!r);root.hidden=!r;const sig=JSON.stringify(r);if(sig===playerSig)return;playerSig=sig;root.replaceChildren();if(!r)return;
 el('h3','Last Buzz',root);el('p',r.phase==='confirmed'?(r.winner?'Gewinner: '+r.winner:'Kein Gewinner'):r.phase==='finished'?'Runde beendet – Wertung folgt':r.ownPending?'Du bist dran!':r.phase==='overtime'?'Letzte Antwort wird bewertet':r.pendingName?r.pendingName+' antwortet':r.canBuzz?'Buzzer frei':'Buzzer gesperrt',root);
 const b=button(root,'BUZZ!',sendBuzz);b.className='buzzer';b.disabled=!r.canBuzz;
 if(r.leader)el('p','Letzte richtige Antwort: '+r.leader,root);
 if(r.history)for(const a of [...r.history].reverse()){const p=el('p',a.name+(a.answer?' · '+a.answer:'')+(a.correct===true?' ✓':a.correct===false?' ✕':''),root);p.className='last146-line';}
}
function paintLast(force=false){if(role==='host')renderLastHost(force);if(role==='player')renderLastPlayer();}
document.addEventListener('keydown',e=>{if(role==='player'&&state.lastBuzz146&&e.code==='Space'&&!e.repeat&&!['INPUT','TEXTAREA','SELECT','BUTTON'].includes(document.activeElement?.tagName)){e.preventDefault();e.stopImmediatePropagation();sendBuzz();}},true);
setInterval(()=>{if(role==='host'){const box=$('lastBuzzTime146');if(box&&lastTiming){const ms=lastTiming.phase==='running'?Math.max(0,lastTiming.remaining-(performance.now()-lastReceived)):0;box.textContent=(ms/1000).toFixed(1)+' s';}}},100);

// Notes: persistent host data, individual movable overlays and read-only formatting preview.
const noteWindows=new Map(),noteSaves=new Map();let noteProfile=null,noteSig='',autoGame='';
function notes(){return state.notes146||[];}
const noteKey=id=>'showlex-note-window146-'+profileId+'-'+id;
function saveGeometry(n,w){if(w.hidden)return;const r=w.getBoundingClientRect();try{labStorage.setItem(noteKey(n.id),JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height}));}catch{}}
function writeNote(id,patch){const profile=profileId,old=noteSaves.get(id)||Promise.resolve();const task=old.catch(()=>{}).then(()=>{if(role!=='host'||profileId!==profile)throw Error('Showprofil wurde gewechselt');return rpc('host-note146',{action:'save',id,note:patch});});noteSaves.set(id,task);task.finally(()=>{if(noteSaves.get(id)===task)noteSaves.delete(id);}).catch(()=>{});return task;}
function formatNote(root,text,textarea,update){
 root.replaceChildren();const lines=String(text).split('\n');lines.forEach((line,i)=>{const p=el('div',undefined,root);p.className='note146-line';const m=line.match(/^\s*[-*]?\s*\[([ xX])\]\s*(.*)$/);let content=line;if(m){const cb=el('input',undefined,p);cb.type='checkbox';cb.checked=m[1].toLowerCase()==='x';cb.onchange=()=>{const current=textarea.value.split('\n');current[i]=current[i].replace(/\[[ xX]\]/,cb.checked?'[x]':'[ ]');textarea.value=current.join('\n');update();formatNote(root,textarea.value,textarea,update);};content=m[2];}
 for(const [j,part] of content.split('**').entries())if(part)el(j%2?'strong':'span',part,p);
 });
}
function noteWindow(n,show=true){
 let w=noteWindows.get(n.id);if(w){if(show)w.hidden=false;return w;}
 w=el('section',undefined,document.body);w.className='floating-tool note146-window';w.hidden=!show;w.style.width='420px';w.style.height='420px';w.style.zIndex='2002';
 const header=el('header',undefined,w),title=el('span',n.name,header),body=el('div',undefined,w);body.className='float-body';
 const a=el('div',undefined,body);a.className='controls';const text=el('textarea',undefined,body);text.className='note146-input';text.placeholder='Notiz schreiben…';text.value=n.text;const preview=el('div',undefined,body);preview.className='note146-preview';preview.hidden=true;
 const status=el('small','',body);let timer=null,dirty=false,editing=false;const commit=()=>{clearTimeout(timer);if(!dirty)return;dirty=false;const value=text.value;status.textContent='Speichert …';writeNote(n.id,{text:value}).then(()=>status.textContent='Gespeichert').catch(e=>{dirty=true;status.textContent='Nicht gespeichert: '+e.message;});};
 const update=()=>{dirty=true;status.textContent='Änderungen …';clearTimeout(timer);timer=setTimeout(commit,450);};text.oninput=update;text.onblur=commit;
 button(header,'−',()=>{commit();saveGeometry(n,w);w.hidden=true;});
 button(a,'Bearbeiten / Vorschau',()=>{editing=!editing;preview.hidden=!editing;text.hidden=editing;if(editing)formatNote(preview,text.value,text,update);});
 button(a,'＋ Checkliste',()=>{text.value+=(text.value?'\n':'')+'- [ ] ';update();if(editing)formatNote(preview,text.value,text,update);else text.focus();});
 button(a,'Fett',()=>{const i=text.selectionStart??text.value.length,j=text.selectionEnd??i;text.value=text.value.slice(0,i)+'**'+(text.value.slice(i,j)||'Text')+'**'+text.value.slice(j);update();if(editing)formatNote(preview,text.value,text,update);});
 button(a,'⚙',()=>noteDialog(notes().find(x=>x.id===n.id)||n));
 button(a,'Speichern',commit);
 button(a,'Löschen',safe(async()=>{if(confirm('Notiz löschen?')){clearTimeout(timer);dirty=false;await rpc('host-note146',{action:'delete',id:n.id});}}));
 w._noteUpdate=v=>{title.textContent=v.name;text.style.color=preview.style.color=v.fg;text.style.background=preview.style.background=v.bg;text.style.fontSize=preview.style.fontSize=v.font+'px';if(!dirty&&!noteSaves.has(v.id)&&document.activeElement!==text&&text.value!==v.text){text.value=v.text;if(editing)formatNote(preview,text.value,text,update);}};
 w._noteCommit=commit;w._noteUpdate(n);
 try{const r=JSON.parse(labStorage.getItem(noteKey(n.id))||'null');if(r){w.style.left=Math.max(0,Math.min(innerWidth-100,r.x))+'px';w.style.top=Math.max(0,Math.min(innerHeight-50,r.y))+'px';w.style.width=Math.max(260,Math.min(innerWidth,r.w))+'px';w.style.height=Math.max(180,Math.min(innerHeight,r.h))+'px';w.style.right=w.style.bottom='auto';}}catch{}
 header.onpointerdown=e=>{if(e.target.closest('button'))return;const r=w.getBoundingClientRect(),x=e.clientX,y=e.clientY;w.style.right=w.style.bottom='auto';const move=v=>{w.style.left=Math.max(0,Math.min(innerWidth-w.offsetWidth,r.x+v.clientX-x))+'px';w.style.top=Math.max(0,Math.min(innerHeight-40,r.y+v.clientY-y))+'px';};window.addEventListener('pointermove',move);window.addEventListener('pointerup',()=>{window.removeEventListener('pointermove',move);saveGeometry(n,w);},{once:true});};
 const ro=new ResizeObserver(()=>saveGeometry(n,w));ro.observe(w);w._noteDispose=()=>{clearTimeout(timer);ro.disconnect();w.remove();};noteWindows.set(n.id,w);return w;
}
window.noteSource146=id=>{const n=notes().find(v=>v.id===id);return n?noteWindow(n,false).querySelector('.float-body'):null;};
function noteDialog(n={}){
 const x=advancedDialog(n.id?'Notiz bearbeiten':'Notiz erstellen');if(!x)return;const {d,f}=x;
 const name=advancedField(f,'Name','input',n.name||'Notiz'),fg=advancedField(f,'Textfarbe','input',n.fg||'#f7f7fb'),bg=advancedField(f,'Hintergrundfarbe','input',n.bg||'#202938'),font=advancedField(f,'Schriftgröße','input',n.font||16);fg.type=bg.type='color';font.type='number';font.min=12;font.max=36;name.required=true;
 const game=deckSelect(f,'Zuordnung',[['','Gesamte Show'],...libraryGames.map(g=>[g.id,g.name])],n.game||''),label=el('label',undefined,f),auto=el('input',undefined,label);auto.type='checkbox';auto.checked=!!n.auto;el('span','Bei Aktivierung des Spiels automatisch öffnen',label);
 const status=el('p','',f),save=el('button','Speichern',f);save.type='submit';button(f,'Abbrechen',()=>d.close());f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const patch={name:name.value,fg:fg.value,bg:bg.value,font:Number(font.value),game:game.value,auto:auto.checked};if(n.id)await writeNote(n.id,patch);else await rpc('host-note146',{action:'save',note:patch});d.close();}catch(e){status.textContent=e.message;}finally{save.disabled=false;}};d.showModal();
}
function paintNotes(){
 if(role!=='host')return;if(noteProfile!==profileId){for(const w of noteWindows.values())w._noteDispose();noteWindows.clear();noteProfile=profileId;noteSig='';autoGame='';}
 const list=notes(),root=$('notesHost146'),bubbles=$('noteBubbles146');if(!root||!bubbles)return;
 for(const [id,w] of noteWindows){const n=list.find(n=>n.id===id);if(!n){w._noteDispose();noteWindows.delete(id);}else w._noteUpdate(n);}
 const sig=JSON.stringify(list.map(n=>[n.id,n.name,n.game,n.auto,n.fg,n.bg,n.font]));if(noteSig!==sig){noteSig=sig;root.replaceChildren();bubbles.replaceChildren();button(root,'＋ Notiz erstellen',()=>noteDialog());for(const n of list){const row=el('div',undefined,root);row.className='controls';button(row,n.name,()=>noteWindow(n));button(row,'⚙',()=>noteDialog(n));const b=button(bubbles,'📝 '+n.name,()=>noteWindow(n));b.dataset.bubbleKey49='note:'+n.id;b.style.borderColor=n.fg;}window.renderBubbleOverlay49?.(true);}
 const game=state.activeLibraryGame146||'';if(game!==autoGame){autoGame=game;if(game)for(const n of list)if(n.auto&&n.game===game)noteWindow(n);}
}
socket.on('library-game-activated48',g=>{if(role==='host'&&g?.id)for(const n of notes())if(n.auto&&n.game===g.id)noteWindow(n);});
socket.on('state',()=>{lastReceived=performance.now();lastTiming=state.lastBuzz146;paintLast();if(role==='host'){paintRules();paintNotes();}else if(noteWindows.size){for(const w of noteWindows.values())w._noteDispose();noteWindows.clear();noteSig='';}});
setInterval(()=>{if(role==='host'){paintRules();paintNotes();}else if(noteWindows.size){for(const w of noteWindows.values())w._noteDispose();noteWindows.clear();noteSig='';}},1000);
window.addEventListener('beforeunload',()=>{for(const w of noteWindows.values())w._noteCommit();});
})();
