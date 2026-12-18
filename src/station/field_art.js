// A small, fixed-palette view of the relay at dusk. Draw in sprite pixels.
export function paintRidge(canvas) {
  const g = canvas.getContext('2d');
  const {width, height} = canvas;
  let seed = 71;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function dot(x,y,color,w=1,h=1) {
    g.fillStyle = color;
    g.fillRect(Math.floor(x),Math.floor(y),w,h);
  }
  const sky = ['#101827','#172338','#21324b','#343e58','#53495d','#805565','#bb6968','#e38969','#ffc380'];
  for (let y=0;y<height;y++) {
    for (let x=0;x<width;x++) {
      const band = Math.floor((y + random()*4 + (x+y)%2*2)/11);
      dot(x,y,sky[Math.min(8,band)]);
    }
  }
  for(let i=0;i<80;i++) dot(random()*width,random()*56,i%5?'#71859d':'#ffe6b4');
  for(let y=-10;y<=10;y++) for(let x=-10;x<=10;x++) {
    if(x*x+y*y<101 && (x+5)**2+(y+4)**2>83) dot(100+x,32+y,'#ffe3ab');
  }
  for(let i=0;i<26;i++) {
    const x=random()*width, y=48+random()*44;
    for(let j=0;j<12;j++) dot(x+random()*24-12,y+random()*4,'#392e4855',random()*17+1);
  }
  const layers=['#83495b','#503851','#302d45','#192339','#0e1927'];
  layers.forEach((color,i)=>{
    for(let x=0;x<width;x++) {
      const y=81+i*12+Math.sin(x*.075+i*6.8)*6+Math.sin(x*.17+i)*3+random()*3;
      dot(x,y,color,1,height);
      if(i>1 && random()<.4) {
        const h=2+random()*(i-1)*3;
        for(let j=0;j<h;j++) dot(x-j*.17,y-h+j,color,1+Math.floor(j*.34));
      }
    }
  });
  // Tapered tower with a lattice, aerial and warning light.
  for(let y=0;y<49;y++) {
    const r=1+Math.floor(y/9);
    dot(23-r,61+y,'#211e32');
    dot(23+r,61+y,'#211e32');
    dot(23-r+2*r*Math.abs(y%16-8)/8,61+y,'#362337');
    if(y%8===0) dot(22-r,61+y,'#211e32',3+2*r);
  }
  dot(23,51,'#221e30',1,12);
  dot(21,56,'#221e30',5,1);
  dot(22,50,'#ff6054',3,3);
  dot(23,51,'#fff6c4');
  dot(10,102,'#201e2b',19,8);
  dot(9,101,'#201e2b',21,2);
  for(let x=12;x<25;x+=4) dot(x,104,'#ffba6c',2,2);
  for(let x=0;x<width;x++) {
    const y=138+Math.abs(x-69)*.17+random()*3;
    dot(x,y,'#090f19',1,height);
    dot(x,y,random()<.6?'#4a4947':'#786355',1,2);
    if(random()<.28) dot(x,y-random()*5,'#111722',1,6);
  }
}

const marks = [
  ['........###..','.......#+++#.','......#+..+#.','.....#+...#..','....#+.......','...#+........','..#+.........','.#++.........','.#++.........','.#++.........','..#+.........','..##.........'],
  ['......#......','......##.....','.....#++#....','.....#++#..#.','..#.#++++##+.','..###++++++#.','.#++++.#+++#.','.#+++.##+++#.','.#++.####++#.','..#+.####+#..','...#######...','.....###.....'],
  ['......#......','....#####....','..##..#..##..','.#.......+#..','.#.....++..#.','.#...#++...#.','###.###...###','.#.++#.....#.','.#++.......#.','..#...#...#..','...#######...','......#......'],
  ['..#.......#..','..##.....##..','...#######...','..#.......#..','.#..#####..#.','#..##+++##..#','.#.##+++##.#.','..#.#####.#..','...#######...','....#...#....','...#.....#...','..#.......#..']
];
export function paintBadge(canvas,index) {
  const g=canvas.getContext('2d');
  marks[index].forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if(pixel==='.') return;
    g.fillStyle=pixel==='+'?'#fff0cd':canvas.dataset.ink;
    g.fillRect(x,y,1,1);
  }));
}
