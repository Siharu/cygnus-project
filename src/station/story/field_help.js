// First-use field guidance is presentation only. It never discovers, unlocks,
// answers or advances story clues. Seen flags are ordinary per-save booleans.
export const fieldHelpFlag=id=>'fieldHelpSeen:'+id;
const clean=v=>Number.isFinite(v)?Math.round(Math.max(0,Math.min(1,v))*100):null;
export function fieldReserves(vit, expanded=false){
 if(!vit)return [];
 const rows=['food','water'].map(k=>({key:k,percent:clean(vit[k]),level:vit[k]<.2?'crit':vit[k]<.35?'low':'normal'})).filter(x=>x.percent!==null);
 if(!expanded&&!rows.some(v=>v.level!=='normal'))return [];
 return rows;
}

export const receiverLogPath=({touch=false,logKey='Tab',assignment=false}={})=>`${touch?'RX':logKey} → LOG → Logbook${assignment?' (Assignment)':''}`;

export function fieldHelpCandidate({eligible=false,flags={},tools={},vit,ex,guide,marker,touch=false,keys={},hasFocus=false}={}){
 if(!eligible||!guide)return null;
 const has=id=>!!flags[fieldHelpFlag(id)];
 const brief={
  reserves:'Eat or drink before reserves run low.',exposure:'Find shelter and rest if cold.',
  'log-menu':'Open the book icon to read findings.','assignment-menu':'Open the book icon to read instructions.',
  status:touch?'Tap RX for time, weather & signal.':`Press ${keys.log||'Tab'} for time, weather & signal.`,
  interact:touch?'Tap an action. ↻ selects another.':`Use ${keys.act||'E'} to inspect; ${keys.focus||'X'} cycles.`,
  marker:'Follow the arrow to your route step.',compass:'Choose a personal waypoint.',
  bag:'Read your carried supplies.',chart:'Read surveyed ground.'
 };
 const offer=(id,title,text)=>({id,title,text,short:brief[id]||text});
 const rows=fieldReserves(vit);
 if(rows.length&&!has('reserves'))return offer('reserves','Food & water','The bars show your reserves, not a countdown. Eat or drink before they run low.');
 if(ex?.any&&!has('exposure'))return offer('exposure','Weather exposure','Damp clothes cool you down. Find shelter; rest indoors if you catch a cold.');
 if(touch&&(tools.log||tools.assignments)&&!(tools.log?flags.logbookOpened:flags.assignmentBriefOpened)&&!has(tools.log?'log-menu':'assignment-menu'))return offer(tools.log?'log-menu':'assignment-menu',tools.log?'Logbook':'Assignment',receiverLogPath({touch:true,assignment:!tools.log})+(tools.log?' to read your findings.':' to read your instructions.'));
 if(!has('status'))return offer('status','Pocket receiver',touch?'Time, weather and radio signal. Tap RX for details.':`Time and weather at the top. The five pips are radio signal, not health. Press ${keys.log||'Tab'} to check the receiver.`);
 if(hasFocus&&!has('interact'))return offer('interact','Inspect what is nearby',touch?'Tap the action. ↻ selects another nearby object.':`Press ${keys.act||'E'} to inspect; ${keys.focus||'X'} changes the selected object.`);
 if(marker&&!has('marker'))return offer('marker','Field marker','The amber arrow points to your next route step. Its distance reads in metres.');
 if(tools.compass&&!has('compass'))return offer('compass','Wayfinder',touch?'Tap the compass to choose your own destination.':'Select the compass or press '+(keys.compass||'N')+' to choose a destination.');
 if(tools.bag&&!has('bag'))return offer('bag','Field bag',(touch?'Menu → Bag':'Press '+(keys.bag||'B'))+' to check supplies and select food or water.');
 if(tools.map&&!has('chart'))return offer('chart','Field chart',(touch?'Menu → Chart':'Press '+(keys.map||'G'))+' to read surveyed ground. Move and zoom the chart independently.');
 return null;
}
