// The Windows app: opens the same game files as the website in a window of its own, and keeps itself up to date.
// The game is packed inside the app, so it plays with no internet. Updates come from this project's GitHub releases.
const { app, BrowserWindow, protocol, shell, session } = require('electron'), path = require('path'), fs = require('fs'), CFG = require('./package.json').game;
const HOST = 'app://' + CFG.id, ROOT = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, CFG.from);
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', woff2: 'font/woff2', wasm: 'application/wasm', txt: 'text/plain' };
// what is remembered between runs: the window's size, and the two choices a game's own options can make
const STATE = path.join(app.getPath('userData'), 'window.json'); let S = {}; try { S = JSON.parse(fs.readFileSync(STATE, 'utf8')) || {}; } catch { }
const keep = () => { try { fs.writeFileSync(STATE, JSON.stringify(S)); } catch { } };
if (S.vsync === false) { app.commandLine.appendSwitch('disable-gpu-vsync'); app.commandLine.appendSwitch('disable-frame-rate-limit'); }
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
  if (p === '/__win') return ask(new URL(req.url).searchParams);
  const f = path.normalize(path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p)); if (f !== ROOT && !f.startsWith(ROOT + path.sep)) return new Response(null, { status: 403 });
  let b; try { b = await fs.promises.readFile(f); } catch { return new Response(null, { status: 404 }); }
  const h = { 'Content-Type': TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' }, r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!r) return new Response(b, { headers: { ...h, 'Content-Length': String(b.length) } });
  const from = +r[1], to = Math.min(r[2] ? +r[2] : b.length - 1, b.length - 1); if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.length}` } });
  return new Response(b.subarray(from, to + 1), { status: 206, headers: { ...h, 'Content-Length': String(to - from + 1), 'Content-Range': `bytes ${from}-${to}/${b.length}` } });
}
// the game and the bar at the top of the screen ask for these: full screen or a window, V-sync, minimize, quit
function ask(q) {
  if (win) {
    if (q.has('full')) { const on = q.get('full') === '1'; if (q.has('keep')) { S.windowed = !on; keep(); } win.setFullScreen(on); }
    if (q.has('vsync')) { S.vsync = q.get('vsync') === '1'; keep(); }
    if (q.has('min')) win.minimize();
    if (q.has('quit')) setTimeout(() => win && win.close(), 30);
    if (q.has('restart')) { app.relaunch(); setTimeout(() => win && win.close(), 30); }
  }
  return new Response(JSON.stringify({ full: !!win && win.isFullScreen(), windowed: !!S.windowed, vsync: S.vsync !== false }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
// full screen has no title bar, so touching the top edge with the mouse slides one down
const BAR = `(()=>{if(window.__bar)return;window.__bar=1;const go=q=>fetch('/__win?'+q).then(r=>r.json()).then(s=>{full=s.full;if(!full)hide()}).catch(()=>{});let full=false,open=false;
  const b=document.createElement('div');b.setAttribute('role','toolbar');b.setAttribute('aria-label','Window');b.style.cssText='position:fixed;left:0;right:0;top:0;height:38px;z-index:2147483647;display:flex;align-items:center;justify-content:flex-end;gap:2px;padding:0 6px 0 14px;box-sizing:border-box;background:rgba(14,16,20,.94);color:#e8eaec;font:13px "Segoe UI",system-ui,sans-serif;transform:translateY(-100%);transition:transform .14s;visibility:hidden';
  const t=document.createElement('span');t.textContent=document.title;t.style.cssText='margin-right:auto;opacity:.85';b.append(t);
  for(const[n,q,c]of[['Minimize','min=1'],['Window','full=0'],['Quit','quit=1',1]]){const k=document.createElement('button');k.type='button';k.tabIndex=-1;k.textContent=n;k.style.cssText='all:unset;box-sizing:border-box;height:30px;line-height:30px;padding:0 14px;border-radius:4px;cursor:pointer';k.onmouseenter=()=>k.style.background=c?'#b3261e':'rgba(255,255,255,.14)';k.onmouseleave=()=>k.style.background='';k.onclick=e=>{e.stopPropagation();go(q)};b.append(k)}
  const hide=()=>{open=false;b.style.transform='translateY(-100%)';b.style.visibility='hidden'},show=()=>{t.textContent=document.title;open=true;b.style.visibility='visible';b.style.transform='none'};for(const e of['mousedown','mouseup','click','pointerdown','pointerup'])b.addEventListener(e,x=>x.stopPropagation());
  addEventListener('mousemove',e=>{if(document.pointerLockElement){if(open)hide();return}if(!open&&e.clientY<=1){fetch('/__win').then(r=>r.json()).then(s=>{full=s.full;if(full)show()}).catch(()=>{})}else if(open&&e.clientY>60)hide()},true);document.body.append(b)})()`;
// every start is in full screen, unless the player picked a window in the game's options. F11 and Alt+Enter switch for now.
function open() {
  const full = !S.windowed;
  win = new BrowserWindow({ width: S.width || 1280, height: S.height || 760, minWidth: 640, minHeight: 400, fullscreen: full, title: CFG.title, backgroundColor: CFG.color, autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: true } });
  win.setMenu(null); if (S.max && !full) win.maximize(); win.once('ready-to-show', () => { win.show(); if (full && !win.isFullScreen()) win.setFullScreen(true); win.focus(); }); win.on('page-title-updated', e => e.preventDefault());
  win.on('close', () => { const b = win.getNormalBounds(); Object.assign(S, { width: b.width, height: b.height }); if (!win.isFullScreen()) S.max = win.isMaximized(); keep(); }); win.on('closed', () => { win = null; });
  win.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || i.alt && i.key === 'Enter') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.webContents.on('did-finish-load', () => win.webContents.executeJavaScript(BAR).catch(() => { }));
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
