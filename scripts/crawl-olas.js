const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { jobs, sources, paths, writeJson } = require('../src/store');
const { categoryFor } = require('../src/crawl');

const queuePath = path.join(__dirname, '..', 'data', 'olas-queue.json');
const decode = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&ndash;/g, '–').replace(/\s+/g, ' ').trim();
const field = (html, label) => decode(html.match(new RegExp(`<h2[^>]*>${label}:?\\s*</h2>\\s*<p>([\\s\\S]*?)</p>`, 'i'))?.[1]);
const key = value => String(value || '').toLowerCase().replace(/school district|schools|union free|central|city|common|ufsd|csd|hs|district/g, '').replace(/[^a-z0-9]/g, '');

function parseOlasDetail(html, url, registry) {
  const jobNumber = field(html, 'Job Number');
  const district = field(html, 'District Name');
  const rawTitle = decode(html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)/i)?.[1]);
  const title = rawTitle.replace(/\s+opening in\s+.*$/i, '').trim();
  const source = registry.find(item => key(item.name) === key(district)) || registry.find(item => key(item.name).includes(key(district)) || key(district).includes(key(item.name)));
  if (!jobNumber || !title || !district || !source) return null;
  const endDate = field(html, 'End Date');
  return {
    id: crypto.createHash('sha256').update(`olas|${jobNumber}`).digest('hex').slice(0, 20),
    title, organization: district, sourceId: source.id, county: source.county, schoolType: source.schoolType,
    category: categoryFor(title), location: `${source.county} County, NY`, employmentType: 'Not listed', salary: 'Not listed',
    postedAt: new Date().toISOString().slice(0, 10), expiresAt: endDate ? endDate.slice(0, 10) : null,
    description: field(html, 'Description'), url, indexedAt: new Date().toISOString(), isDemo: false, provider: 'OLAS', providerJobId: jobNumber
  };
}

async function main() {
  const registry = sources();
  const ids = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
  const live = [];
  const unmatched = new Map();
  let cursor = 0;
  async function worker() {
    while (cursor < ids.length) {
      const id = ids[cursor++];
    const url = `https://olasjobs.org/job-details/${id}`;
    try {
      const response = await fetch(url, { headers: { 'user-agent': 'LongIslandSchoolJobs/0.1 (public vacancy index)' }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      const job = parseOlasDetail(html, url, registry);
      if (job && (!job.expiresAt || job.expiresAt >= new Date().toISOString().slice(0, 10))) live.push(job);
      else {
        const employer = field(html, 'District Name');
        if (employer) unmatched.set(employer, (unmatched.get(employer) || 0) + 1);
      }
    } catch (error) { console.error(`${id}: ${error.message}`); }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  const previous = jobs();
  const retained = previous.filter(job => !job.isDemo && job.provider !== 'OLAS');
  if (live.length === 0) {
    if (previous.some(job => !job.isDemo && !job.expiresAt || !job.isDemo && new Date(`${job.expiresAt}T23:59:59`) >= new Date())) {
      console.error('OLAS refresh returned zero jobs; retaining the existing live job store.');
      process.exitCode = 1;
      return;
    }
    const seed = require('../src/store').readJson(require('../src/store').paths.seed, []);
    const currentlyValidSeed = seed.filter(job => !job.expiresAt || new Date(`${job.expiresAt}T23:59:59`) >= new Date());
    if (currentlyValidSeed.length) {
      writeJson(paths.jobs, currentlyValidSeed);
      console.error(`OLAS refresh returned zero jobs; restored ${currentlyValidSeed.length} unexpired bundled listings.`);
      process.exitCode = 1;
      return;
    }
    console.error('OLAS refresh returned zero jobs and no unexpired bundled listings are available.');
    process.exitCode = 1;
    return;
  }
  writeJson(paths.jobs, [...retained, ...live]);
  const activeIds = new Set(live.map(job => job.sourceId));
  const now = new Date().toISOString();
  writeJson(paths.sources, registry.map(source => activeIds.has(source.id) ? { ...source, platform: 'olas', adapter: 'olas', careersUrl: 'https://olasjobs.org/jobs', enabled: true, status: 'verified', verifiedAt: now } : source));
  console.log(`Published ${live.length} live OLAS jobs from ${activeIds.size} matched districts.`);
  if (unmatched.size) console.log('Unmatched OLAS employers:', [...unmatched.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { parseOlasDetail };
