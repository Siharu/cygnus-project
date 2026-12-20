// Relay 07, adapted from the v15 pixel rig. One canvas per active link.
export function relayFeed(c, calm) {
const W=c.width=192,H=c.height=144;
const o=c.getContext('2d',{willReadFrequently:true}),b=document.createElement('canvas');b.width=W;b.height=H;const g=b.getContext('2d',{willReadFrequently:true});const post=document.createElement('canvas');post.width=W;post.height=H;const fx=post.getContext('2d',{willReadFrequently:true});const persist=new Uint8ClampedArray(W*H*4);let persistenceReady=false;const glass=document.createElement('canvas');glass.width=W;glass.height=H;const cg=glass.getContext('2d',{willReadFrequently:true});const warp=new Int32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let nx=(x+.5-W/2)/(W/2),ny=(y+.5-H/2)/(H/2),scale=1+.035*(nx*nx+ny*ny);let sx=Math.floor(nx*scale*W/2+W/2),sy=Math.floor(ny*scale*H/2+H/2);warp[y*W+x]=(sx<0||sx>=W||sy<0||sy>=H)?-1:(sy*W+sx)*4}const glassBuffer=cg.createImageData(W,H),gradeBuffer=fx.createImageData(W,H);function curvedGlass(){const src=o.getImageData(0,0,W,H).data,img=glassBuffer,a=img.data;for(let i=0;i<warp.length;i++){let j=warp[i],k=i*4;if(j>=0){a[k]=src[j];a[k+1]=src[j+1];a[k+2]=src[j+2]}else{a[k]=5;a[k+1]=9;a[k+2]=7}a[k+3]=255}cg.putImageData(img,0,0);o.drawImage(glass,0,0)}o.imageSmoothingEnabled=g.imageSmoothingEnabled=false;let mood,tx,words,talkUntil,talkStart,pauseUntil,drop=0,glitch=0;
let seed=7;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}function r(x,y,w,h,col){g.fillStyle=col;g.fillRect(x|0,y|0,w|0,h|0)}function p(col,...xy){g.fillStyle=col;let n=xy.length,lo=H,hi=0;for(let i=1;i<n;i+=2){lo=Math.min(lo,xy[i]);hi=Math.max(hi,xy[i])}for(let y=Math.max(0,lo|0);y<Math.min(H,hi);y++){let xs=[];for(let i=0,j=n-2;i<n;j=i,i+=2){let a=xy[i+1],d=xy[j+1];if((a<=y+.5&&d>y+.5)||(d<=y+.5&&a>y+.5))xs.push(xy[i]+(y+.5-a)*(xy[j]-xy[i])/(d-a))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){let x=Math.ceil(xs[i]-.5),z=Math.ceil(xs[i+1]-.5);g.fillRect(x,y,z-x,1)}}}function l(x,y,X,Y,col,w=1){let dx=Math.abs(X-x),dy=-Math.abs(Y-y),sx=x<X?1:-1,sy=y<Y?1:-1,e=dx+dy;while(true){r(x,y,w,w,col);if(x===X&&y===Y)break;let z=2*e;if(z>=dy){e+=dy;x+=sx}if(z<=dx){e+=dx;y+=sy}}}
const backdrop=document.createElement('canvas');backdrop.width=W;backdrop.height=H;
const bg=backdrop.getContext('2d');const halo=bg.createRadialGradient(96,56,3,96,65,101);
halo.addColorStop(0,'#0b1412');halo.addColorStop(.48,'#080f0e');halo.addColorStop(1,'#020504');bg.fillStyle=halo;bg.fillRect(0,0,W,H);

// Equipment stays below the contrast of the face.
for(const x of [7,149]){
 bg.fillStyle='#0e1819';bg.fillRect(x,5,37,130);
 for(let j=0;j<6;j++){
 const y=9+j*21;
 bg.fillStyle='#070e10';bg.fillRect(x+2,y,33,19);
 bg.fillStyle='#1c2625';bg.fillRect(x+4,y+2,28,1);
 for(let n=0;n<7;n++)bg.fillRect(x+5+3*n,y+6,1,6);
 bg.fillStyle=j%2?'#774b31':'#30544e';bg.fillRect(x+28,y+7,2,2);
 }}
