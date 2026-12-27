import './build.mjs';
import { createServer } from 'node:http';
import { statSync, createReadStream } from 'node:fs';

const port = Number(process.argv[2] || 4321);
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
};
createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = path.endsWith('/') ? path + 'index.html' : path;
  const mime = types[file.split('.').pop()];
  const info =
    /^\/(assets\/|lab\/[a-z0-9-]+\/)?[\w-]+\.\w+$/.test(file) && statSync('public' + file, { throwIfNoEntry: false });
  if (!info?.isFile() || !mime) return res.writeHead(404).end();
  const size = info.size;
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
  if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  res.writeHead(range ? 206 : 200, {
    'Accept-Ranges': 'bytes',
    'Content-Type': mime,
    'Content-Length': end - start + 1,
    'Cache-Control': 'no-cache',
    'X-Robots-Tag': 'noindex',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream('public' + file, { start, end });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
