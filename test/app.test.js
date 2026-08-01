const test = require('node:test');
const assert = require('node:assert/strict');
const { jsonLdJobs, linkJobs, categoryFor } = require('../src/crawl');
const { queryJobs } = require('../src/server');
const { parseCounty } = require('../scripts/sync-nysed');
const { parseOlasDetail } = require('../scripts/crawl-olas');
const source = { id:'x', name:'Test School', county:'Nassau', schoolType:'Public', careersUrl:'https://school.test/jobs' };

test('extracts and normalizes JSON-LD job postings', () => {
  const html = '<script type="application/ld+json">{"@type":"JobPosting","title":"Math Teacher","datePosted":"2026-07-01","url":"https://school.test/job/1"}</script>';
  const result = jsonLdJobs(html, source);
  assert.equal(result.length, 1); assert.equal(result[0].category, 'Teaching'); assert.equal(result[0].county, 'Nassau');
});

test('extracts likely job links and resolves relative URLs', () => {
  const result = linkJobs('<a href="/jobs/nurse">School Nurse position</a><a href="/about">About us</a>', source);
  assert.equal(result.length, 1); assert.equal(result[0].url, 'https://school.test/jobs/nurse');
});

test('categorizes common roles', () => assert.equal(categoryFor('Assistant Principal'), 'Administration'));
test('search API returns paginated records', () => {
  const result = queryJobs(new URLSearchParams('pageSize=1'));
  assert.ok(result.total >= 1); assert.equal(result.items.length, 1); assert.equal(result.pageSize, 1);
});

test('imports only district records from an NYSED county page', () => {
  const html = '<a href="profile.php?instid=8001">TEST UFSD</a><a href="profile.php?instid=8002">TEST CHARTER SCHOOL</a><a href="profile.php?instid=8003">TEST UNIVERSITY</a>';
  const result = parseCounty(html, 'Suffolk');
  assert.equal(result.length, 1); assert.equal(result[0].id, 'nysed-8001'); assert.equal(result[0].status, 'pending_verification');
});

test('normalizes a public OLAS detail page', () => {
  const html = '<meta property="og:title" content="Math Teacher opening in Bay Shore UFSD"><h2>Job Number: </h2><p>ABC1</p><h2>End Date: </h2><p>2026-08-20T00:00:00</p><h2>Description: </h2><p>Teach math.</p><h2>District Name: </h2><p>Bay Shore UFSD</p>';
  const result = parseOlasDetail(html, 'https://olasjobs.org/job-details/ABC1', [{ id:'bay', name:'Bay Shore UFSD', county:'Suffolk', schoolType:'Public' }]);
  assert.equal(result.title, 'Math Teacher'); assert.equal(result.sourceId, 'bay'); assert.equal(result.provider, 'OLAS');
});