function scene(t,frame){
// Worn canvas field jacket: continuous shoulder seams, collar, zipper and two sewn pockets.
p('#111719',20,144,25,124,34,113,52,105,76,96,80,85,113,85,117,96,142,104,159,114,169,130,173,144);
p('#343d3c',24,144,29,125,38,114,60,105,77,99,92,110,108,110,118,99,140,108,156,118,165,144);
// Shoulder planes and sleeves.
p('#495351',28,144,32,126,42,115,62,107,69,110,56,119,51,132,49,144);
p('#394744',34,123,43,116,58,110,53,115,44,120,39,130);
p('#202c2d',49,144,52,131,58,123,64,120,61,131,61,144);
p('#242e30',122,103,140,110,155,119,163,144,144,144,136,129,129,121);
p('#3c4847',135,111,143,114,151,121,156,129,149,125,141,120);
p('#182426',145,144,143,131,149,136,152,144);
// Chest panels and centre opening.
p('#3b4746',65,108,77,102,90,109,92,144,60,144,62,128);
p('#303b3d',108,109,119,103,132,113,136,144,103,144);
p('#192326',86,105,105,105,111,118,104,144,90,144,88,121);
p('#2e393a',90,112,100,114,102,144,94,144);
// Neck, shirt and folded jacket collar (face palette is intentionally separate).
p('#483b39',79,81,112,82,114,100,103,110,89,108,78,99);
p('#9b8172',84,85,110,83,110,98,101,106,90,102,83,97);
p('#76625e',91,91,110,85,110,96,99,101,91,98);
p('#b59a86',82,91,87,95,96,101,91,103,82,98);
p('#1c2629',81,97,91,105,99,108,111,98,110,112,102,117,94,113,86,118,79,109);
p('#1c282a',69,99,78,96,91,108,84,119,78,113,65,112);
p('#59615b',71,100,78,98,88,107,82,113,72,108,67,109);
p('#222d2f',110,97,118,98,129,108,120,114,113,120,104,111);
p('#47534e',113,99,119,101,125,108,116,113,112,116,107,111);
// Zipper tape and small metal pull.
l(96,116,96,143,'#111c1f',2);l(97,117,97,143,'#7b8178');for(let y=118;y<144;y+=3)r(97,y,1,1,'#313f40');r(95,117,3,4,'#7b8279');r(96,118,1,2,'#273334');
// Sewn chest pockets: side walls, flap, seam, snap; no floating decoration.
function pocket(x,y,far){let base=far?'#2b3738':'#354241',flap=far?'#414d49':'#505a54';p('#172326',x,y,x+19,y,x+19,y+15,x+16,y+18,x+2,y+18,x,y+15);r(x+1,y+3,17,13,base);p(flap,x,y,x+19,y,x+18,y+5,x+10,y+7,x+1,y+5);l(x+1,y+1,x+17,y+1,far?'#59615b':'#70796d');l(x+2,y+7,x+2,y+15,'#4b5753');l(x+16,y+7,x+16,y+15,'#212e30');r(x+9,y+4,2,2,'#9b9a83');r(x+10,y+5,1,1,'#363f3c');}
pocket(65,126,false);pocket(111,126,true);
// Shoulder seams and a few restrained wear highlights.
l(31,125,39,116,'#777970');l(39,116,53,110,'#77796d');l(53,110,65,105,'#5d6961');l(130,108,142,113,'#4d5955');l(142,113,153,121,'#45524e');l(60,119,56,132,'#242f30');l(136,121,141,136,'#1c292b');
// Adult face: angular planes, a lowered brow and a deliberate warm-left/cool-right key.
p('#101517',65,43,67,31,76,23,91,19,109,20,124,27,130,42,124,65,113,81,102,95,96,98,89,96,80,85,73,68,65,59);
// Hair mass and knit cap.
p('#242722',69,44,71,32,80,25,97,21,112,24,122,32,126,43,122,54,113,48,106,38,92,37,82,42,75,51);
p('#424235',70,38,76,30,84,25,97,23,110,26,119,31,122,37,111,32,97,30,85,32,76,38);
p('#30352e',73,40,84,34,97,31,111,33,122,39,124,45,112,41,100,38,88,39,77,46);
p('#665540',72,37,76,32,84,28,91,26,86,29,79,33,75,38);l(78,40,89,35,'#71604a');l(89,35,101,34,'#514a3b');l(101,34,113,37,'#47483a');
// Ribbed cap details follow the shape of its fold.
for(let i=0;i<9;i++){let x=77+i*5,y=35+Math.round(Math.abs(x-97)*.19);l(x,y,x-1,y+3,i<3?'#625441':'#3c4034')}
// Low-contrast embroidered WNCORE lettering on the front of the cap.
const glyphs={W:['10001','10001','10101','10101','01010'],N:['1001','1101','1011','1001','1001'],C:['011','100','100','100','011'],O:['010','101','101','101','010'],R:['110','101','110','101','101'],E:['111','100','110','100','111']};
let gx=83;for(const ch of 'WNCORE'){const rows=glyphs[ch],gy=32+(Math.abs(gx+rows[0].length/2-97)>10?1:0);for(let yy=0;yy<5;yy++)for(let xx=0;xx<rows[yy].length;xx++)if(rows[yy][xx]==='1')r(gx+xx,gy+yy,1,1,gx+xx<96?'#c5b48c':'#a4997c');gx+=rows[0].length+1;}
// Face outline and base: narrow temples, defined cheekbones, tapered adult jaw.
p('#413636',76,45,83,39,95,37,107,39,116,46,120,58,114,70,109,81,100,92,96,95,90,94,85,88,79,80,74,67,71,57);
p('#9b7f70',75,47,83,41,95,39,105,41,114,48,117,58,112,70,106,81,99,90,95,93,90,91,84,84,79,76,75,66,73,55);
// Lit forehead, left orbital ridge, and right temple shadow.
p('#b79a87',76,47,83,42,92,40,97,43,95,48,87,49,80,52,75,54);
p('#cbb099',78,46,83,43,90,42,93,44,86,45,80,49);
p('#7f665e',98,41,106,42,113,48,116,56,111,60,105,54,97,51,95,46);
p('#5c4948',110,48,115,48,117,57,115,69,111,78,105,84,102,84,106,74,108,65,111,57);
// Hair emerging under cap, attached to the silhouette.
p('#272521',72,47,79,42,88,40,86,46,80,50,76,57,73,56);p('#312f30',86,41,96,38,103,39,98,42,93,47,92,51,88,48,90,44);p('#292824',101,39,111,41,117,46,121,57,116,61,112,53,108,47);l(78,45,84,42,'#86695e');l(89,42,93,40,'#71625b');
// Deep orbital sockets, brow bone, nose plane, lower cheek planes.
p('#6b544e',75,55,81,51,89,51,93,54,91,61,86,64,79,63,74,60);
p('#614e4a',98,53,104,50,112,52,115,55,113,62,107,64,100,61,97,58);
p('#b69a86',75,63,80,61,86,63,89,66,83,69,78,70,74,68);p('#c9aa94',75,63,79,62,82,64,79,66,75,66);
p('#79615a',100,64,108,61,112,63,111,69,105,73,100,71,97,68);p('#9e8071',102,65,108,64,108,67,104,69,101,69);
p('#c4a590',92,53,96,52,98,55,97,60,95,66,92,68,89,67,91,62);p('#d4b7a1',93,58,95,57,95,64,92,66,91,65);
p('#7d645a',97,55,99,59,98,65,101,68,98,70,92,70,94,68,96,64);r(90,68,3,1,'#4a3c3c');r(97,68,3,1,'#493c3d');r(93,67,4,1,'#c6a58f');
// Midface, nasolabial creases and angular jaw. Avoid uniform under-eye bands.
p('#715853',75,66,79,69,86,70,81,73,83,81,79,77);
p('#584648',111,64,106,72,103,80,98,89,106,84,113,68);
p('#82675c',83,80,92,82,101,79,100,86,95,91,89,88);
p('#a58978',89,84,98,83,96,87,91,87);
p('#564345',82,82,90,89,96,91,102,86,98,94,91,94);
// Expression rig. Same face geometry, four distinct lid/brow configurations.
const blink=(t%5.7>5.52)||(t%11.3>10.99&&t%11.3<11.12),speaking=!tx&&t<talkUntil,look=t<pauseUntil&&t>talkUntil?2:Math.sin(t*.91)>0.87?1:0;
const poses={poker:{b:[0,0,0,0],e:[0,0],h:[3,3]},serious:{b:[-1,2,2,-1],e:[0,0],h:[2,2]},surprised:{b:[-3,-2,-2,-3],e:[-1,-1],h:[4,4]},confused:{b:[-4,0,2,0],e:[-1,0],h:[4,3]}};
const pose=poses[mood];
function brow(x,outer,inner,flip){const a=flip?inner:outer,b=flip?outer:inner;p('#332c2f',x,52+a,x+4,50+Math.round((a+b)/2),x+12,52+b,x+14,54+b,x+10,54+b,x+4,53+Math.round((a+b)/2),x,54+a);l(x+2,51+a,x+5,51+Math.round((a+b)/2),'#594944');}
brow(76,pose.b[0],pose.b[1],false);brow(99,pose.b[3],pose.b[2],true);
function eye(x,dy,h,far){let y=56+dy;const ink=far?'#2b292b':'#312d2f',white=far?'#a19d94':'#aeab9f';
 if(blink){l(x,y+2,x+5,y+3,ink);l(x+5,y+3,x+13,y+1,ink);return;}
 p(ink,x,y+1,x+3,y-1,x+11,y-1,x+14,y+1,x+12,y+h,x+3,y+h,x,y+2);
 p(white,x+2,y+1,x+4,y,x+11,y,x+12,y+1,x+11,y+h-1,x+4,y+h-1,x+2,y+2);
 let px=x+5+look+(mood==='confused'?1:0),py=y;let ph=Math.max(2,h);r(px,py,3,ph,far?'#414a3d':'#465045');r(px+1,py,2,ph,'#171e1c');if(h>=3)r(px,py,1,1,'#cac4b7');
 l(x+2,y-1,x+11,y-1,ink);r(x+11,y,2,1,ink);
}
eye(76,pose.e[0],pose.h[0],false);eye(98,pose.e[1],pose.h[1],true);
if(mood==='serious'){l(91,51,93,54,'#6e554f');l(97,51,96,54,'#5f4946');}else if(mood==='surprised'){l(83,45,89,45,'#9f8473');l(101,45,107,46,'#81665e');}else if(mood==='confused'){l(92,49,94,53,'#85685f');}
// Age cues: short crease segments and stubble clusters with consistent lighting.
l(77,61,81,62,'#8b6f64');l(106,62,110,61,'#6f5852');l(84,70,83,72,'#866b62');l(103,70,102,72,'#6f5852');
for(const [x,y] of [[78,78],[80,81],[82,83],[84,85],[87,86],[90,88],[93,88],[96,87],[99,86],[101,84],[103,82],[105,79],[86,82],[99,81]])r(x,y,1,1,'#76615a');
// Smooth speech: continuous eased visemes, a short attack/release and natural rests.
// Each tuple is [seconds, opening, width, roundness]; interpolation replaces hard frame swaps.
const track=[[0,0,12,0],[.09,2.8,12,0],[.20,4.8,10,.3],[.33,1,13,0],[.44,0,12,0],[.56,3.2,8,1],[.70,4.3,10,.5],[.83,1.5,14,0],[.94,0,12,0],[1.10,0,12,0],[1.22,3.7,13,0],[1.35,5,10,.3],[1.49,1.1,13,0],[1.60,2.8,8,1],[1.73,0,12,0],[1.88,0,12,0]];
let phase=Math.max(0,t-talkStart)%1.88, k=0;while(k<track.length-2&&phase>track[k+1][0])k++;
let A=track[k],B=track[k+1],u=Math.max(0,Math.min(1,(phase-A[0])/(B[0]-A[0])));u=u*u*(3-2*u);
let env=tx?0:Math.max(0,Math.min(1,(t-talkStart)/.13,(talkUntil-t)/.22));env=env*env*(3-2*env)*speech(t);
const rest=mood==='surprised'?[1.4,8,.3]:[0,12,0];
const aperture=rest[0]+(A[1]+(B[1]-A[1])*u-rest[0])*env;
const width=rest[1]+(A[2]+(B[2]-A[2])*u-rest[1])*env;
const round=rest[2]+(A[3]+(B[3]-A[3])*u-rest[2])*env;
const cx=95,cy=77,half=Math.round(width*.44),height=Math.round(.74*aperture),left=cx-half,right=cx+half;
r(93,73,3,1,'#81645c');
if(height>=1){let inset=Math.max(1,Math.round(1+round*1.7));let top=cy-Math.round(height*.35),bottom=cy+Math.ceil(height*.65);
 p('#644d4a',left-1,cy,left+inset,top-1,right-inset,top-1,right+1,cy,right-inset,bottom+1,left+inset,bottom+1);
 p('#32292b',left,cy,left+inset,top,right-inset,top,right,cy+1,right-inset,bottom,left+inset,bottom);
 if(height>=3&&round<.75)r(left+inset+1,top+1,Math.max(1,right-left-2*inset-2),1,'#b2a298');
 if(height>=4)r(cx-2,bottom-1,4,1,'#8b6863');
 r(cx-3,bottom+1,6,1,'#a48577');
}else if(mood==='serious'){l(87,79,92,76,'#403333');r(93,76,5,1,'#403333');l(98,76,102,78,'#403333');r(92,80,7,1,'#9b7d6e')}
else if(mood==='confused'){l(87,76,91,77,'#403333');r(92,77,5,1,'#403333');l(97,77,101,79,'#403333');r(93,80,5,1,'#9b7d6e')}
else{r(left,77,right-left+1,1,'#403333');r(91,79,8,1,'#a58577')}
// Both ears sit inside the headset pads, with only the lower ear edge visible.
p('#79635a',69,53,74,51,76,55,75,64,73,66,69,65);
p('#80665b',115,53,120,51,124,55,121,63,117,66,113,63);
// Subtle warm edge on the exposed face.
l(75,46,73,50,'#c8a58b');l(73,62,74,68,'#c4a18c');l(76,69,78,74,'#b28e7c');
// The headband follows the cap and its two arms terminate at the ear centres (68,61 and 124,61).
p('#0f181a',63,55,63,42,66,31,72,23,81,17,91,14,105,14,117,17,126,23,132,32,135,43,135,55,128,55,128,43,125,34,120,28,114,24,104,22,91,22,83,25,77,30,71,38,70,44,70,55);
p('#46534f',65,43,67,32,73,24,82,18,91,15,105,15,117,18,125,24,131,33,133,43,130,43,127,34,122,27,115,22,104,19,91,19,83,22,76,28,70,35,68,43);
p('#293632',69,40,73,31,80,24,91,20,104,20,115,23,122,29,126,36,127,43,124,43,121,36,115,30,104,26,91,26,83,29,77,34,73,42);
l(67,32,74,24,'#98866d');l(74,24,82,18,'#b89c7d');l(82,18,91,15,'#a99a82');l(91,15,105,15,'#697a70');l(105,15,117,18,'#53675e');l(117,18,125,24,'#435750');
// Telescoping mounts lean inward into the cups, rather than ending beside the ears.
p('#111c1e',63,40,70,40,72,52,69,56,62,53);r(65,42,3,11,'#64716b');r(65,43,1,8,'#ad9d85');
p('#111c1e',128,40,135,40,134,54,127,56,124,52);r(129,42,3,11,'#50645c');r(131,43,1,9,'#788980');
function cup(x,y,far){const shell=far?'#40504c':'#56635e',edge=far?'#667771':'#a99b85';
 // Cushion behind rigid shell, drawn over the ear.
 p('#10191b',x,y+4,x+4,y,x+12,y,x+16,y+5,x+16,y+21,x+12,y+25,x+4,y+25,x,y+21);
 p('#253333',x+2,y+5,x+5,y+2,x+11,y+2,x+14,y+6,x+14,y+20,x+11,y+23,x+5,y+23,x+2,y+19);
 p(shell,x+3,y+6,x+6,y+4,x+10,y+4,x+12,y+7,x+12,y+19,x+9,y+21,x+5,y+20,x+3,y+17);
 p('#273638',x+6,y+7,x+9,y+7,x+10,y+9,x+10,y+17,x+8,y+19,x+6,y+17);
 r(x+4,y+6,1,12,edge);r(x+6,y+5,4,1,far?'#78877f':'#b7a994');r(x+11,y+8,1,10,'#354845');r(x+5,y+21,6,1,'#798980');
}
cup(60,48,false);cup(116,48,true);
// Pivot hardware centred on the earcup, connected to the telescoping arm.
r(65,44,4,9,'#53645d');r(66,44,1,8,'#ac9d86');r(65,51,5,2,'#738179');r(124,44,4,9,'#53645d');r(126,44,1,7,'#7d8d85');r(124,51,5,2,'#657970');
// Mic boom from lower right earcup to just beside the mouth.
r(127,67,5,4,'#1b292a');r(128,68,2,2,'#9d9281');l(129,71,126,76,'#101b1d',2);l(126,76,120,80,'#101b1d',2);l(120,80,111,82,'#101b1d',2);l(129,71,126,76,'#647770');l(126,76,120,80,'#647770');l(120,80,111,82,'#51625e');p('#0f191b',104,80,111,80,114,82,113,85,104,85,101,83,101,81);r(104,81,6,1,'#7c8980');for(let i=0;i<3;i++)r(105+i*2,83,1,1,'#3e514e');
// Cable exits the earcup and falls along the shoulder, kept in the dark.
l(132,72,137,101,'#152323',2);l(137,101,140,111,'#152323',2);
// low resolution ambient screen tint
r(0,0,W,H,'rgba(38,75,54,.035)');}
// Video processing at the real pixel resolution: a warm key, cool fill, corner falloff,
// restrained phosphor bloom, signal-dependent grain and persistence.
function grade(t,q){const src=g.getImageData(0,0,W,H),a=src.data,out=gradeBuffer,d=out.data;
 const flick=1+Math.sin(t*7.1)*.012*q+(rnd()-.5)*q*.018;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(y*W+x)*4;
  let rr=a[i],gg=a[i+1],bb=a[i+2],lum=rr*.299+gg*.587+bb*.114;
  let key=Math.max(0,1-Math.hypot((x-73)/89,(y-36)/104));let vign=1-.36*Math.min(1,Math.pow(Math.hypot((x-96)/108,(y-67)/91),2));
  let shade=.81+key*.36;let sat=.89;let light=flick*vign*shade;
  key*=Math.min(1,lum/35);let h=Math.max(0,lum-138)*.085;let bleed=0;for(const j of [i-4,i+4,i-W*4,i+W*4])if(j>=0&&j<a.length-2)bleed+=Math.max(0,a[j]*.3+a[j+1]*.59+a[j+2]*.11-155)*.026;
  const grain=(rnd()-.5)*(2+q*5);const dark=1-Math.min(1,lum/105);let rr2=(lum+(rr-lum)*sat)*light+key*9-dark*4+h+bleed+grain;let gg2=(lum+(gg-lum)*sat)*light+key*2+dark*1+h+bleed+grain;let bb2=(lum+(bb-lum)*sat)*light-key*3+dark*5+h*.55+bleed*.65+grain;
  let hold=persistenceReady?.035+q*.08:0;d[i]=rr2*(1-hold)+persist[i]*hold;d[i+1]=gg2*(1-hold)+persist[i+1]*hold;d[i+2]=bb2*(1-hold)+persist[i+2]*hold;d[i+3]=255;
 }persist.set(d);persistenceReady=true;fx.putImageData(out,0,0);
}
function speech(t){
 const ch=words[Math.floor((t-talkStart)*15)]||' ';
 return /[\s.,?!…]/.test(ch)?0:/[bmp]/i.test(ch)?.13:/[aeiou]/i.test(ch)?1:.69
}
return function draw(t, elapsed, line, bars){
 mood=line.pose;
 tx=line.local;
 words=line.text;
 talkStart=t-elapsed+(words.startsWith('…')?.55:.12);
 talkUntil=talkStart+words.length/15;
 pauseUntil=line.check ? talkUntil+1.5 : 0;
 const frame=Math.floor(t*16),q=calm?0:.17+(5-bars)*.105;
 if(!calm && line.check && elapsed<.12)glitch=3;
 g.drawImage(backdrop,0,0);g.save();if(!calm)g.translate(0,Math.round(.55*Math.sin(t*1.55)));scene(t,frame);g.restore();grade(t,q);if(drop>0)drop--;else if(q>.6&&rnd()<q*.004)drop=5+Math.floor(rnd()*9);if(glitch>0)glitch--;else if(rnd()<q*.04)glitch=2+Math.floor(rnd()*5);o.fillStyle='#10201a';o.fillRect(0,0,W,H);if(drop){for(let y=0;y<H;y++){let n=rnd();o.fillStyle=n>.8?'#6a7762':n>.45?'#34463a':'#14251d';o.fillRect(0,y,W,1);for(let j=0;j<5;j++){o.fillStyle=rnd()>.5?'#9aa58c':'#0c1a16';o.fillRect(Math.floor(rnd()*W),y,Math.floor(rnd()*24),1)}}}else{for(let y=0;y<H;){let h=glitch?1+Math.floor(rnd()*8):H,dx=glitch&&rnd()<.5?Math.floor((rnd()-.5)*26*q):0;h=Math.min(h,H-y);o.drawImage(post,0,y,W,h,dx,y,W,h);y+=h}if(glitch){let gy=Math.floor(rnd()*(H-5));o.globalAlpha=.18*q;o.globalCompositeOperation='screen';o.drawImage(post,0,gy,W,3,2,gy,W,3);o.globalCompositeOperation='source-over';o.globalAlpha=1;o.fillStyle='#9cac9136';o.fillRect(0,Math.floor(rnd()*H),W,1+Math.floor(rnd()*4));let sy=Math.floor(rnd()*(H-12));o.globalAlpha=.18*q;o.drawImage(post,0,sy,W,10,3,sy,W,10);o.globalAlpha=1}// Brief analog chroma misregistration, isolated to thin horizontal sync bands.
for(let j=0;j<(glitch?5:2);j++){if(rnd()<q*.75+.1){let y=Math.floor(rnd()*H),x=Math.floor(rnd()*W),w=6+Math.floor(rnd()*52);o.fillStyle='rgba(176,100,58,.34)';o.fillRect(x,y,w,1);o.fillStyle='rgba(61,126,125,.27)';o.fillRect(x+2,y+1,w,1)}}
let sweep=Math.floor((t*14)%170)-13;if(sweep>=0&&sweep<H){o.fillStyle='#a5bea00b';o.fillRect(0,sweep,W,3)}for(let i=0;i<Math.floor(30+q*210);i++){o.fillStyle=rnd()>.5?'#c4d1a51c':'#00000030';o.fillRect(Math.floor(rnd()*W),Math.floor(rnd()*H),rnd()>.95?3:1,1)}if(rnd()<q*.25){o.fillStyle='#afc4a015';o.fillRect(0,0,W,H)}}if(!calm){
  // Opposing chroma offsets drift along the sync tear, never across the captions.
  const sync=Math.floor(t*67)%174-15;
  if(q>0 && !drop && (glitch || t<.29)){
    const band=glitch?sync:Math.floor(24+t*320);
    const dx=Math.ceil(1+q*4);
    o.save();
    o.globalCompositeOperation='screen';
    o.globalAlpha=.19+q*.28;
    for(const [channel,offset] of [['#ff1234',dx],['#00dcff',-dx]]){
      cg.drawImage(post,0,0);
      cg.globalCompositeOperation='multiply';
      cg.fillStyle=channel;cg.fillRect(0,0,W,H);
      cg.globalCompositeOperation='source-over';
      o.drawImage(glass,offset,0);
      o.drawImage(glass,0,band,W,9,offset*2,band,W,9);
    }
    o.restore();
  }
 }
 curvedGlass();
 return drop?'VIDEO LOST':glitch?'SYNC':tx?'TX':t<talkUntil?'RX':'LIVE';
};
}
