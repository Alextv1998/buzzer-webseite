const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server,{maxHttpBufferSize:8e6});
const profiles=require("./profiles"); const updater=require("./update");

// SHA-256 von dem vereinbarten Host-Passwort. Das Klartext-Passwort steht dadurch
// nicht im öffentlichen Repository. Für produktive Nutzung kann alternativ
// HOST_PASSWORD_HASH als Render-Umgebungsvariable gesetzt werden.
const DEFAULT_HOST_PASSWORD_HASH = '443f83e7519ed299c287829e475ac5827d73f528b1536d5e31ff51aaeb72c175';
const HOST_PASSWORD_HASH = String(process.env.HOST_PASSWORD_HASH || DEFAULT_HOST_PASSWORD_HASH).toLowerCase();
function passwordHash(value) { return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest('hex'); }

const VERSION=require('./package.json').version;
const BOOT=crypto.randomUUID();
app.get('/api/version',(_req,res)=>{res.set('Cache-Control','no-store');res.json({version:VERSION,boot:BOOT});});
app.use(express.static(path.join(__dirname, 'public')));

let updatePending = false;
let roundOpen = false;
let buzzDelayTimer=null,buzzDelayUntil=null;
function cancelBuzzDelay(){clearTimeout(buzzDelayTimer);buzzDelayTimer=null;buzzDelayUntil=null;}
let roundStart = null;
let buzzes = [];
let earlyBuzzes = [];
let pointValue = 1;
let earlyBuzzPenaltySeconds = 0;
let showPlayerBuzzDetails = false;
let currentGameName = '';
let currentGameRules = '';
let answerTimerEnabled = false;
let answerTimerSeconds = 5;
let answerTimerStartedAt = null;
let answerTimerBuzzSocketId = '';
let showPlayerTribune = false;
let connectedPlayers = new Map();
let nextTeamId = 3;
let teams = [
  { id: 'team-1', name: 'Team 1', score: 0, color: '#3b82f6', buzzerLocked: false },
  { id: 'team-2', name: 'Team 2', score: 0, color: '#ef4444', buzzerLocked: false }
];

function cleanName(value, fallback = '') {
  const result = String(value || '').trim().slice(0, 30);
  return result || fallback;
}

function getTeam(teamId) {
  return teams.find((team) => team.id === teamId);
}

