/* 本地预览用静态服务器（Bun）
   用法：bun serve.js [端口]
   然后浏览器打开 http://localhost:8787/
   服务只在 127.0.0.1 上监听；PWA 的 service worker 需要 http(s)，localhost 可以 */
const root = import.meta.dir;
const port = Number(process.argv[2] || process.env.PORT || 8787);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

let server;
try {
  server = Bun.serve({
    port,
    hostname: '127.0.0.1',
    async fetch(req) {
      try {
        const url = new URL(req.url);
        let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if (!rel || rel.endsWith('/')) rel += 'index.html';
        if (rel.split('/').includes('..')) return new Response('Forbidden', { status: 403 });
        const full = root + '/' + rel;
        const file = Bun.file(full);
        if (!(await file.exists())) return new Response('Not Found', { status: 404 });
        const dot = rel.lastIndexOf('.');
        const type = dot >= 0 ? (TYPES[rel.slice(dot).toLowerCase()] || 'application/octet-stream') : 'application/octet-stream';
        const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
        return req.method === 'HEAD' ? new Response(null, { headers }) : new Response(file, { headers });
      } catch (e) {
        return new Response('Bad Request', { status: 400 });
      }
    }
  });
} catch (e) {
  console.error('启动失败：端口 ' + port + ' 可能已被占用。可以换一个端口：bun serve.js 8788');
  console.error(String(e && e.message || e));
  process.exit(1);
}

const url = 'http://localhost:' + server.port + '/';
console.log('2027 日志本 · 本地预览：' + url);
console.log('按 Ctrl+C 结束。PWA 安装：用 Chrome / Edge 打开上面的地址，点地址栏右侧的安装图标。');
if (process.env.OPEN === '1') {
  try { Bun.spawn(['open', url]); } catch (e) {}
}
