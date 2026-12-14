// Roblox Relay: macOS app. Written in JavaScript for Automation with the Cocoa
// bridge, which every Mac has, so nothing needs Xcode or a download. "Roblox
// Relay.command" builds it into ~/Applications/Roblox Relay.app. Like gui.ps1 on
// Windows: runs macos-bootstrap.sh to find or download Node.js, then
// relay-app.mjs --gui, shows its progress and answers its questions.
// Try it without installing: ROBLOX_RELAY_APP_DIR=app osascript -l JavaScript app/macos-gui.js
ObjC.import('Cocoa');
// Writing to a child that just exited must raise an error, not end the app.
ObjC.bindFunction('sigignore', ['int', ['int']]);
$.sigignore(13); // SIGPIPE

const app = $.NSApplication.sharedApplication;
const fileManager = $.NSFileManager.defaultManager;
const workspace = $.NSWorkspace.sharedWorkspace;
const environment = $.NSProcessInfo.processInfo.environment;

function envValue(name) {
  const value = environment.objectForKey(name);
  return value.isNil() ? '' : value.js;
}

const home = envValue('HOME') || $.NSHomeDirectory().js;
const relayHome = home + '/.config/roblox-relay';
const appDir = envValue('ROBLOX_RELAY_APP_DIR') || relayHome + '/app';
const relayJson = relayHome + '/relay.json';
const backgroundJson = relayHome + '/background.json';

const font = $.NSFont.systemFontOfSize(13);
const bold = $.NSFont.boldSystemFontOfSize(13);
const mono = $.NSFont.monospacedSystemFontOfSizeWeight(11, 0);
const gray = $.NSColor.secondaryLabelColor;
const blue = $.NSColor.systemBlueColor;
const green = $.NSColor.systemGreenColor;
const orange = $.NSColor.systemOrangeColor;
const red = $.NSColor.systemRedColor;

const state = {
  task: null, input: null, observer: null, timer: null, kind: null, node: null, action: null,
  joinInfo: null, activeStep: null, errorText: null, doneText: null, stopping: false,
  ended: false, exitSeen: 0, stopDeadline: 0, buffer: '', pending: null, browsers: []
};
const ui = {};
const steps = {};
const stepDefs = [
  ['node', 'Chuẩn bị Node.js'],
  ['deps', 'Cài các gói cần dùng'],
  ['wrangler', 'Tải công cụ Cloudflare'],
  ['cloudflare', 'Đăng nhập Cloudflare'],
  ['deploy', 'Worker trên Cloudflare'],
  ['mode', 'Chế độ chạy'],
  ['browser', 'Mở Roblox']
];

// ---------- Cocoa classes ----------
ObjC.registerSubclass({
  name: 'RelayFlippedView',
  superclass: 'NSView',
  methods: { isFlipped: { types: ['bool', []], implementation: function () { return true; } } }
});

ObjC.registerSubclass({
  name: 'RelayController',
  superclass: 'NSObject',
  protocols: ['NSWindowDelegate'],
  methods: {
    'openRoblox:': { types: ['void', ['id']], implementation: function () { safely(function () { startAction('open'); }); } },
    'changeMode:': { types: ['void', ['id']], implementation: function () { safely(function () { startAction('setup'); }); } },
    'joinWorker:': { types: ['void', ['id']], implementation: function () { safely(function () { showJoinDialog('', '', ''); }); } },
    'disableAlwaysOn:': { types: ['void', ['id']], implementation: function () { safely(function () { startAction('disable'); }); } },
    'stopChild:': { types: ['void', ['id']], implementation: function () { safely(function () { stopChild(false); }); } },
    'toggleLog:': { types: ['void', ['id']], implementation: function () { safely(toggleLog); } },
    'nothing:': { types: ['void', ['id']], implementation: function () {} },
    'windowShouldClose:': { types: ['bool', ['id']], implementation: function () { return windowShouldClose(); } },
    'windowWillClose:': { types: ['void', ['id']], implementation: function () { app.terminate(null); } }
  }
});
const controller = $.RelayController.alloc.init;

