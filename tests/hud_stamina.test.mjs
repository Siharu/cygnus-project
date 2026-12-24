import test from 'node:test';
import assert from 'node:assert/strict';
import {createStaminaHud} from '../src/station/story/hud_stamina.js';
function element(){return {children:[],hidden:false,attrs:{},className:'',setAttribute(k,v){this.attrs[k]=String(v)},append(...nodes){this.children.push(...nodes)},appendChild(n){this.append(n)}}}
test('universal stamina meter is hidden visually by default, accessible, opt-in and stable across areas',()=>{
 const cluster=element(),hud=createStaminaHud({createElement:element},cluster),[row]=cluster.children;
 assert.equal(row.hidden,true);
 hud.update(.8);assert.equal(row.hidden,false);assert.equal(row.className,'stamina-sr');assert.equal(row.attrs['aria-valuenow'],'80');
 hud.update(.8,{visible:true});assert.equal(row.className,'');assert.equal(row.children[1].textContent,'80');
 hud.update(.22,{visible:true});assert.equal(row.attrs['data-level'],'critical');assert.equal(row.attrs['aria-valuetext'],'22 percent');
 hud.update(.22,{show:false,visible:true});assert.equal(row.hidden,true);
 hud.update(.4,{visible:false});assert.equal(row.hidden,false);assert.equal(row.className,'stamina-sr');assert.equal(row.attrs['aria-valuenow'],'40');
 hud.update(undefined);assert.equal(row.hidden,true);assert.equal(cluster.children.length,1);
});
