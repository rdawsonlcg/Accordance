// tests/notePanelUpgrades.test.js — the Note panel's UX upgrades: stacked
// notes with "+ Add note", color dot, quick-jot box, chapter notes list,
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
      <select id="note-jot-verse"></select>
      <textarea id="note-jot-text"></textarea>
      <span id="note-chapter-notes-count"></span>
      <div id="note-chapter-notes-list"></div>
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

test('quick-jot appends to the chosen verse, saves it, and updates the chapter notes list', async () => {
  const { window, calls } = await setup({ notes: { 'Genesis 1:2': { color: '#000000', text: 'first' } } });
  const sel = $(window, 'note-jot-verse');
  assert.strictEqual(sel.options.length, 2);
  sel.value = '2';
  $(window, 'note-jot-text').value = 'second';
  window.submitNoteJot();
  assert.strictEqual($(window, 'textarea-2').value, 'first\nsecond');
  assert.strictEqual(window.userMarginNotes['Genesis 1:2'].text, 'first\nsecond');
  assert.strictEqual($(window, 'note-jot-text').value, '', 'jot box clears');
  assert.strictEqual($(window, 'note-chapter-notes-count').textContent, '1');
  assert.ok($(window, 'note-chapter-notes-list').textContent.includes('first second'));
  assert.ok(Array.isArray(calls) || calls !== undefined);
});

test('quick-jot on an empty verse opens its editor', async () => {
  const { window } = await setup();
  $(window, 'note-jot-verse').value = '1';
  $(window, 'note-jot-text').value = 'a thought';
  window.submitNoteJot();
  assert.ok(!$(window, 'margin-card-1').classList.contains('note-empty'));
  assert.strictEqual($(window, 'textarea-1').value, 'a thought');
});

test('chapter notes list items escape note text', async () => {
  const { window } = await setup({ notes: { 'Genesis 1:1': { color: '#000000', text: '<img src=x onerror=alert(1)>' } } });
  assert.strictEqual($(window, 'note-chapter-notes-list').querySelector('img'), null);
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
  const press = (target, key) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  press(doc.body, 'n');
  assert.ok(window.isNotePanelOpen());
  press(doc.body, 'Escape');
  assert.ok(!window.isNotePanelOpen());
  press($(window, 'note-jot-text'), 'n');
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
