// Animationen am Fenster: Ankunft, Durchfahrt, Abweisen, Festnahme; dazu Blinzeln, Blicke, Atemwolken
const WIN={carDx:0,manDx:0,manDy:0,barrierA:0,police:null,busy:false,headDown:0};
const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Zusammensetzen der Fensterszene ----------
function composeWindow(){
  if(!WS) return;
  const cv=$("winCanvas"), g=cv.getContext("2d"); g.imageSmoothingEnabled=false;
  g.clearRect(0,0,WS.W,WS.H); g.drawImage(WS.bg,0,0);
  if(WS.barrier) drawBarrierArm(P(cv),WS.barrier,WIN.barrierA);
  if(WS.car) g.drawImage(WS.car.spr,Math.round(WS.car.x+WIN.carDx),WS.car.y);
  if(WS.man) g.drawImage(WS.man.spr,Math.round(WS.man.x+WIN.manDx),Math.round(WS.man.y+WIN.manDy+WIN.headDown));
  if(WIN.police&&WS.man){const pc=policeSprite(WS.man.k);
    WIN.police.forEach(o=>g.drawImage(pc,Math.round(WS.man.x+o.dx),Math.round(WS.man.y+o.dy)))}
  g.drawImage(WS.fg,0,0);
}
// Schlagbaum: a = 0 unten, 1 oben (dreht um den Pfosten)
function drawBarrierArm(p,b,a){
  const ang=a*Math.PI*.46, c=Math.cos(ang), s=Math.sin(ang), len=a>0?Math.min(b.len,60):b.len;
  for(let i=0;i<len;i++){const col=Math.floor(i/5)%2?"#8d8b80":"#6a2a24",x=b.x+i*c,y=b.y-i*s;
    p.dot(x,y,col);p.dot(x+s,y+1*c,shade(col,-.35));if(b.cold&&a===0&&i%4===0)p.dot(x,y-1,"#b0b2aa")}
}
// Milizionär (Brustbild wie die Reisenden, mit Schirmmütze)
function policeSprite(k){
  const key="police"+k; if(CACHE[key]) return CACHE[key];
  const c=portrait({skin:"#d9ad86",hair:"#2b2018",coat:"#46505e",hat:false,beard:false,glasses:false,female:false,child:false},true);
  const p=P(c),cx=29;
  p.ell(cx,13,13,5,(x,y,u)=>u<0?"#3c4452":"#2e3440",(x,y)=>y<=15);p.rect(cx-12,15,24,2,"#8a2a25");
  p.rect(cx-13,17,22,2,"#141414");p.dot(cx,13,"#c9b27a");
  for(let y=46;y<62;y+=4)p.dot(cx+1,y,"#b8a878");
  outline(c);
  return CACHE[key]=k>1?scaled(c,k):c;
}

// ---------- Tween-Helfer ----------
const ease=t=>1-Math.pow(1-t,3), easeIn=t=>t*t;
function tween(ms,fn,e=ease){
  return new Promise(res=>{
    if(reduced()){fn(1);composeWindow();return res()}
    const t0=performance.now();
    const step=now=>{const k=Math.min(1,(now-t0)/ms);fn(e(k));composeWindow();k<1?requestAnimationFrame(step):res()};
    requestAnimationFrame(step);
  });
}
const wait=ms=>new Promise(r=>setTimeout(r,reduced()?0:ms));

