/* SHOWLEX 1.4.10 – profile-scoped dashboard links. */
(function(){
'use strict';
const links=()=>Array.isArray(state.links143)?state.links143:[];
const cards=()=>[...document.querySelectorAll('#dashboard .dash-card')];
const instance=c=>c.dataset.instance||c.dataset.card;
const findCard=id=>cards().find(c=>instance(c)===id);
const mediaTabs=['Bibliothek','Player','Mixer','Soundboard','Counter','Warteschlange','Editor','Einstellungen','YouTube','Effekte'];
const report=e=>{const box=$('link143Status');if(box)box.textContent=String(e?.message||e);else alert(String(e?.message||e));};
const safe=fn=>async(...args)=>{try{await fn(...args);}catch(e){report(e);}};
function go(target){
 if(role!=='host'||!dashboardInitialized)throw Error('Bitte zuerst als Spielleiter anmelden.');
 if(target.kind==='tab'){if(!workspaceTabs.some(t=>t.id===target.id))throw Error('Ziel-Tab existiert nicht mehr.');switchWorkspace(target.id);return;}
 const card=findCard(target.id);if(!card)throw Error('Zielpanel existiert nicht mehr.');
 if(!panelAvailable52(card.dataset.origin||card.dataset.card))throw Error('Zielpanel ist in der Panel-Verwaltung deaktiviert.');
 const tab=card.dataset.tabId||workspaceTabs[0]?.id;if(!workspaceTabs.some(t=>t.id===tab))throw Error('Ziel-Tab existiert nicht mehr.');
 switchWorkspace(tab);
 // Navigation can temporarily reveal a locked panel without changing the saved layout.
 const locked=panelTabLocked46(card);setPanelHidden(card,false,!locked);setPanelCollapsed(card,false,!locked);
 if(target.sub&&(card.dataset.origin||card.dataset.card)==='medialibrary54')window.openMediaTab143?.(target.sub);
 requestAnimationFrame(()=>{card.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});card.classList.remove('link143-highlight');void card.offsetWidth;card.classList.add('link143-highlight');setTimeout(()=>card.classList.remove('link143-highlight'),2000);});
}
function urlFor(target){
 const url=new URL(location.href);url.hash=new URLSearchParams({showlexLink:'1',profile:profileId,kind:target.kind,id:target.id,sub:target.sub||''}).toString();return url.href;
}
async function copy(target){
 const url=urlFor(target);try{await navigator.clipboard.writeText(url);report('Panel-Link kopiert.');}catch{prompt('Link kopieren:',url);}
}
function linkDialog(original={},preset={}){
 const x=advancedDialog(original.id?'Link bearbeiten':'Link erstellen');if(!x)return;const {d,f}=x;
 const target=original.target||preset.target||{kind:'tab',id:activeWorkspaceId,sub:''};
 const name=advancedField(f,'Name','input',original.name||preset.name||'');name.required=true;
 const icon=advancedField(f,'Symbol / Emoji','input',original.icon||'🔗'),color=advancedField(f,'Farbe','input',original.color||'#f97316');color.type='color';
 const kind=deckSelect(f,'Zieltyp',[['tab','Tab'],['panel','Panel']],target.kind),picker=deckSelect(f,'Ziel',[],undefined),sub=deckSelect(f,'Medien-Untertab',[['','Aktueller Untertab'],...mediaTabs.map(t=>[t,t])],target.sub||'');
 const update=(selected)=>{picker.replaceChildren();const options=kind.value==='tab'?workspaceTabs.map(t=>[t.id,t.name]):cards().map(c=>[instance(c),(workspaceTabs.find(t=>t.id===c.dataset.tabId)?.name||'')+' · '+panelTitle(c)+(c.dataset.origin?' ('+instance(c)+')':'')]);for(const [v,t] of options)picker.add(new Option(t,v));if(options.some(([v])=>v===selected))picker.value=selected;sub.parentElement.hidden=kind.value!=='panel'||(findCard(picker.value)?.dataset.origin||findCard(picker.value)?.dataset.card)!=='medialibrary54';};
 kind.onchange=()=>update();picker.onchange=()=>{sub.parentElement.hidden=kind.value!=='panel'||(findCard(picker.value)?.dataset.origin||findCard(picker.value)?.dataset.card)!=='medialibrary54';};update(target.id);
 const placement=(label,key,def)=>{const l=qel('label',label,f),e=qel('input',undefined,l);e.type='checkbox';e.checked=original[key]??preset[key]??def;return e;};
 const bubble=placement('Link-Bubble','bubble',false),panel=placement('Im Link-Panel anzeigen','panel',true),nav=placement('In permanenter Schnellnavigation anzeigen','nav',false);
 const targetValue=()=>({kind:kind.value,id:picker.value,sub:sub.parentElement.hidden?'':sub.value});
 qb(f,'Link kopieren',safe(()=>copy(targetValue())));
 const status=qel('p','',f),save=qel('button','Speichern',f);save.type='submit';qb(f,'Abbrechen',()=>d.close());f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await rpc('host-links143',{action:'save',id:original.id,name:name.value,icon:icon.value,color:color.value,target:targetValue(),bubble:bubble.checked,panel:panel.checked,nav:nav.checked});d.close();}catch(e){status.textContent=e.message;}finally{save.disabled=false;}};d.showModal();
}
window.linkBubbleMenu1425=(id,popout)=>{
 const l=links().find(x=>'link:'+x.id===id);if(!l)return false;
 const x=advancedDialog('Link-Bubble · '+l.name);if(!x)return false;const {d,f}=x;
 qb(f,'Link bearbeiten',()=>{d.close();linkDialog(l);});
 qb(f,'Nur Bubble entfernen',safe(async()=>{await rpc('host-links143',{...l,action:'save',bubble:false});d.close();}));
 qb(f,'Link vollständig löschen',safe(async()=>{if(confirm('„'+l.name+'“ vollständig löschen?')){await rpc('host-links143',{action:'delete',id:l.id});d.close();}}));
 if(popout)qb(f,'Auslagern / Pop-out',()=>{d.close();popout();});
 qb(f,'Abbrechen',()=>d.close());d.showModal();return true;
};
function direct(card){
 const x=advancedDialog('Link zu '+panelTitle(card));if(!x)return;const {d,f}=x;
 const target={kind:'panel',id:instance(card),sub:''},name=panelTitle(card);
 if((card.dataset.origin||card.dataset.card)==='medialibrary54'){const sub=deckSelect(f,'Untertab',[['','Aktueller Untertab'],...mediaTabs.map(t=>[t,t])],'');sub.onchange=()=>target.sub=sub.value;}
 qb(f,'Panel-Link kopieren',safe(()=>copy(target)));
 for(const [label,key] of [['Link-Bubble erstellen','bubble'],['Zum Link-Panel hinzufügen','panel'],['Zur Schnellnavigation hinzufügen','nav'],['Link individuell konfigurieren','all']])qb(f,label,()=>{d.close();linkDialog({}, {name,target,bubble:key==='bubble',panel:key==='panel'||key==='all',nav:key==='nav'});});
 qb(f,'Schließen',()=>d.close());d.showModal();
}
window.installPanelLink143=card=>{
 const tools=card.querySelector('.dash-tools');if(!tools||tools.querySelector('.link-panel-btn143'))return;
 const b=document.createElement('button');b.type='button';b.className='panel-action link-panel-btn143';b.textContent='🔗';b.title='Link zu diesem Panel generieren';b.onclick=()=>direct(card);tools.prepend(b);
};
function btn(root,l){const b=qb(root,(l.icon||'🔗')+' '+l.name,safe(()=>go(l.target)));b.style.borderColor=l.color;b.title='Zu '+l.name+' wechseln';return b;}
let sig='';
function render(force=false){
 if(role!=='host')return;const root=$('link143Panel'),nav=$('link143Nav'),bubbles=$('link143Bubbles');if(!root||!nav||!bubbles)return;
 const list=links(),next=JSON.stringify([profileId,list]);if(!force&&sig===next)return;sig=next;
 root.replaceChildren();nav.replaceChildren();bubbles.replaceChildren();const top=qel('div',undefined,root);top.className='controls';qb(top,'＋ Link',()=>linkDialog());const message=qel('p','',root);message.id='link143Status';message.setAttribute('role','status');
 const panel=qel('div',undefined,root);panel.className='controls';for(const l of list.filter(x=>x.panel))btn(panel,l);
 qel('h4','Links verwalten',root);if(!list.length)qel('p','Noch keine Links. Am Zielpanel auf 🔗 klicken oder hier einen Link erstellen.',root);
 for(const l of list){const line=qel('div',undefined,root);line.className='link143-row';qel('strong',(l.icon||'🔗')+' '+l.name,line);const a=qel('div',undefined,line);a.className='controls';qb(a,'Öffnen',safe(()=>go(l.target)));qb(a,'✎',()=>linkDialog(l));qb(a,'↑',safe(()=>rpc('host-links143',{action:'move',id:l.id,delta:-1})));qb(a,'↓',safe(()=>rpc('host-links143',{action:'move',id:l.id,delta:1})));qb(a,'Kopieren',safe(()=>copy(l.target)));qb(a,'×',safe(async()=>{if(confirm(l.name+' löschen?'))await rpc('host-links143',{action:'delete',id:l.id});}));}
 for(const l of list.filter(x=>x.nav))btn(nav,l);nav.hidden=!list.some(x=>x.nav);
 for(const l of list.filter(x=>x.bubble)){const b=btn(bubbles,l);b.dataset.bubbleKey49='link:'+l.id;b.title+=' · Rechtsklick: bearbeiten, entfernen oder auslagern';}
 window.renderBubbleOverlay49?.(true);if(dashboardInitialized)syncAllMirrors();
}
window.renderLinks143=render;
let seen='';
function consume(){
 if(role!=='host'||!dashboardInitialized||dashboardRestoring)return;
 const hash=location.hash;if(hash===seen||!hash)return;const q=new URLSearchParams(hash.slice(1));if(q.get('showlexLink')!=='1')return;seen=hash;
 if(q.get('profile')!==profileId){alert('Dieser Link gehört zu einem anderen Showprofil. Bitte wähle das passende Profil und öffne den Link erneut.');return;}
 try{go({kind:q.get('kind'),id:q.get('id'),sub:q.get('sub')||''});}catch(e){alert(e.message);}
}
window.consumeLink143=consume;
window.addEventListener('hashchange',()=>{seen='';consume();});
socket.on('state',()=>{render();consume();});
window.linkTargets143=()=>links();
})();
