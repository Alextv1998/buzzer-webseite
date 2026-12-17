(function(){
let latestNeutral=null,latestWager=null,hostSig='',playerSig='',lastWagerId='',draftBet={};
const rootId=id=>document.getElementById(id);
const call=(event,p)=>qcall(event,p);
const action=(a,p={})=>call('host-wager39',{action:a,...p});
const field=(root,label,value,type='text')=>{const e=advancedField(root,label,'input',value);e.type=type;if(type==='number')e.step='any';return e;};
const check=(root,label,value)=>{const l=qel('label',undefined,root);l.className='task-toggle';const e=qel('input',undefined,l);e.type='checkbox';e.checked=!!value;qel('span',label,l);return e;};
const select=(root,label,opts,value)=>deckSelect(root,label,opts,value);
const titles={game:'Aktuelles Spiel',ranking:'Rangliste',tribune:'Spielertribüne',pause:'Pause'};
const row=root=>{const r=qel('div',undefined,root);r.className='controls';return r;};
const grid=root=>{const r=qel('div',undefined,root);r.className='fields39';return r;};
function currency(){
 const root=rootId('currency39Content'),all=state.currencySettings||{};root.replaceChildren();const h=qel('div',undefined,root);h.className='settings39-row';['Währung','Eigene','Fremde','OBS'].forEach(t=>qel('strong',t,h));
 for(const [id,name] of metricChoices()){const v=all[id];if(!v)continue;const r=qel('div',undefined,root);r.className='settings39-row';qel('strong',name,r);for(const k of ['own','foreign','obs']){const b=qb(r,v[k]?'Ein':'Aus',()=>call('host-currency39',{id,...v,[k]:!v[k]}));b.className=v[k]?'lock-off':'lock-on';b.setAttribute('aria-pressed',String(v[k]));}}
 qel('p','Der SL sieht immer sämtliche Wertungen.',root).className='small';qb(root,'🏆 Platzierung belohnen',rankDialog);
}
function rankDialog(){
 const a=advancedDialog('Platzierung belohnen');if(!a)return;const {d,f}=a,g=grid(f),source=select(g,'Rangliste aus',metricChoices(),'round'),dest=select(g,'Belohnungswertung',metricChoices(),(state.metrics||[]).find(m=>m.name.toLowerCase().includes('krone'))?.id||'round'),rank=field(g,'Platz',1,'number'),value=field(g,'Belohnung',1,'number'),tie=select(g,'Bei Gleichstand',[['all','Alle auf diesem Platz'],['skip','Niemand'],['single','Stechen erforderlich']],'all');
 qb(f,'Belohnung jetzt vergeben',async()=>{if(await call('host-rank-reward39',{metric:source.value,other:dest.value,rank:+rank.value,value:+value.value,tie:tie.value}))d.close();});qb(f,'Schließen',()=>d.close());d.showModal();
}
function neutralDialog(audience){
 const a=advancedDialog(audience==='obs'?'Neutrale Ansicht – OBS':'Neutrale Ansicht – Spieler');if(!a)return;
 const {d,f}=a,c=state.neutralSettings[audience];const g=grid(f),mode=select(g,'Darstellung',[['single','Einzelansicht'],['rotate','Automatischer Wechsel'],['combine','Kombination']],c.mode),seconds=field(g,'Wechselintervall (Sek.)',c.seconds,'number');
 const sequence=qel('div',undefined,f);sequence.className='panel39-stack';qel('strong','Ansichten (Reihenfolge)',sequence);let order=[...c.views];const list=qel('div',undefined,sequence);
 const paint=()=>{list.replaceChildren();for(const t of order){const r=row(list);qel('strong',titles[t],r);qb(r,'↑',()=>{const i=order.indexOf(t);if(i>0){[order[i-1],order[i]]=[order[i],order[i-1]];paint();}});qb(r,'↓',()=>{const i=order.indexOf(t);if(i<order.length-1){[order[i+1],order[i]]=[order[i],order[i+1]];paint();}});qb(r,'×',()=>{order=order.filter(v=>v!==t);paint();});}for(const [v,t] of Object.entries(titles))if(!order.includes(v))qb(list,'+ '+t,()=>{order.push(v);paint();});};paint();
 const style=grid(f),title=field(style,'Pausentext',c.title),background=select(style,'Hintergrund',[['transparent','Transparent'],['solid','Einfarbig'],['studio','Studio-Verlauf']],c.background),color=field(style,'Hintergrundfarbe',c.color,'color'),accent=field(style,'Akzent',c.accent,'color'),text=field(style,'Textfarbe',c.text,'color'),font=select(style,'Schrift',[['system-ui','Standard'],['Arial','Arial'],['Georgia','Georgia'],['monospace','Monospace']],c.font);
 const preview=qel('div',undefined,f);preview.className='neutral39';const cfg=()=>({views:order.length?order:['game'],mode:mode.value,seconds:+seconds.value,title:title.value,background:background.value,color:color.value,accent:accent.value,text:text.value,font:font.value});
 qb(f,'Vorschau',()=>renderNeutral39(preview,{active:true,config:cfg(),epoch:Date.now()},state,true));qb(f,'Speichern',async()=>{if(await call('host-neutral39',{action:'save',audience,config:cfg()}))d.close();});qb(f,'Schließen',()=>d.close());d.showModal();
}
function neutral(){
 const r=rootId('neutral39Content'),n=state.neutralSettings;r.replaceChildren();if(!n)return;
 for(const [audience,label] of [['player','Spieler'],['obs','OBS']]){const rr=row(r);qel('strong',label+': '+n[audience].views.map(v=>titles[v]).join(' · '),rr);qb(rr,'Bearbeiten',()=>neutralDialog(audience));}
 const buttons=row(r);qb(buttons,'Neutral anzeigen',()=>call('host-neutral39',{action:'show',value:true}));qb(buttons,'Aufgabenansicht',()=>call('host-neutral39',{action:'show',value:false}));qb(buttons,'Automatisch',()=>call('host-neutral39',{action:'show',value:null}));
 qb(r,'Als Vorlage speichern',()=>{const name=prompt('Vorlagenname');if(name?.trim())call('host-neutral39',{action:'template',name});});
 for(const t of n.templates){const rr=row(r);qel('strong',t.name,rr);qb(rr,'Laden',()=>call('host-neutral39',{action:'load',name:t.name}));qb(rr,'Löschen',()=>{if(confirm('Vorlage löschen?'))call('host-neutral39',{action:'template',name:t.name,remove:true});});}
}
function startWager(){
 const a=advancedDialog('Einsatzspiel einrichten');if(!a)return;const {d,f}=a,g=grid(f),type=select(g,'Spielmodus',[['allnone','Alles oder Nichts oder ein bisschen'],['trust','Vertrauensfrage']],'allnone'),metric=select(g,'Währung',metricChoices().filter(([id])=>id==='round'||state.metrics.find(m=>m.id===id)?.scope==='player'),state.metrics?.find(m=>m.name.toLowerCase().includes('gesamt'))?.id||'round'),count=field(g,'Anzahl Fragen',4,'number'),bonus=field(g,'Zusatzguthaben',10,'number');
 const trust=grid(f),mode=select(trust,'Einsatzart',[['fixed','Fester Einsatz'],['free','Freier Einsatz'],['none','Ohne Einsatz'],['distribution','Einsätze verteilen'],['confidence','Tipp mit Sicherheit (%)']],'free'),timing=select(trust,'Tipps abgeben',[['before','Vor Kategorie und Frage'],['category','Nach Kategorie'],['question','Nach Frage']],'question'),fixed=field(trust,'Fester Einsatz',1,'number'),actorReward=field(trust,'Belohnung für richtige Antwort',0,'number'),noPoints=field(trust,'Belohnung ohne Einsatz (Sicherheit: anteilig)',1,'number');
 const payout=grid(f),factor=field(payout,'Auszahlung = richtiger Einsatz × Faktor',1,'number'),full=check(payout,'Gesamtes Guthaben einsetzen',false),pub=check(payout,'Fremde Einsätze / Ergebnisse bei Auflösung',false),obs=check(payout,'In OBS anzeigen',true);
 const chosen=chosenTargets(f);const show=()=>{trust.hidden=type.value!=='trust';trust.style.display=trust.hidden?'none':'';full.parentElement.hidden=type.value!=='trust';};type.onchange=show;show();
 qb(f,'Spiel starten',async()=>{if(await action('start',{type:type.value,metric:metric.value,questionCount:+count.value,bonus:+bonus.value,mode:mode.value,timing:timing.value,fixed:+fixed.value,actorReward:+actorReward.value,noPoints:+noPoints.value,factor:+factor.value,full:full.checked,public:pub.checked,showOBS:obs.checked,ids:chosen()}))d.close();});qb(f,'Schließen',()=>d.close());d.showModal();
}
function questionWager(w){
 const a=advancedDialog('Neue Einsatzfrage');if(!a)return;const {d,f}=a,category=field(f,'Kategorie (optional)',''),question=advancedField(f,'Frage','textarea','');question.required=true;
 let actor=null,opts=[];if(w.type==='trust')actor=select(f,'Wer beantwortet die Frage?',w.members.map(p=>[p.id,p.name]));
 else{const entries=qel('div',undefined,f);entries.className='panel39-stack';const add=()=>{const r=row(entries),i=field(r,'Antwortmöglichkeit',''),correct=check(r,'Richtig',false);opts.push({i,correct});qb(r,'×',()=>{if(opts.length>2){opts=opts.filter(x=>x.i!==i);r.remove();}});};for(let i=0;i<4;i++)add();qb(f,'+ Antwort',()=>{if(opts.length<12)add();});}
 qb(f,'Frage freigeben',async()=>{const filled=opts.filter(x=>x.i.value.trim());if(await action('question',{question:question.value,category:category.value,actor:actor?.value,options:filled.map(x=>x.i.value),correct:filled.flatMap((x,i)=>x.correct.checked?[i]:[])}))d.close();});qb(f,'Schließen',()=>d.close());d.showModal();
}
function wagerHost(){
 const root=rootId('wager39Content'),w=latestWager;root.replaceChildren();if(!w){qb(root,'+ Einsatzspiel starten',startWager);return;}
 qel('strong',(w.type==='trust'?'Vertrauensfrage':'Alles oder Nichts oder ein bisschen')+' · '+w.metricName,root);qel('p','Frage '+w.number+' / '+w.questionCount+(w.finished?' · Spiel beendet':''),root);
 const r=w.round,buttons=row(root);if(!w.finished&&(!r||r.phase==='settled')&&w.number<w.questionCount)qb(buttons,'+ Nächste Frage',()=>questionWager(w));if(!r||r.phase==='settled'){if(!w.finished)qb(buttons,'Spiel beenden',()=>action('finish'));qb(buttons,'Anzeige entfernen',()=>action('clear'));}
 if(r){qel('h3',r.question,root);qel('p',({bet:'Einsätze offen',answer:'Antwortphase',review:'Bereit zum Werten',settled:'Gewertet'})[r.phase]+' · '+r.submitted+' eingeloggt',root);
  if(r.actorName)qel('p','Antwortet: '+r.actorName+(r.answer?' · '+r.answer:''),root);
  r.options.forEach((v,i)=>qel('p',(r.correct?.includes(i)?'✓ ':'')+v,root));
  if(r.phase==='bet')qb(buttons,'Einsätze schließen',()=>action('close'));if(r.phase==='answer'||r.phase==='review'&&w.type==='trust'){qb(buttons,'Antwort richtig',()=>action('verdict',{correct:true}));qb(buttons,'Antwort falsch',()=>action('verdict',{correct:false}));}
  if(r.phase==='review')qb(buttons,'Werten',()=>action('settle'));if(r.phase==='settled')qb(buttons,'Wertung rückgängig',()=>action('undo'));else qb(buttons,'Frage abbrechen',()=>{if(confirm('Frage ohne Wertung abbrechen?'))action('cancel');});
 }
 for(const p of [...w.members].sort((a,b)=>b.balance-a.balance)){const b=r?.bets?.[p.id],v=r?.results?.[p.id],rr=row(root);qel('strong',p.name+' · '+p.balance,rr);if(b)qel('span',b.alloc?b.alloc.join(' / '):(r.options[b.pick]||'Tipp')+(b.confidence?' · '+b.confidence+'%':''),rr);if(v){const x=qel('strong',(v.delta>0?'+':'')+v.delta,rr);x.style.color=v.delta>0?'#4ade80':v.delta<0?'#f87171':'';}}
}
function wagerPlayer(){
 const root=rootId('wagerPlayer39'),w=latestWager,r=w?.round;if(!r){root.hidden=true;playerSig='';return;}root.hidden=false;
 const sig=JSON.stringify([w.id,r.id,r.phase,r.own,r.answer,r.ownResult,w.ownBalance,r.question,r.correct,w.eligible]);if(playerSig===sig)return;playerSig=sig;
 if(lastWagerId!==r.id){draftBet={};lastWagerId=r.id;}
 root.replaceChildren();qel('h2',w.type==='trust'?'Vertrauensfrage':'Alles oder Nichts oder ein bisschen',root);qel('p','Frage '+w.number+' / '+w.questionCount,root);if(r.category)qel('p',r.category,root);if(r.question)qel('h3',r.question,root);if(r.actorName)qel('p','Antwortet: '+r.actorName,root);
 if(!w.eligible){qel('p','Du nimmst an diesem Einsatzspiel nicht teil.',root);return;}
 if(r.phase==='settled'){r.options.forEach((v,i)=>qel('p',(r.correct?.includes(i)?'✓ ':'')+v,root));if(r.ownResult){qel('h3','Guthaben: '+r.ownResult.after+' '+w.metricName,root);qel('p','Änderung: '+(r.ownResult.delta>0?'+':'')+r.ownResult.delta,root).style.color=r.ownResult.delta<0?'#f87171':'#4ade80';}if(r.results&&r.bets)for(const p of w.members){const result=r.results[p.id],b=r.bets[p.id];if(result&&p.id!==playerSocketId&&p.balance!=null)qel('p',p.name+': '+(b?.alloc?b.alloc.join(' / '):r.options[b?.pick]||'')+' · '+result.delta,root);}return;}
 qel('strong','Verfügbar: '+w.ownBalance+' '+w.metricName,root);
 if(r.actor===playerSocketId){if(r.phase==='answer'){const answer=advancedField(root,'Deine Antwort','textarea',draftBet.answer||'');answer.oninput=()=>draftBet.answer=answer.value;qb(root,'Antwort einloggen',async()=>{if(await call('wager-submit39',{id:r.id,answer:answer.value}))alert('Antwort eingeloggt');});}else qel('p','Warte, bis die Tipps geschlossen sind.',root);return;}
 if(r.phase!=='bet'){qel('p','Dein Einsatz ist geschlossen. Warte auf die Auflösung.',root);return;}
 if(r.own)qel('p','Einsatz eingeloggt – bis zum Schließen änderbar.',root);
 if(w.mode==='distribution'){const area=qel('div',undefined,root);area.className='wager39-options';const fields=r.options.map((v,i)=>{const e=field(area,v,draftBet.alloc?.[i]??r.own?.alloc?.[i]??0,'number');e.min=0;e.step='.01';return e;});const total=qel('p','',root);const update=()=>{const alloc=fields.map(e=>+e.value);draftBet.alloc=alloc;total.textContent='Verteilt: '+Math.round(alloc.reduce((n,x)=>n+x,0)*100)/100+' / '+w.ownBalance;};fields.forEach(e=>e.oninput=update);update();qb(root,'Einsatz einloggen',()=>call('wager-submit39',{id:r.id,alloc:fields.map(e=>+e.value)}));}
 else{const pick=select(root,'Dein Tipp',r.options.map((v,i)=>[String(i),v]),String(draftBet.pick??r.own?.pick??r.own?.alloc?.findIndex(n=>n>0)??0));pick.onchange=()=>draftBet.pick=+pick.value;let amount,confidence;if(w.mode==='free'){amount=field(root,'Einsatz',draftBet.amount??1,'number');amount.oninput=()=>draftBet.amount=+amount.value;}if(w.mode==='confidence'){confidence=field(root,'Wie sicher bist du (%)?',draftBet.confidence??r.own?.confidence??70,'number');confidence.min=50;confidence.max=100;confidence.oninput=()=>draftBet.confidence=+confidence.value;}qb(root,'Tipp einloggen',()=>call('wager-submit39',{id:r.id,pick:+pick.value,amount:amount?+amount.value:undefined,confidence:confidence?+confidence.value:undefined}));}
}
function lab(){
 const root=rootId('testlab39Content');root.replaceChildren();if(!state.lab){qel('p','Separate Test-Show mit kopierten Einstellungen, ohne echte Spieler oder Spielstände.',root);qb(root,'Testumgebung starten / öffnen',async()=>{const win=window.open('about:blank','showlex-testlab');const r=await call('host-testlab-open',{});if(r?.url){if(win)win.location.href=r.url;else{const link=qel('a','Testumgebung öffnen',root);link.href=r.url;link.target='_blank';}}else win?.close();});qb(root,'Testumgebung beenden',()=>{if(confirm('Testumgebung und Testdaten löschen?'))call('host-testlab-stop',{});});return;}
 const bots=state.bots||[];qel('strong',bots.length+' / 6 virtuelle Spieler',root);const controls=row(root);qb(controls,'+ 1 Spieler',()=>call('host-testlab-bots',{action:'add',count:1})).disabled=bots.length>=6;qb(controls,'Auf 6 auffüllen',()=>call('host-testlab-bots',{action:'add',count:6})).disabled=bots.length>=6;qb(controls,'Alle entfernen',()=>call('host-testlab-bots',{action:'removeAll'}));
 for(const b of bots){const p=state.players.find(p=>p.id===b.id);if(!p)continue;const box=qel('div',undefined,root);box.className='neutral-person';qel('strong',p.name+(p.online?'':' · offline'),box);const r=row(box);qb(r,b.auto?'Automatisch: Ein':'Automatisch: Aus',()=>call('host-testlab-bots',{action:'config',id:b.id,auto:!b.auto,accuracy:b.accuracy}));qb(r,'Buzzern',()=>call('host-testlab-bots',{action:'buzz',id:b.id}));qb(r,'Antworten',()=>call('host-testlab-bots',{action:'answer',id:b.id}));qb(r,p.online?'Trennen':'Verbinden',()=>call('host-testlab-bots',{action:'offline',id:b.id,offline:p.online}));qb(r,'Trefferquote '+Math.round(b.accuracy*100)+'%',()=>{const v=prompt('Simulierte Trefferquote (0–100)',String(Math.round(b.accuracy*100)));if(v!==null&&v.trim()&&Number.isFinite(+v)&&+v>=0&&+v<=100)call('host-testlab-bots',{action:'config',id:b.id,auto:b.auto,accuracy:+v/100});});qb(r,'Entfernen',()=>call('host-testlab-bots',{action:'remove',id:b.id}));}
}
function update(force=false){
 if(role==='host'){
  const sig=JSON.stringify([state.currencySettings,(state.metrics||[]).map(m=>[m.id,m.name]),state.neutralSettings,state.lab,state.bots?.map(({next,...b})=>[b,state.players.find(p=>p.id===b.id)?.online]),latestWager]);
  if(force||sig!==hostSig){hostSig=sig;currency();neutral();wagerHost();lab();syncAllMirrors();}
 }else if(role==='player'){renderNeutral39(rootId('neutralPlayer39'),latestWager?.round?null:latestNeutral,state);wagerPlayer();playerView.classList.toggle('stage39-active',!!latestWager?.round||!!latestNeutral?.active);}
}
socket.on('state',s=>{latestNeutral=s.neutral;latestWager=s.wager;update();});socket.on('neutral39',n=>{latestNeutral=n;update();});socket.on('wager39',w=>{latestWager=w;update();});
socket.on('host-auth-result',r=>{if(r.ok)setTimeout(()=>update(true),50);});
if(showlexLabPrefix){const b=qel('div','TESTUMGEBUNG · Änderungen betreffen nicht die echte Show.',document.body);b.className='lab39-banner';document.body.prepend(b);document.querySelectorAll('a[href^="/broadcast.html"],a[href^="/media.html"]').forEach(a=>a.setAttribute('href',showlexLabPrefix+a.getAttribute('href')));document.title='TEST · SHOWLEX';}
})();
