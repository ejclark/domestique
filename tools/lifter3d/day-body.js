// The start screen's lifter, drawn by GitHub (docs/look.md): him from the front and from behind in his own colors. Handed to film.mjs as the thing to draw:
//   node tools/look/ask.mjs run tools/lifter3d/film.mjs "{out}/sheet.png" "/tools/lifter3d/swing.html?lift=curl&words=0" "$(grep -v '^//' tools/lifter3d/day-body.js)" 0 0 24 1280 720
(async()=>{const {makeBodyMap,MAP}=await import('/src/lifter3d/body-map.js'),{loadBody}=await import('/src/lifter3d/body.js'),{BASE}=await import('/src/lifter3d/lifter.js');Object.assign(MAP,{skin:BASE.skin,cloth:BASE.cloth,band:BASE.band,hair:BASE.hair,shoe:BASE.shoe});
const b=await loadBody(),g=document.createElement('canvas'),map=makeBodyMap(g,b,{width:1132,height:2310,levels:{},tall:1.80,hue:0x6a2cff}),c=document.querySelector('#c');c.width=566*2;c.height=1155;const x=c.getContext('2d');
map.light({});[0,180].forEach((turn,i)=>{map.draw(turn);x.drawImage(g,i*566,0,566,1155)});return true})()
