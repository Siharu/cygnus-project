// One live stamina meter for every world map. Hidden visually by default,
// discoverable through accessibility APIs; this adapter never changes stamina.
export function createStaminaHud(doc, cluster) {
  const row = doc.createElement('div');
  row.id = 'h-stamina'; row.hidden = true;
  row.setAttribute('role', 'meter');
  row.setAttribute('aria-label', 'Player stamina');
  row.setAttribute('aria-valuemin', '0');
  row.setAttribute('aria-valuemax', '100');
  const label = doc.createElement('span');
  label.textContent = 'STA'; label.setAttribute('aria-hidden', 'true');
  const value = doc.createElement('span');
  value.className = 'sta-number'; value.setAttribute('aria-hidden', 'true');
  row.append(label, value); cluster.appendChild(row);
  let last = -1;
  return {
    update(stamina, {show = true, visible = false} = {}) {
      row.hidden = !show || !Number.isFinite(stamina);
      row.className = visible ? '' : 'stamina-sr';
      if (row.hidden) return;
      const pct = Math.round(Math.max(0, Math.min(1, stamina)) * 100);
      if (pct === last) return;
      last = pct;
      row.setAttribute('aria-valuenow', String(pct));
      row.setAttribute('aria-valuetext', pct + ' percent');
      row.setAttribute('data-level', pct < 30 ? 'critical' : pct < 45 ? 'low' : 'normal');
      value.textContent = String(pct);
    },
  };
}
