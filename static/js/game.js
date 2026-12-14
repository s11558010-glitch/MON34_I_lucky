import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const COLORS = [0xf06f91, 0x4aaea0, 0x6e88d7, 0xe5a344];
let gameState = null, busy = false, skipAnimation = false, topView = false;
let scene, camera, renderer, controlsTarget, tokenGroups = [], tileMeshes = [], highlightMesh;
const stage = $('stage');

function tileCoord(pos) {
  if (pos <= 0) return new THREE.Vector3(-5.7, 0.24, -2.5);
  const row = Math.floor((pos - 1) / 8);
  let col = (pos - 1) % 8;
  if (row % 2 === 1) col = 7 - col;
  return new THREE.Vector3((col - 3.5) * 1.25, 0.25, (row - 2) * 1.25);
}
function textTexture(text, bg, fg='#3d4050', size=128) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0,0,size,size);
  ctx.fillStyle = fg; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font = `800 ${text.length > 2 ? 35 : 52}px Arial`; ctx.fillText(text,size/2,size/2+2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function roundedTile(pos) {
  const isQuiz=[7,13,20,26,34].includes(pos), target={6:1,15:1,17:1,25:-1,30:1,33:-1,37:-1}[pos];
  let color = isQuiz ? '#ffe0e9' : target===1 ? '#d9f3eb' : target===-1 ? '#ffe8cb' : pos>=36 ? '#ffedb7' : '#fffaf0';
  let edge = isQuiz ? 0xe8a2b7 : target===1 ? 0x81cdb8 : target===-1 ? 0xe9b16e : 0xe7d7bd;
  const geo = new THREE.BoxGeometry(pos>=36?1.19:1.08, .22, pos>=36?1.19:1.08);
  const mat = new THREE.MeshStandardMaterial({color:color, roughness:.78, metalness:.02});
  const mesh = new THREE.Mesh(geo,mat); mesh.position.copy(tileCoord(pos)); mesh.position.y=.12; mesh.castShadow=true; mesh.receiveShadow=true;
  mesh.userData.pos=pos; scene.add(mesh); tileMeshes.push(mesh);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.65,.65), new THREE.MeshBasicMaterial({map:textTexture(String(pos),color,'#4d5362'),transparent:false}));
  label.rotation.x=-Math.PI/2; label.position.set(mesh.position.x,.238,mesh.position.z); scene.add(label);
  if (isQuiz || target) {
    const mark = isQuiz ? '?' : target===1 ? '↗' : '↙';
    const badge = new THREE.Mesh(new THREE.CircleGeometry(.16,24), new THREE.MeshBasicMaterial({color:isQuiz?0xf08eaa:target===1?0x66bda6:0xe9a354}));
    badge.rotation.x=-Math.PI/2; badge.position.set(mesh.position.x+.35,.245,mesh.position.z-.34); scene.add(badge);
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(.18,.18),new THREE.MeshBasicMaterial({map:textTexture(mark,'#ffffff','#ffffff',64),transparent:true}));
    glyph.rotation.x=-Math.PI/2; glyph.position.set(mesh.position.x+.35,.25,mesh.position.z-.34); scene.add(glyph);
  }
}
function makeToken(color) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.24,.28,.10,24),new THREE.MeshStandardMaterial({color:0xf9f3e8,roughness:.5})); base.position.y=.28; group.add(base);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.16,.28,4,8),new THREE.MeshStandardMaterial({color,roughness:.42})); body.position.y=.53; body.castShadow=true; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15,18,14),new THREE.MeshStandardMaterial({color:0xffd6b8,roughness:.55})); head.position.y=.79; head.castShadow=true; group.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(.14,.24,16),new THREE.MeshStandardMaterial({color,roughness:.4})); hat.position.y=1.0; hat.castShadow=true; group.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(.045,12,10),new THREE.MeshStandardMaterial({color:0xfff2c7})); pom.position.y=1.13; group.add(pom);
  scene.add(group); return group;
}
function addMarketDecor() {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(11.6,.25,7.9),new THREE.MeshStandardMaterial({color:0xf0dfc9,roughness:.95})); floor.position.set(0,-.18,0); floor.receiveShadow=true; scene.add(floor);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(11.9,.12,8.2),new THREE.MeshStandardMaterial({color:0xd9bda0})); trim.position.set(0,-.31,0); scene.add(trim);
  // 後景市集棚與旗串，保持低對比，避免干擾格號。
  for(let i=0;i<5;i++){
    const x=-5.3+i*2.65;
    const postMat=new THREE.MeshStandardMaterial({color:0xd4b8a2,roughness:.8});
    const p1=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,1.55,10),postMat); p1.position.set(x,.78,-4.15); scene.add(p1);
    const p2=p1.clone(); p2.position.x=x+.9; scene.add(p2);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(1.15,.12,.7),new THREE.MeshStandardMaterial({color:[0xf1c5cf,0xd0e7dc,0xf3dfac,0xcbd7ed,0xe8d2c1][i],roughness:.8})); roof.position.set(x+.45,1.55,-4.15); scene.add(roof);
  }
  const poleMat=new THREE.MeshStandardMaterial({color:0xc7a58c});
  for(let i=0;i<9;i++){
    const x=-4.8+i*1.2;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.9,8),poleMat); pole.position.set(x,2.05,-3.25); scene.add(pole);
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(.42,.26),new THREE.MeshStandardMaterial({color:[0xf3a7ba,0x8ecfbd,0xf4d17c,0xaebfe8][i%4],side:THREE.DoubleSide,roughness:.9})); flag.position.set(x+.19,2.22,-3.25); scene.add(flag);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.65,.55,.12),new THREE.MeshStandardMaterial({color:0xf4d889})); sign.position.set(5.15,1.35,-3.55); scene.add(sign);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,1.2,12),poleMat); pole.position.set(5.15,.65,-3.55); scene.add(pole);
}
function initScene() {
  scene = new THREE.Scene(); scene.background = new THREE.Color('#f7eee3');
  camera = new THREE.PerspectiveCamera(42,stage.clientWidth/stage.clientHeight,.1,100); camera.position.set(7.7,9.5,11.8); camera.lookAt(0,0,0);
  renderer = new THREE.WebGLRenderer({antialias:true,alpha:false}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(stage.clientWidth,stage.clientHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace;
  stage.querySelector('.loading-scene')?.remove(); stage.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdce9ff,0xcbb59d,2.0));
  const key = new THREE.DirectionalLight(0xffedcf,2.5); key.position.set(-5,10,7); key.castShadow=true; key.shadow.mapSize.set(1024,1024); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd7e6ff,1.1); rim.position.set(5,5,-7); scene.add(rim);
  addMarketDecor();
  for(let p=1;p<=40;p++) roundedTile(p);
  const start = new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.15,32),new THREE.MeshStandardMaterial({color:0xe6c7d1})); start.position.copy(tileCoord(0)); start.position.y=.08; scene.add(start);
  const finish = new THREE.Mesh(new THREE.TorusGeometry(.72,.07,10,40),new THREE.MeshStandardMaterial({color:0xe4b64f,metalness:.25,roughness:.4})); finish.rotation.x=Math.PI/2; finish.position.copy(tileCoord(40)); finish.position.y=.38; scene.add(finish);
  highlightMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18,.04,1.18),new THREE.MeshBasicMaterial({color:0xff9fba,transparent:true,opacity:.75})); highlightMesh.position.y=.29; scene.add(highlightMesh);
  const animate=()=>{requestAnimationFrame(animate); if(tokenGroups.length) tokenGroups.forEach((t,i)=>{t.rotation.y=Math.sin(performance.now()*.0015+i)*.035}); renderer.render(scene,camera)}; animate();
  new ResizeObserver(()=>{if(!renderer)return;camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();if(topView){const d=Math.max(15.5,6/Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/camera.aspect);camera.position.set(0,d,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0)}renderer.setSize(stage.clientWidth,stage.clientHeight)}).observe(stage);
}
function ensureTokens(players) {
  while(tokenGroups.length<players.length) tokenGroups.push(makeToken(COLORS[tokenGroups.length]));
  tokenGroups.forEach((t,i)=>{t.visible=i<players.length;});
  syncTokens(players);
}
function syncTokens(players) {
  players.forEach((p,i)=>{const pos=tileCoord(p.pos);const offset=((i%2)*.22)-.11; tokenGroups[i].position.set(pos.x+offset,.0,pos.z+((i>>1)*.2-.1));});
  if(gameState?.players?.length){const pos=tileCoord(gameState.players[gameState.current]?.pos||0);highlightMesh.position.set(pos.x,.29,pos.z);}
}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
function tokenSpot(i,pos){const c=tileCoord(pos);return {x:c.x+((i%2)*.22-.11),z:c.z+((i>>1)*.2-.1)}}
// 單次跳躍：從 a 跳到 b（x/z 線性移動，y 用拋物線）
async function hopOnce(token,a,b,duration,height){
  const start=performance.now();
  while(true){
    const t=Math.min(1,(performance.now()-start)/duration);
    token.position.set(THREE.MathUtils.lerp(a.x,b.x,t),Math.sin(t*Math.PI)*height,THREE.MathUtils.lerp(a.z,b.z,t));
    // 落地時輕微壓扁，起跳時拉長
    const sq=1+Math.sin(t*Math.PI)*.08; token.scale.set(1/Math.sqrt(sq),sq,1/Math.sqrt(sq));
    if(t>=1)break;
    await sleep(16);
  }
  token.position.set(b.x,0,b.z); token.scale.set(1,1,1);
}
// 一格一格跳：從 from 依序跳過每一格直到 to（前進或後退皆可）
async function moveToken(playerIndex, from, to, hopMs=260, height=.45){
  const token=tokenGroups[playerIndex];
  if(skipAnimation||from===to){const p=tokenSpot(playerIndex,to);token.position.set(p.x,0,p.z);return}
  const dir=to>from?1:-1;
  let prev=tokenSpot(playerIndex,from);
  for(let pos=from+dir;;pos+=dir){
    const next=tokenSpot(playerIndex,pos);
    await hopOnce(token,prev,next,hopMs,height);
    prev=next;
    if(pos===to)break;
    await sleep(50);
  }
}
async function playEvents(next) {
  if(!gameState || !next.events?.length) return;
  const playerIndex = gameState.current;
  for(const ev of next.events){
    if(ev.type==='retreat'){
      logEvent(ev.text,'bounce');
    } else if(ev.type==='move'){
      await moveToken(playerIndex,ev.from,ev.to,260,.45);
    } else if(ev.type==='special'){
      logEvent(ev.text,'special'); await sleep(250); await moveToken(playerIndex,ev.from,ev.to,200,.55);
    } else if(ev.type==='answer'){
      if(!ev.correct) await moveToken(playerIndex,ev.from,ev.to,200,.4);
      logEvent(ev.text,ev.correct?'':'bounce');
    } else if(ev.type==='quiz'){
      logEvent(`抵達第 ${ev.tile} 格問答關卡。`,'');
    } else if(ev.type==='win'){
      logEvent(`${ev.player} 抵達終點，獲得勝利！`,'special');
    } else if(ev.type==='chain_guard') logEvent(ev.text,'bounce');
  }
}
function logEvent(text,kind=''){
  const log=$('eventLog'); if(log.querySelector('.muted')) log.innerHTML='';
  const div=document.createElement('div');div.className=`event-line ${kind}`;div.textContent=text;log.prepend(div);
}
function renderState(s){
  gameState=s; ensureTokens(s.players); syncTokens(s.players);
  $('roundLabel').textContent=`第 ${s.round} 回合`;
  $('activeName').textContent=s.winner?`🏆 ${s.winner} 獲勝！`:s.active_player;
  $('turnHint').textContent=s.winner?'嘉年華闖關完成！':s.phase==='answer'?'請完成本格問答。':'輪到這位玩家擲骰子。';
  $('diceValue').textContent=s.last_roll?s.last_roll.dice:'—';
  $('diceFace').textContent=s.last_roll?['⚀','⚁','⚂','⚃','⚄','⚅'][s.last_roll.dice-1]:'🎲';
  $('playersList').innerHTML=s.players.map((p,i)=>`<div class="player-row ${i===s.current&&!s.winner?'active':''}"><i class="player-color" style="background:#${COLORS[i].toString(16).padStart(6,'0')}"></i><b>${escapeHtml(p.name)}</b><small>${p.pos===0?'起點':`第 ${p.pos} 格`}</small></div>`).join('');
  $('setupCard').classList.add('hidden');$('playCard').classList.toggle('hidden',!!s.winner);$('restartBtn').classList.toggle('hidden',!s.winner);
  $('rollBtn').classList.toggle('hidden',s.phase!=='roll');$('quizBox').classList.toggle('hidden',s.phase!=='answer');
  $('actionText').textContent=s.phase==='answer'?'答對即可留在目前位置；答錯會退回本次擲骰前的位置。':'擲出 1～6 點，看看幸運會帶你到哪一格！';
  if(s.quiz){$('quizTile').textContent=`第 ${s.quiz.tile} 格`;$('quizQuestion').textContent=s.quiz.question;$('quizChoices').textContent=s.quiz.choices.join('\n');$('answerInput').value='';}
  if(s.winner){$('activeName').textContent=`🏆 ${s.winner} 獲勝！`;$('turnHint').textContent='第一位抵達第 40 格的玩家贏得勝利。';}
}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function api(path,data={}){const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const json=await res.json();if(!res.ok)throw new Error(json.message||json.error||'操作失敗');return json}
function setBusy(v){busy=v;['startBtn','rollBtn','answerBtn','restartBtn'].forEach(id=>{const el=$(id);if(el)el.disabled=v})}
async function startGame(){if(busy)return;setBusy(true);try{const count=Number($('playerCount').value);const names=Array.from({length:count},(_,i)=>$(`name${i}`)?.value||'');const s=await api('/api/start',{players:names});renderState(s);$('eventLog').innerHTML='';logEvent(s.message||'遊戲開始！','special');}catch(e){alert(e.message)}finally{setBusy(false)}}
async function doRoll(){if(busy||!gameState)return;setBusy(true);const before=gameState;try{const s=await api('/api/roll',{version:before.version});await playEvents(s);renderState(s);if(s.last_roll)logEvent(`${s.last_roll.player} 擲出 ${s.last_roll.dice} 點。`);}catch(e){alert(e.message);await refresh()}finally{setBusy(false)}}
async function doAnswer(){if(busy||!gameState)return;setBusy(true);try{const s=await api('/api/answer',{version:gameState.version,answer:$('answerInput').value});await playEvents(s);renderState(s);}catch(e){alert(e.message);await refresh()}finally{setBusy(false)}}
async function refresh(){try{const s=await fetch('/api/state').then(r=>r.json());if(s.started)renderState(s)}catch{}}
async function restart(){if(busy)return;setBusy(true);try{await api('/api/restart');gameState=null;tokenGroups.forEach(t=>t.visible=false);$('playCard').classList.add('hidden');$('restartBtn').classList.add('hidden');$('setupCard').classList.remove('hidden');$('activeName').textContent='準備好出發了嗎？';$('turnHint').textContent='建立玩家後，開始嘉年華冒險。';$('roundLabel').textContent='尚未開局';$('playersList').innerHTML='<p class="muted">開局後顯示玩家棋偶位置</p>';$('diceValue').textContent='—';$('diceFace').textContent='🎲';$('eventLog').innerHTML='<p class="muted">遊戲事件會顯示在這裡。</p>';}catch(e){alert(e.message)}finally{setBusy(false)}}
function buildNameFields(){const n=Number($('playerCount').value);$('nameFields').innerHTML=Array.from({length:n},(_,i)=>`<input id="name${i}" maxlength="12" placeholder="玩家 ${i+1} 名稱（可留空）">`).join('')}
$('playerCount').addEventListener('change',buildNameFields);buildNameFields();
$('startBtn').addEventListener('click',startGame);$('rollBtn').addEventListener('click',doRoll);$('answerBtn').addEventListener('click',doAnswer);$('restartBtn').addEventListener('click',restart);
$('answerInput').addEventListener('keydown',e=>{if(e.key==='Enter')doAnswer()});
$('skipAnim').addEventListener('click',()=>{skipAnimation=!skipAnimation;$('skipAnim').textContent=`跳過動畫：${skipAnimation?'開':'關'}`;$('skipAnim').classList.toggle('active',skipAnimation)});
$('viewAngle').addEventListener('click',()=>{topView=!topView;if(topView){const d=Math.max(15.5,6/Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/camera.aspect);camera.position.set(0,d,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0)}else{camera.up.set(0,1,0);camera.position.set(7.7,9.5,11.8);camera.lookAt(0,0,0)}});
$('rulesBtn').addEventListener('click',()=>$('modal').classList.remove('hidden'));$('closeModal').addEventListener('click',()=>$('modal').classList.add('hidden'));$('modal').addEventListener('click',e=>{if(e.target===$('modal'))$('modal').classList.add('hidden')});
initScene();refresh();
