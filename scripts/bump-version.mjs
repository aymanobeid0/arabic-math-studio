import fs from 'node:fs';
import path from 'node:path';

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: node scripts/bump-version.mjs <patch|minor|major|X.Y.Z>');
  process.exit(1);
}

const rootDir = process.cwd();
const pkgPath = path.join(rootDir, 'package.json');
const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json');
const cargoPath = path.join(rootDir, 'src-tauri', 'Cargo.toml');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const current = pkg.version;

function computeNextVersion(curr, input) {
  if (/^\d+\.\d+\.\d+$/.test(input)) {
    return input;
  }
  const parts = curr.split('.').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid current version: ${curr}`);
  }
  if (input === 'patch') return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  if (input === 'minor') return `${parts[0]}.${parts[1] + 1}.0`;
  if (input === 'major') return `${parts[0] + 1}.0.0`;
  throw new Error(`Invalid bump argument "${input}". Use patch, minor, major, or X.Y.Z.`);
}

const nextVersion = computeNextVersion(current, arg);

// 1. Update package.json
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

// 2. Update src-tauri/tauri.conf.json
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
tauriConf.version = nextVersion;
fs.writeFileSync(tauriConfPath, `${JSON.stringify(tauriConf, null, 2)}\n`, 'utf8');

// 3. Update ONLY the [package] version in src-tauri/Cargo.toml
const cargoRaw = fs.readFileSync(cargoPath, 'utf8');
const cargoUpdated = cargoRaw.replace(
  /(\[package\][\s\S]*?\r?\nversion\s*=\s*)"[^"]+"/,
  `$1"${nextVersion}"`,
);
if (cargoUpdated === cargoRaw && current !== nextVersion) {
  throw new Error('Could not update [package] version in src-tauri/Cargo.toml');
}
fs.writeFileSync(cargoPath, cargoUpdated, 'utf8');

console.log(`Updated version: ${current} -> ${nextVersion}`);
console.log('Files updated: package.json, src-tauri/tauri.conf.json, src-tauri/Cargo.toml');
console.log('\nNext steps to publish release & trigger auto-update:');
console.log(`  git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml`);
console.log(`  git commit -m "chore(release): v${nextVersion}"`);
console.log(`  git tag v${nextVersion}`);
console.log(`  git push origin main v${nextVersion}`);
