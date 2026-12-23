// A minimal static server for previewing. Listens on this computer only.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TYPES: { [ext: string]: string } = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ics': 'text/calendar; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

// "prefix" imitates a GitHub Pages project site, which lives in a sub-folder.
export function serve(folder: string, port: number, prefix = '/') {
  const root = resolve(folder);
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname);
    let file = normalize(join(root, path.slice(prefix.length)));
    const inside = path.startsWith(prefix) && (file === root || file.startsWith(root + sep) || file === root + sep);
    if (inside && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!inside || !existsSync(file)) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  return server.listen(port, '127.0.0.1');
}

if (import.meta.main) {
  const folder = process.argv[2] ?? 'docs';
  const port = Number(process.env.PORT ?? 4173);
  serve(folder, port);
  console.log(`Serving ${folder} at http://127.0.0.1:${port}/  (press Ctrl+C to stop)`);
}
