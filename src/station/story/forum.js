// ===== WNCORE FIELD DISCUSSION BOARD — an old anonymous board drawn over the FORUM and ARCHIVE data.
// Pure HTML builder (tested with node). Post numbers are interface numbering only; the data has no dates, so none are shown.
import { FORUM, ARCHIVE, FACTIONS, visibleThreads, onlineOperators } from './content.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const btn = (a, label, cls = '') => `<button type="button" class="${cls}" data-a="${a}">${label}</button>`;
export const BOARDS = [['active', 'Active Threads'], ['registry', 'Registry'], ['field', 'Field Reports'], ['regional', 'Regional Discussions'], ['archive', 'Archive'], ['factions', 'Known factions'], ['rules', 'Rules']];
const BOARD_OF = { 'f-a': 'registry', 'f-c': 'field', 'f-d': 'regional', 'p-sheet-report': 'registry', 'p-husks-inside': 'field' }; // everything else only lists under Active
// operator login: nobody has a password on this terminal yet, so it always refuses (kept for later parts of the board)
const LOGIN = ['login', 'denied'];
const login = denied => `<div class="login"><b>OPERATOR LOGIN</b><p>Some parts of the board cannot be seen in read only mode.</p><dl><dt>Operator</dt><dd class="field">—</dd><dt>Password</dt><dd class="field">—</dd></dl>${denied ? '<p class="notice">Access refused. No operator password is held on this terminal.</p>' : ''}<p>[${btn('mon:denied', 'Log in', 'link')}] [${btn('mon:active', 'Back to the board', 'link')}]</p></div>`;
export const postNo = (id, i) => (FORUM.findIndex(f => f.id === id) + 1) * 100 + i + 1;
export const moderated = f => f.posts.some(p => p[0] === 'Moderator');
export const quoteText = (id, i) => { const f = FORUM.find(f => f.id === id), p = f?.posts[i]; return p ? { title: 'Quoted: ' + f.title + ' No.' + postNo(id, i), text: p[0] + ': ' + p[1] } : null; };

