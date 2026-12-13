// A tiny, dependency-free static file server for testing the playground
// locally. The playground must be served over http:// (not opened as a
// file://) because it uses ES-module Web Workers and fetch().
//
// Run it with:  npm run serve
// Then open:    http://localhost:8000/web/
//
// This is a development tool, so it may use Node APIs (unlike src/).

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const PORT = 8000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.qalam': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/web/';
  if (urlPath.endsWith('/')) urlPath += 'index.html'; // serve a folder's index

  const filePath = normalize(join(ROOT, urlPath));
  // Never serve anything outside the project folder.
  if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Mana hai (403)');
    return;
  }

  try {
    const data = await readFile(filePath);
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nahi mila (404): ' + urlPath);
  }
});

server.listen(PORT, () => {
  console.log('Qalam playground chal raha hai.');
  console.log(`Browser mein kholein:  http://localhost:${PORT}/web/`);
  console.log('Rokne ke liye: Ctrl+C');
});
