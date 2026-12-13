/* ---------- shared state ---------- */
window.TWS={target:0,smile:0,face:false,manual:false};
const S=window.TWS;
const $=id=>document.getElementById(id);
const root=document.documentElement;
const cam=$('cam'), statusEl=$('status');

/* ---------- clock ---------- */
const fmt=new Intl.DateTimeFormat([], {hour:'numeric',minute:'2-digit'});
const tick=()=>{ $('clock').textContent=fmt.format(new Date()).toLowerCase(); };
tick(); setInterval(tick,1000*15);
$('today').textContent='Today '+fmt.format(new Date());

/* ---------- camera (auto popup on load) ---------- */
let stream=null;
async function startCam(){
  statusEl.textContent='asking for camera…';
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false});
    cam.srcObject=stream; await cam.play(); cam.classList.add('on');
    S.manual=false; $('manual').classList.remove('on');
    statusEl.textContent='loading smile reader…';
    loadModel();
  }catch(e){
    console.warn(e);
    S.manual=true; $('manual').classList.add('on');
    statusEl.innerHTML='';
    const t=document.createElement('span');
    t.textContent=location.protocol==='http:'&&location.hostname!=='localhost'?'camera needs https or localhost':'camera blocked';
    const b=document.createElement('button'); b.textContent='try again'; b.onclick=startCam;
    statusEl.append(t,b);
  }
}
startCam();

/* ---------- smile reading (MediaPipe face blendshapes) ---------- */
let landmarker=null, lastVT=-1;
async function loadModel(){
  try{
    const V='0.10.14';
    const {FaceLandmarker,FilesetResolver}=await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/vision_bundle.mjs`);
    const files=await FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/wasm`);
    const opts=d=>({baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:d},
      runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true});
    try{ landmarker=await FaceLandmarker.createFromOptions(files,opts('GPU')); }
    catch{ landmarker=await FaceLandmarker.createFromOptions(files,opts('CPU')); }
    statusEl.textContent='';
  }catch(e){
    console.warn(e);
    statusEl.textContent='smile reader failed to load — using slider';
    S.manual=true; $('manual').classList.add('on');
  }
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function readFace(){
  if(!landmarker||cam.readyState<2||cam.currentTime===lastVT) return;
  lastVT=cam.currentTime;
  const r=landmarker.detectForVideo(cam,performance.now());
  const bs=r.faceBlendshapes&&r.faceBlendshapes[0];
  if(!bs){ S.face=false; S.target*=0.9; return; }
  S.face=true;
  const g=n=>{const c=bs.categories.find(c=>c.categoryName===n);return c?c.score:0};
  const sm=(g('mouthSmileLeft')+g('mouthSmileRight'))/2;
  const fr=(g('mouthFrownLeft')+g('mouthFrownRight'))/2;
  const sN=clamp((sm-0.08)/0.6,0,1);        // smile  -> 0..1
  const fN=clamp((fr-0.03)/0.35,0,1);       // frown  -> 0..1
  S.target=sN>0.05?sN:-fN;                  // one axis: -1 frown … +1 smile
}
$('slider').addEventListener('input',e=>{S.target=e.target.value/100});

/* ---------- rainbow wave ---------- */
const cv=$('wave'), cv2=$('wave2'), cx=cv.getContext('2d'), cx2=cv2.getContext('2d');
let W=0,H=0,dpr=1;
function size(){dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;
  for(const c of [cv,cv2]){c.width=W*dpr;c.height=H*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0);}}
size(); addEventListener('resize',size);
function drawWave(t){
  const sm=Math.max(0,S.smile);
  const base=W*0.065, w=Math.max(28,W*0.022)*(1+sm*2.6);   // band widens with a smile
  const amp=6+sm*W*0.045, spd=t*0.0012;
  cx.clearRect(0,0,W,H); cx2.clearRect(0,0,W,H);
  const step=3;
  for(let y=0;y<H;y+=step){
    const p=y/H;
    const hue=(p*275 - t*0.04)%360;                       // red→violet, flowing downward
    const x=base + Math.sin(p*7+spd*2.2)*amp + Math.sin(p*17-spd*3.1)*amp*0.35;
    const ww=w*(1+0.25*Math.sin(p*5-spd*1.7));
    const col=`hsl(${(hue+360)%360} 95% 55%)`;
    // soft glow that fuses into the camera
    const g=cx.createLinearGradient(x-ww*1.6,0,x+ww*2.6,0);
    g.addColorStop(0,'transparent');g.addColorStop(.35,col);g.addColorStop(.6,col);g.addColorStop(1,'transparent');
    cx.fillStyle=g; cx.fillRect(x-ww*1.6,y,ww*4.2,step+1);
    cx2.fillStyle=col; cx2.fillRect(x,y,ww,step+1);
  }
}