function thread(f, arg) {
  const posts = f.posts.map(([who, body], i) => `<div class="post${i ? '' : ' op'}${who === 'Moderator' ? ' mod' : ''}${arg.quote === i ? ' hl' : ''}"><div class="meta">${i ? '' : '<b class="subj">' + esc(f.title) + '</b> '}<span class="name">${esc(who)}</span> <span>date not shown</span> ${btn('quote:' + i, 'No.' + postNo(f.id, i), 'link')}</div><blockquote>${esc(body)}</blockquote></div>`).join('');
  const q = f.posts[arg.quote];
  const quoted = q ? `<div class="quotebox"><span class="green">&gt;&gt;${postNo(f.id, arg.quote)}<br>&gt; ${esc(q[1])}</span><br>${btn('keepq', 'Save quote to Logbook', 'link')}</div>` : '';
  return `<p class="crumbs">[${btn('mon:' + (arg.tab || 'active'), 'Return', 'link')}] [${btn('keep:' + f.id, 'Save thread to Logbook as network report', 'link')}]</p>${moderated(f) ? '<p class="notice">This thread has a moderator notice.</p>' : ''}<p class="label">${esc(f.label)}</p>${posts}${quoted}<p class="lock">🔒 Replying requires an operator’s personal password.</p><p class="crumbs">[${btn('mon:' + (arg.tab || 'active'), 'Return', 'link')}]</p>`;
}
function list(items, read) {
  if (!items.length) return '<p>No threads filed here.</p>';
  return '<table><thead><tr><th>Thread</th><th>Category</th><th>Started by</th><th>Replies</th><th>Last post by</th></tr></thead><tbody>' + items.map(f =>
    `<tr class="${read[f.id] ? 'seen' : ''}"><td class="t">${moderated(f) ? '<em>[MOD]</em> ' : ''}${btn('read:' + f.id, esc(f.title), 'link')}${read[f.id] ? ' <small>(read)</small>' : ' <small class="new">new</small>'}</td><td data-l="Category">${esc(f.label)}</td><td data-l="By">${esc(f.posts[0][0])}</td><td data-l="Replies">${f.posts.length - 1}</td><td data-l="Last">${esc(f.posts.at(-1)[0])}</td></tr>`).join('') + '</tbody></table>';
}
function archive(arg, read) {
  const a = ARCHIVE.find(a => a.id === arg.id);
  if (a) return `<p class="crumbs">[${btn('mon:archive', 'Return', 'link')}] [${btn('keep:' + a.id, 'Save to Logbook', 'link')}]</p><div class="post op"><div class="meta"><b class="subj">${esc(a.title)}</b></div><blockquote>${esc(a.body)}</blockquote><dl><dt>Source</dt><dd>${esc(a.source)}</dd><dt>Completeness</dt><dd>${esc(a.complete)}</dd><dt>Status</dt><dd>${esc(a.status)}</dd><dt>Event time</dt><dd>${esc(a.event ?? 'unknown')}</dd><dt>Recorded</dt><dd>${esc(a.made ?? 'unknown')}</dd><dt>Received by WNCORE</dt><dd>${esc(a.got ?? 'unknown')}</dd></dl></div>`;
  return '<ul class="files">' + ARCHIVE.map(a => `<li>${btn('read:' + a.id, esc(a.title), 'link')} <small>${esc(a.status)}${read[a.id] ? ' · read' : ''}</small></li>`).join('') + '</ul>';
}
// Known factions (spec 6.3): what the board knows and no more. Contact is "good terms" or "no contact"; a line is only ever a survivor's own view.
function factions() {
  return '<p>Known factions. Nothing here is known beyond what comes over the radio.</p><table><thead><tr><th>Name</th><th>Contact</th></tr></thead><tbody>' + FACTIONS.map(f =>
    `<tr><td class="t">${esc(f.name)}${f.line ? '<br><small>' + esc(f.line) + '</small>' : ''}</td><td data-l="Contact">${f.contact === 'good' ? 'good terms' : 'no contact'}</td></tr>`).join('') + '</tbody></table>';
}
// the people logged in right now: pure atmosphere
const online = () => `<p class="online"><b>Online (${onlineOperators().length}):</b> ${onlineOperators().map(p => esc(p.name)).join(', ')}</p>`;
const RULES = '<ol><li>This terminal is read only. Replying requires an operator’s personal password.</li><li>Posted dates are not shown on this terminal.</li><li>Anything saved from the board goes into the Logbook as an unverified network report.</li></ol>';

// S (the story state) decides which threads exist yet. Without it only the threads that are there from the start are shown.
export function forumView(arg, read, S = null) {
  const shown = S ? visibleThreads(S) : FORUM.filter(f => !f.unlock);
  const tab = BOARDS.some(b => b[0] === arg.tab) ? arg.tab : 'active', f = shown.find(f => f.id === arg.id);
  const body = LOGIN.includes(arg.tab) ? login(arg.tab === 'denied') : f ? thread(f, arg) : tab === 'archive' ? archive(arg, read) : tab === 'factions' ? factions() : tab === 'rules' ? RULES : list(shown.filter(f => tab === 'active' || BOARD_OF[f.id] === tab), read);
  // the Drifter's own view: the board running on the station computer's screen
  return `<div class="pc"><div class="mon"><div class="glass"><div class="board${arg.dark ? ' crt' : ''}"><header><div><b>WNCORE NETWORK</b><span>FIELD DISCUSSION BOARD</span></div><small>node: STATION 01 · read only · local copy</small><span class="acts">${btn('mon:login', '[login]', 'link')} ${btn('close', '[close]', 'link x')}</span></header>
<nav>${BOARDS.map(([k, n]) => '[' + btn('mon:' + k, n, 'link' + (k === tab && !LOGIN.includes(arg.tab) ? ' on' : '')) + ']').join(' ')} <span class="skin">[${btn('skin', arg.dark ? 'paper' : 'terminal', 'link')}]</span></nav>${online()}<main>${body}</main></div></div><div class="chin" aria-hidden="true"><span class="plate">WNCORE · STATION 01</span><i></i><i></i><b></b></div></div>
<span class="stand" aria-hidden="true"></span></div>`;
}
