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
  function shape(col,...p){
    for(let y=0;y<c.height;y++){
      const yy=y+.5, hits=[];
      for(let i=0;i<p.length;i+=2){
        const j=(i+2)%p.length, x0=p[i], y0=p[i+1], x1=p[j], y1=p[j+1];
        if((y0<=yy&&yy<y1)||(y1<=yy&&yy<y0))hits.push(x0+(yy-y0)*(x1-x0)/(y1-y0));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2){const l=Math.ceil(hits[i]-.5),r=Math.ceil(hits[i+1]-.5);rect(l,y,r-l,1,col)}
    }
  }
  function oval(col,x,y,rx,ry){
    for(let j=Math.ceil(y-ry);j<y+ry;j++){
      const dx=rx*Math.sqrt(Math.max(0,1-((j+.5-y)/ry)**2));
      const l=Math.ceil(x-dx-.5),r=Math.ceil(x+dx-.5);rect(l,j,r-l,1,col);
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
    // Cockled photographic paper with worn emulsion.
    shape('#120e0cab',16,6,64,5,68,49,65,55,17,55,14,52);
    shape('#514533',15,5,64,4,66,52,63,54,15,53);
    shape('#b3a27d',15,4,64,3,65,51,62,53,15,52);
    shape('#d7c9a6',16,4,63,4,64,50,61,52,16,51);
    line('#eee1c2',17,5,35,5,46,4,62,5);
    line('#958562',16,51,41,52,57,51,62,52);
    shape('#a28d65',58,52,64,46,63,51,61,53);
    shape('#e6d7b3',57,51,64,46,60,52);
    rect(18,6,45,38,'#645d4b');rect(19,7,44,36,'#414639');
    for(let y=8;y<43;y++)rect(19,y,44,1,y<19?'#565a47':y<33?'#494b3d':'#40392e');
    line('#65664b',19,20,28,17,36,18,44,15,62,20);
    line('#39392d',19,36,31,34,45,36,62,32);
    rect(19,42,44,1,'#2e2c28');
    line('#8b6d56',26,48,32,47,31,50,36,46,39,49,46,46,45,49,54,47);
    wear(16,5,48,1,11);wear(16,7,2,43,24);wear(63,7,1,38,16);wear(18,44,40,7,52);
    function finishPrint(){
      shape('#35291c68',30,3,49,1,52,8,32,10);
      shape('#bca375d9',30,2,47,0,49,1,48,3,50,5,49,6,51,8,32,9,31,8,32,6,30,5);
      line('#dbc99d9c',31,3,38,2,47,1);
      line('#8e765668',32,6,39,5,48,4);
      line('#f5e7b976',34,3,35,7);line('#f5e7b95c',40,2,41,7);line('#6a563b68',45,2,47,7);
      rect(34,5,4,1,'#e6d8ab4a');rect(44,6,4,1,'#6f5b334d');
      rect(16,18,1,2,'#efe1b8');rect(63,32,1,2,'#aa9976');rect(20,51,2,1,'#78694f');
    }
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
      wear(19,7,43,35,45);
      rect(19,7,44,1,'#100f1224');rect(19,7,1,36,'#221b1633');
      rect(62,7,1,36,'#221b1633');
      finishPrint();
    }).catch(()=>finishPrint());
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
    // Worn padded band and partially dismantled headphones.
    oval('#100d0e63',34,44,25,8);
    shape('#171b1c',10,29,10,20,15,10,24,5,36,4,47,9,54,17,56,29,48,31,47,21,43,15,35,12,25,12,20,16,17,22,17,29);
    shape('#3f4645',11,20,16,11,25,6,36,5,46,10,52,18,54,26,49,27,47,19,43,14,35,11,25,11,20,15,16,21,15,27,11,27);
    line('#8a8f82',13,18,17,11,25,7,35,6,45,11,51,20);
    line('#b5b5a0',17,12,25,8,33,7);line('#6c7067',38,8,44,12,48,17);
    shape('#252b29',17,20,21,14,26,12,35,12,43,16,47,22,44,23,40,18,34,16,27,15,22,17,20,23);
    line('#56564d',23,16,28,14,35,15,41,18);
    shape('#141719',9,27,13,23,21,23,27,29,28,38,24,44,15,46,9,42,7,34);
    shape('#59605b',10,28,15,24,21,25,25,30,25,39,21,43,14,43,10,40,9,33);
    shape('#849080',11,28,15,26,20,26,21,28,14,29,12,35,10,35);
    shape('#303535',15,31,20,28,24,31,24,39,21,42,15,41,12,38,12,34);
    oval('#171a1b',19,35,5,6);oval('#454340',18,35,3,4);
    line('#686b61',14,32,16,30,19,30);line('#222726',15,41,20,42,23,39);
    rect(11,28,2,1,'#bfc1a8');rect(10,36,1,2,'#997b54');
    oval('#18191a',52,33,11,13);oval('#4d5351',51,32,10,12);
    oval('#737b73',50,31,8,10);oval('#242826',51,32,7,9);
    oval('#6a4430',51,32,6,7);oval('#bd8050',51,31,5,5);
    oval('#7c492e',51,31,4,4);oval('#242522',51,31,3,3);
    rect(50,29,2,1,'#c89462');rect(47,31,1,2,'#dfa96b');rect(53,28,1,2,'#e0a36c');
    line('#c2c4ab',43,29,45,23,50,21,54,22);line('#8e987f',44,33,45,37,49,40);
    shape('#171d1e',57,23,61,27,58,28,60,31,56,30);line('#a4a18b',57,23,59,26,58,27);
    for(const [x,y] of [[46,24],[57,34],[47,39]]){rect(x,y,2,2,'#202521');rect(x,y,1,1,'#a8a88e')}
    line('#241b16',55,32,60,34,64,39,69,34);line('#b68c4f',55,31,60,33,64,38,69,34);line('#d4aa68',68,34,70,33);
    line('#241b16',55,35,60,40,64,43,72,41);line('#884934',55,34,60,39,64,42,72,40);line('#c69360',71,40,73,39);
    line('#111416',15,38,19,43,29,41,35,37);line('#646b63',15,37,19,41,29,39,35,36);
    shape('#151819',32,35,36,34,40,36,39,39,33,40,31,38);line('#5c6258',33,35,36,35,38,36);
    line('#111416',15,43,18,49,33,52,42,49,44,46,40,43,29,43,28,47,34,49,56,49,69,52);
    line('#51544b',15,42,19,48,33,51,41,48,43,46,40,44,31,44,29,47,34,48,56,48,69,51);
    line('#9d7350',69,51,73,53);line('#c49b62',69,51,73,50);
    shape('#25221a66',60,11,74,10,77,16,61,19);
    shape('#a88e62',59,10,73,9,75,10,74,12,76,15,75,17,60,18,61,16,59,14);
    line('#d2bd8c',60,11,66,10,73,10);line('#786645',60,16,65,16,75,15);
    for(const x of [62,67,72]){rect(x,12,2,4,'#363730');rect(x-1,11,3,2,'#55564d');rect(x-1,11,2,1,'#b1ae91');rect(x,12,1,1,'#1d211f')}
    g.save();g.globalCompositeOperation='source-atop';wear(8,4,54,42,90);g.restore();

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
      const backing=new T.Mesh(print.geometry,new T.MeshBasicMaterial({map,color:0x47382c,fog:false,alphaTest:.4}));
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
