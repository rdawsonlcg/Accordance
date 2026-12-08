// tests/profileTab.test.js — My Margins / Records / Cords / Settings now live
// under a Profile avatar in the header (which replaced the bottom nav bar).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./helpers/loadApp.js');

const HTML = `
  <button id="profile-header-btn" onclick="openProfile()">
    <span id="profile-avatar-initials" style="display:none;"></span>
    <svg class="profile-avatar-guest"></svg>
    <span id="profile-notification-badge" class="nav-badge" style="display:none;"></span>
  </button>
  <div id="profile-subnav">
    <div id="user-info-logged-in" style="display:none;"><span id="welcome-msg-username"></span></div>
    <div id="user-info-guest" style="display:none;"></div>
    <button id="settings-gear-btn"></button><button id="logout-btn"></button><button id="header-login-btn"></button>
    <button id="profile-sub-mymargins"></button>
    <button id="profile-sub-records"><span id="records-notification-badge" class="nav-badge" style="display:none;"></span></button>
    <button id="profile-sub-cords"><span id="cords-notification-badge" class="nav-badge" style="display:none;"></span></button>
  </div>
  <div id="login-screen" style="display:none;">
    <p id="login-modal-reason"></p><p id="auth-title"></p><p id="auth-subtitle"></p>
    <input id="auth-email"><input type="password" id="auth-password">
    <p id="forgot-password-link-row"></p><label id="remember-device-row"></label>
    <input type="password" id="auth-new-password"><button id="auth-btn"></button>
    <p><span id="auth-toggle-text"></span><a id="auth-toggle-link"></a></p>
    <p id="back-to-signin-row"></p><p id="login-error"></p>
  </div>
  <div id="reading-notification-panel"></div>
  <div id="plan-tab" class="tab-content active"></div>
  <div id="mymargins-tab" class="tab-content"><div id="mymargins-print-area"></div></div>
  <div class="header-nav"><button class="nav-btn active"></button><button class="nav-btn"></button></div>
`;
const NAMES = ['__setCurrentUserForTest', 'getProfileInitials', 'updateAuthHeaderUI', 'updateProfileAvatar'];
const $ = (w, id) => w.document.getElementById(id);
const tick = () => new Promise(r => setTimeout(r, 20));

test('initials: two words -> two letters, one word -> one, empty -> none', async () => {
  const { window } = await loadApp({ html: HTML, extraExportNames: NAMES });
  assert.strictEqual(window.getProfileInitials('Jane Doe'), 'JD');
  assert.strictEqual(window.getProfileInitials('  mary  ann  smith '), 'MS');
  assert.strictEqual(window.getProfileInitials('rdawson'), 'R');
  assert.strictEqual(window.getProfileInitials(''), '');
  assert.strictEqual(window.getProfileInitials(null), '');
});

test('signed-in avatar shows initials; guest avatar shows the generic person icon', async () => {
  const { window } = await loadApp({ html: HTML, extraExportNames: NAMES });
  window.updateProfileAvatar();
  assert.strictEqual($(window, 'profile-avatar-initials').style.display, 'none');
  assert.strictEqual(window.document.querySelector('.profile-avatar-guest').style.display, 'block');
  window.__setCurrentUserForTest({ id: 'u1', cordDisplayName: 'Ruth Dawson' });
  window.updateAuthHeaderUI();
  assert.strictEqual($(window, 'profile-avatar-initials').textContent, 'RD');
  assert.strictEqual($(window, 'profile-avatar-initials').style.display, 'inline');
  assert.strictEqual(window.document.querySelector('.profile-avatar-guest').style.display, 'none');
});

test('a guest tapping the avatar gets the sign-up form', async () => {
  const { window } = await loadApp({ html: HTML, extraExportNames: NAMES });
  $(window, 'profile-header-btn').click();
  assert.strictEqual($(window, 'login-screen').style.display, 'flex');
  assert.strictEqual($(window, 'auth-title').innerText, 'Create Account');
});

test('a signed-in user tapping the avatar lands on My Margins, with the profile bar and sub-tab highlighted', async () => {
  const { window } = await loadApp({ html: HTML, extraExportNames: NAMES });
  window.__setCurrentUserForTest({ id: 'u1', cordDisplayName: 'Ruth Dawson' });
  $(window, 'profile-header-btn').click();
  assert.ok($(window, 'mymargins-tab').classList.contains('active'));
  assert.ok(window.document.body.classList.contains('profile-open'));
  assert.ok($(window, 'profile-header-btn').classList.contains('selected'));
  assert.ok($(window, 'profile-sub-mymargins').classList.contains('active'));
  assert.ok(!$(window, 'profile-sub-records').classList.contains('active'));
  window.switchTab('plan');
  assert.ok(!window.document.body.classList.contains('profile-open'), 'leaving Profile hides the bar');
  assert.ok(!$(window, 'profile-header-btn').classList.contains('selected'));
});

test('Settings keeps the Profile bar open with the gear highlighted and no sub-tab active', async () => {
  const { window } = await loadApp({ html: HTML + '<div id="settings-view" class="tab-content"></div>', extraExportNames: [...NAMES, 'setHeaderIconSelected'] });
  window.setHeaderIconSelected('settings-gear-btn');
  assert.ok(window.document.body.classList.contains('profile-open'));
  assert.ok($(window, 'settings-gear-btn').classList.contains('selected'));
  assert.ok(![...window.document.querySelectorAll('[id^="profile-sub-"]')].some(b => b.classList.contains('active')));
});

test('the avatar badge is the combined Records + Cords new count', async () => {
  const { window } = await loadApp({ html: HTML, extraExportNames: NAMES });
  const rec = $(window, 'records-notification-badge');
  const cord = $(window, 'cords-notification-badge');
  rec.textContent = '2'; rec.style.display = 'flex';
  cord.textContent = '3'; cord.style.display = 'flex';
  await tick();
  assert.strictEqual($(window, 'profile-notification-badge').textContent, '5');
  assert.strictEqual($(window, 'profile-notification-badge').style.display, 'flex');
  rec.style.display = 'none';
  await tick();
  assert.strictEqual($(window, 'profile-notification-badge').textContent, '3');
  cord.style.display = 'none';
  await tick();
  assert.strictEqual($(window, 'profile-notification-badge').style.display, 'none');
});

test('shell.html: header icon buttons for My Margins/Records/Cords are gone; Profile sub-tabs and account strip exist', () => {
  const shell = fs.readFileSync(path.join(__dirname, '..', 'shell.html'), 'utf8');
  for (const id of ['mymargins-header-btn', 'records-header-btn', 'cords-header-btn']) {
    assert.ok(!shell.includes(`id="${id}"`), `${id} should be gone`);
  }
  for (const id of ['profile-header-btn', 'profile-sub-mymargins', 'profile-sub-records', 'profile-sub-cords', 'settings-gear-btn', 'logout-btn', 'welcome-msg-username', 'records-notification-badge', 'cords-notification-badge']) {
    assert.ok(shell.includes(`id="${id}"`), `${id} should exist`);
  }
  const subnavStart = shell.indexOf('id="profile-subnav"');
  for (const id of ['settings-gear-btn', 'logout-btn', 'welcome-msg-username']) {
    assert.ok(shell.indexOf(`id="${id}"`) > subnavStart, `${id} lives inside the Profile area`);
  }
  assert.ok(shell.indexOf('id="profile-sub-mymargins"') < shell.indexOf('id="profile-sub-records"') && shell.indexOf('id="profile-sub-records"') < shell.indexOf('id="profile-sub-cords"'));
});
