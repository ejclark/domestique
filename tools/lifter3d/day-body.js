// The start screen's lifter, drawn by GitHub (docs/look.md): him from the front and from behind in his own colors, then each muscle colored once so
// that day-body.py can tell where it is. Handed to film.mjs as the thing to draw:
//   node tools/look/ask.mjs run tools/lifter3d/film.mjs "{out}/sheet.png" "/tools/lifter3d/swing.html?lift=curl&words=0" "$(grep -v '^//' tools/lifter3d/day-body.js)" 0 0 24 1280 720
(async()=>{const {makeBodyMap,MAP}=await import('/src/lifter3d/body-map.js'),{loadBody}=await import('/src/lifter3d/body.js'),{BASE}=await import('/src/lifter3d/lifter.js'),{GROUPS}=await import('/src/lifter3d/muscles.js');Object.assign(MAP,{skin:BASE.skin,cloth:BASE.cloth,band:BASE.band,hair:BASE.hair,shoe:BASE.shoe});
const W=1132,H=2310,b=await loadBody(),g=document.createElement('canvas'),map=makeBodyMap(g,b,{width:W,height:H,levels:{},tall:1.80,hue:0x6a2cff});const k=[];const snap=(turn)=>{map.draw(turn);const q=document.createElement('canvas');q.width=566;q.height=1155;q.getContext("2d").drawImage(g,0,0,566,1155);k.push(q)};
const all=(n)=>Object.fromEntries(Object.entries(GROUPS).flatMap(([,p])=>Object.keys(p).map(x=>[x,n])));
map.light({});snap(0);snap(180);
const list=[['chest',0],['shoulders',0],['biceps',0],['core',0],['quads',0],['back',180],['rear-delts',180],['shoulders',180],['triceps',180],['glutes',180],['hamstrings',180],['calves',180]];
for(const [m,t] of list){map.light(Object.fromEntries(Object.keys(GROUPS[m]).map(p=>[p,1])));snap(t)}
const c=document.querySelector('#c');c.width=566*7;c.height=1155*2;const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);k.forEach((q,i)=>x.drawImage(q,(i%7)*566,(i/7|0)*1155));return true})()
