import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import path from 'node:path';
import { build, root } from './build.mjs';

const port = Number(process.env.PORT || 5174);
const directory = path.join(root, 'dist');
const preview = process.argv.includes('--dist');
if (!preview) await build();
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.xml': 'application/xml; charset=utf-8' };
const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
  try {
    const url = new URL(request.url, 'http://localhost');
    let file = path.resolve(directory, '.' + decodeURIComponent(url.pathname));
    if (file !== directory && !file.startsWith(directory + path.sep)) { response.writeHead(403); response.end(); return; }
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) { response.writeHead(301, { Location: url.pathname + '/' + url.search }); response.end(); return; }
      file = path.join(file, 'index.html');
    }
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch { response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); response.end('Not found'); }
});
server.on('error', error => { console.error(error.message); watcher?.close(); process.exit(1); });
server.listen(port, '127.0.0.1', () => console.log(`Teyra landing: http://localhost:${port}`));

let watcher;
if (!preview) {
  let timer;
  let rebuilding = false;
  watcher = watch(path.join(root, 'src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (rebuilding) return;
      rebuilding = true;
      try { await build(); } catch (error) { console.error(error.message); }
      finally { rebuilding = false; }
    }, 150);
  });
}
function stop() { watcher?.close(); server.close(() => process.exit(0)); }
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
