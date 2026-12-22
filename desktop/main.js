// 잿불 원정대 데스크톱 앱
const { app, BrowserWindow, protocol, shell } = require('electron'); const path = require('path'), fs = require('fs/promises');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('force_high_performance_gpu'); // 노트북에서 외장 그래픽을 먼저 쓴다
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns'); // 같은 공유기 안에서 바로 연결되게
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.env.EMBER_PROFILE) app.setPath('userData', process.env.EMBER_PROFILE);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const ROOT = path.join(__dirname, 'app'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff' };
function open() {
  const w = new BrowserWindow({ width: 1280, height: 760, minWidth: 800, minHeight: 500, show: false, backgroundColor: '#0b0910', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  w.removeMenu(); w.once('ready-to-show', () => { w.maximize(); w.show(); });
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; }); w.webContents.on('will-navigate', e => e.preventDefault());
  w.loadURL('app://ember/index.html?' + new URLSearchParams({ net: 'p2p', ...(process.env.EMBER_BROKER ? { broker: process.env.EMBER_BROKER } : {}) }));
}
app.whenReady().then(() => {
  protocol.handle('app', async q => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname))); if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); try { return new Response(await fs.readFile(p), { headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); } });
  open();
});
app.on('window-all-closed', () => app.quit());
