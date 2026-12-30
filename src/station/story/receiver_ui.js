// Live pocket receiver. Presentation only: never discovers clues, creates
// radio connections or alters survival, time, weather, or save state.
import {receiverLighting,receiverFlicker} from './receiver_lighting.js';
import {receiverWeather,createReceiverEffects} from './receiver_physics.js';
import {fieldReserves} from './field_help.js';
import {exposureHudState} from '../vitals.js';
const art = new URL('../../../assets/game/ui/field-receiver.webp',import.meta.url).href;
const pages=['status','signal','log','system'];
const shortPage={status:'STAT',signal:'SIG',log:'LOG',system:'SYS'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clamp=(v)=>Math.max(0,Math.min(1,Number(v)||0));
const icons={
 status:'M3 18V6h18v12H3Zm3-4 3-4 3 5 3-7 3 6',
 signal:'M3 20v-4m5 4v-7m5 7V9m5 11V4',
 system:'M4 5h16v14H4zM8 9h8M8 13h8M8 17h4',
 log:'M12 5c-3-3-7-3-10-1v15c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-2-7-2-10 1v14M5 8l4 1M5 12l4 1M15 9l4-1m-4 5 4-1',
};
const weatherIcon=(weather,hour)=>/rain|storm|drizzle/i.test(weather)?'M4 13a4 4 0 0 1 1-8 6 6 0 0 1 10-1 4.5 4.5 0 1 1 4 9H4ZM8 15l-2 4m7-4-2 4m7-4-2 4':hour<6||hour>=19?'M19 15a8 8 0 1 1-10-10 8 8 0 0 0 10 10Z':/cloud|fog|mist|overcast/i.test(weather)?'M4 15a4 4 0 0 1 1-8 6 6 0 0 1 10-1 4.5 4.5 0 1 1 4 9H4Z':'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0';
export function receiverReadings(env,signal,vit,guide,light={}){
  const hour=Number.isFinite(env?.time?.hour)?((env.time.hour%24)+24)%24:12;
  const minute=Math.floor(hour*60+1e-8);
  const clock=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
  const indoors=!!env?.interior?.id, weather=indoors?'Indoors':String(env?.wx?.name==='black'?'Black rain':env?.wx?.name||'clear');
  const ex=vit?exposureHudState(vit):null;
  const wet=ex?.wet>1?'Wet':ex?.wet?'Damp':'Dry';
  const bars=Math.max(0,Math.min(5,Math.round(Number(signal?.bars)||0)));
  const daylight=clamp(light.daylight??env?.sun?.intensity),twilight=clamp(light.twilight??(daylight*(1-daylight)*3));
  const lighting=receiverLighting({daylight,twilight,moon:clamp(env?.moon?.intensity),cloud:clamp(env?.cloud?.coverage),indoors,openness:env?.interior?.openness??0,shade:light.shade??1,visibleLamp:light.visibleLamp??0,lampColor:light.lampColor});
  return {hour,clock,weather,wet,bars,signal:signal?.label||'NO LINK',lighting,weatherEffects:receiverWeather(env,light),reserves:fieldReserves(vit,true),objective:guide?.title||'No active assignment'};
}
export function createReceiverPanel(root,{onClose,onLog,onBag,onMap,onSettings,waitForPose=false,reduced=()=>false,allowRain=()=>true,allowGlitch=()=>true,state}={}){
  let page='status', last='', data=null, drag=null, skipClick=false, rolling=null;
  let t0=performance.now(), frame=0, timer=0, exitTimer=0, exiting=false, shown=false;
  root.className='s-receiver';
  root.innerHTML='<section class="field-receiver" aria-label="Pocket receiver" role="dialog" aria-modal="true"><div class="receiver-case"><div class="receiver-sidewall" aria-hidden="true"></div><img class="receiver-body" src="'+art+'" alt="Weathered metal pocket receiver"><div class="receiver-lanyard" aria-hidden="true"></div><canvas class="receiver-rain" width="960" height="640" aria-hidden="true"></canvas><div class="receiver-lcd" aria-live="polite"></div><div class="receiver-wheel-face" aria-hidden="true"></div><button class="receiver-wheel" type="button" aria-label="Roll or press dial to change page"></button><div class="receiver-sub-lcd"><div class="receiver-keys">'+pages.map(k=>'<button type="button" data-receiver-page="'+k+'" aria-label="'+k.toUpperCase()+'" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg><span class="receiver-page-full" aria-hidden="true">'+k.toUpperCase()+'</span><span class="receiver-page-short" aria-hidden="true">'+shortPage[k]+'</span></button>').join('')+'</div><span class="receiver-reserves"></span></div></div><div class="receiver-foot"><button class="receiver-log-open" type="button" hidden>Logbook</button><button class="receiver-bag-open" type="button" hidden>Bag</button><button class="receiver-map-open" type="button" hidden>Chart</button><button class="receiver-settings-open" type="button" hidden>Settings</button><button class="receiver-close" type="button">Stow</button></div></section>';
  const panel=root.querySelector('.field-receiver'), dev=panel.querySelector('.receiver-case'),lcd=panel.querySelector('.receiver-lcd'),wheel=panel.querySelector('.receiver-wheel'),face=panel.querySelector('.receiver-wheel-face');
  const closeBtn=panel.querySelector('.receiver-close'),logBtn=panel.querySelector('.receiver-log-open');
  dev.querySelector('img').addEventListener('error',()=>dev.classList.add('receiver-art-fallback'),{once:true});
  const bagBtn=panel.querySelector('.receiver-bag-open'),mapBtn=panel.querySelector('.receiver-map-open'),settingsBtn=panel.querySelector('.receiver-settings-open');
  const effects=createReceiverEffects(dev,{reduced,allowRain,allowGlitch,state});
  function stow(){if(exiting)return;if(reduced()||!shown){onClose?.();return;}exiting=true;effects.tug(105);panel.classList.add('receiver-stowing');exitTimer=setTimeout(()=>onClose?.(),260);}
  closeBtn.onclick=stow;logBtn.onclick=onLog;bagBtn.onclick=onBag;mapBtn.onclick=onMap;settingsBtn.onclick=onSettings;
  const barsHtml=()=>'<div class="receiver-signal" aria-label="'+data.bars+' of 5 signal bars">'+[1,2,3,4,5].map(x=>'<i class="'+(x<=data.bars?'on':'')+'" style="--h:'+(1+x*.8)+'cqw"></i>').join('')+'</div>';
  function render(){
    if(!data)return;
    const sig=barsHtml();
    let html=page==='status'?'<div class="receiver-reading"><strong>'+data.clock+'</strong>'+sig+'<svg class="receiver-weather-icon" viewBox="0 0 24 24"><path d="'+weatherIcon(data.weather,data.hour)+'"/></svg></div><div class="receiver-eyebrow">'+escape('010 · '+data.weather+' · '+data.wet)+'</div>':page==='signal'?'<div class="receiver-eyebrow">Local relay</div><div class="receiver-reading"><strong class="receiver-small">'+escape(data.signal)+'</strong>'+sig+'</div><div class="receiver-detail">'+data.bars+' / 5</div>':page==='log'?'<div class="receiver-eyebrow">Field log</div><div class="receiver-detail receiver-objective">'+escape(data.objective)+'</div>':'<div class="receiver-eyebrow">FIELD TERMINAL · ID 010</div><div class="receiver-detail">System / preferences</div>';
    if(last!==html){lcd.innerHTML=html;last=html;}
    panel.querySelector('.receiver-reserves').textContent=data.reserves.map(x=>x.key[0].toUpperCase()+x.key.slice(1)+': '+x.percent+'%').join(' · ');
    logBtn.hidden=page!=='log'||!onLog;bagBtn.hidden=page!=='log'||!onBag;mapBtn.hidden=page!=='log'||!onMap;settingsBtn.hidden=page!=='system'||!onSettings;
    panel.querySelectorAll('[data-receiver-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.receiverPage===page)));
  }
  function turn(dir){
    page=pages[(pages.indexOf(page)+dir+pages.length)%pages.length];render();effects.tug(dir*18);
    if(reduced()||!face.animate)return;
    rolling?.cancel();
    rolling=face.animate([{opacity:1,backgroundPositionY:'30.58%'},{opacity:1,backgroundPositionY:'calc(30.58% + '+(dir*1.8)+'cqw)'},{opacity:0,backgroundPositionY:'calc(30.58% + '+(dir*3.4)+'cqw)'}],{duration:190,easing:'ease-out'});
  }
  wheel.onclick=()=>{if(skipClick){skipClick=false;return;}turn(1);};
  wheel.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;skipClick=false;drag={id:e.pointerId,y:e.clientY,moved:false};wheel.setPointerCapture(e.pointerId);};
  wheel.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const d=e.clientY-drag.y;if(Math.abs(d)>=17){const dir=d>0?1:-1;drag.y+=dir*17;drag.moved=true;turn(dir);}};
  wheel.onpointerup=e=>{if(drag?.id===e.pointerId){skipClick=drag.moved;drag=null;}};
  wheel.onpointercancel=()=>{drag=null;skipClick=false;};
  wheel.addEventListener('wheel',e=>{e.preventDefault();if(Math.abs(e.deltaY)>1)turn(e.deltaY>0?1:-1);},{passive:false});
  panel.querySelectorAll('[data-receiver-page]').forEach(b=>b.onclick=()=>{page=b.dataset.receiverPage;render();effects.tug(12);});
  // Input focus stays in the modal so Tab cannot reach hidden gameplay controls.
  panel.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();turn(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1);return;}if(e.key==='Tab'&&e.shiftKey){const a=[...panel.querySelectorAll('button:not([hidden])')];e.preventDefault();const i=a.indexOf(document.activeElement);a[(i-1+a.length)%a.length]?.focus();}};
  const reveal=()=>{if(shown)return;shown=true;clearTimeout(timer);panel.hidden=false;effects.start();closeBtn.focus({preventScroll:true});};
  if(reduced()||!waitForPose)reveal();
  else {panel.hidden=true;document.addEventListener('cygnus:receiver-ready',reveal,{once:true});timer=setTimeout(reveal,8000);}
  return {
    stow,
    key(code){if(code==='ArrowLeft'||code==='ArrowRight'){turn(code==='ArrowLeft'?-1:1);return true;}return false;},
    update(readings,now){data=readings;effects.update({...data.weatherEffects,shine:data.lighting?.caseBrightness});
      if(now-frame<40)return;frame=now;
      const v=data.lighting;
      const style=dev.style;
      style.setProperty('--case-light',v.caseBrightness.toFixed(3));style.setProperty('--case-sepia',(v.warm*.46).toFixed(3));style.setProperty('--case-hue',(-10*v.warm+18*v.cool).toFixed(1)+'deg');
      style.setProperty('--control-light',v.controlBrightness.toFixed(3));style.setProperty('--lcd-tint',v.lcdTint.join(','));style.setProperty('--backlight',v.backlight.toFixed(3));
      style.setProperty('--lcd-flicker',receiverFlicker((now-t0)/1000,data.bars,!reduced()&&!document.hidden).toFixed(3));render();
    },
    dispose(){clearTimeout(timer);clearTimeout(exitTimer);effects.dispose();document.removeEventListener('cygnus:receiver-ready',reveal);rolling?.cancel();},
  };
}
