(function(){
const prefix=location.pathname.match(/^\/testlab\/[a-f0-9]+/)?.[0]||'';
window.showlexLabPrefix=prefix;
window.showlexSocketOptions=prefix?{path:prefix+'/socket.io',transports:['polling']}:{};
window.showlexStorage=(storage)=>({getItem:k=>storage.getItem(prefix+k),setItem:(k,v)=>storage.setItem(prefix+k,v),removeItem:k=>storage.removeItem(prefix+k)});
const el=(tag,text,parent,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;if(parent)parent.append(n);return n;};
const active=new Map();
function ranking(box,model){
 const metrics=[{id:'round',name:'Rundenpunkte',values:(model.players||[]).filter(p=>p.score!=null).map(p=>({id:p.id,name:p.name,value:p.score}))},...(model.metrics||[])];
 if(model.players?.some(p=>p.obsValues))for(const m of model.players.flatMap(p=>p.obsValues||[])){if(!metrics.some(x=>x.id===m.id))metrics.push({id:m.id,name:m.name,values:model.players.flatMap(p=>(p.obsValues||[]).filter(v=>v.id===m.id&&v.value!=null).map(v=>({id:p.id,name:p.name,value:v.value})))});}
 const list=metrics.filter(m=>m.values?.length);
 if(!list.length){el('p','Keine Wertungen eingeblendet.',box);return;}
 const grid=el('div',null,box,'neutral-rankgrid');for(const m of list){const col=el('div',null,grid,'neutral-rank');el('h3',m.name,col);const Q=window.Qualification1410,vals=Q?Q.ranked(m.values):[...m.values].sort((a,b)=>b.value-a.value),rows=[];for(const v of vals){const row=el('div',null,col,'neutral-rankrow');const person=(model.players||[]).find(p=>p.id===v.id);if(person?.color)row.style.borderLeft='4px solid '+person.color;const label=el('span',null,row);if(person?.avatar&&person.tribuneVisible!==false&&/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/.test(person.avatar)){const img=el('img',null,label);img.src=person.avatar;img.alt='';img.className='rankAvatar1427';}label.append(document.createTextNode((1+vals.filter(x=>x.value>v.value).length)+'. '+v.name));el('strong',v.value,row);rows.push(row);}const audience=model.settings?'obs':'player';Q?.insert(col,rows,vals,model.qualification1410,m.id,audience);}
}
function render(root,neutral,model,force=false){
 if(!neutral?.active){root.hidden=true;active.delete(root);return;}
 const c=neutral.config,views=c.views||['game'];const chosen=c.mode==='rotate'?[views[Math.floor(Math.max(0,Date.now()-neutral.epoch)/(c.seconds*1000))%views.length]]:c.mode==='combine'?views:views.slice(0,1);const signature=JSON.stringify([chosen,c,model.showName,model.currentGameName,model.game,model.currentGameRules,model.players,model.metrics,model.teams,model.qualification1410]);
 active.set(root,{neutral,model});if(!force&&root.dataset.signature===signature&&!root.hidden)return;root.dataset.signature=signature;root.hidden=false;root.replaceChildren();
 root.style.setProperty('--neutral-accent',c.accent);root.style.color=c.text;root.style.fontFamily=c.font;root.style.background=c.background==='solid'?c.color:c.background==='studio'?'linear-gradient(145deg,'+c.color+',#080b13)':'transparent';
 const content=el('div',null,root,'neutral-content');content.style.gridTemplateColumns='repeat('+ (chosen.length>1?2:1)+',minmax(0,1fr))';
 for(const view of chosen){const box=el('section',null,content,'neutral-tile');if(view==='game'){el('h2',model.currentGameName||model.game||model.showName||'SHOWLEX',box);if(model.currentGameRules)el('p',model.currentGameRules,box,'neutral-rules');}
 else if(view==='pause'){el('h2',c.title||'Kurze Pause',box);}
 else if(view==='ranking'){el('h2','Rangliste',box);ranking(box,model);}
 else if(view==='tribune'){el('h2','Spieler',box);const grid=el('div',null,box,'neutral-tribune');for(const p of model.players||[]){const tile=el('div',null,grid,'neutral-person');tile.style.borderColor=p.color||model.teams?.find(t=>t.id===p.teamId)?.color||c.accent;if(p.avatar&&p.tribuneVisible!==false&&/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/.test(p.avatar)){const img=el('img',null,tile);img.src=p.avatar;img.alt='';}else el('span',p.name.slice(0,2).toUpperCase(),tile,'neutral-initial');el('strong',p.name,tile);}}
 }
}
window.renderNeutral39=render;
setInterval(()=>{for(const [root,data] of active)if(root.isConnected)render(root,data.neutral,data.model);else active.delete(root);},500);
window.renderWagerOBS39=(root,w)=>{root.replaceChildren();root.hidden=!w?.round;if(!w?.round)return;const r=w.round;el('h2',w.type==='trust'?'Vertrauensfrage':'Alles oder Nichts oder ein bisschen',root);el('p','Frage '+w.number+' / '+w.questionCount,root);if(r.category)el('p',r.category,root);if(r.question)el('h2',r.question,root);if(r.actorName)el('p','Antwortet: '+r.actorName,root);const grid=el('div',null,root,'neutral-rankgrid');r.options.forEach((v,i)=>{const x=el('div',v,grid,'neutral-tile');if(r.phase==='settled'&&r.correct?.includes(i))x.style.borderColor='#4ade80';});const rows=el('div',null,root,'neutral-tribune');for(const p of w.members){const result=r.results?.[p.id],tile=el('div',null,rows,'neutral-person');el('strong',p.name,tile);if(p.balance!=null)el('span',p.balance+' '+w.metricName,tile);if(result&&p.balance!=null)el('strong',(result.delta>0?'+':'')+result.delta,tile);}el('p',({bet:'Einsätze setzen',answer:'Antwortphase',review:'Auflösung folgt',settled:'Aufgelöst'})[r.phase]||'',root);};
})();

window.renderCardsOBS1427=function(view,enabled=true){let dock=document.getElementById('cardsOBS1427');if(!dock){dock=document.createElement('div');dock.id='cardsOBS1427';dock.style.cssText='position:fixed;left:2%;bottom:2%;max-width:90%;display:flex;flex-wrap:wrap;gap:8px;z-index:90;pointer-events:none;color:white;font:700 clamp(12px,1.3vw,24px) system-ui';document.body.append(dock);}dock.replaceChildren();if(!enabled)return;for(const row of view?.rows||[]){const tile=document.createElement('div');tile.style.cssText='background:#101827e8;border:2px solid '+(row.color||'#64748b')+';border-radius:8px;padding:8px';const title=document.createElement('div');title.textContent=row.name+(row.total===null?'':' · '+row.total);tile.append(title);for(const c of row.cards){const card=document.createElement('span');card.textContent=c.card||'▧';card.style.cssText='display:inline-block;background:'+(c.card?'#fff':'#274460')+';color:'+(c.card?(/[♥♦]$/.test(c.card)?'#c52231':'#111827'):'#dbeafe')+';border-radius:4px;padding:7px;margin:3px';tile.append(card);}dock.append(tile);}};
