'use strict';

// 本机静态站。不读取备份、聊天记录或目录清单。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const host = '127.0.0.1';
const port = 5329;
const address = 'http://' + host + ':' + port + '/';
const appId = 'chat-archive-1229';
const files = new Set([
  'index.html', 'style.css', 'icons.js', 'demo.js', 'harbor.js', 'avatars.js',
  'backup.js', 'bak.js', 'import.js', 'model.js', 'art.js', 'app.js', 'sample.jsonl', 'huiyou-source.zip',
]);
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jsonl': 'application/x-ndjson',
  '.zip': 'application/zip',
};

function serve(req, res) {
  const route = req.url.split('?', 1)[0];
  const name = route === '/' ? 'index.html' : route.slice(1);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (!route.startsWith('/') || !files.has(name)) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(__dirname, name), (error, data) => {
    // A fresh Git checkout deliberately excludes locally generated backup metadata.
    if (name === 'backup.js' && error?.code === 'ENOENT') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end('window.BACKUP=null;');
      return;
    }
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime[path.extname(name)] + (name.endsWith('.zip') ? '' : '; charset=utf-8'),
      'Content-Length': data.length,
      'X-Archive-App': appId,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

function openBrowser() {
  if (!process.argv.includes('--open') || process.platform !== 'win32') return;
  const shell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe');
  const child = spawn(shell, ['url.dll,FileProtocolHandler', address], {
    detached: true, stdio: 'ignore', windowsHide: true,
  });
  child.on('error', () => console.log('请在浏览器打开 ' + address));
  child.unref();
}

function checkExisting() {
  const probe = http.request(address, { method: 'HEAD', agent: false }, (res) => {
    res.resume();
    if (res.statusCode === 200 && res.headers['x-archive-app'] === appId) {
      console.log('档案馆已在运行，复用现有窗口。' + address);
      openBrowser();
    } else {
      console.error('本机端口 5329 正由其他程序使用。请释放端口后重试。');
      process.exitCode = 1;
    }
  });
  probe.setTimeout(4000, () => probe.destroy(new Error('timeout')));
  probe.on('error', () => {
    console.error('无法确认端口 5329 上的服务，请检查后重试。');
    process.exitCode = 1;
  });
  probe.end();
}

if (require.main === module) {
  const server = http.createServer(serve);
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE') return checkExisting();
    console.error('启动失败，错误代码 ' + err.code);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    console.log('聊天档案馆已启动　' + address);
    console.log('请保留此窗口。关闭窗口或按 Ctrl+C 停止服务。');
    openBrowser();
  });
}

module.exports = { serve };