// Custom scoring definitions persist per profile; live scores are session data.
const customValues = new Map();
const scoreHistory = [];
const metrics = () => profiles.active().settings?.metrics || [];
const targets = m => m.scope === 'team' ? teams : [...connectedPlayers.values()];
const valueKey = (m,id) => JSON.stringify([profiles.active().id,m.id,id]);
const valueOf = (m,id) => customValues.get(valueKey(m,id)) ?? m.start;
function bounded(m,n){if(!Number.isFinite(n))throw Error('Ungültiger Wert');return Math.round(Math.max(m.min,Math.min(m.max,n))*100)/100;}
function metricState(host,sid){return metrics().filter(m=>host||m.visibility!=='host').map(m=>({...m,values:targets(m).filter(t=>host||m.visibility==='all'||(m.scope==='player'?t.id===sid:t.id===connectedPlayers.get(sid)?.teamId)).map(t=>({id:t.id,name:t.name,value:valueOf(m,t.id)}))}));}
function record(changes){if(!changes.length)return;scoreHistory.push({profile:profiles.active().id,changes});if(scoreHistory.length>100)scoreHistory.shift();}
function setMetric(m,id,n,changes){const key=valueKey(m,id),before=valueOf(m,id),after=bounded(m,n);if(before!==after){changes.push({key,before,after,metric:m.id,target:id});customValues.set(key,after);}}
function clearCustomSession(){customValues.clear();scoreHistory.length=0;balances.clear();balanceConfig=null;}
// Independent answer session; private submissions never enter publicState.
let quiz=null;
let balances=new Map(), balanceConfig=null;
function configureBalance(e){if(e?.mode!=="difference")return;balanceConfig={start:e.start,negative:e.negative};for(const id of connectedPlayers.keys())if(!balances.has(id))balances.set(id,e.start);}
function estimateConfig(q,p){if(!p||q.mode!=="number"||q.range)return undefined;const {mode}=p,tolerance=Number(p.tolerance),ranking=p.ranking,start=Number(p.start??100);if(!["display","winner","ranking","tolerance","difference"].includes(mode)||!Number.isFinite(tolerance)||tolerance<0||!Array.isArray(ranking)||ranking.length>100||ranking.some(x=>!Number.isFinite(x)||Math.abs(x)>100000)||!Number.isFinite(q.key)||!Number.isFinite(start)||start<0)throw Error("Ungültige Schätzfrage");return {mode,tolerance,ranking,start,negative:p.negative===true};}
function debit(id,a){const before=balances.get(id)??balanceConfig.start;const after=balanceConfig.negative?before-Math.abs(a.value-quiz.key):Math.max(0,before-Math.abs(a.value-quiz.key));balances.set(id,after);a.debit=before-after;a.graded=true;a.award=0;}
const modes=new Set(['buzzer','single','multiple','text','number','manual','drawing','hybrid','writebuzz']);
function quizView(socket){if(!quiz)return null;const host=socket.data.isHost;const {id,mode,question,options,open,allowChange,eligible,answers,key,points,revealed}=quiz;const own=answers.get(socket.id);return {id,mode,question,options,open,allowChange,revision:quiz.revision||0,range:quiz.range,resolution:quiz.resolution,eligible:eligible.includes(socket.id),own:own?.value,ownGrade:own?.graded,ownAward:own?.award,ownDebit:own?.debit,ownBalance:quiz.estimate?.mode==='difference'?balances.get(socket.id):undefined,balanceMode:quiz.estimate?.mode==='difference',rankingMode:quiz.estimate?.mode==='ranking',rankColor:quiz.estimate?.mode==='ranking'&&own?.graded!==undefined?rankColor(own):undefined,ownPartial:own?.partial===true,submitted:!!own, count:host?answers.size:undefined,total:host?eligible.length:undefined,revealed, ...(host?{key,points,balances:Object.fromEntries(balances),balanceConfig,estimate:quiz.estimate,stageShown:[...(quiz.stageShown||[])],answersRevision:quiz.revision||0,rangeRule:quiz.rangeRule,allPlayers:quiz.allPlayers,scoring:quiz.scoring,targets:eligible,answers:[...answers].map(([id,a])=>({id,...a}))}:revealed?{key}:{})};}
function quizBroadcast(){stageSync();for(const sock of io.sockets.sockets.values()){const view=quizView(sock);const signature=JSON.stringify(view);if(sock.data.lastQuizSignature===signature)continue;sock.data.lastQuizSignature=signature;sock.emit('quiz-state',view);}}
function normalizeAnswer(q,v){if(['hybrid','writebuzz'].includes(q.mode))return normalizeAnswer({...q,mode:typeof v==='string'&&v.startsWith('data:image/png;')?'drawing':'text'},v);if(q.mode==='drawing'){if(typeof v!=='string'||v.length>350000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)||!Buffer.from(v.split(',')[1],'base64').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Ungültige Zeichnung');return v;}if(q.mode==='single'){if(!Number.isInteger(v)||v<0||v>=q.options.length)throw Error('Ungültige Auswahl');return v;}if(q.mode==='multiple'){if(!Array.isArray(v)||!v.length||v.some(x=>!Number.isInteger(x)||x<0||x>=q.options.length))throw Error('Ungültige Auswahl');return [...new Set(v)].sort((a,b)=>a-b);}if(q.mode==='number'){if(q.range&&Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&v[0]<=v[1])return v;if(typeof v!=='number'||!Number.isFinite(v))throw Error('Ungültige Zahl');return v;}if(q.mode==='text'){if(typeof v!=='string'||!v.trim()||v.length>1000)throw Error('Ungültiger Text');return v.trim();}throw Error('Keine schriftliche Eingabe');}
function quizGrade(id,correct,award){const a=quiz.answers.get(id),player=connectedPlayers.get(id);if(!a||!player||a.graded!==undefined)throw Error('Antwort fehlt oder bereits gewertet');a.graded=!!correct;a.award=award??(correct?quiz.points.right:quiz.points.wrong);player.score+=a.award;}
function rangeEqual(a,b,rule){const [x,y]=Array.isArray(a)?a:[a,a], [u,v]=Array.isArray(b)?b:[b,b];return rule==='inside'?x>=u&&y<=v:rule==='overlap'?x<=v&&y>=u:x===u&&y===v;}
function rankingAward(a){const rows=[...quiz.answers.values()].map(x=>Math.abs(x.value-quiz.key)).sort((a,b)=>a-b);const rank=rows.indexOf(Math.abs(a.value-quiz.key));return quiz.estimate.ranking[rank]??quiz.points.wrong;}
function rankColor(a){const awards=[...quiz.answers.values()].filter(x=>x.graded!==undefined).map(x=>x.award);return a.award===Math.max(...awards)?"green":a.award===Math.min(...awards)?"red":"orange";}
function autoGrade(){if(quiz.estimate){const e=quiz.estimate;if(e.mode==='display')return;const rows=[...quiz.answers].filter(([id])=>connectedPlayers.has(id)).map(([id,a])=>({id,a,d:Math.abs(a.value-quiz.key)})).sort((a,b)=>a.d-b.d);for(let i=0;i<rows.length;i++){const {id,a,d}=rows[i];if(a.graded!==undefined)continue;if(e.mode==='difference'){debit(id,a);continue;}const rank=rows.findIndex(x=>x.d===d);const correct=e.mode==='tolerance'?d<=e.tolerance:e.mode==='winner'?rank===0:e.mode==='ranking'?rank<e.ranking.length:d===0;const award=e.mode==='difference'?d:e.mode==='ranking'?(e.ranking[rank]??quiz.points.wrong):undefined;quizGrade(id,correct,award);}return;}for(const [id,a] of quiz.answers)if(a.graded===undefined&&connectedPlayers.has(id)){if(['hybrid','writebuzz'].includes(quiz.mode)&&a.value.startsWith('data:image/png;'))continue;const equal=quiz.mode==='number'&&quiz.range?rangeEqual(a.value,quiz.key,quiz.rangeRule):['text','hybrid','writebuzz'].includes(quiz.mode)?a.value.toLowerCase()===quiz.key.toLowerCase():JSON.stringify(a.value)===JSON.stringify(quiz.key);if(quiz.mode==='multiple'&&quiz.scoring==='partial'){const hits=a.value.filter(v=>quiz.key.includes(v)).length;const misses=a.value.length-hits;if(a.marks?.length){connectedPlayers.get(id).score-=a.award;delete a.marks;}quizGrade(id,equal,hits*quiz.points.right+misses*quiz.points.wrong);a.partial=!equal&&hits>0;}else quizGrade(id,equal);}}
const chatConfig=()=>({all:false,team:false,private:false,...profiles.active().settings?.chat});
function publicState() {
  const now = Date.now();
  const players = Array.from(connectedPlayers.values()).map((player) => ({
    ...player,
    // Restzeit wird auf dem Server berechnet. Dadurch hängt der Countdown
    // nicht von der Uhrzeit des Spieler-PCs ab.
    lockRemainingMs: Math.max(0, (player.lockedUntil || 0) - now)
  }));

  // Teampunkte werden immer aus den Einzelpunkten der aktuell zugeordneten
  // Spieler berechnet. Es gibt keinen separaten Team-Punktestand mehr.
  const publicTeams = teams.map((team) => ({
    ...team,
    score: players
      .filter((player) => player.teamId === team.id)
      .reduce((sum, player) => sum + (Number(player.score) || 0), 0)
  }));

  return {
    showName: profiles.active().name, showColor: profiles.active().color,
    roundOpen,
    roundStart,
    buzzes,
    earlyBuzzes,
    pointValue,
    earlyBuzzPenaltySeconds,
    showPlayerBuzzDetails,
    currentGameName,
    currentGameRules,
    answerTimerEnabled,
    answerTimerSeconds,
    answerTimerStartedAt,
    answerTimerRemainingMs: answerTimerStartedAt ? Math.max(0, Math.round(answerTimerSeconds * 1000) - (now - answerTimerStartedAt)) : 0,
    answerTimerBuzzSocketId,
    showPlayerTribune,
    teams: publicTeams,
    players
  };
}

// Broadcast studio: published content is filtered per recipient.
const broadcasts = new Map();
let broadcastProfile = null;
function broadcastSync(){
  const profile = profiles.active().id;
  if(broadcastProfile !== profile){ broadcasts.clear(); broadcastProfile=profile; }
  const receivers=[...io.sockets.sockets.values()].filter(s=>s.data.broadcastOBS);
  const items=[...broadcasts.values()];
  for(const sock of io.sockets.sockets.values()){
    if(sock.data.isHost || sock.data.broadcastOBS) sock.emit('broadcast-items',items);
    if(sock.data.isHost) sock.emit('broadcast-status',{receivers:receivers.length});
  }
}
function normalizeStage(x={}){const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;const num=(v,d,min,max)=>Number.isFinite(Number(v))&&v!==undefined?Math.max(min,Math.min(max,Number(v))):d;const rect=(v,d)=>{v=v||{};const w=num(v.w,d.w,10,100),h=num(v.h,d.h,8,100);return {x:num(v.x,d.x,0,100-w),y:num(v.y,d.y,0,100-h),w,h};};return {obsMetricIds:Array.isArray(x.obsMetricIds)?[...new Set(x.obsMetricIds.filter(v=>typeof v==='string'))].slice(0,31):null,style:['podium','cards','list'].includes(x.style)?x.style:'podium',arrangement:x.arrangement==='teams'?'teams':'individual',background:['transparent','solid','studio','image'].includes(x.background)?x.background:'transparent',bg:color(x.bg,'#111827'),accent:color(x.accent,'#f97316'),card:color(x.card,'#172337'),text:color(x.text,'#ffffff'),image:/^https?:\/\//i.test(x.image||'')?String(x.image).slice(0,2000):'',font:['system-ui','Arial','Georgia','monospace'].includes(x.font)?x.font:'system-ui',opacity:num(x.opacity,100,10,100),radius:num(x.radius,12,0,40),border:num(x.border,2,0,10),shadow:num(x.shadow,8,0,30),liveDrawing:x.liveDrawing===true||x.liveDrawing==='on',gameTitleSize:num(x.gameTitleSize,100,60,180),gameTitleColor:color(x.gameTitleColor,'#ffffff'),showGameTitle:x.showGameTitle!==false&&x.showGameTitle!=='off',gameTitle:rect(x.gameTitle,{x:3,y:15,w:94,h:7}),nameSize:num(x.nameSize,100,60,180),questionSize:num(x.questionSize,100,60,180),showPoints:x.showPoints!==false&&x.showPoints!=='off',showCrowns:x.showCrowns!==false&&x.showCrowns!=='off',metricName:String(x.metricName||'Kronen').slice(0,60),showThird:x.showThird===true||x.showThird==='on',thirdName:String(x.thirdName||'Gesamtpunkte').slice(0,60),thirdColor:color(x.thirdColor,'#6495ed'),thirdSize:num(x.thirdSize,100,60,180),pointsName:String(x.pointsName||'Punkte').slice(0,60),pointsColor:color(x.pointsColor,'#f97316'),crownsColor:color(x.crownsColor,'#b58a19'),pointsSize:num(x.pointsSize,100,60,180),crownsSize:num(x.crownsSize,100,60,180),answerSize:num(x.answerSize,100,60,180),answerVisibility:['immediate','closed','reveal'].includes(x.answerVisibility)?x.answerVisibility:'reveal',revealMode:['all','step','manual'].includes(x.revealMode)?x.revealMode:'all',revealDelay:num(x.revealDelay,2,1,30),question:rect(x.question,{x:3,y:20,w:94,h:24}),title:rect(x.title,{x:3,y:3,w:94,h:17}),players:rect(x.players,{x:3,y:23,w:94,h:74})};}
function stageSettings(){return normalizeStage(profiles.active().settings?.stage);}
let stageRevealTimer=null;
function stageQuiz(){if(!quiz)return null;const cfg=stageSettings(),visibility=quiz.stageVisibility||cfg.answerVisibility,mode=quiz.stageRevealMode||cfg.revealMode;const ids=[...quiz.answers.keys()];const allowed=new Set([...ids.slice(0,quiz.revealed?(mode==='all'?ids.length:quiz.stageCount||0):0),...(quiz.stageShown||[])]);const answers=ids.map(id=>{const a=quiz.answers.get(id),show=visibility==='immediate'||(visibility==='closed'&&!quiz.open)||allowed.has(id);return {id,submitted:true,visible:show,value:show?a.value:undefined,grade:show&&a.graded!==undefined?(quiz.estimate?.mode==='ranking'?rankColor(a):a.partial?'orange':a.graded?'green':'red'):undefined};});if(quiz.open&&cfg.liveDrawing)for(const [id,value] of quiz.liveDrawings||[]){if(value&&!quiz.answers.has(id)&&quiz.eligible.includes(id))answers.push({id,visible:true,value,live:true});}return {id:quiz.id,mode:quiz.mode,question:quiz.question,options:quiz.options,open:quiz.open,revealed:quiz.revealed,key:quiz.revealed?quiz.key:null,answers};}
function stageRevealStart(){clearInterval(stageRevealTimer);if(!quiz?.revealed)return;const id=quiz.id;const cfg=stageSettings();if((quiz.stageRevealMode||cfg.revealMode)!=='step')return;quiz.stageCount=Math.max(1,quiz.stageCount||0);stageRevealTimer=setInterval(()=>{if(!quiz||quiz.id!==id||quiz.stageCount>=quiz.answers.size){clearInterval(stageRevealTimer);return;}quiz.stageCount++;stageSync();},(quiz.stageDelay||cfg.revealDelay)*1000);}
function stageSync(){const state=publicState();const data={quiz:stageQuiz(),settings:stageSettings(),showName:state.showName,showColor:state.showColor,game:state.currentGameName,players:state.players.map(({id,name,score,teamId,avatar,tribuneVisible,color})=>({id,name,score,teamId,color,obsValues:metrics().map(m=>({id:m.id,name:m.name,color:m.color,value:m.scope==='team'?(teamId?valueOf(m,teamId):null):valueOf(m,id)})),avatar:tribuneVisible?avatar:'',third:(()=>{const m=metrics().find(m=>m.scope==='player'&&m.name.toLowerCase()===stageSettings().thirdName.toLowerCase());return m?valueOf(m,id):null;})(),extra:(()=>{const m=metrics().find(m=>m.scope==='player'&&m.name.toLowerCase()===stageSettings().metricName.toLowerCase());return m?valueOf(m,id):null;})()})),teams:state.teams.map(({id,name,color,score})=>({id,name,color,score})),buzzes:state.buzzes.map(({socketId})=>socketId)};for(const sock of io.sockets.sockets.values())if(sock.data.stageOBS)sock.emit('stage-state',data);}
function broadcastState() {
  stageSync();
  broadcastSync();
  const state=publicState(); for(const socket of io.sockets.sockets.values()) socket.emit('state',{...state,chat:chatConfig(),metrics:metricState(socket.data.isHost,socket.id),buzzDelayUntil:socket.data.isHost?buzzDelayUntil:undefined,scoreHistory:socket.data.isHost?scoreHistory.slice(-15).reverse():[]});
}

function cleanMessage(value) {
  return String(value || '').trim().slice(0, 500);
}

io.on('connection', (socket) => {
  socket.data.isHost = false;
  socket.use(([event], next) => {
    if (String(event || '').startsWith('host-') && event !== 'host-login' && !socket.data.isHost) {
      socket.emit('host-auth-required');
      return next(new Error('HOST_UNAUTHORIZED'));
    }
    next();
  });

  socket.on('host-login', (password) => {
    const supplied = Buffer.from(passwordHash(password), 'utf8');
    const expected = Buffer.from(HOST_PASSWORD_HASH, 'utf8');
    const ok = supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
    socket.data.isHost = ok;
    socket.emit('host-auth-result', { ok }); if(ok){broadcastState();quizBroadcast();}
  });

  const handle=(event,fn)=>socket.on(event,async(payload,ack)=>{if(typeof ack!== 'function')return;try{if(event.startsWith('host-')&&!socket.data.isHost)throw Error('Keine Host-Berechtigung');ack({ok:true,...await fn(payload||{})});}catch(e){ack({ok:false,error:e.message});}});
  handle('host-library-get',async()=>({games:profiles.active().settings?.games||[],defaults:profiles.active().settings?.taskDefaults||{}}));
  handle('host-library-save',async p=>{if(!Array.isArray(p.games)||JSON.stringify(p.games).length>500000)throw Error('Bibliothek zu groß');const games=p.games.map(g=>({id:String(g.id).slice(0,80),name:String(g.name||'').slice(0,80),rules:String(g.rules||'').slice(0,1500),category:String(g.category||'').slice(0,100),playerRules:String(g.playerRules||'').slice(0,1500),answerMode:modes.has(g.answerMode)?g.answerMode:'',groups:Array.isArray(g.groups)?g.groups.map(x=>String(x).slice(0,100)).slice(0,30):[],points:String(g.points||'').slice(0,1500)}));await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};x.settings.games=games;});return {games};});
  handle('host-task-defaults',async p=>{if(JSON.stringify(p).length>10000)throw Error('Einstellungen zu groß');await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};x.settings.taskDefaults=p;});return {};});
  handle('host-player-color',async p=>{const x=connectedPlayers.get(p.id);if(!x||!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('Ungültige Farbe');x.color=p.color;broadcastState();return {};});
  handle('host-chat-config',async p=>{const id=profiles.active().id;await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===id);profile.settings ||= {};profile.settings.chat={all:p.all===true,team:p.team===true,private:p.private===true};});broadcastState();return {};});
  handle('chat-send',async p=>{const sender=connectedPlayers.get(socket.id);if(!sender)throw Error('Nicht verbunden');const message=cleanMessage(p.message);if(!message)throw Error('Nachricht fehlt');if(Date.now()-(socket.data.lastChat||0)<500)throw Error('Bitte kurz warten');socket.data.lastChat=Date.now();const cfg=chatConfig(),target=String(p.target),ids=new Set([socket.id]);let to;if(target==='host'){to='Host';for(const h of io.sockets.sockets.values())if(h.data.isHost)ids.add(h.id);}else if(target==='all'&&cfg.all){to='Alle';for(const id of connectedPlayers.keys())ids.add(id);}else if(target==='team'&&cfg.team&&sender.teamId){to='Team';for(const x of connectedPlayers.values())if(x.teamId===sender.teamId)ids.add(x.id);}else if(cfg.private&&connectedPlayers.has(target)){to=connectedPlayers.get(target).name;ids.add(target);}else throw Error('Chat nicht freigegeben');const msg={from:sender.name,to,message,sentAt:Date.now(),kind:target==='host'?'host':target==='all'?'all':target==='team'?'team':'private'};for(const id of ids)io.to(id).emit('chat-message',msg);if(target!=='host')for(const h of io.sockets.sockets.values())if(h.data.isHost)h.emit('chat-monitor',msg);return {};});
  socket.on('stage-obs',()=>{if(!connectedPlayers.has(socket.id)&&!socket.data.isHost){socket.data.stageOBS=true;stageSync();}});
  handle('host-stage-quiz',async p=>{if(!quiz)throw Error('Keine Aufgabe');if(['immediate','closed','reveal'].includes(p.visibility))quiz.stageVisibility=p.visibility;if(['all','step','manual'].includes(p.mode))quiz.stageRevealMode=p.mode;if(p.next&&!quiz.open){const id=[...quiz.answers.keys()].find(id=>!quiz.stageShown?.has(id));if(id)(quiz.stageShown??=new Set()).add(id);}quizBroadcast();return {};});
  handle('host-stage-get',async()=>({settings:stageSettings(),templates:profiles.data.stageTemplates||{}}));
  handle('host-stage-template',async p=>{const name=String(p.name||'').trim().slice(0,60);if(!name||['__proto__','constructor','prototype'].includes(name))throw Error('Ungültiger Name');await profiles.change(d=>{d.stageTemplates ||= {};if(p.remove)delete d.stageTemplates[name];else {if(Object.keys(d.stageTemplates).length>=50&&!Object.hasOwn(d.stageTemplates,name))throw Error('Maximal 50 Vorlagen');d.stageTemplates[name]=normalizeStage(p.settings);}});return {templates:profiles.data.stageTemplates};});
  handle('host-stage-save',async p=>{if(!['podium','cards','list'].includes(p.style)||!['individual','teams'].includes(p.arrangement))throw Error('Ungültige Bühneneinstellung');const id=profiles.active().id;await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===id);profile.settings ||= {};profile.settings.stage=normalizeStage(p);});stageSync();return {settings:stageSettings()};});
  socket.on('broadcast-obs',()=>{if(!connectedPlayers.has(socket.id)&&!socket.data.isHost){socket.data.broadcastOBS=true;broadcastSync();}});
  handle('host-broadcast-publish',async p=>{
    if(!['text','image'].includes(p.type))throw Error('Ungültiger Broadcast');
    const content=String(p.content||'').trim();
    if(!content||content.length>4000)throw Error('Inhalt fehlt oder ist zu lang');
    if(p.type==='image'){const u=new URL(content);if(!['https:','http:'].includes(u.protocol))throw Error('Nur HTTP(S)-Bildlinks erlaubt');}
    broadcastSync();if(broadcasts.size>=20)throw Error('Maximal 20 aktive Broadcasts');
    const id=crypto.randomUUID();broadcasts.set(id,{id,type:p.type,content,x:10,y:30,w:80,h:40,font:10,transparent:true});broadcastSync();return {id};
  });
  handle('host-broadcast-scene',async p=>{
    if(!Array.isArray(p.items)||p.items.length>20)throw Error('Maximal 20 Elemente');
    const num=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):d;
    const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
    const items=p.items.map(b=>{if(!['text','image'].includes(b.type))throw Error('Ungültiger Typ');const content=String(b.content||'').trim();if(!content||content.length>4000)throw Error('Inhalt fehlt oder ist zu lang');if(b.type==='image'&&!['http:','https:'].includes(new URL(content).protocol))throw Error('Ungültiger Bildlink');return {id:crypto.randomUUID(),type:b.type,content,x:num(b.x,10,0,100),y:num(b.y,10,0,100),w:num(b.w,80,2,100),h:num(b.h,20,2,100),font:num(b.font,5,1,25),color:color(b.color,'#ffffff'),bg:color(b.bg,'#222c3c'),transparent:!!b.transparent,visible:b.visible!==false};});
    broadcastSync();broadcasts.clear();for(const b of items)broadcasts.set(b.id,b);broadcastSync();return {count:items.filter(b=>b.visible).length};
  });
  handle('host-broadcast-status',async()=>({receivers:[...io.sockets.sockets.values()].filter(s=>s.data.broadcastOBS).length,items:[...broadcasts.values()]}));
  handle('host-broadcast-remove',async p=>{broadcasts.delete(p.id);broadcastSync();return {};});
  handle('host-broadcast-clear',async()=>{broadcasts.clear();broadcastSync();return {};});
  const openQuiz=async p=>{if(quiz?.open&&p.replaceId!==quiz.id)throw Error('Bitte aktuelle Aufgabe schließen');if(!modes.has(p.mode))throw Error('Unbekannter Modus');const options=Array.isArray(p.options)?p.options.map(x=>String(x).trim().slice(0,200)).filter(Boolean):[];if(['single','multiple'].includes(p.mode)&&(options.length<2||options.length>8))throw Error('2–8 Antwortmöglichkeiten erforderlich');const eligible=[...connectedPlayers.values()].filter(x=>!Array.isArray(p.targets)||p.targets.includes(x.id)).map(x=>x.id);const q={id:crypto.randomUUID(),mode:p.mode,question:String(p.question||'').slice(0,2000),options,open:true,range:p.mode==='number'&&!!p.range,rangeRule:['exact','inside','overlap'].includes(p.rangeRule)?p.rangeRule:'exact',resolution:'manual',allowChange:!!p.allowChange,eligible,allPlayers:!Array.isArray(p.targets),answers:new Map(),key:null,points:{right:Number(p.right),wrong:Number(p.wrong)},scoring:['multiple','drawing'].includes(p.mode)&&p.scoring==='partial'?'partial':'all',revealed:false,liveDrawings:new Map(),stageShown:new Set()};if(!Object.values(q.points).every(x=>Number.isFinite(x)&&Math.abs(x)<=100000))throw Error('Ungültige Punkte');if(p.key!==null&&p.key!==undefined&&['single','multiple','number','text','hybrid','writebuzz'].includes(q.mode))q.key=normalizeAnswer(['hybrid','writebuzz'].includes(q.mode)?{...q,mode:'text'}:q,p.key);q.estimate=estimateConfig(q,p.estimate);configureBalance(q.estimate);q.stageVisibility=['immediate','closed','reveal'].includes(p.stageVisibility)?p.stageVisibility:undefined;q.stageRevealMode=['all','step','manual'].includes(p.stageRevealMode)?p.stageRevealMode:undefined;q.stageDelay=Math.max(1,Math.min(30,Number(p.stageDelay)||stageSettings().revealDelay));if(q.mode==='writebuzz'){q.startedAt=Date.now();q.allowChange=false;cancelBuzzDelay();buzzes=[];roundOpen=false;roundStart=null;}quiz=q;broadcastState();quizBroadcast();return {};};
  handle('host-quiz-open',openQuiz);
  handle('host-queue-get',async()=>({items:profiles.active().settings?.taskQueue||[]}));
  handle('host-queue-change',async p=>{const profileId=profiles.active().id;let items;if(p.action==='start'){const item=(profiles.active().settings?.taskQueue||[]).find(x=>x.id===p.id);if(!item)throw Error('Aufgabe fehlt');await openQuiz({...item.task,replaceId:p.replaceId});p={...p,action:'delete'};}await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===profileId);profile.settings||={};items=profile.settings.taskQueue||=[];const i=items.findIndex(x=>x.id===p.id);if(p.action==='save'){if(!p.task||!modes.has(p.task.mode)||JSON.stringify(p.task).length>15000)throw Error('Ungültige Aufgabe');if(p.id&&i<0)throw Error('Aufgabe fehlt');const item={id:p.id||crypto.randomUUID(),task:p.task};if(i<0)items.push(item);else items[i]=item;}else{if(i<0)throw Error('Aufgabe fehlt');if(p.action==='delete')items.splice(i,1);else if(p.action==='copy')items.splice(i+1,0,{id:crypto.randomUUID(),task:items[i].task});else if(p.action==='move'){const [item]=items.splice(i,1);items.splice(Math.max(0,Math.min(items.length,Number(p.index)||0)),0,item);}else if(p.action==='start'){throw Error('Interner Startfehler');}else throw Error('Unbekannte Aktion');}if(items.length>500||JSON.stringify(items).length>1000000)throw Error('Warteschlange zu groß');});return {items};});
  handle('host-quiz-edit',async p=>{if(!quiz?.open||p.id!==quiz.id)throw Error('Aufgabe nicht mehr offen');const options=Array.isArray(p.options)?p.options.map(x=>String(x).trim().slice(0,200)):[];if(options.length!==quiz.options.length||options.some(x=>!x))throw Error('Antwortanzahl darf sich nicht ändern');const points={right:Number(p.right),wrong:Number(p.wrong)};if(!Object.values(points).every(x=>Number.isFinite(x)&&Math.abs(x)<=100000))throw Error('Ungültige Punkte');const key=p.key==null?null:normalizeAnswer(['hybrid','writebuzz'].includes(quiz.mode)?{...quiz,mode:'text'}:quiz,p.key);const nextEstimate=estimateConfig({...quiz,key},p.estimate);const question=String(p.question||'').slice(0,2000);if(question!==quiz.question||JSON.stringify(options)!==JSON.stringify(quiz.options)){quiz.answers.clear();if(quiz.mode==='writebuzz'){buzzes=[];quiz.startedAt=Date.now();broadcastState();}quiz.revision=(quiz.revision||0)+1;}quiz.question=question;quiz.options=options;quiz.key=key;quiz.points=points;quiz.estimate=nextEstimate;configureBalance(nextEstimate);quizBroadcast();return {};});
  socket.on('quiz-drawing-live',p=>{if(!p||!quiz?.open||!['drawing','hybrid','writebuzz'].includes(quiz.mode)||p.id!==quiz.id||!connectedPlayers.has(socket.id)||!quiz.eligible.includes(socket.id)||(quiz.answers.has(socket.id)&&!quiz.allowChange))return;try{const value=p.value===null?null:normalizeAnswer({...quiz,mode:'drawing'},p.value);for(const host of io.sockets.sockets.values())if(host.data.isHost)host.emit('quiz-drawing-live',{id:quiz.id,player:socket.id,value});(quiz.liveDrawings??=new Map()).set(socket.id,value);if(stageSettings().liveDrawing)stageSync();}catch{}});
  handle('quiz-submit',async p=>{if(!quiz?.open||p.id!==quiz.id||!connectedPlayers.has(socket.id)||!quiz.eligible.includes(socket.id))throw Error('Antwort nicht freigegeben');if((p.revision||0)!==(quiz.revision||0))throw Error('Aufgabe wurde geändert');if(quiz.answers.has(socket.id)&&!quiz.allowChange)throw Error('Bereits eingeloggt');const value=normalizeAnswer(quiz,p.value);if(quiz.mode==='writebuzz'){const player=connectedPlayers.get(socket.id);if(player.buzzerLocked||getTeam(player.teamId||'')?.buzzerLocked)throw Error('Buzzer gesperrt');const now=Date.now();const buzz={socketId:socket.id,name:player.name,teamId:player.teamId||'',timeMs:now-quiz.startedAt,serverTimestamp:now};quiz.answers.set(socket.id,{value,timeMs:buzz.timeMs});buzzes.push(buzz);socket.emit('buzz-confirmed',buzz);io.emit('buzz-event',buzz);broadcastState();}else quiz.answers.set(socket.id,{value});quizBroadcast();return {};});
  handle('host-quiz-action',async p=>{if(!quiz||p.id!==quiz.id)throw Error('Aufgabe nicht mehr aktuell');if(p.action==='balance-reset'||p.action==='balance-set'){if(!balanceConfig)throw Error('Kein Guthaben');const n=Number(p.value);if(p.action==='balance-reset'){for(const id of connectedPlayers.keys())balances.set(id,balanceConfig.start);}else{if(!connectedPlayers.has(p.target)||!Number.isFinite(n)||(!balanceConfig.negative&&n<0))throw Error('Ungültiges Guthaben');balances.set(p.target,n);}}else if(p.action==='close'){if(!quiz.open)throw Error('Bereits geschlossen');quiz.open=false;} else if(p.action==='clear'){quiz=null;quizBroadcast();return {};}else if(p.action==='reopen'){if(quiz.open||quiz.revealed||quiz.stageShown?.size||[...quiz.answers.values()].some(a=>a.graded!==undefined||a.marks?.length))throw Error('Bereits aufgedeckte oder bewertete Runde kann nicht wieder geöffnet werden');quiz.open=true;}else if(p.action==='reveal-one'){if(quiz.open||!quiz.answers.has(p.target))throw Error('Zuerst schließen');(quiz.stageShown??=new Set()).add(p.target);}else if(p.action==='reveal-all'){if(quiz.open)throw Error('Zuerst schließen');quiz.revealed=true;quiz.stageCount=quiz.answers.size;clearInterval(stageRevealTimer);}else if(p.action==='reveal'){if(quiz.open)throw Error('Zuerst schließen');quiz.revealed=true;stageRevealStart();}else if(p.action==='permission'){if(!quiz.open)throw Error('Aufgabe geschlossen');quiz.allPlayers=p.all===true;quiz.eligible=[...connectedPlayers.keys()].filter(id=>quiz.allPlayers||(Array.isArray(p.targets)&&p.targets.includes(id)));}else if(p.action==='correct-grade'){if(quiz.open)throw Error('Zuerst schließen');const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded===undefined)throw Error('Keine Wertung');if(quiz.estimate?.mode==='difference'){balances.set(p.target,(balances.get(p.target)??balanceConfig.start)+(a.debit||0));delete a.debit;delete a.graded;if(p.correct===true){a.graded=true;a.award=0;a.debit=0;}else debit(p.target,a);}else{player.score-=a.award||0;delete a.graded;delete a.partial;delete a.marks;quizGrade(p.target,p.correct===true);}}else if(p.action==='grade'){if(quiz.estimate?.mode==='difference')throw Error('Bitte automatisch auflösen');if(quiz.open)throw Error('Zuerst schließen');if(['multiple','drawing'].includes(quiz.mode)&&quiz.scoring==='partial'){
const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded!==undefined)throw Error('Antwort fehlt oder bereits gewertet');const marks=a.marks??(a.marks=[]);if(marks.length>=(quiz.mode==='drawing'?100:a.value.length))throw Error('Alle ausgewählten Antworten bereits bewertet');const correct=p.correct===true;marks.push(correct);const delta=correct?quiz.points.right:quiz.points.wrong;a.award=(a.award??0)+delta;player.score+=delta;
}else {const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(a&&player&&a.graded!==undefined){player.score-=a.award||0;delete a.graded;delete a.partial;delete a.marks;}quizGrade(p.target,p.correct===true,quiz.estimate?.mode==='ranking'?rankingAward(a):undefined);}}else if(p.action==='undo-partial'||p.action==='finish-partial'){if(quiz.open||!['multiple','drawing'].includes(quiz.mode)||quiz.scoring!=='partial')throw Error('Keine manuelle Teilwertung');const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded!==undefined||!a.marks?.length)throw Error('Keine offene Teilwertung');if(p.action==='undo-partial'){const delta=a.marks.pop()?quiz.points.right:quiz.points.wrong;a.award-=delta;player.score-=delta;}else{if(quiz.mode==='multiple'&&a.marks.length!==a.value.length)throw Error('Bitte alle ausgewählten Antworten bewerten');const hits=a.marks.filter(Boolean).length;a.graded=hits===(quiz.mode==='drawing'?a.marks.length:a.value.length)&&(quiz.key===null||hits===quiz.key.length);a.partial=!a.graded&&hits>0;}}else if(p.action==='auto'){if(quiz.open||quiz.key===null)throw Error('Aufgabe schließen und Lösung angeben');autoGrade();quiz.revealed=true;stageRevealStart();}else throw Error('Unbekannte Aktion');broadcastState();quizBroadcast();return {};});
  handle('host-profiles',async()=>({...profiles.list(),updateEnabled:updater.enabled,version:VERSION,deployEnabled:!!process.env.RENDER_DEPLOY_HOOK}));
  handle('host-profile-save',async p=>{await profiles.change(d=>{const target=d.profiles.find(x=>x.id===p.id);if(!target)throw Error('Profil fehlt');if(p.layout && JSON.stringify(p.layout).length<500000)target.layout=p.layout;});return {};});
  handle('host-profile-action',async p=>{if(connectedPlayers.size)throw Error('Bitte zuerst alle Spieler abmelden.');await profiles.change(d=>{const target=d.profiles.find(x=>x.id===p.id);if(p.action==='select'){if(!target)throw Error('Profil fehlt');d.active=target.id;}else if(p.action==='create'||p.action==='duplicate'){const name=cleanName(p.name);if(!name)throw Error('Name fehlt');const n=p.action==='duplicate'&&target?structuredClone(target):{layout:null,settings:{},color:'#f97316'};n.id=profiles.id();n.name=name;d.profiles.push(n);d.active=n.id;}else if(p.action==='rename'){if(!target)throw Error('Profil fehlt');target.name=cleanName(p.name,target.name);if(/^#[0-9a-f]{6}$/i.test(p.color||''))target.color=p.color;}else if(p.action==='delete'){if(!target||target.id==='musiklex'||target.id===d.active)throw Error('Aktives Profil oder Standardprofil kann nicht gelöscht werden');d.profiles=d.profiles.filter(x=>x.id!==target.id);}else if(p.action==='reset'){if(target)target.layout=null;}else throw Error('Unbekannte Aktion');});if(['select','create','duplicate'].includes(p.action)){clearCustomSession();quiz=null;quizBroadcast();cancelBuzzDelay();roundOpen=false;roundStart=null;buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';teams=structuredClone(profiles.active().settings?.teams||[{id:'team-1',name:'Team 1',color:'#3b82f6'},{id:'team-2',name:'Team 2',color:'#ef4444'}]);teams.forEach(t=>t.buzzerLocked=false);nextTeamId=3;}broadcastState();return profiles.list();});
  handle('host-metric-config',async p=>{
    const profileId=profiles.active().id;
    await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===profileId);profile.settings ||= {};const list=profile.settings.metrics ||= [];const i=list.findIndex(m=>m.id===p.id);
      if(p.action==='delete'){if(i<0)throw Error('Wertung fehlt');list.splice(i,1);return;}
      if(p.action!=='save')throw Error('Unbekannte Aktion');
      const name=cleanName(p.name),unit=String(p.unit||'').slice(0,12),min=Number(p.min),max=Number(p.max),start=Number(p.start),step=Number(p.step);
      if(!name||![min,max,start,step].every(Number.isFinite)||min>max||start<min||start>max||step<=0||Math.max(Math.abs(min),Math.abs(max),step)>1e9)throw Error('Ungültige Einstellungen');
      const scope=p.scope==='team'?'team':'player';if(i>=0&&list[i].scope!==scope)throw Error('Für einen anderen Wertungstyp bitte eine neue Wertung erstellen.');
      const m={id:i>=0?list[i].id:profiles.id(),name,unit,min,max,start,step,scope,visibility:['host','own','all'].includes(p.visibility)?p.visibility:'host',color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#f97316'};
      if(i>=0)list[i]=m;else{if(list.length>=30)throw Error('Maximal 30 zusätzliche Wertungen');list.push(m);}
    });
    scoreHistory.length=0;for(const m of metrics())for(const t of targets(m)){const k=valueKey(m,t.id);if(customValues.has(k))customValues.set(k,bounded(m,customValues.get(k)));}broadcastState();return {};
  });
  handle('host-metric-value',async p=>{const m=metrics().find(x=>x.id===p.id);if(!m)throw Error('Wertung fehlt');const ts=targets(m).filter(t=>p.target==='all'||t.id===p.target);if(!ts.length)throw Error('Teilnehmer fehlt');const changes=[];
    if(!['add','subtract','set','reset','transfer'].includes(p.action))throw Error('Unbekannte Aktion');
    if(p.action==='set'&&!Number.isFinite(Number(p.value)))throw Error('Ungültiger Wert');
    if(p.action==='transfer'){const dest=metrics().find(x=>x.id===p.destination&&x.scope===m.scope&&x.id!==m.id);const factor=Number(p.value);if(!dest||!Number.isFinite(factor)||Math.abs(factor)>1e6)throw Error('Ungültige Übertragung');for(const t of ts)setMetric(dest,t.id,valueOf(dest,t.id)+valueOf(m,t.id)*factor,changes);}
    else for(const t of ts)setMetric(m,t.id,p.action==='reset'?m.start:p.action==='set'?Number(p.value):valueOf(m,t.id)+(p.action==='add'?m.step:-m.step),changes);
    record(changes);broadcastState();return {};
  });
  handle('host-metric-undo',async()=>{const h=scoreHistory.pop();if(h&&h.profile===profiles.active().id)for(const c of h.changes)customValues.set(c.key,c.before);broadcastState();return {};});
  handle('host-save-teams',async()=>{const id=profiles.active().id;const snapshot=teams.map(({id,name,color})=>({id,name,color}));await profiles.change(d=>{const p=d.profiles.find(x=>x.id===id);p.settings ||= {};p.settings.teams=snapshot;});return {};});
  handle('host-backup',async()=>({data:profiles.data}));
  let maintenancePending=false;
  handle('host-maintenance',async p=>{if(maintenancePending)throw Error('Aktion läuft bereits');if(connectedPlayers.size||roundOpen)throw Error('Bitte Runde schließen und alle Spieler abmelden.');if(!profiles.remote)throw Error('Dauerhafte Datenbank erforderlich');maintenancePending=true;try{await profiles.change(()=>{});if(p.action==='restart'){setTimeout(()=>process.exit(0),1000);return {};}if(p.action==='deploy'){await updater.deploy();return {};}throw Error('Unbekannte Aktion');}finally{if(p.action!=='restart')maintenancePending=false;}});
  handle('host-update-install',async p=>{if(updatePending)throw Error('Update läuft bereits');updatePending=true;try{if(!updater.enabled)throw Error('GitHub-Anbindung fehlt');await profiles.change(()=>{});cancelBuzzDelay();roundOpen=false;roundStart=null;buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';quiz=null;for(const id of [...connectedPlayers.keys()]){const player=io.sockets.sockets.get(id);connectedPlayers.delete(id);if(player){player.emit('update-disconnect');player.disconnect(true);}}broadcastState();quizBroadcast();return await updater.install(p.zip);}finally{updatePending=false;}});
  socket.emit('state', {...publicState(),chat:chatConfig(),metrics:metricState(false,socket.id)});socket.emit('quiz-state',quizView(socket));

  socket.on('join-player', (name) => {
    if(updatePending){socket.emit('update-disconnect');socket.disconnect(true);return;}
    const nameClean = cleanName(name);
    if (!nameClean) return;

    const existing = connectedPlayers.get(socket.id);
    connectedPlayers.set(socket.id, {
      id: socket.id,
      name: nameClean,
      score: existing?.score ?? 0,
      teamId: existing?.teamId ?? '',
      lockedUntil: existing?.lockedUntil ?? 0,
      buzzerLocked: existing?.buzzerLocked ?? false,
      avatar: existing?.avatar ?? '',
      tribuneVisible: existing?.tribuneVisible ?? true
    });
    if(balanceConfig&&!balances.has(socket.id))balances.set(socket.id,balanceConfig.start);
    if(quiz?.open&&quiz.allPlayers&&!quiz.eligible.includes(socket.id))quiz.eligible.push(socket.id);
    broadcastState();quizBroadcast();
  });

  socket.on('buzz', () => {
    const player = connectedPlayers.get(socket.id);
    if (!player) return;

    if(quiz && (quiz.mode!=='buzzer'||!quiz.open||!quiz.eligible.includes(socket.id)))return;
    const now = Date.now();
    const team = getTeam(player.teamId || '');
    if (player.buzzerLocked || team?.buzzerLocked) {
      socket.emit('buzz-disabled', { reason: player.buzzerLocked ? 'player' : 'team' });
      return;
    }

    // Vor dem Start der Runde zählt ein Buzz als Frühstart.
    if (!roundOpen) {
      if (roundStart !== null) return; // Nach dem Sperren einer laufenden Runde ignorieren.
      if (earlyBuzzes.some((b) => b.socketId === socket.id)) return;

      const penaltyMs = Math.round(earlyBuzzPenaltySeconds * 1000);
      if (penaltyMs > 0) {
        player.lockedUntil = Math.max(player.lockedUntil || 0, now + penaltyMs);
      }

      const earlyBuzz = {
        socketId: socket.id,
        name: player.name,
        teamId: player.teamId || '',
        serverTimestamp: now,
        lockedUntil: player.lockedUntil || 0
      };
      earlyBuzzes.push(earlyBuzz);
      socket.emit('early-buzz-confirmed', earlyBuzz);
      io.emit('early-buzz-event', earlyBuzz);
      broadcastState();
      return;
    }

    if (!roundStart) return;
    if ((player.lockedUntil || 0) > now) {
      socket.emit('buzz-locked', { lockedUntil: player.lockedUntil });
      return;
    }
    if (buzzes.some((b) => b.socketId === socket.id)) return;

    const buzz = {
      socketId: socket.id,
      name: player.name,
      teamId: player.teamId || '',
      timeMs: now - roundStart,
      serverTimestamp: now
    };

    buzzes.push(buzz);
    buzzes.sort((a, b) => a.serverTimestamp - b.serverTimestamp);

    // Der Antworttimer startet beim ersten gültigen Buzz der Runde.
    if (answerTimerEnabled && answerTimerStartedAt === null) {
      answerTimerStartedAt = now;
      answerTimerBuzzSocketId = socket.id;
    }

    socket.emit('buzz-confirmed', buzz);
    io.emit('buzz-event', buzz);
    broadcastState();
  });

  socket.on('host-wrong-buzz', ({delay}={}) => {
    if(!socket.data.isHost||buzzDelayTimer||!buzzes.length||quiz?.mode==='writebuzz')return;
    const first=connectedPlayers.get(buzzes[0].socketId);
    if(first)first.buzzerLocked=true;
    buzzes=[]; answerTimerStartedAt=null; answerTimerBuzzSocketId='';
    if(delay){
      roundOpen=false; roundStart=Date.now();
      const ms=3000+Math.floor(Math.random()*2001);buzzDelayUntil=Date.now()+ms;
      buzzDelayTimer=setTimeout(()=>{cancelBuzzDelay();roundStart=Date.now();roundOpen=true;broadcastState();},ms);
    }else{roundStart=Date.now();roundOpen=true;}
    broadcastState();
  });

  socket.on('host-start', () => {
    cancelBuzzDelay();
    buzzes = [];
    roundStart = Date.now();
    roundOpen = true;
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    broadcastState();
  });

  socket.on('host-close', () => {
    cancelBuzzDelay();
    roundOpen = false;
    broadcastState();
  });

  socket.on('host-reset', () => {
    cancelBuzzDelay();
    quiz=null;quizBroadcast();
    roundOpen = false;
    roundStart = null;
    buzzes = [];
    earlyBuzzes = [];
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    for (const player of connectedPlayers.values()) {
      player.lockedUntil = 0;
      player.buzzerLocked = false;
    }
    for (const team of teams.values()) team.buzzerLocked = false;
    broadcastState();
  });

  socket.on('host-rename-player', ({ id, name }) => {
    const player = connectedPlayers.get(String(id || ''));
    const nameClean = cleanName(name);
    if (!player || !nameClean) return;

    const oldName = player.name;
    player.name = nameClean;
    buzzes.forEach((buzz) => {
      if (buzz.socketId === player.id || buzz.name === oldName) buzz.name = nameClean;
    });
    earlyBuzzes.forEach((buzz) => {
      if (buzz.socketId === player.id || buzz.name === oldName) buzz.name = nameClean;
    });
    broadcastState();
  });

  socket.on('host-set-player-team', ({ id, teamId }) => {
    const player = connectedPlayers.get(String(id || ''));
    const nextTeamId = String(teamId || '');
    if (!player) return;
    if (nextTeamId && !getTeam(nextTeamId)) return;

    player.teamId = nextTeamId;
    buzzes.forEach((buzz) => {
      if (buzz.socketId === player.id) buzz.teamId = nextTeamId;
    });
    earlyBuzzes.forEach((buzz) => {
      if (buzz.socketId === player.id) buzz.teamId = nextTeamId;
    });
    broadcastState();
  });

  socket.on('host-add-team', (name) => {
    if (teams.length >= 12) return;
    const id = `team-${profiles.id()}`;
    teams.push({ id, name: cleanName(name, `Team ${teams.length + 1}`), score: 0, color: '#8b5cf6', buzzerLocked: false });
    broadcastState();
  });

  socket.on('host-rename-team', ({ id, name }) => {
    const team = getTeam(String(id || ''));
    if (!team) return;
    team.name = cleanName(name, team.name);
    broadcastState();
  });

  socket.on('host-delete-team', (id) => {
    const teamId = String(id || '');
    if (!getTeam(teamId)) return;
    teams = teams.filter((team) => team.id !== teamId);
    for (const player of connectedPlayers.values()) {
      if (player.teamId === teamId) player.teamId = '';
    }
    buzzes.forEach((buzz) => { if (buzz.teamId === teamId) buzz.teamId = ''; });
    earlyBuzzes.forEach((buzz) => { if (buzz.teamId === teamId) buzz.teamId = ''; });
    broadcastState();
  });


  socket.on('host-set-team-color', ({ id, color }) => {
    const team = getTeam(String(id || ''));
    const clean = String(color || '').trim();
    if (!team || !/^#[0-9a-fA-F]{6}$/.test(clean)) return;
    team.color = clean;
    broadcastState();
  });

  socket.on('host-move-team', ({ id, direction }) => {
    const index = teams.findIndex(t => t.id === String(id || ''));
    if (index < 0) return;
    const target = index + (Number(direction) < 0 ? -1 : 1);
    if (target < 0 || target >= teams.length) return;
    [teams[index], teams[target]] = [teams[target], teams[index]];
    broadcastState();
  });

  socket.on('host-reorder-team', ({ id, beforeId }) => {
    const from = teams.findIndex(t => t.id === String(id || ''));
    if (from < 0) return;
    const [team] = teams.splice(from, 1);
    if (!beforeId) teams.push(team);
    else {
      const to = teams.findIndex(t => t.id === String(beforeId));
      if (to < 0) teams.push(team); else teams.splice(to, 0, team);
    }
    broadcastState();
  });


  socket.on('host-set-player-buzzer-lock', ({ id, locked }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    player.buzzerLocked = Boolean(locked);
    broadcastState();
  });

  socket.on('host-set-team-buzzer-lock', ({ id, locked }) => {
    const team = getTeam(String(id || ''));
    if (!team) return;
    team.buzzerLocked = Boolean(locked);
    broadcastState();
  });

  socket.on('host-send-message', ({ message, playerIds, teamIds, allPlayers }) => {
    const text = cleanMessage(message);
    if (!text) return;

    const selectedPlayers = new Set(Array.isArray(playerIds) ? playerIds.map(String) : []);
    const selectedTeams = new Set(Array.isArray(teamIds) ? teamIds.map(String) : []);
    const recipients = new Set();

    for (const player of connectedPlayers.values()) {
      if (allPlayers || selectedPlayers.has(player.id) || (player.teamId && selectedTeams.has(player.teamId))) {
        recipients.add(player.id);
      }
    }

    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      message: text,
      sentAt: Date.now()
    };

    recipients.forEach((socketId) => {io.to(socketId).emit('host-message', payload);io.to(socketId).emit('chat-message',{...payload,from:'Host',to:connectedPlayers.get(socketId)?.name||'Spieler'});});socket.emit('chat-message',{...payload,from:'Host',to:[...recipients].map(id=>connectedPlayers.get(id)?.name).join(', ')});
    socket.emit('host-message-sent', { count: recipients.size, message: text, sentAt: payload.sentAt });
  });


  socket.on('host-set-player-buzz-details', (value) => {
    showPlayerBuzzDetails = Boolean(value);
    broadcastState();
  });

  socket.on('host-set-game-info', ({ name, rules }) => {
    currentGameName = String(name || '').trim().slice(0, 80);
    currentGameRules = String(rules || '').trim().slice(0, 1500);
    broadcastState();
  });


  socket.on('host-set-answer-timer', ({ enabled, seconds }) => {
    answerTimerEnabled = Boolean(enabled);
    const parsed = Number(String(seconds).replace(',', '.'));
    if (Number.isFinite(parsed)) answerTimerSeconds = Math.max(1, Math.min(120, parsed));
    if (!answerTimerEnabled) {
      answerTimerStartedAt = null;
      answerTimerBuzzSocketId = '';
    }
    broadcastState();
  });

  socket.on('host-restart-answer-timer', () => {
    if (!answerTimerEnabled) return;
    // Gleiche antwortende Person bekommt die volle eingestellte Zeit erneut.
    if (!answerTimerBuzzSocketId && buzzes.length) answerTimerBuzzSocketId = buzzes[0].socketId;
    if (!answerTimerBuzzSocketId) return;
    answerTimerStartedAt = Date.now();
    broadcastState();
  });

  socket.on('host-next-answer-timer', () => {
    if (!answerTimerEnabled || !buzzes.length) return;
    const currentIndex = buzzes.findIndex((b) => b.socketId === answerTimerBuzzSocketId);
    const nextIndex = currentIndex < 0 ? 0 : currentIndex + 1;
    if (nextIndex >= buzzes.length) {
      // Niemand mehr in der Buzz-Reihenfolge: Timer beenden, statt wieder bei #1 anzufangen.
      answerTimerStartedAt = null;
      answerTimerBuzzSocketId = '';
    } else {
      answerTimerBuzzSocketId = buzzes[nextIndex].socketId;
      answerTimerStartedAt = Date.now();
    }
    broadcastState();
  });

  socket.on('host-reset-answer-timer', () => {
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    broadcastState();
  });

  socket.on('host-set-player-tribune-display', (value) => {
    showPlayerTribune = Boolean(value);
    broadcastState();
  });

  socket.on('host-set-player-tribune-visible', ({ id, visible }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    player.tribuneVisible = Boolean(visible);
    broadcastState();
  });

  socket.on('host-set-player-avatar', ({ id, dataUrl }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    const value = String(dataUrl || '');
    if (!value) {
      player.avatar = '';
      broadcastState();
      return;
    }
    if (!/^data:image\/(?:png|jpeg|webp);base64,/i.test(value) || value.length > 700000) return;
    player.avatar = value;
    broadcastState();
  });

  socket.on('host-play-sound', ({ sound, share }) => {
    const allowed = new Set(['correct','wrong','nextQuestion','nextMainRound','countdown5','timeup','buzzer']);
    const name = String(sound || '');
    if (!allowed.has(name)) return;
    if (share) io.emit('soundboard-play', { sound: name });
    else socket.emit('soundboard-play', { sound: name });
  });

  socket.on('host-set-point-value', (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    pointValue = Math.max(0, Math.min(9999, Math.abs(parsed)));
    broadcastState();
  });

  socket.on('host-set-early-penalty', (value) => {
    const parsed = Number(String(value).replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    earlyBuzzPenaltySeconds = Math.max(0, Math.min(60, parsed));

    // Falls die Sperrzeit während eines Tests geändert wird, keine alte
    // (z. B. 60-Sekunden-)Sperre weiterlaufen lassen. Bereits gesperrte
    // Frühstarter bekommen ab jetzt exakt die neu eingestellte Dauer.
    const now = Date.now();
    for (const player of connectedPlayers.values()) {
      if ((player.lockedUntil || 0) > now) {
        player.lockedUntil = earlyBuzzPenaltySeconds > 0
          ? now + Math.round(earlyBuzzPenaltySeconds * 1000)
          : 0;
      }
    }
    earlyBuzzes.forEach((buzz) => {
      const player = connectedPlayers.get(buzz.socketId);
      buzz.lockedUntil = player?.lockedUntil || 0;
    });

    broadcastState();
  });

  socket.on('host-kick-player', ({ id }) => {
    const playerId = String(id || '');
    const player = connectedPlayers.get(playerId);
    if (!player) return;

    connectedPlayers.delete(playerId);if(quiz){quiz.eligible=quiz.eligible.filter(x=>x!==playerId);quiz.answers.delete(playerId);quizBroadcast();}
    buzzes = buzzes.filter((buzz) => buzz.socketId !== playerId);
    earlyBuzzes = earlyBuzzes.filter((buzz) => buzz.socketId !== playerId);
    if (answerTimerBuzzSocketId === playerId) {
      answerTimerBuzzSocketId = '';
      answerTimerStartedAt = null;
    }
    io.to(playerId).emit('kicked');
    broadcastState();
  });

  socket.on('host-change-score', ({ id, direction }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    const sign = Number(direction) < 0 ? -1 : 1;
    player.score += sign * pointValue;
    broadcastState();
  });

  socket.on('host-set-score', ({ id, score }) => {
    const player = connectedPlayers.get(String(id || ''));
    const parsed = Number(score);
    if (!player || !Number.isFinite(parsed)) return;
    player.score = Math.max(-999999, Math.min(999999, parsed));
    broadcastState();
  });

  socket.on('disconnect', () => {
    connectedPlayers.delete(socket.id);if(quiz){quiz.eligible=quiz.eligible.filter(x=>x!==socket.id);quiz.answers.delete(socket.id);quizBroadcast();}
    broadcastState();
  });
});

const PORT = process.env.PORT || 3000;
profiles.load().then(()=>{if(Array.isArray(profiles.active().settings?.teams))teams=structuredClone(profiles.active().settings.teams).map(t=>({...t,buzzerLocked:false}));return server.listen(PORT, () => {
  console.log(`SHOWLEX läuft auf Port ${PORT}`);
});}).catch(e=>{console.error(e.message);process.exit(1);});