// ---------- helpers ----------
function rect(x, y, w, h) { return $.NSMakeRect(x, y, w, h); }

function label(text, x, y, w, h, options) {
  const o = options || {};
  const field = o.wrap ? $.NSTextField.wrappingLabelWithString(text) : $.NSTextField.labelWithString(text);
  field.frame = rect(x, y, w, h);
  field.font = o.font || font;
  if (o.color) field.textColor = o.color;
  if (!o.wrap) field.lineBreakMode = 4; // truncate the end
  return field;
}

function button(title, x, y, w, h, selector) {
  const b = $.NSButton.buttonWithTitleTargetAction(title, controller, selector);
  b.frame = rect(x, y, w, h);
  b.font = font;
  return b;
}

function flipped(w, h) { return $.RelayFlippedView.alloc.initWithFrame(rect(0, 0, w, h)); }

function symbol(name, size) {
  const image = $.NSImage.imageWithSystemSymbolNameAccessibilityDescription(name, name);
  if (image.isNil()) return image;
  return image.imageWithSymbolConfiguration($.NSImageSymbolConfiguration.configurationWithPointSizeWeight(size || 17, 0));
}

function readJson(path) {
  const text = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null);
  if (text.isNil()) return null;
  try { return JSON.parse(text.js); } catch (e) { return null; }
}

function exists(path) { return fileManager.fileExistsAtPath(path); }

function writeLog(text) {
  const storage = ui.log.textStorage;
  if (storage.length > 200000) storage.deleteCharactersInRange($.NSMakeRange(0, 100000));
  storage.mutableString.appendString(text + '\n');
  // Text added this way has no font or color of its own yet.
  ui.log.font = mono;
  ui.log.textColor = $.NSColor.textColor;
  ui.log.scrollToEndOfDocument(null);
}

function setMessage(text, color) {
  ui.message.stringValue = text || '';
  ui.message.toolTip = text || '';
  ui.message.textColor = color || gray;
}

function safely(block) {
  try { block(); } catch (e) {
    writeLog('Lỗi: ' + e);
    fail(String(e.message || e));
  }
}

