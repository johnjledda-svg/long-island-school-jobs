const { paths, sources, writeJson } = require('../src/store');

// Verified Long Island nonpublic schools and special-education school providers
// currently publishing vacancies through OLAS. Keep names identical to OLAS so
// the detail-page matcher can assign every posting to the correct organization.
const privateSchools = [
  ['brightway-living-learning', 'Brightway Living & Learning', 'Suffolk'],
  ['alternatives-for-children', 'Alternatives for Children', 'Suffolk'],
  ['gersh-autism-academy', 'Gersh Autism Academy', 'Nassau'],
  ['just-kids-early-childhood', 'Just Kids Early Childhood', 'Suffolk'],
  ['little-angels-center', 'Little Angels Center, Inc', 'Suffolk'],
  ['new-york-therapy-placement-services', 'New York Therapy Placement Services', 'Suffolk'],
  ['kramer-learning-center', 'Kramer Learning Center', 'Suffolk'],
  ['new-interdisciplinary-school', 'New Interdisciplinary School', 'Suffolk'],
  ['building-blocks-developmental-preschool', 'Building Blocks Dev. Preschool', 'Suffolk'],
  ['ahrc-suffolk-childrens-services', 'AHRC Suffolk- Children’s Services', 'Suffolk'],
  ['ascent-school', 'Ascent School', 'Suffolk'],
  ['riverhead-charter-school', 'Riverhead Charter Schools', 'Suffolk']
].map(([slug, name, county]) => ({
  id: `private-${slug}`,
  name,
  county,
  schoolType: 'Private',
  directoryUrl: 'https://olasjobs.org/jobs',
  careersUrl: 'https://olasjobs.org/jobs',
  platform: 'olas',
  adapter: 'olas',
  enabled: true,
  status: 'verified',
  verifiedAt: new Date().toISOString()
}));

function main() {
  const registry = new Map(sources().map(source => [source.id, source]));
  for (const school of privateSchools) registry.set(school.id, school);
  const bundled = require('../src/store').readJson(pathForSources(), []);
  for (const source of bundled) {
    if (!registry.has(source.id)) registry.set(source.id, source);
  }
  writeJson(paths.sources, [...registry.values()].sort((a, b) => a.county.localeCompare(b.county) || a.name.localeCompare(b.name)));
  console.log(`Registered ${privateSchools.length} verified nonpublic OLAS sources.`);
}

function pathForSources() {
  return require('node:path').join(__dirname, '..', 'data', 'sources.json');
}

if (require.main === module) main();
module.exports = { privateSchools };
