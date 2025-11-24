import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const port = process.env.PORT || 5173;
const host = '127.0.0.1';

const mime = {
	'.html': 'text/html',
	'.js': 'application/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.woff2': 'font/woff2',
};

function serveFile(res, filePath) {
	try {
		const stat = fs.statSync(filePath);
		if (stat.isDirectory()) {
			return serveFile(res, path.join(filePath, 'index.html'));
		}
		const ext = path.extname(filePath);
		const type = mime[ext] || 'application/octet-stream';
		res.writeHead(200, { 'Content-Type': type });
		fs.createReadStream(filePath).pipe(res);
	} catch (err) {
		res.writeHead(err.code === 'ENOENT' ? 404 : 500);
		res.end(err.code === 'ENOENT' ? 'Not found' : 'Server error');
	}
}

const server = http.createServer((req, res) => {
	const urlPath = decodeURI(req.url.split('?')[0]);
	const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
	const filePath = path.join(root, safePath || '');
	serveFile(res, filePath);
});

server.listen(port, host, () => {
	console.log(`Dev server running at http://${host}:${port}/web/`);
});