// ---------- window ----------
function buildWindow() {
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(rect(0, 0, 720, 650), 1 | 2 | 4, 2, false);
  win.title = 'Roblox Relay';
  win.releasedWhenClosed = false;
  win.delegate = controller;
  const view = flipped(720, 650);
  view.autoresizingMask = 2 | 16;
  win.contentView = view;
  ui.window = win;

  const title = label('Roblox Relay', 20, 14, 680, 34, { font: $.NSFont.boldSystemFontOfSize(24) });
  ui.status = label('', 22, 50, 680, 40, { wrap: true, color: gray });

  const browserLabel = label('Trình duyệt:', 22, 101, 90, 20);
  ui.browser = $.NSPopUpButton.alloc.initWithFramePullsDown(rect(112, 95, 340, 28), false);
  ui.browser.font = font;
  // Items are added without an action; without this the menu greys them out.
  ui.browser.autoenablesItems = false;
  ui.browser.toolTip = 'Trình duyệt app sẽ mở. Relay dùng cài đặt proxy của macOS, nên trình duyệt nào theo cài đặt này (mặc định của hầu hết trình duyệt) cũng vào được Roblox; trình duyệt có tiện ích VPN/proxy hoặc proxy riêng thì không.';
  loadBrowsers();
  ui.english = $.NSButton.checkboxWithTitleTargetAction('Roblox tiếng Anh (bản quốc tế)', controller, 'nothing:');
  ui.english.frame = rect(466, 98, 240, 22);
  ui.english.font = font;
  ui.english.state = 1;
  ui.english.toolTip = 'Với Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc: đặt tiếng Anh lên đầu danh sách ngôn ngữ khi app mở trình duyệt (trình duyệt cần đang tắt) để Roblox không chuyển sang roblox.com/vi. Tiếng Việt vẫn được giữ ở sau.';

  ui.open = button('Mở Roblox', 20, 136, 190, 40, 'openRoblox:');
  ui.open.keyEquivalent = '\r';
  ui.open.font = bold;
  ui.setup = button('Đổi chế độ chạy', 220, 136, 160, 40, 'changeMode:');
  ui.join = button('Dùng Worker có sẵn...', 390, 136, 170, 40, 'joinWorker:');
  ui.disable = button('Tắt Luôn bật', 570, 136, 130, 40, 'disableAlwaysOn:');
  for (const b of [ui.open, ui.setup, ui.join, ui.disable]) b.controlSize = 3; // large

  const box = $.NSBox.alloc.initWithFrame(rect(20, 192, 680, 364));
  box.boxType = 4; // custom
  box.titlePosition = 0; // no title
  box.borderColor = $.NSColor.separatorColor;
  box.borderWidth = 1;
  box.cornerRadius = 8;
  box.fillColor = $.NSColor.controlBackgroundColor;
  box.contentViewMargins = $.NSMakeSize(0, 0);
  const inner = flipped(680, 364);
  box.contentView = inner;
  let y = 4;
  for (const [id, name] of stepDefs) {
    const icon = $.NSImageView.alloc.initWithFrame(rect(12, y + 13, 24, 24));
    const spinner = $.NSProgressIndicator.alloc.initWithFrame(rect(16, y + 17, 16, 16));
    spinner.style = 1; // spinning
    spinner.controlSize = 1; // small
    spinner.displayedWhenStopped = false;
    const nameLabel = label(name, 46, y + 8, 620, 18, { font: bold });
    const detail = label('', 46, y + 27, 624, 18, { color: gray });
    detail.toolTip = '';
    inner.addSubview(icon);
    inner.addSubview(spinner);
    inner.addSubview(nameLabel);
    inner.addSubview(detail);
    steps[id] = { icon: icon, spinner: spinner, detail: detail, state: 'pending' };
    y += 51;
  }

  // Three lines: the status, plus notes about browsers that skip the relay.
  ui.message = label('', 22, 558, 680, 52, { wrap: true, font: $.NSFont.boldSystemFontOfSize(13) });
  ui.logButton = button('Xem chi tiết', 20, 612, 130, 30, 'toggleLog:');
  ui.stop = button('Dừng', 160, 612, 130, 30, 'stopChild:');
  ui.stop.hidden = true;

  const scroll = $.NSScrollView.alloc.initWithFrame(rect(20, 652, 680, 200));
  scroll.hasVerticalScroller = true;
  scroll.borderType = 2; // bezel
  const log = $.NSTextView.alloc.initWithFrame(rect(0, 0, 665, 200));
  log.editable = false;
  log.verticallyResizable = true;
  log.horizontallyResizable = false;
  log.autoresizingMask = 2;
  log.textContainer.widthTracksTextView = true;
  log.textContainerInset = $.NSMakeSize(4, 4);
  scroll.documentView = log;
  scroll.hidden = true;
  ui.log = log;
  ui.logScroll = scroll;

  for (const v of [title, ui.status, browserLabel, ui.browser, ui.english, ui.open, ui.setup, ui.join, ui.disable,
    box, ui.message, ui.logButton, ui.stop, scroll]) view.addSubview(v);
  for (const [id] of stepDefs) setStep(id, 'pending', '');
  win.center;
}

// Apps that open web links and HTML files; terminals and chat apps that only
// open links, Windows apps from a virtual machine and helper copies are left out.
function isBrowser(path) {
  if (!/\.app$/.test(path) || path.indexOf('/Library/Application Support/') >= 0) return false;
  const bundle = $.NSBundle.bundleWithPath(path);
  if (bundle.isNil()) return false;
  const id = bundle.bundleIdentifier.isNil() ? '' : bundle.bundleIdentifier.js;
  if (/^com\.parallels\./.test(id)) return false;
  const info = ObjC.deepUnwrap(bundle.infoDictionary) || {};
  // Code editors, and terminals (they also open ssh: and telnet: links).
  if (info.LSApplicationCategoryType === 'public.app-category.developer-tools') return false;
  const schemes = [].concat.apply([], (info.CFBundleURLTypes || []).map(function (type) { return type.CFBundleURLSchemes || []; }));
  if (schemes.indexOf('ssh') >= 0 || schemes.indexOf('telnet') >= 0) return false;
  const types = bundle.infoDictionary.objectForKey('CFBundleDocumentTypes');
  if (types.isNil()) return false;
  for (let i = 0; i < types.count; i++) {
    const type = ObjC.deepUnwrap(types.objectAtIndex(i)) || {};
    const names = (type.LSItemContentTypes || []).concat(type.CFBundleTypeExtensions || []);
    if (names.some(function (name) { return /^(public\.html|html?)$/i.test(String(name)); })) return true;
  }
  return false;
}