/* ---------- hold-a-smile logic ---------- */
let mode='landing', hold=0, last=performance.now();
const HOLD=1.0, THRESH=0.5;
const enterRing=$('enterRing'), sendRing=$('sendRing'), inp=$('inp');
function loop(t){
  const dt=Math.min(.1,(t-last)/1000); last=t;
  readFace();
  S.smile+=(S.target-S.smile)*Math.min(1,dt*9);
  root.style.setProperty('--m',(S.smile*100).toFixed(1));
  $('meter').textContent=(S.smile>=0?'smile ':'frown ')+Math.round(Math.abs(S.smile)*100);
  drawWave(t);
  const ready=mode==='landing'||(mode==='chat'&&inp.value.trim().length>0);
  if(ready&&S.smile>THRESH) hold+=dt; else hold=Math.max(0,hold-dt*2.5);
  const k=Math.min(1,hold/HOLD);
  if(mode==='landing') enterRing.style.strokeDashoffset=88*(1-k);
  if(mode==='chat') sendRing.style.strokeDashoffset=82*(1-k);
  if(k>=1){ hold=0; mode==='landing'?enter():send(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- landing → chat ---------- */
function enter(){
  if(mode!=='landing') return;
  mode='chat';
  $('landing').classList.add('out'); $('chatwrap').classList.add('in');
  setTimeout(()=>inp.focus(),600);
  if(!started){started=true; opening();}
}
$('title').addEventListener('click',enter);
$('mini').addEventListener('click',()=>{mode='landing';hold=0;$('landing').classList.remove('out');$('chatwrap').classList.remove('in');});
addEventListener('keydown',e=>{ if(mode==='landing'&&e.key==='Enter') enter(); });

/* ---------- chat rendering ---------- */
const log=$('log');
let lastWho=null;
function bubble(who,node,{media=false}={}){
  const el=document.createElement('div');
  el.className=`b ${who}`+(media?' media':'');
  if(lastWho!==who) el.classList.add('gap');
  else { const prev=[...log.querySelectorAll('.b.'+who)].pop(); prev&&prev.classList.remove('tail'); }
  if(!media) el.classList.add('tail');
  typeof node==='string'?el.textContent=node:el.append(node);
  log.append(el); lastWho=who; scroll(); return el;
}
function source(url,label){
  const a=document.createElement('a'); a.className='src'; a.href=url; a.target='_blank'; a.rel='noopener';
  a.textContent=label; log.append(a); scroll();
}
const scroll=()=>requestAnimationFrame(()=>log.scrollTop=log.scrollHeight);
function typing(){ const el=document.createElement('div'); el.className='b bot typing gap'; el.innerHTML='<i></i><i></i><i></i>'; log.append(el); scroll(); return el; }
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function botSay(text,ms=900){ const t=typing(); await wait(ms); t.remove(); lastWho=lastWho==='bot'?'bot':lastWho; bubble('bot',text); }

/* ---------- smile content: real posts from reddit ---------- */
const seen=new Set();
const IMG_SUBS={meme:['wholesomememes','me_irl','memes','dankmemes'],silly:['wholesomememes','AnimalsBeingDerps','funny'],photo:['aww','rarepuppers','Eyebleach','MadeMeSmile']};
const VID_SUBS=['AnimalsBeingDerps','aww','MadeMeSmile','Eyebleach','wholesomegifs'];
async function getJSON(url,ms=7000){
  const c=new AbortController(); const id=setTimeout(()=>c.abort(),ms);
  try{ const r=await fetch(url,{signal:c.signal}); if(!r.ok) throw new Error(r.status); return await r.json(); }
  finally{ clearTimeout(id); }
}
const pick=a=>a[Math.floor(Math.random()*a.length)];
async function fetchImage(kind){
  const sub=pick(IMG_SUBS[kind]);
  const j=await getJSON(`https://meme-api.com/gimme/${sub}/15`);
  const ok=(j.memes||[]).filter(m=>!m.nsfw&&!m.spoiler&&!seen.has(m.postLink)&&/\.(jpe?g|png|gif|webp)$/i.test(m.url));
  if(!ok.length) throw new Error('none');
  const m=pick(ok); seen.add(m.postLink);
  return {type:'img',url:m.url,link:m.postLink,title:m.title,sub:m.subreddit};
}
async function fetchVideo(){
  const sub=pick(VID_SUBS);
  const j=await getJSON(`https://www.reddit.com/r/${sub}/top.json?t=week&limit=40&raw_json=1`);
  const ok=j.data.children.map(c=>c.data).filter(d=>!d.over_18&&!d.spoiler&&d.is_video&&d.media&&d.media.reddit_video&&!seen.has(d.permalink));
  if(!ok.length) throw new Error('none');
  const d=pick(ok); seen.add(d.permalink);
  return {type:'video',url:d.media.reddit_video.fallback_url,poster:d.thumbnail&&d.thumbnail.startsWith('http')?d.thumbnail:'',link:'https://www.reddit.com'+d.permalink,title:d.title,sub:d.subreddit};
}
async function fetchNews(){
  const j=await getJSON('https://www.reddit.com/r/UpliftingNews/top.json?t=week&limit=40&raw_json=1');
  const ok=j.data.children.map(c=>c.data).filter(d=>!d.over_18&&!d.stickied&&d.url&&!seen.has(d.permalink));
  if(!ok.length) throw new Error('none');
  const d=pick(ok); seen.add(d.permalink);
  return {type:'news',title:d.title,url:d.url,link:'https://www.reddit.com'+d.permalink,domain:d.domain};
}
const FRIEND_NEWS=[
  'ok big news… i got the job!! they called me this morning',
  'guess who passed their driving test on the first try',
  'my neighbor left a whole plate of cookies at my door for no reason',
  'the dog at the park chose me. he sat on my feet. i am honored',
  'my sister had her baby last night. tiny. so tiny',
  'found twenty dollars in a coat i have not worn since march',
];
let newsBag=[];
const nextNews=()=>{ if(!newsBag.length) newsBag=[...FRIEND_NEWS].sort(()=>Math.random()-.5); return newsBag.pop(); };
const INTROS={meme:['ok this one got me','look at this','i cannot stop laughing at this','sending this immediately'],
  silly:['this is so dumb i love it','why is this so funny','no thoughts just this'],
  photo:['emergency cute delivery','look at this face','this will fix your day'],
  video:['watch this with no context','turn your brain off and watch','this is my whole personality now'],
  news:['some actual good news today','this made me smile','ok the world is not all bad']};
const REPLIES=['haha right??','i knew you would like that','your smile is doing things to the font','ok wait one more','LOL','see you are smiling','that is the spirit'];

async function sendItem(kind){
  const t=typing();
  let item=null;
  try{
    if(kind==='video') item=await fetchVideo();
    else if(kind==='news') item=await fetchNews();
    else item=await fetchImage(kind);
  }catch(e){
    console.warn(kind,e);
    try{ item=await fetchImage(pick(['meme','photo'])); }catch(e2){ item=null; }
  }
  await wait(500); t.remove();
  if(!item){ bubble('bot',nextNews()); return; }
  bubble('bot',pick(INTROS[item.type==='img'?kind:item.type]||INTROS.meme));
  if(item.type==='news'){
    const a=document.createElement('a'); a.className='link'; a.href=item.url; a.target='_blank'; a.rel='noopener';
    a.textContent=item.title; const s=document.createElement('small'); s.textContent=item.domain; a.append(s);
    bubble('bot',a); source(item.link,'via r/UpliftingNews');
  }else if(item.type==='video'){
    const v=document.createElement('video'); v.src=item.url; v.muted=true; v.loop=true; v.autoplay=true; v.playsInline=true; v.controls=false;
    if(item.poster) v.poster=item.poster;
    v.addEventListener('click',()=>{v.muted=!v.muted});
    v.addEventListener('loadeddata',scroll);
    bubble('bot',v,{media:true}); source(item.link,'r/'+item.sub+' · tap for sound');
  }else{
    const img=new Image(); img.src=item.url; img.alt=item.title; img.addEventListener('load',scroll);
    bubble('bot',img,{media:true}); source(item.link,'r/'+item.sub);
  }
}

/* sequence: good news, memes, photos, videos — cycles */
const ORDER=['meme','news','photo','video','silly','meme','photo','video','news'];
let step=0, started=false, busy=false;
async function opening(){
  busy=true;
  await botSay('hey you',700);
  await botSay(nextNews(),1100);
  await sendItem(ORDER[step++%ORDER.length]);
  busy=false;
}
async function send(){
  const v=inp.value.trim(); if(!v) return;
  bubble('me',v); inp.value='';
  if(busy) return; busy=true;
  await wait(500);
  await botSay(pick(REPLIES),800);
  await sendItem(ORDER[step++%ORDER.length]);
  busy=false;
}
inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); $('sendhint').textContent='no enter key here — smile to send ☺'; } });
