// 플레이테스터 라운드 2 — 사람 규칙을 규칙 코어로 seed 10판씩 (반응 지연 · 실수 포함)
import { createGame, step, slopeKind, predictLanding } from '/home/user/daily-games/games/2026-12-09-dusk-glider/src/core/game.js';
import { DATA } from '/home/user/daily-games/games/2026-12-09-dusk-glider/data.js';
function mk(kind, missP, seed){
  let r=seed*7919+13; const rnd=()=>{r=(r*16807)%2147483647;return r/2147483647;};
  const P={hold:false,lg:true,miss:false};
  return (s)=>{
    if(kind==='rhythm') return Math.floor(s.t)%2===0;
    if(s.grounded){P.hold=false;P.lg=true;return slopeKind(s,s.x)==='down';}
    if(P.lg){P.miss=rnd()<missP;} P.lg=false;
    if(kind==='newbie') return s.vy<0;
    if(kind==='holdair') return true;
    const on=predictLanding(s,true),off=predictLanding(s,false);
    const onQ=on?on.quality:'none',offQ=off?off.quality:'none';
    let want=false;
    if(P.hold) want=true;
    else if(kind==='dots'){ if((onQ==='perfect'&&offQ!=='perfect')||(offQ==='thud'&&onQ!=='thud')){P.hold=true;want=true;} }
    else { if(offQ==='perfect')want=false; else if(onQ==='perfect'){P.hold=true;want=true;} else if(offQ==='thud'&&onQ!=='thud')want=true; }
    if(P.miss&&want&&on&&on.t>0.35){want=false;P.hold=false;}
    return want;
  };
}
const runs=[['rhythm',0,0],['newbie',0.25,0.15],['holdair',0.2,0],['dots',0.2,0.1],['dots',0.3,0.15],['dots',0.15,0],['good',0.12,0.03]];
for(const [k,delay,miss] of runs){
  const A={len:0,zone:[],p:0,o:0,th:0,fev:0,fevGames:0,dust:0,z1th:0,z1n:0};const N=10;
  for(let i=0;i<N;i++){const s=createGame(100+i*13,DATA);const f=mk(k,miss,i+1);const q=[];let fv=0;
    while(s.alive&&s.t<900){q.push([s.t,f(s)]);while(q.length>1&&q[1][0]<=s.t-delay)q.shift();const p=q[0][0]<=s.t-delay?q[0][1]:false;
      const ev=step(s,1/60,{press:p});for(const e of ev){if(e.type==='feverStart')fv++;if(e.type==='land'&&s.zone===1){A.z1n++;if(e.quality==='thud')A.z1th++;}}}
    A.len+=s.t;A.zone.push(s.zone);A.p+=s.landCount.perfect;A.o+=s.landCount.ok;A.th+=s.landCount.thud;A.fev+=fv;A.fevGames+=fv>0?1:0;A.dust+=s.dustCount;}
  const L=A.p+A.o+A.th;A.zone.sort((a,b)=>a-b);
  console.log(`${k} d${delay} m${miss}: len ${(A.len/N).toFixed(0)}s zoneMed ${A.zone[5]} [${A.zone.join(',')}] perf ${(A.p/L*100).toFixed(0)}% thud ${(A.th/L*100).toFixed(0)}% z1thud ${(A.z1th/A.z1n*100).toFixed(0)}% fever/game ${(A.fev/N).toFixed(1)} feverGames ${A.fevGames}/10 dust ${(A.dust/N).toFixed(1)}`);
}