function loadBrowsers() {
  const url = $.NSURL.URLWithString('https://www.roblox.com/');
  const defaultApp = workspace.URLForApplicationToOpenURL(url);
  const defaultPath = defaultApp.isNil() ? '' : defaultApp.path.js;
  const paths = [];
  if (workspace.respondsToSelector('URLsForApplicationsToOpenURL:')) {
    const urls = workspace.URLsForApplicationsToOpenURL(url);
    for (let i = 0; i < urls.count; i++) paths.push(urls.objectAtIndex(i).path.js);
  }
  if (defaultPath && paths.indexOf(defaultPath) < 0) paths.unshift(defaultPath);
  const seen = {};
  const list = [];
  for (const path of paths) {
    if (seen[path] || !isBrowser(path)) continue;
    seen[path] = true;
    list.push({ name: fileManager.displayNameAtPath(path).js.replace(/\.app$/, ''), path: path, isDefault: path === defaultPath });
  }
  list.sort(function (a, b) { return a.name.localeCompare(b.name); });
  if (!list.length) list.push({ name: 'Trình duyệt mặc định', path: 'default', isDefault: true });
  state.browsers = list;
  ui.browser.removeAllItems;
  let selected = 0;
  list.forEach(function (browser, index) {
    const item = ui.browser.menu.addItemWithTitleActionKeyEquivalent(browser.name + (browser.isDefault && browser.path !== 'default' ? ' (mặc định)' : ''), null, '');
    if (browser.path !== 'default') {
      const icon = workspace.iconForFile(browser.path);
      icon.size = $.NSMakeSize(16, 16);
      item.image = icon;
    }
    if (browser.isDefault) selected = index;
  });
  ui.browser.selectItemAtIndex(selected);
}

function toggleLog() {
  const show = ui.logScroll.hidden;
  ui.logScroll.hidden = !show;
  const height = show ? 865 : 650;
  const win = ui.window;
  const frame = win.frame;
  const wanted = win.frameRectForContentRect(rect(0, 0, 720, height)).size.height;
  win.setFrameDisplayAnimate(rect(frame.origin.x, frame.origin.y + frame.size.height - wanted, frame.size.width, wanted), true, true);
  ui.logButton.title = show ? 'Ẩn chi tiết' : 'Xem chi tiết';
}

// ---------- status ----------
const looks = {
  pending: ['circle', $.NSColor.tertiaryLabelColor], active: [null, blue], wait: ['exclamationmark.circle.fill', orange],
  running: ['play.circle.fill', green], done: ['checkmark.circle.fill', green], skip: ['minus.circle', gray],
  error: ['xmark.circle.fill', red]
};

function setStep(id, stepState, detail, note) {
  const s = steps[id];
  const look = looks[stepState];
  if (!s || !look) return;
  s.state = stepState;
  if (look[0]) {
    s.spinner.stopAnimation(null);
    s.icon.hidden = false;
    s.icon.image = symbol(look[0]);
    s.icon.contentTintColor = look[1];
  } else {
    s.icon.hidden = true;
    s.spinner.startAnimation(null);
  }
  if (detail !== null && detail !== undefined) {
    s.detail.stringValue = detail;
    s.detail.toolTip = detail;
  }
  if (['active', 'wait', 'running'].indexOf(stepState) >= 0) state.activeStep = id;
  // A note warns about something the user may need to fix, so it shows in orange.
  const text = note ? detail + ' ' + note : detail;
  if (stepState === 'wait' || (note && (stepState === 'running' || stepState === 'done'))) setMessage(text, orange);
  else if (stepState === 'running') setMessage(text, green);
  else if (stepState === 'active') setMessage(text, blue);
}

