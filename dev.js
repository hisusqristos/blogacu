// dev.js
import { spawn } from 'child_process';
import http from 'http';
import path from 'path';
import fs from 'fs';
import chokidar from 'chokidar';
const root = process.cwd();
const DIST = path.join(root, 'dist');

// initial build
await runBuild();

// watch posts, templates, static
const watcher = chokidar.watch(['posts','templates','static'], { ignoreInitial: true });
watcher.on('all', async (ev, p) => {
  console.log('change', ev, p, '-> rebuilding...');
  await runBuild();
});

// static file server
const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0];
  if (url === '/') url = '/index.html';
  const file = path.join(DIST, url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200); res.end(data);
  });
});
server.listen(3000, () => console.log('Serving at http://localhost:3000'));

async function runBuild() {
  await new Promise((ok, rej) => {
    const p = spawn('node', ['build.js'], { stdio: 'inherit' });
    p.on('exit', code => code === 0 ? ok() : rej(code));
  });
}

