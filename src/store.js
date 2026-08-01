const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const paths = {
  jobs: path.join(root, 'data', 'jobs.json'),
  seed: path.join(root, 'data', 'jobs.seed.json'),
  sources: path.join(root, 'data', 'sources.json'),
  runs: path.join(root, 'data', 'runs.json')
};

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, value) {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2));
  fs.renameSync(temporary, file);
}

function jobs() { return readJson(paths.jobs, readJson(paths.seed, [])); }
function sources() { return readJson(paths.sources, []); }
function runs() { return readJson(paths.runs, []); }

module.exports = { paths, readJson, writeJson, jobs, sources, runs };