function host(url) {
  const m = /^https:\/\/([^/]+)/.exec(url || '');
  return m ? m[1] : url;
}

function updateStatus() {
  const config = readJson(relayJson);
  const background = readJson(backgroundJson);
  let text;
  if (config && config.worker) {
    text = 'Đã cài đặt · Worker: ' + host(config.worker);
    ui.open.title = 'Mở Roblox';
  } else {
    text = 'Chưa cài đặt. Bấm "Cài đặt và mở Roblox" để cài lần đầu (khoảng 5 phút, cần tài khoản Cloudflare).';
    ui.open.title = 'Cài đặt và mở Roblox';
  }
  if (background) text += ' · Chế độ: Luôn bật';
  else if (config) text += ' · Chế độ: Theo phiên';
  ui.status.stringValue = text;
  ui.setup.enabled = Boolean(config) && !state.task;
  ui.disable.enabled = Boolean(background) && !state.task;
}

function setBusy(busy) {
  ui.open.enabled = !busy;
  ui.join.enabled = !busy;
  ui.browser.enabled = !busy;
  ui.english.enabled = !busy;
  ui.stop.hidden = !busy;
  if (busy) {
    ui.setup.enabled = false;
    ui.disable.enabled = false;
  } else {
    updateStatus();
  }
}

function fail(text) {
  if (state.activeStep) setStep(state.activeStep, 'error', null);
  setMessage(text + ' Bấm "Xem chi tiết" để xem nhật ký.', red);
  setBusy(false);
}