// ---------- Abläufe ----------
async function animArrive(){
  if(!WS||!WS.car) return;
  WIN.busy=true; Object.assign(WIN,{police:null,headDown:0,barrierA:0});
  const cw=WS.car.spr.width, mh=WS.man.spr.height;
  WIN.carDx=-cw-WS.car.x; WIN.manDy=mh; composeWindow();
  await tween(650,k=>{WIN.carDx=(-cw-WS.car.x)*(1-k)});
  await tween(380,k=>{WIN.manDy=mh*(1-k)});
  WIN.busy=false;
}
async function animApprove(){
  if(!WS||!WS.car) return;
  WIN.busy=true; const mh=WS.man.spr.height;
  await tween(320,k=>{WIN.manDy=mh*k},easeIn);
  await tween(380,k=>{WIN.barrierA=k});
  await tween(800,k=>{WIN.carDx=(WS.W-WS.car.x+40)*k},easeIn);
  await tween(300,k=>{WIN.barrierA=1-k});
  WIN.busy=false;
}
async function animReject(){
  if(!WS||!WS.car) return;
  WIN.busy=true; const mh=WS.man.spr.height, cw=WS.car.spr.width;
  await tween(260,k=>{WIN.manDx=-6*WS.man.k*k});
  await tween(320,k=>{WIN.manDy=mh*k},easeIn);
  await tween(700,k=>{WIN.carDx=-(cw+WS.car.x+10)*k},easeIn);
  WIN.busy=false;
}
async function animArrest(){
  if(!WS||!WS.man) return;
  WIN.busy=true; const k=WS.man.k, w=WS.man.spr.width, far=WS.W-WS.man.x+20;
  WIN.police=[{dx:far,dy:4*k},{dx:far+w,dy:6*k}];
  await tween(650,e=>{WIN.police[0].dx=far+(-w*.62-far)*e;WIN.police[1].dx=far+w+(w*.55-far-w)*e});
  await wait(250);
  const p0=WIN.police.map(o=>o.dx);
  await tween(900,e=>{const d=(WS.W+w)*e;WIN.manDx=d;WIN.police[0].dx=p0[0]+d;WIN.police[1].dx=p0[1]+d},easeIn);
  WIN.busy=false;
}
// Pass rutscht durch die Durchreiche
function animPassToSlot(){
  const el=$("passport"), slot=$("slot"); if(!el||!slot||reduced()||!el.animate) return;
  const r=el.getBoundingClientRect(), s=slot.getBoundingClientRect();
  const dx=s.left+s.width/2-(r.left+r.width/2), dy=s.top+s.height/2-(r.top+r.height/2);
  el.style.pointerEvents="none";
  el.animate([{transform:"translate(0,0) scale(1)",opacity:1},{transform:`translate(${dx}px,${dy}px) scale(.35)`,opacity:.9,offset:.7},
    {transform:`translate(${dx}px,${dy-40}px) scale(.3)`,opacity:0}],{duration:700,easing:"ease-in",fill:"forwards"});
}
// Wird nach jeder Entscheidung aufgerufen; nach der Animation geht es weiter
async function playOutcome(type){
  if(type==="approve"||type==="reject") animPassToSlot();
  if(type==="approve") await animApprove();
  else if(type==="reject") await animReject();
  else if(type==="arrest") await animArrest();
}
function resetWin(){Object.assign(WIN,{carDx:0,manDx:0,manDy:0,barrierA:0,police:null,headDown:0,busy:false})}

// ---------- Gesicht: Blinzeln, Blicke, Atemwolken, gesenkter Kopf ----------
// Augen im Porträt (58x68): links x 21-24, rechts x 32-35, Pupillen in Zeile 24, Lid in Zeile 23
const EYES=[[21,23],[32,34]], FX={nextBlink:0,blinkUntil:0,nextGlance:0,glanceUntil:0,breath:0};
function drawFaceFx(g,now){
  if(!WS||!WS.man||WIN.busy||WIN.manDy||WIN.manDx||!S.cur) return;
  const m=WS.man, k=m.k, ox=m.x, oy=m.y+WIN.headDown, px=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(ox+x*k,oy+y*k,w*k,h*k)};
  const hood=m.face.hat, nervous=S.cur.answers&&S.cur.answers.nervous;
  if(!hood){
    if(now>FX.nextBlink){FX.blinkUntil=now+130;FX.nextBlink=now+(nervous?1500:3000)+Math.random()*3000}
    if(nervous&&now>FX.nextGlance){FX.glanceUntil=now+700;FX.nextGlance=now+2500+Math.random()*2500}
    if(now<FX.blinkUntil){EYES.forEach(([x])=>{px(x,23,4,2,m.lid);px(x,25,4,1,"rgba(20,16,12,.7)")})}
    else if(S.confessed){EYES.forEach(([x])=>px(x,23,4,1,m.lid))}
    else if(now<FX.glanceUntil){EYES.forEach(([x,pu])=>{px(x,24,4,1,"#8f8c7a");px(x,24,1,1,"#0d0c0a");px(x+1,24,1,1,"#0d0c0a")})}
  }
  // Atemwolken in der Kälte
  if(S.date&&isColdMonth(S.date)){
    const ph=(now%3200)/1200; if(ph<1){const r=1+ph*4, a=.35*(1-ph);
      g.fillStyle=`rgba(220,224,226,${a})`;
      for(let i=0;i<10;i++){const ang=i/10*Math.PI*2;g.fillRect(Math.round(ox+(33+ph*6)*k+Math.cos(ang)*r*k),Math.round(oy+(35-ph*5)*k+Math.sin(ang)*r*k*.6),k,k)}}
  }
}
// Neu zeichnen, wenn eine neue Stunde beginnt (Himmel, Licht)
let lastHour=null;
function onClockTick(){
  const h=Math.floor(S.min/60); if(h===lastHour||WIN.busy||!S.cur) return; lastHour=h;
  drawWindowScene(S.cur); drawDeskLight();
}
