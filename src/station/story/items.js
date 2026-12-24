// ===== ITEMS — kinds, effect text, art ids and the pickup feed. Pure: no DOM (tested with node).
// Item data itself still lives where it always did: props.js (world supplies, passed to the bag as a def) and ITEMS in content.js.

// assets/game/props/<id>.png — the same art the world already draws for these objects.
export const ART = ['crown_shard', 'fieldkit', 'bean_stew', 'salt_fish', 'dried_apples', 'oat_crackers', 'battery_pack', 'chips_packet', 'crowbar', 'energy_drink', 'fire_extinguisher', 'first_aid_kit', 'flashlight', 'handheld_radio', 'instant_noodles', 'juice_carton', 'medicine_bottle', 'milk_carton', 'sandwich', 'snack_bar', 'soda_can', 'tinned_food', 'water_bottle', 'deepwood_apple', 'deepwood_red_berries', 'deepwood_blue_berries'];
// issue items that have no world sprite on purpose: they use the category icon and do not warn
export const ART_OPTIONAL = [];

export const KINDS = ['Food', 'Drink', 'Equipment', 'Other'];
export const KIND_ICON = { Food: 'food', Drink: 'drink', Equipment: 'kit', Other: 'box' };

// Derived from the real def, never stored: old saves keep working and nothing is migrated.
export function kindOf(def) {
  const u = def?.use, f = u?.food || 0, w = u?.water || 0;
  if (f || w) return w > f ? 'Drink' : 'Food';
  return def?.cat === 'Equipment' ? 'Equipment' : 'Other';
}
export function supplyAction(def) {
  return {Food:'Eat', Drink:'Drink'}[kindOf(def)] || 'Use';
}

// Only show what the Drifter can actually recover from this serving.
export function serving(def,vit) {
  const gain=k=>Math.max(0,Math.min(def?.use?.[k] || 0,1-vit[k]));
  return {food:gain('food'),water:gain('water')};
}
const pct = v => Math.round(v * 100);
export function effects(def) {
  const u = def?.use, out = [];
  if (u?.food) out.push('Food +' + pct(u.food) + '%');
  if (u?.water) out.push('Water +' + pct(u.water) + '%');
  return out;
}
// Fresh/cooked fish use a frame from the native river wildlife sprite, not a tinned food icon.
export const hasArt = id => ART.includes(id) || id === 'raw_river_fish' || id === 'cooked_river_fish' || ['silvan_berries','silvan_fruit','silvan_mushrooms','silvan_cooked_mushrooms','camp_kindling'].includes(id);
export const kindsPresent = (bag, defOf) => KINDS.filter(k => bag.some(i => kindOf(defOf(i)) === k));

// ---------- pickup feed: a short queue of recent pickups, identical ones merged ----------
export function createFeed(max = 3, ttl = 3.4) {
  let rows = [], seq = 0;
  return {
    get rows() { return rows; },
    // returns the row, whether it merged into one already showing, and any rows pushed off the top
    push(id, def, now, qty = 1) {
      const hit = rows.find(r => r.id === id && now - r.at < ttl);
      if (hit) { hit.qty += qty; hit.at = now; return { row: hit, merged: true, dropped: [] }; }
      const row = { key: 'p' + (++seq), id, def, qty, at: now };
      rows.push(row);
      return { row, merged: false, dropped: rows.length > max ? rows.splice(0, rows.length - max) : [] };
    },
    remove(key) { rows = rows.filter(r => r.key !== key); },
    prune(now) { const gone = rows.filter(r => now - r.at >= ttl); rows = rows.filter(r => now - r.at < ttl); return gone; },
  };
}

// A world supply and a carried serving describe the same object. Examining
// must not eat it; use only occurs when the player deliberately selects it.
export const worldSupply = p => ({
  n: p.n, cat: 'Supplies', d: p.msg || '',
  use: { food: p.food || 0, water: p.water || 0 },
});
export function canStow(bag,id,def,slotLimit=12,stackLimit=5) {
  return bag.length < slotLimit || (!def?.locked && bag.some(i=>i.id===id && i.qty<stackLimit));
}
// Display grouped duplicate stacks, but retain the real occupied slot count.
// The first stack remains the authoritative one consumed by the core.
export function groupedBag(bag,defOf) {
  const grouped=new Map();
  for(const it of bag) {
    const existing=grouped.get(it.id);
    if(existing){existing.qty+=it.qty;existing.slots++;}
    else grouped.set(it.id,{id:it.id,qty:it.qty,slots:1,def:defOf(it)});
  }
  return [...grouped.values()];
}
export function itemPrompt(q) {
  if(q?.t==='c')return 'Inspect '+q.n.toLowerCase();
  if(q?.shift)return q.n;
  return (/\b(log|letter|document|notice|sign|paperwork|journal|note|manifest|record|report|map|roster|clipboard|instructions?)\b/i.test(q?.n||'')?'Read ':'Examine ')+(q?.n||'object').toLowerCase();
}

// An opened crate persists independently of whether the player could carry
// its contents. Untaken contents are still physically there on later visits.
export const crateKey=(q,it)=>'pry:'+q.pryId+':'+it.id;
export const remainingCrateLoot=(q,taken)=>(q.loot||[]).filter(it=>!taken.includes(crateKey(q,it)));
export function collectCrateLoot(q,taken,take) {
  const got=[];
  for(const it of remainingCrateLoot(q,taken)){
    if(take({...it,key:crateKey(q,it)}))got.push(it.n);
  }
  return {got,left:remainingCrateLoot(q,taken).length};
}
