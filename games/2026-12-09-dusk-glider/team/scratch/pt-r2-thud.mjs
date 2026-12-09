// 플레이테스터 라운드 2 — 'dots' 사람(반응 0.2초) 의 쿵이 피할 수 있던 것인가: 공중 동안 '누르면' 점이 금이었던 시간 창 길이
import { createGame, step, slopeKind, predictLanding } from '/home/user/daily-games/games/2026-12-09-dusk-glider/src/core/game.js';
import { DATA } from '/home/user/daily-games/games/2026-12-09-dusk-glider/data.js';
const delay=0.2; const byZone={}; const win=[];
for(let i=0;i<10;i++){const s=createGame(100+i*13,DATA);let hold=false,goldT=0,air=0,anySafe=0,flightT=0;const q=[];
 while(s.alive&&s.t<900){
  let want=false;
  if(s.grounded){hold=false;goldT=0;anySafe=0;flightT=0;want=slopeKind(s,s.x)==='down';}
  else{flightT+=1/60;const on=predictLanding(s,true),off=predictLanding(s,false);const onQ=on?on.quality:'none',offQ=off?off.quality:'none';
   if(onQ==='perfect')goldT+=1/60; if(onQ!=='thud'||offQ!=='thud')anySafe+=1/60;
   if(hold)want=true;else if((onQ==='perfect'&&offQ!=='perfect')||(offQ==='thud'&&onQ!=='thud')){hold=true;want=true;}}
  q.push([s.t,want]);while(q.length>1&&q[1][0]<=s.t-delay)q.shift();const p=q[0][0]<=s.t-delay?q[0][1]:false;
  const z=s.zone;const gT=goldT,fT=flightT;
  const ev=step(s,1/60,{press:p});
  for(const e of ev)if(e.type==='land'){const b=byZone[z]??={n:0,thud:0,thudGoldShort:0,flight:[]};b.n++;b.flight.push(fT);if(e.quality==='thud'){b.thud++;win.push(gT);if(gT<0.25)b.thudGoldShort++;}}
 }}
for(const [z,b] of Object.entries(byZone)){b.flight.sort((a,c)=>a-c);console.log('zone',z,'lands',b.n,'thud',(b.thud/b.n*100).toFixed(0)+'%','thuds with gold window <0.25s',b.thudGoldShort,'median flight',b.flight[b.flight.length>>1].toFixed(2)+'s');}
win.sort((a,b)=>a-b);console.log('thud gold-window median',win[win.length>>1].toFixed(2),'n',win.length,'zero-window',win.filter(x=>x===0).length);
