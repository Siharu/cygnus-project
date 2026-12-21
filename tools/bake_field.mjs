// Serve the repository root over HTTP, then run with the server URL as the first argument.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const dest='assets/game/locations/sprites';
const bytes=readFileSync('assets/game/locations/field.glb');
const {nodes}=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
const items=['fieldkit','fieldkit_open','bean_stew','salt_fish','dried_apples','oat_crackers'];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
function save(file,png){
  writeFileSync(file,Buffer.from(png.split(',')[1],'base64'));
}
try{
  const p=await browser.newPage({viewport:{width:1170,height:800}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error' && !m.text().includes('404'))errors.push(m.text());});
  await p.goto(new URL('/tools/field_preview.html',process.argv[2]).href);
  await p.waitForFunction(()=>window.ready,null,{timeout:90000});
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true});
  const sprites={}, icons={};
  for(const {name,mesh} of nodes){
    if(mesh==null)continue;
    if(items.includes(name))icons[name]=await p.evaluate(id=>renderItem(id),name);
    else sprites[name]=await p.evaluate(id=>renderSprite(id),name);
  }
  if(errors.length)throw Error(errors.join('\n'));
  mkdirSync(dest,{recursive:true});
  for(const [id,png] of Object.entries(icons))save('assets/game/props/'+id+'.png',png);
  for(const [id,sprite] of Object.entries(sprites)){
    save(dest+'/'+id+'.png',sprite.png);
    delete sprite.png;
  }
  writeFileSync(dest+'/anchors.json',JSON.stringify(sprites,null,2)+'\n');
}finally{await browser.close()}
