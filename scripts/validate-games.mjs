import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const rootDir = process.cwd();
const publicDir = path.join(rootDir, 'public');
const catalogPath = path.join(publicDir, 'games', 'catalog.json');

const REQUIRED_FIELDS = [
  'id',
  'slug',
  'title',
  'tagline',
  'description',
  'genres',
  'controls',
  'controlGuide',
  'renderEngine',
  'playerModes',
  'networkCapability',
  'aspectRatio',
  'entryUrl',
  'coverImage',
  'accentColor',
  'version',
  'sdkVersion',
];

function fail(message) {
  console.error(`❌ [validate:games] ${message}`);
  process.exit(1);
}

if (!fs.existsSync(catalogPath)) {
  fail(`Missing catalog file at ${catalogPath}`);
}

let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
} catch (err) {
  fail(`Invalid JSON in catalog.json: ${err.message}`);
}

if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.games) || catalog.games.length === 0) {
  fail('catalog.json must have schemaVersion: 1 and at least 1 game.');
}

const slugs = new Set();

for (const game of catalog.games) {
  for (const field of REQUIRED_FIELDS) {
    if (game[field] === undefined || game[field] === null || game[field] === '') {
      fail(`Game "${game.slug || game.id || 'unknown'}" is missing required field "${field}".`);
    }
  }

  if (slugs.has(game.slug)) {
    fail(`Duplicate game slug "${game.slug}".`);
  }
  slugs.add(game.slug);

  const entryFsPath = path.join(publicDir, game.entryUrl.replace(/^\.?\//, ''));
  if (!fs.existsSync(entryFsPath)) {
    fail(`Entry file not found for "${game.slug}": ${entryFsPath}`);
  }

  const coverFsPath = path.join(publicDir, game.coverImage.replace(/^\.?\//, ''));
  if (!fs.existsSync(coverFsPath)) {
    fail(`Cover image not found for "${game.slug}": ${coverFsPath}`);
  }

  const manifestFsPath = path.join(publicDir, 'games', game.slug, 'manifest.json');
  if (!fs.existsSync(manifestFsPath)) {
    fail(`manifest.json not found for "${game.slug}": ${manifestFsPath}`);
  }
}

console.log(`✅ [validate:games] Validated ${catalog.games.length} game cartridge(s) successfully.`);
