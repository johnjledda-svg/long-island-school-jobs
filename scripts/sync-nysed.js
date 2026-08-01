const { paths, sources, writeJson } = require('../src/store');

const counties = [
  { name: 'Nassau', code: '28' },
  { name: 'Suffolk', code: '58' }
];

const districtPattern = /\b(UFSD|CSD|CITY SCHOOL DISTRICT|CENTRAL HS DISTRICT|COMMON SCHOOL DISTRICT)\b/i;
const charterPattern = /\b(CHARTER SCHOOL|ACADEMY CS|CHILD DEVELOPMENT CTR-HAMPTONS CHARTER)\b/i;

function decode(value) {
  return value.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function titleCase(name) {
  return name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, before, letter) => before + letter.toUpperCase())
    .replace(/\bUfsd\b/g, 'UFSD').replace(/\bCsd\b/g, 'CSD').replace(/\bHs\b/g, 'HS');
}

function parseCounty(html, county) {
  const anchorPattern = /<a\b[^>]*href=["']([^"']*profile\.php\?instid=(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const records = [];
  for (const match of html.matchAll(anchorPattern)) {
    const name = decode(match[3]);
    if (!districtPattern.test(name) || charterPattern.test(name)) continue;
    records.push({
      id: `nysed-${match[2]}`,
      bedsId: match[2],
      name: titleCase(name),
      county,
      schoolType: 'Public',
      directoryUrl: `https://data.nysed.gov/profile.php?instid=${match[2]}`,
      careersUrl: '',
      platform: 'unknown',
      adapter: 'manual',
      enabled: false,
      status: 'pending_verification',
      verifiedAt: null
    });
  }
  return [...new Map(records.map(record => [record.id, record])).values()];
}

async function main() {
  const discovered = [];
  for (const county of counties) {
    const url = `https://data.nysed.gov/profile.php?county=${county.code}`;
    const response = await fetch(url, { headers: { 'user-agent': 'LongIslandSchoolJobs/0.1 (directory synchronization)' }, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`${county.name}: NYSED returned HTTP ${response.status}`);
    const records = parseCounty(await response.text(), county.name);
    if (records.length < 40) throw new Error(`${county.name}: expected at least 40 districts; found ${records.length}`);
    discovered.push(...records);
    console.log(`${county.name}: ${records.length} public districts`);
  }

  const existing = new Map(sources().filter(source => !source.id.startsWith('demo-')).map(source => [source.id, source]));
  for (const record of discovered) existing.set(record.id, { ...record, ...(existing.get(record.id) || {}), name: record.name, county: record.county, directoryUrl: record.directoryUrl });
  writeJson(paths.sources, [...existing.values()].sort((a, b) => a.county.localeCompare(b.county) || a.name.localeCompare(b.name)));
  console.log(`Registry now contains ${existing.size} organizations. Employment URLs remain disabled until verified.`);
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { parseCounty, titleCase };
