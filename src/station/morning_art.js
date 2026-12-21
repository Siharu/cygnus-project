import { morning } from './story/morning.js';

// Paint once at sprite resolution. The inspection panel uses the same art.
const pictures=new Map();
const dog=new URL('../../assets/companion/SHU_BIMO_sprite_pack_v2/bimo/previous_atlas/frames/row_07/frame_02.png',import.meta.url);
export function picture(key){
  if(pictures.has(key))return pictures.get(key);
  const c=document.createElement('canvas');
  c.width=80;c.height=56;
  const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  const ink='#17191c',paper='#d9c495',rust='#994933',metal='#647075',shine='#b4b9a6';
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  function line(col,...points){
    for(let i=2;i<points.length;i+=2){
      const x=points[i-2],y=points[i-1],dx=points[i]-x,dy=points[i+1]-y;
      const n=Math.max(Math.abs(dx),Math.abs(dy),1);
      for(let j=0;j<=n;j++)rect(Math.round(x+j*dx/n),Math.round(y+j*dy/n),1,1,col);
    }
  }
  const wear=(x,y,w,h,count)=>{
    let seed=31;
    for(let i=0;i<count;i++){
      seed=seed*16807%2147483647;
      rect(x+seed%w,y+(seed>>8)%h,1,1,i%3?'#341a102f':'#fff7bc4f');
    }
  };
  let ready=Promise.resolve();
  if(key==='photo'){
    rect(15,5,52,50,ink);rect(16,4,50,49,paper);rect(19,7,44,36,'#535649');
    for(let j=0;j<5;j++){
      rect(19,9+6*j,44,1,'#383e36');
      rect(21,10+6*j,22,1,'#686950');
    }
    rect(19,36,44,7,'#42352f');
    rect(34,2,14,6,'#ae905cc9');
    line(rust,26,48,32,47,31,50,36,46,39,49,46,46,45,49,54,47);
    const img=new Image();img.src=dog.href;
    ready=img.decode().then(()=>{
      g.drawImage(img,83,48,66,54,19,7,44,36);
      // Wrap the band behind the upright ear, with the cup at its base.
      line(ink,34,27,35,22,39,19,43,19,46,23);
      line(metal,35,26,36,22,39,20,43,20,45,22);
      line(shine,37,21,39,20,41,20);
      rect(30,26,11,6,ink);rect(31,24,9,10,ink);rect(33,23,5,12,ink);
      rect(31,26,8,6,metal);rect(32,25,6,8,metal);
      rect(32,27,6,4,'#394746');rect(33,26,4,6,'#394746');
      line(shine,32,27,32,26,33,25,36,25);
      rect(34,28,2,1,paper);
      // Boom runs under the cheek, clear of the tongue.
      line(ink,35,31,42,39,50,39);
      line(metal,36,31,42,38,49,38);
      rect(48,37,5,3,ink);rect(49,37,3,1,metal);
      wear(19,7,43,35,65);
    });
  }else if(key==='ration'){
    rect(24,10,31,43,ink);rect(25,9,27,42,'#b49160');rect(51,10,6,40,'#72563d');
    rect(26,7,26,5,'#4c3526');rect(27,6,25,1,paper);
    line(paper,24,9,30,12,39,9,46,11,53,8,56,10);
    rect(28,15,20,24,rust);rect(30,17,16,1,paper);
    rect(32,23,12,10,paper);rect(32,20,2,4,paper);rect(42,20,2,4,paper);
    rect(34,26,2,1,ink);rect(40,26,2,1,ink);rect(37,28,2,1,rust);
    rect(29,42,17,2,'#74563a');rect(29,45,11,1,'#74563a');
    line('#74563a',26,47,31,49,45,48,50,50);
    rect(41,4,3,5,shine);rect(41,3,17,2,metal);
    for(let i=0;i<6;i++)rect(55+i*2,49+(i*7)%5,2,2,'#bd8044');
    wear(26,12,24,37,130);
  }else if(key==='log'){
    rect(6,7,68,43,ink);rect(7,8,66,40,'#674138');
    for(const x of [10,41]){
      rect(x,6,29,40,'#a58a63');rect(x,5,28,39,paper);
      rect(x+2,9,23,2,rust);
      for(let y=14;y<42;y+=4){
        rect(x+2,y,24,1,'#b0a486');
        if(x===41&&y>26)continue;
        for(let i=0;i<(x===41&&y===26?3:7);i++){
          line('#585043',x+3+i*3,y-1,x+4+i*3,y-1-(i+y)%3,x+5+i*3,y-1);
        }
      }
      wear(x,5,27,38,62);
    }
    rect(52,24,2,3,ink);
    for(let y=10;y<44;y+=6)rect(37,y,6,2,'#524331');
    line(ink,54,27,71,43);line('#df912f',55,27,72,43);line('#f5c566',56,27,73,43);
    rect(70,40,4,4,rust);
  }else{
    // Headband, exposed driver coil, microphone, solder leads and taped screws.
    for(let i=0;i<6;i++)line([ink,metal,shine,metal,'#3b4346',ink][i],12+i,28,13+i,17,21+i,8+i,36,6+i,46-i,11+i,51-i,21,51-i,27);
    rect(10,24,14,19,ink);rect(11,26,8,15,metal);rect(13,27,2,11,shine);
    rect(21,26,5,15,'#393336');rect(43,23,16,18,ink);rect(44,24,14,16,metal);
    rect(46,26,10,12,'#422d23');rect(47,27,8,10,'#bd673b');rect(49,29,4,6,ink);
    line('#d69945',51,32,63,39,67,34);line(rust,52,32,60,43,70,41);
    line(ink,15,41,18,49,39,51,44,47,42,43,29,43,29,47,57,48,73,53);
    line(shine,14,33,20,39,31,37);rect(29,35,8,4,ink);
    rect(60,10,15,7,'#b69c69');
    for(const x of [62,67,71]){rect(x,11,2,4,ink);rect(x,11,2,1,shine)}
  }
  const result={c,ready};
  pictures.set(key,result);
  return result;
}

export function dressShift(T,group,room){
  for(const [key,item] of Object.entries(morning)){
    if(item.room!==room)continue;
    const {c,ready}=picture(key);
    const map=new T.CanvasTexture(c);
    map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;
    ready.then(()=>{map.needsUpdate=true});
    if(key==='photo'){
      // Lay the print flat on the console, with a thin backing at its edge.
      const print=new T.Mesh(new T.PlaneGeometry(item.width,item.width*.7),
        new T.MeshBasicMaterial({map,fog:false,alphaTest:.4}));
      print.name='shift-photo';
      print.rotation.x=-Math.PI/2;
      print.rotation.z=.13;
      print.position.set(...item.at);
      print.position.addScalar(.55);
      const backing=new T.Mesh(print.geometry,new T.MeshBasicMaterial({color:0x231912}));
      backing.position.set(.018,-.024,-.01);
      print.add(backing);
      group.add(print);
      continue;
    }
    const sprite=new T.Sprite(new T.SpriteMaterial({map,fog:false,alphaTest:.4}));
    sprite.name='shift-'+key;
    sprite.scale.set(item.width,item.width*.7,1);
    sprite.position.set(...item.at);
    sprite.center.set(.5,.06);
    // Bias flat desk items toward the camera without changing their projected position.
    if(room===0||room===2)sprite.position.addScalar(1.1);
    group.add(sprite);
  }
}
