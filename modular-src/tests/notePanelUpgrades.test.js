// tests/notePanelUpgrades.test.js — the Note panel's UX upgrades: stacked
// notes with "+ Add note", color dot, two-line note clamp with expand chevron,
// remembered state/size, keyboard shortcut, drag-resize, Study pencil buttons.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./helpers/loadApp.js');

const HTML = `
  <div id="note-panel" class="note-panel">
    <div id="note-panel-resize" class="note-panel-resize"></div>
    <div id="bible-tab" class="note-panel-body">
      <select id="translation-select"></select>
      <div id="bible-book-chapter-row"></div>
      <div id="bible-text"></div>
      <div id="pagination-area"></div>
    </div>
  </div>
  <div id="login-screen" style="display:none;"><p id="login-modal-reason"></p><p id="login-error"></p></div>
`;
const NAMES = ['renderVerses', '__setCurrentUserForTest', 'getRememberedNoteChapter', 'linkifyScriptureReferences', 'isNotePanelOpen'];
const VERSES = [
  { rowIndex: 1, reference: 'Genesis 1:1', text: 'In the beginning', resources: [] },
  { rowIndex: 2, reference: 'Genesis 1:2', text: 'And the earth was void', resources: [] },
];

async function setup(opts = {}) {
  const app = await loadApp({ html: HTML, extraExportNames: NAMES });
  const { window } = app;
  if (opts.signedIn !== false) window.__setCurrentUserForTest({ id: 'u1', isAdmin: false });
  window.userMarginNotes = opts.notes || {};
  window.renderVerses(VERSES, 'Genesis 1');
  return app;
}
const $ = (w, id) => w.document.getElementById(id);

test('verses without a note show only "+ Add note"; verses with a note show the editor', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:2': { color: '#000000', text: 'hello' } } });
  assert.ok($(window, 'margin-card-1').classList.contains('note-empty'));
  assert.ok(!$(window, 'margin-card-2').classList.contains('note-empty'));
  assert.strictEqual($(window, 'textarea-2').value, 'hello');
});

test('the color control is a dot (no labeled dropdown icon), and picking a color updates it', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:2': { color: '#e11d48', text: 'x' } } });
  const sel = $(window, 'color-select-2');
  assert.ok(sel.classList.contains('note-color-dot'));
  assert.ok(sel.style.backgroundColor.length > 0 && sel.style.backgroundColor !== 'transparent');
  assert.strictEqual($(window, 'margin-card-2').querySelector('img'), null, 'the big notes icon is gone');
  sel.value = '#000000';
  window.applyMarginNoteColor(2);
  assert.strictEqual(sel.style.backgroundColor, 'transparent');
});

test('a real click on "+ Add note" reveals and focuses the editor; blurring it empty folds it back', async () => {
  const { window } = await setup();
  const card = $(window, 'margin-card-1');
  card.querySelector('.add-note-btn').click();
  assert.ok(!card.classList.contains('note-empty'));
  assert.strictEqual(window.document.activeElement, $(window, 'textarea-1'));
  $(window, 'textarea-1').blur();
  assert.ok(card.classList.contains('note-empty'), 'empty note folds back');
  card.querySelector('.add-note-btn').click();
  $(window, 'textarea-1').value = 'keep me';
  $(window, 'textarea-1').blur();
  assert.ok(!card.classList.contains('note-empty'), 'a note with text stays open');
});

test('signed-out users get the sign-in prompt instead of an editor', async () => {
  const { window } = await setup({ signedIn: false });
  $(window, 'margin-card-1').querySelector('.add-note-btn').click();
  assert.strictEqual($(window, 'login-screen').style.display, 'flex');
});

test('open state, chapter and size are remembered', async () => {
  const { window } = await setup();
  window.openNotePanel();
  const prefs = JSON.parse(window.localStorage.getItem('accordance_note_panel_v1'));
  assert.strictEqual(prefs.open, true);
  assert.strictEqual(prefs.chapter, 'Genesis 1');
  window.closeNotePanel();
  assert.strictEqual(JSON.parse(window.localStorage.getItem('accordance_note_panel_v1')).open, false);
});

test('"N" toggles the panel, Escape closes it, and typing in a field is ignored', async () => {
  const { window } = await setup();
  const doc = window.document;
  window.closeNotePanel(); // the panel now starts open by default
  const press = (target, key) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  press(doc.body, 'n');
  assert.ok(window.isNotePanelOpen());
  press(doc.body, 'Escape');
  assert.ok(!window.isNotePanelOpen());
  press($(window, 'textarea-1'), 'n');
  assert.ok(!window.isNotePanelOpen(), 'ignored while typing');
  $(window, 'login-screen').style.display = 'flex';
  press(doc.body, 'n');
  assert.ok(!window.isNotePanelOpen(), 'ignored while the login modal is open');
});

test('dragging the resize handle changes the panel width (desktop) and remembers it', async () => {
  const { window } = await setup();
  Object.defineProperty(window, 'innerWidth', { value: 1400, configurable: true });
  window.matchMedia = () => ({ matches: false });
  const fire = (type, x) => window.document.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientX: x, clientY: 300 }));
  $(window, 'note-panel-resize').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 1000, clientY: 300 }));
  fire('pointermove', 900);
  fire('pointerup', 900);
  assert.strictEqual(window.document.documentElement.style.getPropertyValue('--note-panel-width'), '500px');
  assert.strictEqual(JSON.parse(window.localStorage.getItem('accordance_note_panel_v1')).width, 500);
});

