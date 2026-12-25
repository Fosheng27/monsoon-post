// Plays the game on this computer: serves game/ at a local address and opens it in your browser.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./game/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const quiet = process.argv.includes('--no-open');
let port = Number(process.env.PORT) || 8080;

const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside the game folder');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});

server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE' || port > 8099) throw error;
  server.listen(++port, '127.0.0.1');
});

server.on('listening', () => {
  const address = `http://localhost:${port}/`;
  console.log(`Monsoon Post is running at ${address}\nKeep this window open while you play. Close it to stop.`);
  if (quiet) return;
  const [command, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', address]] : process.platform === 'darwin' ? ['open', [address]] : ['xdg-open', [address]];
  spawn(command, args, { stdio: 'ignore' }).on('error', () => console.log('Open the address above in your browser.'));
});

server.listen(port, '127.0.0.1');
