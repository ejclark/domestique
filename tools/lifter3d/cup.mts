/**
 * Finds the goblet hold for the dialed dumbbell (src/lifter3d/dial-cup.ts): node tools/lifter3d/cup.mts [seed 1-3], 45 seconds. FROM='[..]' starts from numbers it printed before.
 * The thumbs come after, in cup-thumb.mts.
 * Tries hands, fingers, elbows and dumbbell at random, keeps what is better. Better: nothing in the metal, palms near the underside of the
 * top plate, fingertips hooked over its edge, the plate on his breastbone, wrists bent under 58 degrees, elbows beside him, the top under his chin.
 * Prints the numbers for CUP, in order: bell ahead and up, lean, turn, side, along, under, three bends, thumb, elbow (3), tilt, flat.
 */
const im=(p)=>import('../../'+p);
const {readBody}=await im('tools/lifter3d/body.mts'), {loadLifts}=await im('src/lifter3d/lifts/index.ts'), {skinOf}=await im('src/lifter3d/lifts/skin.ts'), {add,sub,mul,dot,unit,cross,turn,rad,deg,clamp,len}=await im('src/lifter3d/maths.ts'), {SLOTS,DIAL,stackFor}=await im('src/lifter3d/dial-stack.ts'), {solve}=await im('src/lifter3d/rig.ts'), {fingers}=await im('src/lifter3d/lifts/hands.ts');
const body=await readBody(), lift=(await loadLifts(['goblet-squat']))['goblet-squat'], base=lift.pose(0,{push:0,breath:0.5});
const on=stackFor(25).on, plates=SLOTS.filter((_,i)=>on[i]), Z0=plates[0].at;
const solids=[{r:.0168,a:-DIAL.clear,b:DIAL.clear},{r:.038,a:DIAL.clear-.003,b:DIAL.half-.02},{r:.038,a:-DIAL.half+.02,b:-DIAL.clear+.003},{r:.052,a:.19,b:.21},{r:.052,a:-.21,b:-.19},...plates.flatMap(p=>[{r:p.r,a:p.at,b:p.at+p.thick},{r:p.r,a:-p.at-p.thick,b:-p.at}])];
const handSkin=skinOf(body,/^(wrist|finger).*\.L$/,{every:2}), armSkin=skinOf(body,/^(lowerarm|elbow|fold|upperarm).*\.L$/,{every:6}), trunkSkin=skinOf(body,/^(spine|clavicle|neck|head|delt|trap|pelvis|shoulder)/,{every:4}), names=handSkin.pick.map((_,n)=>handSkin.bone(n));
const s0=solve(body.rig,base), C=base.chest, S=mul(add(s0.joints.L.shoulder,s0.joints.R.shoulder),.5), trunk=trunkSkin.at(s0);
const own=(o,u,a)=>turn(C,[o,u,a]); // left, up, ahead
export const NAMES=['ahead','up','lean','phi','d','u','h','b1','b2','b3','thumb','po','pu','pa','tilt','flat','beside'];
export function build(v){
  const [ahead,up,lean,phi,d,u,h,b1,b2,b3,thumb,po,pu,pa,tilt]=v, c=rad(lean), ax=own(0,Math.cos(c),-Math.sin(c)), fwd=own(0,Math.sin(c),Math.cos(c)), left=own(1,0,0), at=add(S,own(0,up,ahead));
  const f=rad(phi), p0=add(mul(fwd,Math.cos(f)),mul(left,Math.sin(f))), n=add(mul(left,Math.cos(f)),mul(fwd,-Math.sin(f))), t=rad(tilt), p=add(mul(p0,Math.cos(t)),mul(ax,Math.sin(t))), palm=add(mul(ax,Math.cos(t)),mul(p0,-Math.sin(t)));
  const wrist=add(add(at,mul(ax,Z0-h)),add(mul(n,d),mul(p0,u)));
  const arm=(s)=>{const m=(x)=>s==='L'?x:[x[0],x[1],-x[2]]; return {wrist:m(wrist),pole:m(own(po,pu,pa)),curl:.2,level:1,handle:null,hand:{point:m(p),palm:m(palm)}};};
  const pose={...base,arms:{L:arm('L'),R:arm('R')}}; let s=solve(body.rig,pose); for(const k of ['L','R']) s=fingers(body.rig,s,k,{bend:[b1,b2,b3],near:1,thumb,flat:v[15],beside:v[16]});
  return {s,at,ax,fwd,left,p,wrist,pose};
}
const FLOOR=[0,15,30,0][+(process.argv[2]??0)%4];
const tips=[];
const into=(p,at,ax)=>{const q=sub(p,at),z=dot(q,ax),rho=len(sub(q,mul(ax,z)));let m=0;for(const k of solids){if(z>k.a&&z<k.b&&rho<k.r){m=Math.max(m,Math.min(k.r-rho,z-k.a,k.b-z));}}return [m,z,rho];};
export function cost(v,say=false){
  const {s,at,ax,p}=build(v); let c=0,wrap=0,worst=0,palmGap=0,nP=0,tipGap=[9,9,9,9],armIn=0;
  const r0=plates[0].r;
  handSkin.at(s).forEach((q,i)=>{const [m,z,rho]=into(q,at,ax); worst=Math.max(worst,m); c+=Math.max(0,m-.0015)**2*4e4; const f=/finger([2-5])-([123])/.exec(names[i]); if(z>Z0-.02&&z<Z0+.03&&rho>r0) if(f) {if(rho-r0<.012&&f[2]>'1')wrap++; tipGap[+f[1]-2]=Math.min(tipGap[+f[1]-2],rho-r0);} if(/wrist|finger[2-5]-1/.test(names[i])&&rho<r0&&z<=Z0+.002){const g=Z0-z; if(g<.012){palmGap+=1;} nP++;} if(q[2]<0.001) c+=q[2]<0?(q[2])**2*4e3:0;});
  armSkin.at(s).forEach((q)=>{const [m]=into(q,at,ax); armIn=Math.max(armIn,m); c+=Math.max(0,m-.001)**2*2e4;});
  let near=9,tin=0; trunk.forEach((q)=>{const [m,z,rho]=into(q,at,ax); tin=Math.max(tin,m); c+=Math.max(0,m-.004)**2*2e4; if(z>Z0&&z<Z0+.015) near=Math.min(near,rho-r0);});
  const j=s.joints.L, fore=unit(sub(j.wrist,j.elbow)), bend=deg(Math.acos(clamp(dot(fore,p),-1,1)));
  c+=Math.max(0,bend-58)**2*.02+Math.max(0,near-.002)**2*2e3-palmGap*.02-Math.min(wrap,60)*.01+tipGap.reduce((a,g)=>a+Math.min(g,.05),0)*20;
  c+=Math.max(0,.19-j.elbow[2])**2*600+Math.max(0,j.elbow[2]-.29)**2*300+Math.max(0,j.elbow[0]+.02)**2*600+(v[2]-6)**2*.002+Math.max(0,.0-v[10])*10+Math.max(0,v[10]-1)*10+[7,8,9].reduce((a,i)=>a+Math.max(0,-5-v[i])**2*.05+Math.max(0,v[i]-90)**2*.05,0)+Math.max(0,Math.abs(v[14])-15)**2*.05+Math.max(0,Math.abs(v[15]-40)-50)**2*.05+Math.max(0,Math.abs(v[16])-40)**2*.05;
  tips.length=0; for(const n of [2,3,4,5]){const b=s.bones[body.rig.at[`finger${n}-3.L`]],R=body.rig.bones[body.rig.at[`finger${n}-3.L`]],q=add(b.p,turn(b.q,sub(R.tail,R.head))),[,z,rho]=into(q,at,ax); tips.push([rho-r0,z-Z0]); // hooked over the edge: the tip lies on the plate's top, a finger's half above it
    c+=(Math.max(0,rho-r0+.012)**2+Math.max(0,r0-.034-rho)**2+Math.max(0,Math.abs(z-Z0-plates[0].thick-.009)-.003)**2)*(n===5?500:1500);}
  {const b=s.bones[body.rig.at['finger1-3.L']],R=body.rig.bones[body.rig.at['finger1-3.L']],q=add(b.p,turn(b.q,sub(R.tail,R.head))),[,z,rho]=into(q,at,ax); c+=Math.max(0,rho-r0-.02)**2*100;}
  c+=Math.max(0,v[9]-60)**2*.002+Math.max(0,v[8]-95)**2*.01+Math.max(0,v[7]+v[8]+v[9]-190)**2*.001; c+=Math.max(0,FLOOR-v[3])**2*.01; if(palmGap<30)c+=(30-palmGap)*.02;
  const chin=s.joints.crown[1]-.235, top=add(at,mul(ax,.21))[1]; c+=Math.max(0,top-chin)**2*500;
  if(say) console.log({c:+c.toFixed(3),handIn:worst,armIn,trunkIn:tin,chestGap:near,palmClose:palmGap,wrap,tipGap:tipGap.map(x=>+x.toFixed(4)),tips:tips.map(t=>t.map(x=>+(x*1000).toFixed(1)).join('/')),wristBend:+bend.toFixed(1),elbow:j.elbow.map(x=>+x.toFixed(3)),wrist:j.wrist.map(x=>+x.toFixed(3)),bell:at.map(x=>+x.toFixed(3)),top:+top.toFixed(3),chin:+chin.toFixed(3)});
  return c;
}
if(process.argv[1].endsWith('cup.mts')){
  let rnd=+(process.argv[2]??1); const rand=()=>{rnd=(rnd*16807)%2147483647;return rnd/2147483647;}, gs=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(6.283*rand());
  let x=process.env.FROM?JSON.parse(process.env.FROM):[.24,-.09,6,[30,55,75,10][rnd%4],.06,-.06,.03,10,60,25,.4,.8,-.8,.1,0,30,0], sd=[.02,.02,2,10,.008,.015,.006,10,15,10,.2,.3,.3,.3,4,15,15], best=cost(x), t0=Date.now(), step=1, hit=0, n=0;
  while(Date.now()-t0<45000){ const y=x.map((a,i)=>rand()<.4?a+gs()*sd[i]*step:a), c=cost(y); n++; if(c<best){best=c;x=y;hit++;} if(n%40===0){step=clamp(step*(hit>6?1.3:.8),.03,1.5);hit=0;} }
  console.log(n,JSON.stringify(Object.fromEntries(NAMES.map((k,i)=>[k,+x[i].toFixed(4)])))); cost(x,true); console.log(JSON.stringify(x));
}
