// Read-only presentation model. Source samples are normalized ambient and
// visible local-light RGB, not map IDs. No world, save, or radio state mutation.
const rClamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,Number.isFinite(x)?x:l));
const rMix=(a,b,t)=>a+(b-a)*t;
export function receiverLighting(sample={}){
 const day=rClamp(sample.daylight),moon=rClamp(sample.moon),cloud=rClamp(sample.cloud),twilight=rClamp(sample.twilight);
 const openness=sample.indoors?rClamp(sample.openness):1;
 const shade=rClamp(sample.shade??1);
 const lighting=rClamp(sample.visibleLamp??0);
 const rgb=Array.isArray(sample.lampColor)?sample.lampColor.map(v=>rClamp(v)):[1,.65,.35];
 const natural=(.13+.68*day*(1-.38*cloud)+.13*moon*(1-day))*shade*(.20+.8*openness);
 const local=lighting*.54;
 const ambient=rClamp(natural+local);
 // Case is externally lit. Backlit display has independent and restrained
 // light so it never becomes an illegible dark patch.
 const warm=rClamp(twilight*.50+lighting*(rgb[0]-rgb[2])*.85);
 const cool=rClamp((1-day)*(1-warm)*.36);
 const caseBrightness=rClamp(.32+.79*ambient,.32,1.10);
 const backlight=rClamp(.78-.58*ambient,.20,.78);
 const lcdTint=[Math.round(rMix(153,177,warm)),Math.round(rMix(167,162,warm)),Math.round(rMix(108,100,warm))];
 const ink=[29,38,26];
 return Object.freeze({ambient,caseBrightness,warm,cool,backlight,lcdTint,ink,controlBrightness:rClamp(.75+ambient*.40,.75,1.12)});
}
export function receiverFlicker(seconds,signal=4,enabled=true){
 if(!enabled||!Number.isFinite(seconds))return 1;
 const weak=1-rClamp(signal/5);
 // Rare, slow irregular dim pulses. Screen only; no strobe or full-screen flash.
 const t=Math.max(0,seconds),c=t/4.9,cycle=Math.floor(c),phase=c-cycle;
 const jitter=.24+.49*(.5+.5*Math.sin(cycle*12.9898+2.9));
 const dip=Math.exp(-Math.pow((phase-jitter)/.045,2));
 const drift=.5+.5*Math.sin(t*.82+Math.sin(t*.29)*.8);
 const variation=.012+weak*.032;
 return rClamp(1-variation*drift-(.012+.037*weak)*dip,.90,1);
}
