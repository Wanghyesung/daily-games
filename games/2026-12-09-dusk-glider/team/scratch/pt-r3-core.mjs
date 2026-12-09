// 플레이테스터 라운드 3 — 사람 규칙을 규칙 코어로 seed N판씩 (반응 지연 · 실수 포함). r2 와 같은 규칙 + 구간 1 머문 시간 · 첫 20초 쿵 · 막힌 쿵 · 줄 완성 · 번 해
import { createGame, step, slopeKind, predictLanding } from '/home/user/daily-games/games/2026-12-09-dusk-glider/src/core/game.js';
import { DATA } from '/home/user/daily-games/games/2026-12-09-dusk-glider/data.js';
const N = Number(process.argv[2] ?? 10);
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
  const A={len:[],zone:[],p:0,o:0,th:0,fev:0,fevGames:0,dust:0,z1th:0,z1n:0,z1t:[],f20:[],blk:0,lines:0,time:0,score:0};
  for(let i=0;i<N;i++){const s=createGame(100+i*13,DATA);const f=mk(k,miss,i+1);const q=[];let fv=0,f20=0,z1t=null,tm=0;
    while(s.alive&&s.t<900){q.push([s.t,f(s)]);while(q.length>1&&q[1][0]<=s.t-delay)q.shift();const p=q[0][0]<=s.t-delay?q[0][1]:false;
      const z=s.zone;const ev=step(s,1/60,{press:p});
      if(z===1&&s.zone===2&&z1t===null)z1t=s.t;
      for(const e of ev){if(e.type==='feverStart')fv++;
        if(e.type==='land'){if(e.time)tm+=e.time;if(e.quality==='thud'){if(s.t<20)f20++;if(e.blocked)A.blk++;}if(z===1){A.z1n++;if(e.quality==='thud')A.z1th++;}}
        if(e.type==='dustLine'&&e.time)tm+=e.time;}}
    A.len.push(s.t);A.zone.push(s.zone);A.p+=s.landCount.perfect;A.o+=s.landCount.ok;A.th+=s.landCount.thud;A.fev+=fv;A.fevGames+=fv>0?1:0;A.dust+=s.dustCount;A.z1t.push(z1t??s.t);A.f20.push(f20);A.lines+=s.dustLines;A.time+=tm;A.score+=s.score;}
  const L=A.p+A.o+A.th;const srt=a=>[...a].sort((x,y)=>x-y);const med=a=>srt(a)[a.length>>1];
  console.log(`${k} d${delay} m${miss}: len med ${med(A.len).toFixed(0)}s [${srt(A.len).map(x=>x.toFixed(0)).join(',')}] zoneMed ${med(A.zone)} [${srt(A.zone).join(',')}] perf ${(A.p/L*100).toFixed(0)}% thud ${(A.th/L*100).toFixed(0)}% z1thud ${(A.z1th/Math.max(1,A.z1n)*100).toFixed(0)}% z1time med ${med(A.z1t).toFixed(0)}s first20thuds [${A.f20.join(',')}] blocked/thud ${(A.blk/Math.max(1,A.th)*100).toFixed(0)}% feverGames ${A.fevGames}/${N} dust ${(A.dust/N).toFixed(1)} lines ${(A.lines/N).toFixed(2)} earnedTime ${(A.time/N).toFixed(1)}s score ${(A.score/N).toFixed(0)}`);
}
