// The Windows app: opens the same game files as the website in a window of its own, and keeps itself up to date.
// The game is packed inside the app, so it plays with no internet. Updates come from this project's GitHub releases.
const { app, BrowserWindow, protocol, shell, session } = require('electron'), path = require('path'), fs = require('fs'), CFG = require('./package.json').game;
const HOST = 'app://' + CFG.id, ROOT = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, CFG.from);
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', woff2: 'font/woff2', wasm: 'application/wasm', txt: 'text/plain' };
app.setAppUserModelId(CFG.appId); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); app.commandLine.appendSwitch('force_high_performance_gpu');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
let win = null;
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => { protocol.handle('app', serve); open(); update(); });
}
// hands the game its own files, whole or in pieces (music asks for pieces), and nothing outside its folder
async function serve(req) {
  let p; try { p = decodeURIComponent(new URL(req.url).pathname); } catch { return new Response(null, { status: 400 }); }
  const f = path.normalize(path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p)); if (f !== ROOT && !f.startsWith(ROOT + path.sep)) return new Response(null, { status: 403 });
  let b; try { b = await fs.promises.readFile(f); } catch { return new Response(null, { status: 404 }); }
  const h = { 'Content-Type': TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' }, r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!r) return new Response(b, { headers: { ...h, 'Content-Length': String(b.length) } });
  const from = +r[1], to = Math.min(r[2] ? +r[2] : b.length - 1, b.length - 1); if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.length}` } });
  return new Response(b.subarray(from, to + 1), { status: 206, headers: { ...h, 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${b.length}` } });
}
// window size and full screen are remembered
const STATE = path.join(app.getPath('userData'), 'window.json'), web = u => /^https:\/\//.test(u);
function open() {
  let s = {}; try { s = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { }
  win = new BrowserWindow({ width: s.width || 1280, height: s.height || 760, minWidth: 640, minHeight: 400, fullscreen: !!s.full, title: CFG.title, backgroundColor: CFG.color, autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: true } });
  win.setMenu(null); if (s.max) win.maximize(); win.once('ready-to-show', () => win.show()); win.on('page-title-updated', e => e.preventDefault());
  win.on('close', () => { const b = win.getNormalBounds(); try { fs.writeFileSync(STATE, JSON.stringify({ width: b.width, height: b.height, max: win.isMaximized(), full: win.isFullScreen() })); } catch { } }); win.on('closed', () => { win = null; });
  win.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || i.alt && i.key === 'Enter') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (web(url)) shell.openExternal(url); return { action: 'deny' }; }); // links open in the normal browser
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOST + '/')) { e.preventDefault(); if (web(url)) shell.openExternal(url); } });
  session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(['pointerLock', 'fullscreen', 'keyboardLock'].includes(what)));
  win.loadURL(HOST + '/index.html');
}
// looks for a new version at the start and every hour, fetches it quietly, and puts it in when the game is closed
function update() {
  if (!app.isPackaged || process.platform !== 'win32') return; const { autoUpdater } = require('electron-updater'), look = () => autoUpdater.checkForUpdatesAndNotify({ title: `${CFG.title} update ready`, body: 'It goes in when you close the game.' }).catch(() => { });
  autoUpdater.on('error', () => { }); look(); setInterval(look, 36e5);
}
