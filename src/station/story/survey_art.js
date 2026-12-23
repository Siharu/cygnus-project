// WNCORE field-sheet notation. All symbols are original ink drawings at a
// deliberately limited pixel resolution, not resized game-world sprites.
// Shared palette, fixed ground anchor, one-point schematic elevations, short
// hatching strokes and no perspective lighting. Blank pixels remain transparent.
export const SURVEY_INK=Object.freeze({
 ink:'#30382e',deep:'#454b3e',shade:'#78816a',wash:'#a6a48a',
 paper:'#c8bea0',light:'#dfd3b2',roof:'#8f8064',brass:'#aa7954',
 green:'#84947b',greenDeep:'#687b65',brick:'#a79b85',water:'#718f8b',
});
const C=SURVEY_INK;
function sheet(w,h,paint){
 const cells=Array(w*h).fill(null);
 const put=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&x<w&&y>=0&&y<h)cells[y*w+x]=c;};
 const line=(x0,y0,x1,y1,c=C.ink)=>{
   x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
   const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;
   while(true){put(x0,y0,c);if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
 };
 const fill=(x,y,ww,hh,c)=>{for(let j=y;j<y+hh;j++)for(let i=x;i<x+ww;i++)put(i,j,c);};
 const poly=(points,c,outline=C.ink)=>{
   let minX=Math.floor(Math.min(...points.map(p=>p[0]))),maxX=Math.ceil(Math.max(...points.map(p=>p[0])));
   let minY=Math.floor(Math.min(...points.map(p=>p[1]))),maxY=Math.ceil(Math.max(...points.map(p=>p[1])));
   if(c)for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
     let inside=false;
     for(let i=0,j=points.length-1;i<points.length;j=i++){
       const a=points[i],b=points[j];
       if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
     }
     if(inside)put(x,y,c);
   }
   if(outline)for(let i=0;i<points.length;i++)line(...points[i],...points[(i+1)%points.length],outline);
 };
 const box=(x,y,ww,hh,c,outline=C.ink)=>poly([[x,y],[x+ww-1,y],[x+ww-1,y+hh-1],[x,y+hh-1]],c,outline);
 paint({put,line,fill,poly,box});
 return {w,h,cells};
}
function mast(){
 return sheet(31,45,({put,line,fill,poly,box})=>{
   // Beacon and steel radio lattice. Open triangular panels, not a dark blob.
   line(15,2,15,13,C.ink);put(15,1,C.brass);put(14,2,C.brass);put(16,2,C.brass);
   line(10,9,20,9);line(12,6,18,6);line(14,4,16,4);
   poly([[14,11],[16,11],[22,35],[8,35]],null);
   line(15,12,15,33,C.deep);
   for(const [y,x0,x1] of [[13,13,17],[19,12,18],[25,10,20],[31,9,21],[35,8,22]]){
     line(x0,y,x1,y,C.deep);if(y<35){line(x0,y,x1+1,y+6,C.deep);line(x1,y,x0-1,y+6,C.ink);}
   }
   // Control hut, foundation and two windows below the mast.
   box(4,35,23,8,C.paper);poly([[2,35],[6,32],[24,32],[28,35]],C.roof);
   line(6,34,24,34,C.light);box(7,37,4,3,C.shade);box(13,37,5,6,C.deep);
   box(21,37,4,3,C.shade);line(3,43,27,43);line(7,44,12,44,C.deep);line(20,44,26,44,C.deep);
 });
}
function waterTower(){
 return sheet(25,37,({put,line,fill,poly,box})=>{
   poly([[3,9],[5,5],[9,3],[15,3],[20,5],[22,9]],C.roof);
   poly([[3,9],[22,9],[22,17],[19,20],[6,20],[3,17]],C.paper);
   fill(18,10,3,7,C.wash);line(3,10,22,10,C.light);line(5,18,20,18,C.deep);line(6,13,20,13,C.roof);line(6,11,6,17,C.light);line(17,11,17,17,C.roof);line(19,14,20,16,C.deep);
   line(7,20,4,35);line(18,20,21,35);line(9,20,8,34,C.deep);line(16,20,17,34,C.deep);
   line(6,24,19,24);line(5,31,20,31);line(6,24,20,31,C.deep);line(19,24,5,31,C.deep);
   line(4,35,10,35);line(15,35,21,35);line(9,22,9,34,C.deep);
 });
}
function house(type){
 const depot=type==='depot', shed=type==='shed', hut=type==='hut';
 const w=depot?35:shed?25:hut?22:31,h=depot?23:shed?20:hut?23:25;
 return sheet(w,h,({put,line,fill,poly,box})=>{
   const x0=3,x1=w-4,wall=depot||shed?9:11;
   box(x0,wall,x1-x0+1,h-wall-2,C.paper);
   if(depot){poly([[1,wall],[6,5],[w-7,5],[w-2,wall]],C.roof);line(6,6,w-7,6,C.light);}
   else if(shed){poly([[1,wall],[4,5],[w-4,7],[w-2,wall]],C.roof);line(4,6,w-5,8,C.light);}
   else{poly([[1,wall],[Math.floor(w/2),2],[w-2,wall]],C.roof);line(4,wall-1,Math.floor(w/2),4,C.light);}
   line(x0+1,wall+1,x1-1,wall+1,C.light);line(x1-1,wall+2,x1-1,h-3,C.roof);
   for(let y=wall+3;y<h-3;y+=3){line(x0+1,y,x0+3,y,C.roof);if(y+1<h-3)put(x1-2,y+1,C.roof);}
   if(depot){box(9,wall+4,11,h-wall-7,C.wash);box(23,wall+4,6,4,C.shade);for(let y=wall+6;y<h-3;y+=2)line(10,y,18,y,C.deep);}
   else if(shed){box(6,wall+3,9,h-wall-6,C.wash);line(10,wall+4,10,h-4);box(w-9,wall+3,4,4,C.shade);}
   else if(hut){box(5,wall+3,5,4,C.shade);box(12,wall+4,5,h-wall-6,C.deep);}
   else{box(6,wall+3,6,5,C.shade);line(9,wall+3,9,wall+7,C.light);box(14,wall+4,5,h-wall-6,C.deep);box(21,wall+3,5,5,C.shade);line(23,wall+3,23,wall+7,C.light);box(w-8,3,3,7,C.brass);}
   line(2,h-2,w-3,h-2);line(5,h-1,w-7,h-1,C.deep);
 });
}
function watchtower(){
 return sheet(25,36,({line,poly,box})=>{
   poly([[1,8],[6,3],[19,3],[24,8]],C.roof);line(6,4,18,4,C.light);
   box(4,8,17,10,C.paper);line(5,16,19,16,C.roof);line(19,9,19,16,C.deep);for(let x=6;x<=15;x+=5)box(x,10,4,5,C.shade);
   line(3,18,21,18);line(6,18,3,34);line(19,18,22,34);
   line(6,25,19,25);line(4,32,21,32);line(6,25,21,32,C.deep);line(19,25,4,32,C.deep);
   line(3,34,8,34);line(17,34,22,34);
 });
}
function ruin(seed=0){
 const w=25+(seed%3)*3,h=27+(seed%2)*3;
 return sheet(w,h,({put,line,box,poly})=>{
   poly([[3,h-3],[3,9],[8,9],[8,5],[13,7],[16,3+(seed%3)],[19,7],[w-4,7],[w-4,h-3]],C.wash);
   line(5,11,5,h-5,C.light);for(let j=12;j<h-5;j+=4){line(4,j,6,j,C.roof);line(w-7,j+1,w-5,j+1,C.roof);}
   for(let y=11;y<h-8;y+=6)for(let x=7;x<w-7;x+=7){box(x,y,4,4,C.deep);if((x+y+seed)%3===0)put(x+1,y,C.paper);}
   line(w-8,13,w-5,h-5,C.deep);line(w-9,15,w-6,16,C.deep);
   box(Math.floor(w/2)-2,h-9,5,6,C.deep);line(2,h-3,w-3,h-3);
 });
}
function rock(seed=0){
 return sheet(17,12,({line,poly})=>{
   poly([[1,9],[3,5],[6,2+(seed%2)],[11,1],[15,5],[16,9],[12,11],[5,11]],C.wash);
   line(3,6,6,3,C.light);line(7,3,11,2,C.light);line(4,8,7,9,C.roof);
   line(10,3,8,7,C.deep);line(8,7,12,10,C.deep);line(11,6,15,6,C.deep);
 });
}
function tree(seed=0){
 const pine=seed%3===1;
 return sheet(15,18,({put,line,poly})=>{
   line(7,11,7,17);put(6,17,C.deep);put(8,17,C.deep);
   if(pine){poly([[7,1],[3,7],[5,7],[1,12],[13,12],[9,7],[11,7]],C.green);
     line(7,3,4,7,C.light);line(4,9,3,11,C.greenDeep);line(6,11,11,11,C.greenDeep);}
   else{poly([[7,1],[10,2],[13,5],[13,10],[10,13],[4,13],[1,10],[1,6],[3,3]],C.green);
     line(3,5,5,3,C.light);line(7,5,9,4,C.light);line(4,10,6,12,C.greenDeep);line(10,8,11,10,C.greenDeep);}
 });
}
function grass(seed=0){
 return sheet(13,9,({put,line})=>{
   const greens=[C.greenDeep,C.deep,C.greenDeep];
   line(6,8,6,2,greens[seed%3]);line(6,8,2,4,C.deep);line(6,8,10,3,C.greenDeep);
   line(3,8,1,6,C.deep);line(9,8,12,5,C.deep);
   if(seed%3===2)put(6,1,C.brass);
 });
}
export function surveyGlyphPixels(key,seed=0){
 switch(key){
   case 'bld_relay_station':return mast();
   case 'bld_water_tower':return waterTower();
   case 'bld_watchtower':return watchtower();
   case 'bld_residential_cottage':return house('cottage');
   case 'bld_maintenance_depot':return house('depot');
   case 'bld_utility_shed':return house('shed');
   case 'bld_checkpoint_booth':return house('hut');
   case 'bld_ruined_building':return ruin(seed);
 }
 if(key.startsWith('rok_'))return rock(seed);
 if(key.endsWith('_tree'))return tree(key.includes('slim')?1:seed%3===1?0:seed);
 return grass(seed);
}
export function surveyGlyph(key,seed=0){
 const {w,h,cells}=surveyGlyphPixels(key,seed),canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d');
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=cells[y*w+x];if(c){g.fillStyle=c;g.fillRect(x,y,1,1);}}
 return canvas;
}

// Engraved two-tone compass card, with the four intercardinal points in brass.
export function rose(g,x,y) {
  g.save();
  g.translate(x,y);
  g.fillStyle='#14282ce6'; g.strokeStyle='#b2be9a'; g.lineWidth=1;
  for(const radius of [39,34]) {
    g.beginPath(); g.arc(0,0,radius,0,2*Math.PI); g.fill(); g.stroke();
  }
  for(let i=0;i<64;i++) {
    g.fillStyle='#b2be9a'; g.fillRect(-.5,-34,1,i%4?2:5); g.rotate(Math.PI/32);
  }
  for(let i=0;i<8;i++){
    for(const side of [-1,1]){
      g.fillStyle=side===1?'#758b7b':i===0?'#cf845b':i%2?'#a8b69b':'#eef0d1';
      g.beginPath(); g.moveTo(0,0); g.lineTo(side*5,-5); g.lineTo(0,i%2?-18:-30); g.fill();
    }
    g.rotate(Math.PI/4);
  }
  g.fillStyle='#dce2c9'; g.font='12px Silk,monospace'; g.textAlign='center'; g.fillText('N',0,-44);
  g.restore();
}
