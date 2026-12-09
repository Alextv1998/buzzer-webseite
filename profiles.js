const fs=require('fs/promises');
const crypto=require('crypto');
const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const remote=!!(url&&key); const file=process.env.SHOWLEX_DATA_FILE||'showlex-data.json';
let data; let queue=Promise.resolve();
const initial=()=>({active:'musiklex',profiles:[{id:'musiklex',name:'#Musiklex',color:'#f97316',layout:null,settings:{}}]});
async function request(method,body){const r=await fetch(url.replace(/\/$/,'')+'/rest/v1/showlex_state?id=eq.main',{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},body:body&&JSON.stringify(body)});if(!r.ok)throw Error('Datenbank: '+r.status);return r.json();}
async function load(){if(remote){const rows=await request('GET');if(!rows.length)throw Error('SQL-Einrichtung fehlt');data=rows[0].data;}else{try{data=JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;data=initial();}}return data;}
function change(fn){const job=queue.then(async()=>{const next=structuredClone(data);const result=fn(next);if(remote){const rows=await request('PATCH',{data:next});if(!rows.length)throw Error('Speicherzeile fehlt');}else{await fs.writeFile(file+'.tmp',JSON.stringify(next));await fs.rename(file+'.tmp',file);}data=next;return result;});queue=job.catch(()=>{});return job;}
function active(){return data.profiles.find(p=>p.id===data.active);}
function list(){return {active:data.active,profiles:data.profiles.map(({id,name,color})=>({id,name,color})),persistent:remote,layout:active().layout};}
module.exports={load,change,active,list,remote,get data(){return data},id:()=>crypto.randomUUID()};
