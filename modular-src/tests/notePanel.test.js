// tests/notePanel.test.js — the Note (Bible/margin notes) view is no longer a
// nav tab; it is a docked panel openable from Read and Study.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/loadApp.js');

const HTML = `
  <div class="header-nav">
    <button class="nav-btn active"><span class="nav-label">Read</span></button>
    <button class="nav-btn"><span class="nav-label">Study</span></button>
  </div>
  <div id="note-panel" class="note-panel">
    <button type="button" class="note-panel-close" onclick="closeNotePanel()">x</button>
    <div id="bible-tab" class="note-panel-body"><div id="bible-text"></div></div>
  </div>
  <button type="button" id="note-fab" onclick="openNotePanel()"></button>
  <div id="reading-notification-panel"></div>
  <div id="plan-tab" class="tab-content active"></div>
  <div id="study-tab" class="tab-content"></div>
`;

test('shell.html: Note is gone from the nav; the header holds only Read and Study (plus the Profile avatar); there is no bottom nav bar', () => {
  const shell = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'shell.html'), 'utf8');
  const nav = shell.slice(shell.indexOf('<div class="header-nav">'), shell.indexOf('id="profile-header-btn"'));
  const labels = [...nav.matchAll(/class="nav-label">([^<]+)</g)].map(m => m[1].trim());
  assert.deepStrictEqual(labels, ['Read', 'Study']);
  assert.ok(!/<div class="nav-tabs">/.test(shell), 'bottom nav bar removed');
  assert.ok(/<div id="plan-tab" class="tab-content active">/.test(shell), 'Read is the landing tab');
  assert.ok(!/<div id="bible-tab" class="tab-content/.test(shell), 'bible-tab is no longer a tab-content');
  const panelStart = shell.indexOf('id="note-panel"');
  assert.ok(panelStart > -1 && shell.indexOf('id="bible-tab"') > panelStart, 'bible-tab sits inside the note panel');
});

test('Note panel opens/closes and stays open across Read <-> Study', async () => {
  const { window } = await loadApp({ html: HTML });
  const doc = window.document;
  const panel = doc.getElementById('note-panel');
  assert.ok(!panel.classList.contains('open'));
  window.openNotePanel();
  assert.ok(panel.classList.contains('open'));
  assert.ok(doc.body.classList.contains('note-panel-open'));
  window.switchTab('study');
  assert.ok(panel.classList.contains('open'), 'still open on Study');
  assert.ok(doc.getElementById('study-tab').classList.contains('active'));
  assert.ok(doc.querySelectorAll('.nav-btn')[1].classList.contains('active'), 'Study nav button highlighted');
  window.switchTab('plan');
  assert.ok(panel.classList.contains('open'), 'still open on Read');
  doc.querySelector('.note-panel-close').click();
  assert.ok(!panel.classList.contains('open'));
  assert.ok(!doc.body.classList.contains('note-panel-open'));
});

test('floating Note button shows on Study and opens the panel via a real click', async () => {
  const { window } = await loadApp({ html: HTML });
  const doc = window.document;
  window.switchTab('study');
  assert.ok(doc.body.classList.contains('note-fab-visible'));
  doc.getElementById('note-fab').click();
  assert.ok(doc.getElementById('note-panel').classList.contains('open'));
});

test("switchTab('bible') (scripture links, share targets) opens the panel without leaving the current tab", async () => {
  const { window } = await loadApp({ html: HTML });
  const doc = window.document;
  window.switchTab('study');
  window.switchTab('bible');
  assert.ok(doc.getElementById('note-panel').classList.contains('open'));
  assert.ok(doc.getElementById('study-tab').classList.contains('active'), 'Study stays underneath');
});

test('the Bible text container lives inside the panel', async () => {
  const { window } = await loadApp({ html: HTML });
  const doc = window.document;
  assert.ok(doc.getElementById('note-panel').contains(doc.getElementById('bible-text')));
});

test('shell.html: the floating Note tab is visible from the very first screen (Read), not only after visiting Study', () => {
  const shell = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'shell.html'), 'utf8');
  assert.ok(/<body class="[^"]*\bnote-fab-visible\b/.test(shell));
});
