const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { jobs, sources, runs } = require('./store');

const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, '..', 'public');

const clean = value => String(value || '').toLowerCase().trim();
const text = job => clean([job.title, job.organization, job.description, job.location, job.category].join(' '));

function queryJobs(params) {
  let result = jobs().filter(job => !job.expiresAt || new Date(`${job.expiresAt}T23:59:59`) >= new Date());
  const q = clean(params.get('q'));
  if (q) result = result.filter(job => q.split(/\s+/).every(term => text(job).includes(term)));
  for (const key of ['county', 'schoolType', 'category', 'employmentType']) {
    const value = clean(params.get(key));
    if (value) result = result.filter(job => clean(job[key]) === value);
  }
  result.sort((a, b) => String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
  const pageSize = Math.min(100, Math.max(1, Number(params.get('pageSize')) || 20));
  const page = Math.max(1, Number(params.get('page')) || 1);
  return { items: result.slice((page - 1) * pageSize, page * pageSize), total: result.length, page, pageSize };
}

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "frame-ancestors 'self' https://sites.google.com https://*.googleusercontent.com https://*.gstatic.com" });
  res.end(JSON.stringify(body));
}

function serveFile(res, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.resolve(publicDir, relative);
  if (!file.startsWith(path.resolve(publicDir)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
  res.writeHead(200, { 'content-type': `${types[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'content-security-policy': "frame-ancestors 'self' https://sites.google.com https://*.googleusercontent.com https://*.gstatic.com", 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' });
  fs.createReadStream(file).pipe(res);
  return true;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/health') return json(res, 200, { ok: true });
  if (url.pathname === '/api/jobs') return json(res, 200, queryJobs(url.searchParams));
  if (url.pathname.startsWith('/api/jobs/')) {
    const job = jobs().find(item => item.id === decodeURIComponent(url.pathname.slice(10)));
    return json(res, job ? 200 : 404, job || { error: 'Job not found' });
  }
  if (url.pathname === '/api/sources') return json(res, 200, { items: sources(), runs: runs().slice(-20).reverse() });
  if (url.pathname === '/api/stats') {
    const allJobs = jobs(); const allSources = sources();
    return json(res, 200, {
      jobs: allJobs.length,
      liveJobs: allJobs.filter(j => !j.expiresAt || new Date(j.expiresAt) >= new Date()).length,
      sources: allSources.length,
      verifiedSources: allSources.filter(source => source.verifiedAt && source.careersUrl).length,
      indexedSources: new Set(allJobs.filter(j => !j.isDemo).map(j => j.sourceId)).size,
      demoMode: allJobs.length > 0 && allJobs.every(j => j.isDemo)
    });
  }
  if (serveFile(res, url.pathname)) return;
  json(res, 404, { error: 'Not found' });
});

if (require.main === module) server.listen(port, () => console.log(`Long Island School Jobs: http://localhost:${port}`));
module.exports = { server, queryJobs };