// ---------- child process ----------
function startChild(path, args, kind) {
  const task = $.NSTask.alloc.init;
  task.executableURL = $.NSURL.fileURLWithPath(path);
  task.arguments = $(args);
  task.currentDirectoryURL = $.NSURL.fileURLWithPath(appDir);
  const env = environment.mutableCopy;
  env.setObjectForKey('1', 'NO_COLOR');
  env.setObjectForKey('0', 'FORCE_COLOR');
  // Apps start with a short PATH; npm and Wrangler need the Node.js folder on it.
  const basePath = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin';
  env.setObjectForKey(state.node ? state.node.replace(/\/[^/]+$/, '') + ':' + basePath : basePath, 'PATH');
  if (state.node) env.setObjectForKey(state.node, 'ROBLOX_RELAY_NODE');
  task.environment = env;
  const output = $.NSPipe.pipe;
  const input = $.NSPipe.pipe;
  task.standardOutput = output;
  task.standardError = output;
  task.standardInput = input;
  writeLog('> ' + path.replace(/^.*\//, '') + ' ' + args.map(function (a) { return a.replace(/^.*\//, ''); }).join(' '));

  const reader = output.fileHandleForReading;
  state.kind = kind;
  state.task = task;
  state.input = input.fileHandleForWriting;
  state.ended = false;
  state.exitSeen = 0;
  state.stopDeadline = 0;
  state.buffer = '';
  state.pending = $.NSMutableData.data;
  state.observer = $.NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
    'NSFileHandleReadCompletionNotification', reader, $.NSOperationQueue.mainQueue, function (notification) {
      safely(function () { onOutput(reader, notification.userInfo.objectForKey('NSFileHandleNotificationDataItem')); });
    });
  reader.readInBackgroundAndNotify;
  task.launch;
  state.timer = $.NSTimer.scheduledTimerWithTimeIntervalRepeatsBlock(0.2, true, function () { safely(onTick); });
}

function onOutput(reader, data) {
  if (Number(data.length) === 0) {
    state.ended = true;
    flushLine(true);
    return;
  }
  state.pending.appendData(data);
  let text = $.NSString.alloc.initWithDataEncoding(state.pending, $.NSUTF8StringEncoding);
  // A UTF-8 character can be split between two reads: wait for the rest.
  if (text.isNil() && Number(state.pending.length) < 65536) { reader.readInBackgroundAndNotify; return; }
  if (text.isNil()) text = $.NSString.alloc.initWithDataEncoding(state.pending, $.NSISOLatin1StringEncoding);
  state.pending.length = 0;
  state.buffer += text.js;
  flushLine(false);
  reader.readInBackgroundAndNotify;
}

function flushLine(all) {
  const lines = state.buffer.split(/\r?\n/);
  state.buffer = all ? '' : lines.pop();
  for (const line of lines) handleLine(line);
}

function sendAnswer(answer) {
  if (!state.task || !state.task.running) return;
  try {
    state.input.writeData($(JSON.stringify(answer) + '\n').dataUsingEncoding($.NSUTF8StringEncoding));
  } catch (e) {
    writeLog('Không gửi được câu trả lời: ' + e);
  }
}

function killChild() {
  if (!state.task || !state.task.running) return;
  const pkill = $.NSTask.alloc.init;
  pkill.executableURL = $.NSURL.fileURLWithPath('/usr/bin/pkill');
  pkill.arguments = $(['-TERM', '-P', String(state.task.processIdentifier)]);
  try { pkill.launch; pkill.waitUntilExit; } catch (e) {}
  state.task.terminate;
}

// The relay is asked to stop first, so it can put back the proxy settings it
// changed; it is ended only if it is still running after 6 seconds.
function stopChild(wait) {
  if (!state.task || !state.task.running) return;
  state.stopping = true;
  if (state.kind === 'relay') {
    sendAnswer({ stop: true });
    if (!wait) { state.stopDeadline = Date.now() + 6000; return; }
    for (let i = 0; i < 60 && state.task.running; i++) $.NSThread.sleepForTimeInterval(0.1);
    if (!state.task.running) return;
  }
  killChild();
}

function onTick() {
  const task = state.task;
  if (!task) return;
  if (state.stopDeadline && Date.now() > state.stopDeadline && task.running) {
    state.stopDeadline = 0;
    killChild();
  }
  if (task.running) return;
  // A process the child started may keep the output pipe open; give it 2 s.
  if (!state.exitSeen) state.exitSeen = Date.now();
  if (!state.ended && Date.now() - state.exitSeen < 2000) return;
  state.timer.invalidate;
  $.NSNotificationCenter.defaultCenter.removeObserver(state.observer);
  flushLine(true);
  const code = task.terminationStatus;
  const kind = state.kind;
  state.task = null;
  state.input = null;
  onChildExit(kind, code);
}

function onChildExit(kind, code) {
  state.stopDeadline = 0;
  if (state.stopping) {
    state.stopping = false;
    if (state.activeStep && steps[state.activeStep].state !== 'done') setStep(state.activeStep, 'skip', 'Đã dừng.');
    if (state.doneText) setMessage(state.doneText, green); else setMessage('Đã dừng.', gray);
    setBusy(false);
    return;
  }
  if (kind === 'bootstrap') {
    if (code === 0 && state.node) {
      setStep('node', 'done', 'Đã sẵn sàng: ' + state.node);
      startRelay();
    } else {
      fail('Không chuẩn bị được Node.js. Kiểm tra kết nối mạng rồi thử lại.');
    }
  } else if (code === 0) {
    setMessage(state.doneText || 'Xong.', green);
    setBusy(false);
  } else {
    fail(state.errorText || 'Có lỗi (mã thoát ' + code + ').');
  }
}

function handleLine(raw) {
  const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
  if (line.indexOf('@@relay ') !== 0) {
    if (line.trim()) writeLog(line);
    return;
  }
  let ev;
  try { ev = JSON.parse(line.slice(8)); } catch (e) { writeLog(line); return; }
  if (ev.type === 'node') { state.node = ev.path; writeLog('Node.js: ' + ev.path); }
  else if (ev.type === 'step') {
    setStep(ev.id, ev.state, ev.detail, ev.note);
    if (ev.detail) writeLog('[' + ev.id + '] ' + ev.detail);
    if (ev.note) writeLog('[' + ev.id + '] ' + ev.note);
  }
  else if (ev.type === 'info') { writeLog(ev.text); setMessage(ev.text, gray); }
  else if (ev.type === 'ask') handleAsk(ev);
  else if (ev.type === 'error') { state.errorText = ev.text; writeLog('LỖI: ' + ev.text); }
  else if (ev.type === 'done') state.doneText = ev.text;
}

// ---------- dialogs ----------
function sheet(alert, done) {
  alert.beginSheetModalForWindowCompletionHandler(ui.window, function (response) {
    safely(function () { done(Number(response) === 1000); });
  });
}

function newAlert(title, text, okTitle) {
  const alert = $.NSAlert.alloc.init;
  alert.messageText = title;
  alert.informativeText = text || '';
  alert.addButtonWithTitle(okTitle);
  alert.addButtonWithTitle('Hủy');
  return alert;
}

function showModeDialog(active, defaultChoice) {
  const alert = newAlert('Chọn chế độ chạy', 'Bạn muốn relay chạy thế nào?', 'Tiếp tục');
  const view = flipped(460, active ? 238 : 186);
  const r1 = $.NSButton.radioButtonWithTitleTargetAction('Theo phiên (khuyên dùng)', controller, 'nothing:');
  r1.frame = rect(0, 0, 460, 20);
  r1.font = bold;
  const d1 = label('Relay chỉ chạy khi bạn bấm "Mở Roblox" trong app này. Giữ app mở trong khi chơi; bấm Dừng hoặc thoát app là relay dừng và cài đặt proxy được gỡ.', 20, 24, 440, 52, { wrap: true, color: gray });
  const r2 = $.NSButton.radioButtonWithTitleTargetAction('Luôn bật', controller, 'nothing:');
  r2.frame = rect(0, 86, 460, 20);
  r2.font = bold;
  const d2 = label('Relay tự chạy khi đăng nhập macOS; bạn mở Roblox trong trình duyệt như bình thường, không cần mở app. Chỉ roblox.com và rbxcdn.com đi qua relay, các trang khác vẫn kết nối trực tiếp.', 20, 110, 440, 68, { wrap: true, color: gray });
  const note = label(active ? 'Chế độ Luôn bật đang được dùng. Chọn Theo phiên để tắt nó.' : '', 0, 190, 460, 40, { wrap: true, color: orange });
  if (defaultChoice === '2') r2.state = 1; else r1.state = 1;
  for (const v of [r1, d1, r2, d2, note]) view.addSubview(v);
  alert.accessoryView = view;
  sheet(alert, function (ok) {
    if (!ok) sendAnswer({ cancel: true });
    else sendAnswer({ value: Number(r2.state) === 1 ? '2' : '1' });
  });
}

function showAccountDialog(options) {
  const alert = newAlert('Chọn tài khoản Cloudflare', 'Triển khai Worker vào tài khoản nào?', 'Chọn');
  const popup = $.NSPopUpButton.alloc.initWithFramePullsDown(rect(0, 0, 360, 28), false);
  popup.autoenablesItems = false;
  for (const option of options || []) popup.menu.addItemWithTitleActionKeyEquivalent(String(option), null, '');
  alert.accessoryView = popup;
  sheet(alert, function (ok) {
    if (!ok) sendAnswer({ cancel: true });
    else sendAnswer({ value: Number(popup.indexOfSelectedItem) });
  });
}

function showJoinDialog(worker, key, warning) {
  const alert = newAlert('Dùng Worker có sẵn', 'Nhập địa chỉ Worker và khóa relay mà người đã cài Worker gửi cho bạn.', 'Kết nối');
  const view = flipped(400, 176);
  const l1 = label('URL Worker (dạng https://....workers.dev)', 0, 0, 400, 18);
  const url = $.NSTextField.alloc.initWithFrame(rect(0, 22, 400, 24));
  url.stringValue = worker;
  url.placeholderString = 'https://ten.tai-khoan.workers.dev';
  const l2 = label('Khóa relay (64 ký tự)', 0, 56, 400, 18);
  const secret = $.NSSecureTextField.alloc.initWithFrame(rect(0, 78, 400, 24));
  secret.stringValue = key;
  let text = warning;
  if (!text && exists(relayJson)) text = 'Máy này đã có Worker. Cấu hình cũ sẽ được đổi tên thành relay.json.bak-... để dùng Worker mới.';
  const warn = label(text, 0, 112, 400, 60, { wrap: true, color: warning ? red : orange });
  for (const v of [l1, url, l2, secret, warn]) view.addSubview(v);
  alert.accessoryView = view;
  alert.window.initialFirstResponder = url;
  sheet(alert, function (ok) {
    if (!ok) return;
    const u = url.stringValue.js.trim();
    const k = secret.stringValue.js.trim().toLowerCase();
    if (!/^https:\/\/[A-Za-z0-9.-]+\.workers\.dev\/?$/.test(u)) {
      return showJoinDialog(u, k, 'URL Worker phải có dạng https://tên.tài-khoản.workers.dev');
    }
    if (!/^[0-9a-f]{64}$/.test(k)) return showJoinDialog(u, k, 'Khóa relay phải gồm đúng 64 ký tự 0-9 và a-f.');
    state.joinInfo = { worker: u.replace(/\/$/, ''), key: k };
    if (exists(relayJson)) {
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
      fileManager.moveItemAtPathToPathError(relayJson, relayJson + '.bak-' + stamp, null);
    }
    startAction('join');
  });
}

function handleAsk(ev) {
  if (ev.kind === 'join') sendAnswer({ value: state.joinInfo });
  else if (ev.kind === 'mode') showModeDialog(ev.active, ev.default);
  else if (ev.kind === 'account') showAccountDialog(ev.options);
  else sendAnswer({ cancel: true });
}

function windowShouldClose() {
  if (!state.task || !state.task.running) return true;
  const alert = newAlert('Relay đang chạy', 'Đóng app sẽ dừng relay và gỡ cài đặt proxy. Vẫn đóng?', 'Đóng app');
  sheet(alert, function (ok) {
    if (!ok) return;
    stopChild(true);
    app.terminate(null);
  });
  return false;
}

// ---------- actions ----------
function startRelay() {
  state.errorText = null;
  state.doneText = null;
  const args = [appDir + '/relay-app.mjs', state.action];
  if (state.action !== 'disable') {
    const browser = state.browsers[Math.max(0, Number(ui.browser.indexOfSelectedItem))];
    args.push('--browser=' + browser.path, '--browser-name=' + browser.name);
    if (Number(ui.english.state) !== 1) args.push('--keep-language');
  }
  args.push('--gui');
  startChild(state.node, args, 'relay');
}

function startAction(action) {
  if (state.task) return;
  state.action = action;
  for (const [id] of stepDefs) setStep(id, 'pending', '');
  setBusy(true);
  if (action === 'disable') setMessage('Đang tắt chế độ Luôn bật...', blue);
  setStep('node', 'active', 'Đang kiểm tra Node.js. Lần đầu sẽ tải khoảng 50 MB từ nodejs.org...');
  // -f: skip the user's zsh startup files, which may print or fail in an app.
  startChild('/bin/zsh', ['-f', appDir + '/macos-bootstrap.sh'], 'bootstrap');
}

function main() {
  buildWindow();
  updateStatus();
  if (!exists(appDir + '/relay-app.mjs')) {
    setBusy(true);
    ui.stop.hidden = true;
    setMessage('Không tìm thấy các tệp của app trong ' + appDir + '. Mở lại tệp "Roblox Relay.command" trong thư mục đã tải về để cài lại.', red);
  } else {
    setMessage('Chọn một việc ở trên để bắt đầu.', gray);
  }
  ui.window.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
}

function run() {
  // osascript (trying the app without installing it) has no running app yet.
  const standalone = !app.isRunning;
  if (standalone) app.setActivationPolicy(0);
  main();
  if (standalone) app.run;
}
