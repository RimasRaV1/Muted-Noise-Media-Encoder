import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--') && i + 1 < argv.length) {
      out[arg.slice(2)] = argv[++i];
    }
  }
  return out;
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function extractChangelogEntry(changelogText, displayVersion, semverVersion) {
  const escapedCandidates = [displayVersion, semverVersion, `v${semverVersion}`]
    .filter(Boolean)
    .map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  const sectionRe = /^##\s+(?:\[([^\]]+)\]|([^\s—–]+))(?:\s*[—–-]\s*([0-9]{4}-[0-9]{2}-[0-9]{2}))?[^\n]*$/gm;
  const matches = [];
  let m;
  while ((m = sectionRe.exec(changelogText)) !== null) {
    matches.push({
      headingVersion: (m[1] || m[2] || '').trim(),
      date: m[3]?.trim() || null,
      start: m.index,
      bodyStart: m.index + m[0].length,
    });
  }

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const matched = escapedCandidates.some((cand) =>
      new RegExp(`^${cand}$`, 'i').test(cur.headingVersion)
    );
    if (!matched) continue;

    const end = i + 1 < matches.length ? matches[i + 1].start : changelogText.length;
    const rawSection = changelogText.slice(cur.bodyStart, end).replace(/\n---\s*$/, '').trim();

    const enMatch = rawSection.match(/###\s+EN\s*\n([\s\S]*?)(?=\n###\s+LT\b|$)/i);
    const ltMatch = rawSection.match(/###\s+LT\s*\n([\s\S]*?)(?=\n###\s+EN\b|$)/i);

    const en = (enMatch ? enMatch[1] : rawSection).trim();
    const lt = (ltMatch ? ltMatch[1] : en).trim();
    return { found: true, date: cur.date, en, lt };
  }

  return { found: false, date: null, en: '', lt: '' };
}

function buildGitCommitFallbackNotes(currentTag) {
  try {
    const tagsRaw = execFileSync('git', ['tag', '--sort=-creatordate'], {
      encoding: 'utf8',
    });
    const tags = tagsRaw
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);
    const prevTag = tags.find((t) => t !== currentTag);
    const range = prevTag ? `${prevTag}..HEAD` : 'HEAD~20..HEAD';
    const log = execFileSync('git', ['log', range, '--pretty=format:- %s (%h)', '--no-merges'], {
      encoding: 'utf8',
    }).trim();
    if (log) {
      return {
        en: log,
        lt: log,
      };
    }
  } catch {
    // ignore git fallback errors
  }
  return {
    en: '- Maintenance release with stability and quality improvements.',
    lt: '- Stabilumo ir kokybės patobulinimų leidimas.',
  };
}

function detectPlatformKey(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('-setup.exe')) return 'windows-setup';
  if (lower.endsWith('-windows-portable.zip')) return 'windows-portable';
  if (lower.endsWith('-macos-applesilicon.dmg')) return 'macos-arm64';
  if (lower.endsWith('-macos-intel.dmg')) return 'macos-x64';
  if (lower.endsWith('-linux-x64.deb')) return 'linux-deb';
  if (lower.endsWith('-linux-x64-portable.tar.gz')) return 'linux-portable';
  return null;
}

const args = parseArgs(process.argv.slice(2));
const assetsDir = path.resolve(args['assets-dir'] || 'release-assets');
const repo = args.repo || 'RimasRaV1/Muted-Noise-Media-Encoder';
const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
const semverVersion = String(pkg.version || '2026.12.3');
const displayVersion = String(args.tag || pkg.displayVersion || `v${semverVersion}`);
const tagName = String(args.tag || displayVersion);

const changelogPath = path.resolve('CHANGELOG.md');
const changelogText = fs.existsSync(changelogPath) ? fs.readFileSync(changelogPath, 'utf8') : '';
const extracted = extractChangelogEntry(changelogText, displayVersion, semverVersion);
const notes = extracted.found
  ? { en: extracted.en, lt: extracted.lt }
  : buildGitCommitFallbackNotes(tagName);
const releaseDate = extracted.date || new Date().toISOString().slice(0, 10);

const platforms = {};
const checksumLines = [];

if (fs.existsSync(assetsDir)) {
  const files = fs
    .readdirSync(assetsDir)
    .filter((f) => fs.statSync(path.join(assetsDir, f)).isFile())
    .sort();

  for (const fileName of files) {
    const platformKey = detectPlatformKey(fileName);
    if (!platformKey) continue;
    const fullPath = path.join(assetsDir, fileName);
    const stat = fs.statSync(fullPath);
    const sha256 = sha256File(fullPath);
    const downloadUrl = `https://github.com/${repo}/releases/download/${encodeURIComponent(tagName)}/${encodeURIComponent(fileName)}`;

    platforms[platformKey] = {
      fileName,
      url: downloadUrl,
      size: stat.size,
      sha256,
    };
    checksumLines.push(`${sha256}  ${fileName}`);
  }
}

const manifest = {
  schemaVersion: 1,
  version: semverVersion,
  displayVersion,
  tagName,
  releaseDate,
  releaseUrl: `https://github.com/${repo}/releases/tag/${encodeURIComponent(tagName)}`,
  notes: {
    en: notes.en,
    lt: notes.lt,
  },
  platforms,
};

const outManifest = path.resolve(args['out-manifest'] || path.join(assetsDir, 'latest.json'));
const outChecksums = path.resolve(args['out-checksums'] || path.join(assetsDir, 'SHA256SUMS.txt'));
const outNotes = path.resolve(args['out-notes'] || 'release-notes.md');

fs.mkdirSync(path.dirname(outManifest), { recursive: true });
fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
fs.writeFileSync(outChecksums, checksumLines.join('\n') + (checksumLines.length ? '\n' : ''), 'utf8');

const releaseBody = [
  `## What's New (${displayVersion})`,
  '',
  notes.en,
  '',
  '---',
  '',
  `## Kas pasikeitė (${displayVersion})`,
  '',
  notes.lt,
  '',
  '---',
  '',
  '### Integrity Verification (`SHA256SUMS.txt`)',
  'All desktop packages are verified automatically via `latest.json` SHA-256 checksums inside the built-in updater.',
].join('\n');

fs.writeFileSync(outNotes, releaseBody + '\n', 'utf8');
console.log(`Generated ${outManifest} (${Object.keys(platforms).length} platforms), ${outChecksums}, and ${outNotes}`);
