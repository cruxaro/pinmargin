import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? '8088');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT must be an integer from 1024 to 65535.');
const authority = host + ':' + port;
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', csv: 'text/csv', json: 'application/json' };
const files = new Map();
async function add(path, file) {
  files.set(path, { payload: await readFile(new URL(file, import.meta.url)), mime: types[file.split('.').at(-1)] + '; charset=utf-8' });
}
for (const name of ['index.html', 'styles.css', 'app.js', 'input.js', 'checks.js', 'pads.js']) await add('/' + name, './public/' + name);
for (const name of ['catalog.json', 'board.csv']) await add('/examples/' + name, './examples/' + name);
files.set('/', files.get('/index.html'));
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
createServer((request, response) => {
  response.setHeader('Content-Security-Policy', policy);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('Cache-Control', 'no-store');
  if (request.headers.host !== authority) return response.writeHead(421).end();
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  const asset = files.get(request.url.split('?')[0]);
  if (!asset) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': asset.mime, 'Content-Length': asset.payload.length });
  response.end(request.method === 'GET' ? asset.payload : undefined);
}).listen(port, host, () => console.log('Pinmargin is available at http://' + authority));
