/**
 * Lays the thumbs over the sides of the goblet dumbbell's plate, once cup.mjs has found the rest: node tools/lifter3d/cup-thumb.mjs [seed], 40 seconds.
 * Moves only the thumbs, and the hands by a millimetre or two; what it starts from is CUP as it stands. Prints how deep a hand goes into the metal, mm, where the
 * thumb tips are (above the plate's underside / past its edge), and the numbers for CUP.
 */
const im = (f) => import('../../' + f);
const [{dialCup,CUP},{loadLifts},{perform},{whereIs},{skinOf},{readBody},{dot,mul,sub,len},{SLOTS,DIAL,stackFor},{tip}]=await Promise.all(['src/lifter3d/dial-cup.js','src/lifter3d/lifts/index.js','src/lifter3d/lifts/move.js','src/lifter3d/lifts/where.js','src/lifter3d/lifts/skin.js','tools/lifter3d/body.mjs','src/lifter3d/maths.js','src/lifter3d/dial-stack.js','src/lifter3d/lifts/hands.js'].map(im));
const body=await readBody(), plain=(await loadLifts(['goblet-squat']))['goblet-squat'], all=skinOf(body,/^(wrist|finger)/,{every:2}), plates=SLOTS.filter((_,i)=>stackFor(25).on[i]), metal=[[.0168,-DIAL.half,DIAL.half],[.052,DIAL.half-DIAL.knob,DIAL.half],...plates.flatMap(p=>[[p.r,p.at,p.at+p.thick],[p.r,-p.at-p.thick,-p.at]])];
const base={...CUP}; let rnd=+(process.argv[2]??222); const rand=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
const Z=plates[0].at, r0=plates[0].r;
const score=(t)=>{ Object.assign(CUP,t); const lift=dialCup(plain,CUP), show=perform(lift,body), g=lift.gear.find(x=>x.kind==='bell'), s=show.by(0), {at,axis}=whereIs(g,s,0); const loc=(p)=>{const q=sub(p,at),z=dot(q,axis);return [z,len(sub(q,mul(axis,z)))]}; let m=0; for(const p of all.at(s)){const [z,r]=loc(p); for(const [a,b,c] of metal) m=Math.max(m,Math.min(a-r,z-b,c-z));}
 let c=Math.max(0,m*1000-4.8)**2; const tips=['L','R'].map(k=>loc(tip(body.rig,s,k,1))); for(const [z,r] of tips) c+=Math.max(0,(Z+.012-z)*1000)*.15+Math.max(0,(z-Z-.04)*1000)*.15+Math.max(0,Math.abs(r-r0-.004)*1000-8)*.12; return [c,m*1000,tips.map(([z,r])=>[((z-Z)*1000).toFixed(0),((r-r0)*1000).toFixed(0)].join('/')).join(' ')]; };
let x=[...[base.thumb].flat(), ...(Array.isArray(base.thumb)?[]:[base.thumb,base.thumb]), base.flat, base.beside, base.under, base.along], best=null, t0=Date.now(); const mk=(v)=>({...base,thumb:v.slice(0,3),flat:v[3],beside:v[4],under:v[5],along:v[6]});
const sd=[.25,.25,.25,20,20,.0008,.004]; best=score(mk(x));
while(Date.now()-t0<40000){const y=x.map((a,i)=>rand()<.5?a+(rand()+rand()+rand()-1.5)*sd[i]*1.5:a); for(let i=0;i<3;i++)y[i]=Math.min(1,Math.max(0,y[i])); y[3]=Math.min(95,Math.max(-10,y[3])); y[4]=Math.min(40,Math.max(-45,y[4])); y[5]=Math.min(.039,Math.max(.035,y[5])); y[6]=Math.min(.022,Math.max(.002,y[6])); const c=score(mk(y)); if(c[0]<best[0]){best=c;x=y;}}
console.log(JSON.stringify(best)); const r4=(o)=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(4):v)); console.log(JSON.stringify(r4(mk(x))));
