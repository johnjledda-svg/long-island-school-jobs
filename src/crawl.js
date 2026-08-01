const crypto = require('node:crypto');
const { jobs, sources, runs, paths, writeJson } = require('./store');

const decode = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const idFor = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 20);
const categoryFor = title => {
  const value = title.toLowerCase();
  if (/teacher|instructor|faculty|professor/.test(value)) return 'Teaching';
  if (/counsel|psycholog|social worker|therap/.test(value)) return 'Student Support';
  if (/nurse|health/.test(value)) return 'Health Services';
  if (/coach|athletic/.test(value)) return 'Athletics';
  if (/bus|driver|custod|maint|food|cafeteria/.test(value)) return 'Operations';
  if (/principal|director|superintendent|administrator/.test(value)) return 'Administration';
  return 'Other';
};

function jsonLdJobs(html, source) {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const records = [];
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1]);
      const queue = Array.isArray(parsed) ? parsed : parsed['@graph'] || [parsed];
      for (const item of queue) if (item['@type'] === 'JobPosting') records.push(normalize(item, source));
    } catch { /* malformed third-party markup */ }
  }
  return records;
}

function linkJobs(html, source) {
  return [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(match => ({ href: match[1], title: decode(match[2]) }))
    .filter(item => item.title.length >= 5 && /job|career|position|vacan|teacher|nurse|coach|substitute|employment/i.test(`${item.title} ${item.href}`))
    .slice(0, 200)
    .map(item => normalize({ title: item.title, url: new URL(item.href, source.careersUrl).href }, source));
}

function normalize(raw, source) {
  const title = decode(raw.title || raw.name || 'Untitled position');
  const url = raw.url || source.careersUrl;
  const location = raw.jobLocation?.address?.addressLocality || raw.jobLocation?.address?.addressRegion || `${source.county} County, NY`;
  return {
    id: idFor(`${source.id}|${url}|${title}`), title, organization: source.name, sourceId: source.id,
    county: source.county, schoolType: source.schoolType, category: categoryFor(title), location,
    employmentType: Array.isArray(raw.employmentType) ? raw.employmentType.join(', ') : raw.employmentType || 'Not listed',
    salary: raw.baseSalary?.value?.value ? String(raw.baseSalary.value.value) : 'Not listed',
    postedAt: raw.datePosted || null, expiresAt: raw.validThrough || null,
    description: decode(raw.description || ''), url, indexedAt: new Date().toISOString(), isDemo: false
  };
}

async function crawlSource(source) {
  const response = await fetch(source.careersUrl, { headers: { 'user-agent': 'LongIslandSchoolJobs/0.1 (+contact@example.com)' }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  return source.adapter === 'jsonld' ? jsonLdJobs(html, source) : linkJobs(html, source);
}

async function main() {
  const existing = jobs().filter(job => !job.isDemo); const found = []; const history = runs();
  for (const source of sources().filter(item => item.enabled && item.careersUrl && item.adapter !== 'manual')) {
    const run = { sourceId: source.id, startedAt: new Date().toISOString() };
    try { const items = await crawlSource(source); found.push(...items); Object.assign(run, { status: 'success', count: items.length }); }
    catch (error) { Object.assign(run, { status: 'error', error: error.message, count: 0 }); }
    run.finishedAt = new Date().toISOString(); history.push(run);
  }
  const merged = new Map(existing.map(job => [job.id, job]));
  for (const job of found) merged.set(job.id, job);
  writeJson(paths.jobs, [...merged.values()]); writeJson(paths.runs, history.slice(-500));
  console.log(`Indexed ${found.length} postings from ${history.slice(-sources().filter(s => s.enabled).length).length} enabled sources.`);
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { jsonLdJobs, linkJobs, normalize, categoryFor };
