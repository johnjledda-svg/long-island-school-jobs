const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const paths = {
  jobs: process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'jobs.json') : path.join(root, 'data', 'jobs.json'),
  seed: path.join(root, 'data', 'jobs.seed.json'),
  sources: process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'sources.json') : path.join(root, 'data', 'sources.json'),
  runs: process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'runs.json') : path.join(root, 'data', 'runs.json')
};

for (const file of [paths.jobs, paths.sources, paths.runs]) fs.mkdirSync(path.dirname(file), { recursive: true });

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