test('Study scripture links get a pencil button that opens the note editor', async () => {
  const { window } = await setup();
  const html = window.linkifyScriptureReferences('See Genesis 1:1-2 now.');
  assert.ok(html.includes("navigateToVerseReference('Genesis 1:1-2')"));
  assert.ok(html.includes("navigateToVerseReference('Genesis 1:1-2', true)"));
  assert.ok(html.includes('scripture-note-btn'));
});

// ---- two-line note boxes with an expand chevron ----
const editorOf = (window, n) => $(window, `textarea-${n}`).closest('.note-editor');
const withHeight = (window, n, scrollHeight) =>
  Object.defineProperty($(window, `textarea-${n}`), 'scrollHeight', { value: scrollHeight, configurable: true });

test('a note longer than two lines gets an expand chevron; a short one does not', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: 'long' }, 'Genesis 1:2': { color: '#000000', text: 'short' } } });
  withHeight(window, 1, 200);
  withHeight(window, 2, 30);
  window.onNoteInput(1);
  window.onNoteInput(2);
  assert.ok(editorOf(window, 1).classList.contains('note-overflow'));
  assert.ok(!editorOf(window, 2).classList.contains('note-overflow'));
  assert.ok(editorOf(window, 1).querySelector('.note-expand-btn'));
});

test('the chevron opens the full note and closes it again; the note box itself is not height-restricted when open', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: 'long' } } });
  withHeight(window, 1, 200);
  window.onNoteInput(1);
  const editor = editorOf(window, 1);
  const btn = editor.querySelector('.note-expand-btn');
  btn.click();
  assert.ok(editor.classList.contains('expanded'));
  assert.strictEqual($(window, 'textarea-1').style.height, '200px', 'grows to show the whole note');
  assert.strictEqual(btn.getAttribute('aria-expanded'), 'true');
  btn.click();
  assert.ok(!editor.classList.contains('expanded'));
  assert.strictEqual($(window, 'textarea-1').style.height, '');
});

test('an opened note STAYS open (through blur and a re-render) until the user closes it with the chevron', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: 'long' } } });
  withHeight(window, 1, 200);
  window.onNoteInput(1);
  $(window, 'textarea-1').focus();
  assert.ok(editorOf(window, 1).classList.contains('expanded'), 'clicking in opens it fully');
  $(window, 'textarea-1').blur();
  assert.ok(editorOf(window, 1).classList.contains('expanded'), 'blur does not collapse it');
  window.renderVerses(VERSES, 'Genesis 1'); // e.g. a chapter reload / re-render
  assert.ok(editorOf(window, 1).classList.contains('expanded'), 'a re-render keeps it open');
  withHeight(window, 1, 200);
  window.onNoteInput(1);
  editorOf(window, 1).querySelector('.note-expand-btn').click();
  assert.ok(!editorOf(window, 1).classList.contains('expanded'), 'the chevron closes it');
  window.renderVerses(VERSES, 'Genesis 1');
  assert.ok(!editorOf(window, 1).classList.contains('expanded'), 'and it stays closed');
});

test('every note starts closed on a fresh load', async () => {
  const first = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: 'long' } } });
  withHeight(first.window, 1, 200);
  first.window.onNoteInput(1);
  $(first.window, 'textarea-1').focus(); // opened in this session...
  const second = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: 'long' } } }); // ...a brand new load
  assert.ok(!editorOf(second.window, 1).classList.contains('expanded'));
});

test('shell.html: jot/"Notes in this chapter" section is gone; note boxes clamp to two lines; desktop panel has wider side gutters', () => {
  const shell = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'shell.html'), 'utf8');
  for (const gone of ['note-jot', 'note-chapter-notes', 'Jot a thought', 'chapter-note-item']) {
    assert.ok(!shell.includes(gone), `${gone} should be gone`);
  }
  assert.ok(/\.note-editor textarea \{[^}]*max-height: calc\(3em \+ 18px\)/.test(shell), 'two-line clamp');
  assert.ok(shell.includes('@media (min-width: 901px) {\n      .note-panel-header { padding-left: 32px; padding-right: 28px; }\n      #bible-tab.note-panel-body { padding: 0 32px 32px; }'), 'desktop gutters');
});

test('shell.html: note fields are 16px on touch/mobile so focusing one never zooms the page (and pinch-zoom is not disabled)', () => {
  const shell = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'shell.html'), 'utf8');
  const mq = '@media (max-width: 900px), (hover: none) and (pointer: coarse) {';
  const rule = '.margin-note-card .note-editor textarea, .margin-note-card .note-editor .note-color-dot { font-size: 16px; }';
  assert.ok(shell.includes(mq) && shell.includes(rule), 'the 16px rule exists inside the touch/mobile media query');
  // The older `.margin-note-card textarea { font-size: 13px }` rule comes later in the file, so the 16px rule
  // must out-rank it by specificity (two classes + element vs one class + element), not by order.
  assert.ok(/\.margin-note-card textarea \{[^}]*font-size: 13px/.test(shell));
  const viewport = shell.match(/<meta name="viewport"[^>]*>/)[0];
  assert.ok(!/user-scalable\s*=\s*no|maximum-scale/.test(viewport), 'zoom must stay available for accessibility');
});
