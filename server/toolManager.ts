import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ToolId, ToolInfo } from '../src/types/encoder.ts';

const resolvedWorkspaceRoot = (() => {
  if (process.env.APP_WORKSPACE_DIR && process.env.APP_WORKSPACE_DIR.trim()) {
    return path.resolve(process.env.APP_WORKSPACE_DIR.trim());
  }
  try {
    if (typeof import.meta?.url === 'string' && import.meta.url.startsWith('file:')) {
      return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    }
  } catch {
    // Bundled CJS fallback
  }
  return process.cwd();
})();

export const WORKSPACE_ROOT = resolvedWorkspaceRoot;
export const TOOLS_DIR = path.resolve(WORKSPACE_ROOT, 'tools');
export const TEMP_DIR = path.resolve(WORKSPACE_ROOT, 'temp');
export const LOGS_DIR = path.resolve(WORKSPACE_ROOT, 'logs');
export const UPDATES_DIR = path.resolve(WORKSPACE_ROOT, 'updates');
export const LOG_FILE = path.resolve(LOGS_DIR, 'muted_noise_log.txt');
export const SESSION_FILE = path.resolve(WORKSPACE_ROOT, 'session.json');
const VERIFIED_TOOLS_STAMP_FILE = path.resolve(TOOLS_DIR, '.verified-tools.json');

export const IS_WIN = process.platform === 'win32';
export const IS_MAC = process.platform === 'darwin';
export const IS_LINUX = process.platform === 'linux';
export const IS_ARM64 = process.arch === 'arm64';

const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'codeload.github.com',
  'www.gyan.dev',
  'mkvtoolnix.download',
  'evermeet.cx',
]);

interface PinnedToolRelease {
  pinnedVersion: string;
  pinnedTag: string;
  versionMatchToken: string;
  candidates: () => DownloadAssetCandidate[];
}

interface ToolSpec {
  id: ToolId;
  name: string;
  role: string;
  sourceLabel: string;
  exeWin: string;
  exePosix: string;
  versionArgs: string[];
  pinned: PinnedToolRelease;
  customInstaller?: 'mkvtoolnix';
}

const FFMPEG_PINNED_RELEASE: PinnedToolRelease = {
  pinnedVersion: '8.1 (Stable)',
  pinnedTag: 'ffmpeg-n8.1-stable',
  versionMatchToken: '8.1',
  candidates: () => {
    if (IS_MAC) {
      return [
        {
          name: 'ffmpeg-8.1.zip',
          url: 'https://evermeet.cx/ffmpeg/ffmpeg-8.1.zip',
          tag: '8.1',
        },
        {
          name: 'ffmpeg-macos.zip',
          url: 'https://evermeet.cx/ffmpeg/getrelease/zip',
          tag: 'stable',
        },
      ];
    }
    if (IS_WIN) {
      const primary = IS_ARM64
        ? 'ffmpeg-n8.1-latest-winarm64-gpl-8.1.zip'
        : 'ffmpeg-n8.1-latest-win64-gpl-8.1.zip';
      const fallback = 'ffmpeg-n8.1-latest-win64-gpl-8.1.zip';
      const names = primary === fallback ? [primary] : [primary, fallback];
      return names.map((name) => ({
        name,
        url: `https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/${name}`,
        tag: 'n8.1',
      }));
    }
    const linuxName = IS_ARM64
      ? 'ffmpeg-n8.1-latest-linuxarm64-gpl-8.1.tar.xz'
      : 'ffmpeg-n8.1-latest-linux64-gpl-8.1.tar.xz';
    return [
      {
        name: linuxName,
        url: `https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/${linuxName}`,
        tag: 'n8.1',
      },
    ];
  },
};

const FFPROBE_PINNED_RELEASE: PinnedToolRelease = {
  ...FFMPEG_PINNED_RELEASE,
  candidates: () => {
    if (IS_MAC) {
      return [
        {
          name: 'ffprobe-8.1.zip',
          url: 'https://evermeet.cx/ffmpeg/ffprobe-8.1.zip',
          tag: '8.1',
        },
        {
          name: 'ffprobe-macos.zip',
          url: 'https://evermeet.cx/ffmpeg/getrelease/ffprobe/zip',
          tag: 'stable',
        },
      ];
    }
    return FFMPEG_PINNED_RELEASE.candidates();
  },
};

const SVT_AV1_TRITIUM_TAG = 'pgo-build-2026-12-13-2276c4d';
const SVT_AV1_TRITIUM_PINNED: PinnedToolRelease = {
  pinnedVersion: '2026-12-13 (2276c4d)',
  pinnedTag: SVT_AV1_TRITIUM_TAG,
  versionMatchToken: '2276c4d',
  candidates: () => {
    const base = `https://github.com/Uranite/svt-av1-tritium/releases/download/${SVT_AV1_TRITIUM_TAG}`;
    if (IS_WIN) {
      const assets = IS_ARM64
        ? [
            {
              name: 'Windows_arm64_ffms2_armv8.7-a+crypto+sm4+sha3+fp16+sve+sve2+oryon-1.tar.xz',
              encoded: 'Windows_arm64_ffms2_armv8.7-a%2Bcrypto%2Bsm4%2Bsha3%2Bfp16%2Bsve%2Bsve2%2Boryon-1.tar.xz',
            },
            {
              name: 'Windows_x86-64_ffms2_x86-64-v3+znver2.tar.xz',
              encoded: 'Windows_x86-64_ffms2_x86-64-v3%2Bznver2.tar.xz',
            },
          ]
        : [
            {
              name: 'Windows_x86-64_ffms2_x86-64-v3+znver2.tar.xz',
              encoded: 'Windows_x86-64_ffms2_x86-64-v3%2Bznver2.tar.xz',
            },
            {
              name: 'Windows_x86-64_ffms2_znver2.tar.xz',
              encoded: 'Windows_x86-64_ffms2_znver2.tar.xz',
            },
          ];
      return assets.map((a) => ({
        name: a.name,
        url: `${base}/${a.encoded}`,
        tag: SVT_AV1_TRITIUM_TAG,
      }));
    }
    if (IS_MAC) {
      if (IS_ARM64) {
        return [
          {
            name: 'macOS_arm64_armv8.5-a+simd+crypto+apple-m3.tar.xz',
            url: `${base}/macOS_arm64_armv8.5-a%2Bsimd%2Bcrypto%2Bapple-m3.tar.xz`,
            tag: SVT_AV1_TRITIUM_TAG,
          },
        ];
      }
      return [];
    }
    if (IS_ARM64) {
      return [];
    }
    // Linux x86-64: standalone builds first (zero libffms2.so shared library dependency)
    return [
      {
        name: 'Linux_x86-64_x86-64-v3+znver2.tar.xz',
        url: `${base}/Linux_x86-64_x86-64-v3%2Bznver2.tar.xz`,
        tag: SVT_AV1_TRITIUM_TAG,
      },
      {
        name: 'Linux_x86-64_znver2.tar.xz',
        url: `${base}/Linux_x86-64_znver2.tar.xz`,
        tag: SVT_AV1_TRITIUM_TAG,
      },
    ];
  },
};

const MKVTOOLNIX_PINNED_VERSION = '103.0';
const DOVI_TOOL_PINNED_VERSION = '2.3.4';
const HDR10PLUS_TOOL_PINNED_VERSION = '1.7.2';

export const TOOL_SPECS: ToolSpec[] = [
  {
    id: 'ffmpeg',
    name: 'FFmpeg',
    role: 'Video/Audio decoding, filters, tone mapping, muxing',
    sourceLabel: 'BtbN FFmpeg 8.1 Stable (Verified)',
    exeWin: 'ffmpeg.exe',
    exePosix: 'ffmpeg',
    versionArgs: ['-version'],
    pinned: FFMPEG_PINNED_RELEASE,
  },
  {
    id: 'ffprobe',
    name: 'FFprobe',
    role: 'Stream, HDR, audio channels, subtitle & chapter analysis',
    sourceLabel: 'BtbN FFmpeg 8.1 Stable (Verified)',
    exeWin: 'ffprobe.exe',
    exePosix: 'ffprobe',
    versionArgs: ['-version'],
    pinned: FFPROBE_PINNED_RELEASE,
  },
  {
    id: 'SvtAv1EncApp',
    name: 'SVT-AV1-Tritium',
    role: 'Primary psychovisual AV1 encoder (Uranite/svt-av1-tritium)',
    sourceLabel: `Uranite/svt-av1-tritium · ${SVT_AV1_TRITIUM_TAG}`,
    exeWin: 'SvtAv1EncApp.exe',
    exePosix: 'SvtAv1EncApp',
    versionArgs: ['--version'],
    pinned: SVT_AV1_TRITIUM_PINNED,
  },
  {
    id: 'mkvmerge',
    name: 'MKVToolNix (mkvmerge)',
    role: 'Matroska muxing for multi-track Opus, PGS/SRT/ASS & Chapters',
    sourceLabel: `mkvtoolnix.download · v${MKVTOOLNIX_PINNED_VERSION}`,
    exeWin: 'mkvmerge.exe',
    exePosix: 'mkvmerge',
    versionArgs: ['--version'],
    customInstaller: 'mkvtoolnix',
    pinned: {
      pinnedVersion: MKVTOOLNIX_PINNED_VERSION,
      pinnedTag: MKVTOOLNIX_PINNED_VERSION,
      versionMatchToken: MKVTOOLNIX_PINNED_VERSION,
      candidates: () =>
        IS_WIN
          ? [
              {
                name: `mkvtoolnix-64-bit-${MKVTOOLNIX_PINNED_VERSION}.zip`,
                url: `https://mkvtoolnix.download/windows/releases/${MKVTOOLNIX_PINNED_VERSION}/mkvtoolnix-64-bit-${MKVTOOLNIX_PINNED_VERSION}.zip`,
                tag: MKVTOOLNIX_PINNED_VERSION,
              },
            ]
          : [],
    },
  },
  {
    id: 'dovi_tool',
    name: 'dovi_tool',
    role: 'Dolby Vision RPU extraction & injection',
    sourceLabel: `quietvoid/dovi_tool · v${DOVI_TOOL_PINNED_VERSION}`,
    exeWin: 'dovi_tool.exe',
    exePosix: 'dovi_tool',
    versionArgs: ['--version'],
    pinned: {
      pinnedVersion: DOVI_TOOL_PINNED_VERSION,
      pinnedTag: DOVI_TOOL_PINNED_VERSION,
      versionMatchToken: DOVI_TOOL_PINNED_VERSION,
      candidates: () => {
        const base = `https://github.com/quietvoid/dovi_tool/releases/download/${DOVI_TOOL_PINNED_VERSION}`;
        if (IS_WIN) {
          const name = IS_ARM64
            ? `dovi_tool-${DOVI_TOOL_PINNED_VERSION}-aarch64-pc-windows-msvc.zip`
            : `dovi_tool-${DOVI_TOOL_PINNED_VERSION}-x86_64-pc-windows-msvc.zip`;
          return [{ name, url: `${base}/${name}`, tag: DOVI_TOOL_PINNED_VERSION }];
        }
        if (IS_MAC) {
          const name = `dovi_tool-${DOVI_TOOL_PINNED_VERSION}-universal-macOS.zip`;
          return [{ name, url: `${base}/${name}`, tag: DOVI_TOOL_PINNED_VERSION }];
        }
        const name = IS_ARM64
          ? `dovi_tool-${DOVI_TOOL_PINNED_VERSION}-aarch64-unknown-linux-musl.tar.gz`
          : `dovi_tool-${DOVI_TOOL_PINNED_VERSION}-x86_64-unknown-linux-musl.tar.gz`;
        return [{ name, url: `${base}/${name}`, tag: DOVI_TOOL_PINNED_VERSION }];
      },
    },
  },
  {
    id: 'hdr10plus_tool',
    name: 'hdr10plus_tool',
    role: 'HDR10+ dynamic metadata JSON extraction',
    sourceLabel: `quietvoid/hdr10plus_tool · v${HDR10PLUS_TOOL_PINNED_VERSION}`,
    exeWin: 'hdr10plus_tool.exe',
    exePosix: 'hdr10plus_tool',
    versionArgs: ['--version'],
    pinned: {
      pinnedVersion: HDR10PLUS_TOOL_PINNED_VERSION,
      pinnedTag: HDR10PLUS_TOOL_PINNED_VERSION,
      versionMatchToken: HDR10PLUS_TOOL_PINNED_VERSION,
      candidates: () => {
        const base = `https://github.com/quietvoid/hdr10plus_tool/releases/download/${HDR10PLUS_TOOL_PINNED_VERSION}`;
        if (IS_WIN) {
          const name = IS_ARM64
            ? `hdr10plus_tool-${HDR10PLUS_TOOL_PINNED_VERSION}-aarch64-pc-windows-msvc.zip`
            : `hdr10plus_tool-${HDR10PLUS_TOOL_PINNED_VERSION}-x86_64-pc-windows-msvc.zip`;
          return [{ name, url: `${base}/${name}`, tag: HDR10PLUS_TOOL_PINNED_VERSION }];
        }
        if (IS_MAC) {
          const name = `hdr10plus_tool-${HDR10PLUS_TOOL_PINNED_VERSION}-universal-macOS.zip`;
          return [{ name, url: `${base}/${name}`, tag: HDR10PLUS_TOOL_PINNED_VERSION }];
        }
        const name = IS_ARM64
          ? `hdr10plus_tool-${HDR10PLUS_TOOL_PINNED_VERSION}-aarch64-unknown-linux-musl.tar.gz`
          : `hdr10plus_tool-${HDR10PLUS_TOOL_PINNED_VERSION}-x86_64-unknown-linux-musl.tar.gz`;
        return [{ name, url: `${base}/${name}`, tag: HDR10PLUS_TOOL_PINNED_VERSION }];
      },
    },
  },
];

function readVerifiedToolsStamp(): Partial<Record<ToolId, string>> {
  try {
    if (!fs.existsSync(VERIFIED_TOOLS_STAMP_FILE)) return {};
    const raw = JSON.parse(fs.readFileSync(VERIFIED_TOOLS_STAMP_FILE, 'utf8'));
    return raw && typeof raw === 'object' ? (raw as Partial<Record<ToolId, string>>) : {};
  } catch {
    return {};
  }
}

function recordVerifiedToolStamp(toolId: ToolId, pinnedTag: string): void {
  try {
    ensurePortableDirs();
    const cur = readVerifiedToolsStamp();
    cur[toolId] = pinnedTag;
    if (toolId === 'ffmpeg') cur.ffprobe = pinnedTag;
    if (toolId === 'ffprobe') cur.ffmpeg = pinnedTag;
    fs.writeFileSync(VERIFIED_TOOLS_STAMP_FILE, JSON.stringify(cur, null, 2), 'utf8');
  } catch {
    // ignore stamp write issues
  }
}

export function ensurePortableDirs(): void {
  fs.mkdirSync(TOOLS_DIR, { recursive: true });
  fs.mkdirSync(TEMP_DIR, { recursive: true });
  fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.mkdirSync(UPDATES_DIR, { recursive: true });
}

export function isPathInsideDir(targetPath: string, baseDir: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedBase = path.resolve(baseDir);
  if (IS_WIN) {
    const tLow = resolvedTarget.toLowerCase();
    const bLow = resolvedBase.toLowerCase();
    return tLow === bLow || tLow.startsWith(bLow + path.sep);
  }
  return (
    resolvedTarget === resolvedBase ||
    resolvedTarget.startsWith(resolvedBase + path.sep)
  );
}

/**
 * Searches ./tools/ and nested subdirectories (up to maxDepth) for a tool binary.
 * Matches exact filename first, then case-insensitive fallback.
 */
function findBinaryInToolsDir(expectedName: string, maxDepth = 3): string | null {
  if (!fs.existsSync(TOOLS_DIR)) return null;

  const directPath = path.resolve(TOOLS_DIR, expectedName);
  if (isPathInsideDir(directPath, TOOLS_DIR) && fs.existsSync(directPath)) {
    try {
      if (fs.statSync(directPath).isFile()) return directPath;
    } catch {
      // ignore stat errors
    }
  }

  const targetLower = expectedName.toLowerCase();
  const queue: Array<{ dir: string; depth: number }> = [{ dir: TOOLS_DIR, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const fullPath = path.resolve(current.dir, entry.name);
      if (!isPathInsideDir(fullPath, TOOLS_DIR)) continue;
      if (entry.isFile() && entry.name.toLowerCase() === targetLower) {
        return fullPath;
      }
      if (entry.isDirectory() && current.depth < maxDepth) {
        queue.push({ dir: fullPath, depth: current.depth + 1 });
      }
    }
  }

  return null;
}

export function getDefaultToolInstallPath(toolId: ToolId): string {
  const spec = TOOL_SPECS.find((s) => s.id === toolId);
  if (!spec) {
    throw new Error(`Unknown tool id: ${toolId}`);
  }
  const exeName = IS_WIN ? spec.exeWin : spec.exePosix;
  const target = path.resolve(TOOLS_DIR, exeName);
  if (!isPathInsideDir(target, TOOLS_DIR)) {
    throw new Error('Resolved tool path escaped ./tools/ directory');
  }
  return target;
}

function findBinaryInSystemPaths(exeName: string): string | null {
  if (IS_WIN) return null;

  const candidateDirs = new Set<string>([
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
    '/opt/local/bin',
  ]);
  const envPath = process.env.PATH || '';
  for (const seg of envPath.split(path.delimiter)) {
    const trimmed = seg.trim();
    if (trimmed) candidateDirs.add(trimmed);
  }

  for (const dir of candidateDirs) {
    const candidate = path.join(dir, exeName);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // not executable or does not exist
    }
  }

  // On macOS, MKVToolNix GUI app bundles mkvmerge inside /Applications/MKVToolNix*.app
  if (IS_MAC && exeName === 'mkvmerge') {
    try {
      const apps = fs.readdirSync('/Applications');
      for (const appName of apps) {
        if (/^MKVToolNix.*\.app$/i.test(appName)) {
          const bundled = path.join('/Applications', appName, 'Contents', 'MacOS', 'mkvmerge');
          try {
            fs.accessSync(bundled, fs.constants.X_OK);
            if (fs.statSync(bundled).isFile()) return bundled;
          } catch {
            // continue
          }
        }
      }
    } catch {
      // ignore /Applications read error
    }
  }

  return null;
}

export function findToolBinaryPath(toolId: ToolId): string | null {
  const spec = TOOL_SPECS.find((s) => s.id === toolId);
  if (!spec) {
    throw new Error(`Unknown tool id: ${toolId}`);
  }
  const exeName = IS_WIN ? spec.exeWin : spec.exePosix;
  return findBinaryInToolsDir(exeName, 3) ?? findBinaryInSystemPaths(exeName);
}

export function getToolBinaryPath(toolId: ToolId): string {
  return findToolBinaryPath(toolId) ?? getDefaultToolInstallPath(toolId);
}

export function countInstalledToolsFast(): { readyCount: number; totalCount: number } {
  ensurePortableDirs();
  let readyCount = 0;
  for (const spec of TOOL_SPECS) {
    if (findToolBinaryPath(spec.id)) {
      readyCount++;
    }
  }
  return { readyCount, totalCount: TOOL_SPECS.length };
}

export interface QuickVersionResult {
  ok: boolean;
  version: string;
  error?: string;
}

function formatBinaryLaunchError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  if (code === 'UNKNOWN' || code === 'ENOEXEC' || /spawn UNKNOWN/i.test(raw)) {
    return `Incompatible binary for ${process.arch} (${raw}) — click Install / Update to replace`;
  }
  return raw;
}

function runQuickVersion(binaryPath: string, args: string[]): Promise<QuickVersionResult> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: QuickVersionResult) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };

    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(binaryPath, args, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      finish({ ok: false, version: '—', error: formatBinaryLaunchError(err) });
      return;
    }

    let out = '';
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore kill error
      }
      finish({ ok: true, version: 'installed' });
    }, 3000);

    child.stdout?.on('data', (d) => {
      out += d.toString();
    });
    child.stderr?.on('data', (d) => {
      out += d.toString();
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      finish({ ok: false, version: '—', error: formatBinaryLaunchError(err) });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const trimmedOut = out.trim();
      if (signal || /panicked at/i.test(trimmedOut) || (code !== null && code !== 0)) {
        const firstErr = trimmedOut
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find(Boolean);
        finish({
          ok: false,
          version: '—',
          error: firstErr
            ? firstErr.slice(0, 180)
            : signal
              ? `Terminated by signal ${signal} (CPU/OS incompatible binary)`
              : `Exited with code ${code}`,
        });
        return;
      }
      const firstLine = trimmedOut
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find(Boolean);
      finish({ ok: true, version: firstLine ? firstLine.slice(0, 72) : 'installed' });
    });
  });
}

export async function checkToolRunnable(toolId: ToolId): Promise<QuickVersionResult> {
  const spec = TOOL_SPECS.find((s) => s.id === toolId);
  if (!spec) {
    return { ok: false, version: '—', error: `Unknown tool: ${toolId}` };
  }
  const foundPath = findToolBinaryPath(toolId);
  if (!foundPath) {
    return { ok: false, version: '—', error: `${spec.name} binary not found in ./tools/` };
  }
  return runQuickVersion(foundPath, spec.versionArgs);
}

export async function inspectAllTools(): Promise<ToolInfo[]> {
  ensurePortableDirs();
  const stamp = readVerifiedToolsStamp();
  return Promise.all(
    TOOL_SPECS.map(async (spec): Promise<ToolInfo> => {
      const foundPath = findToolBinaryPath(spec.id);
      const displayRelPath = foundPath
        ? isPathInsideDir(foundPath, TOOLS_DIR)
          ? `./tools/${path.relative(TOOLS_DIR, foundPath).replace(/\\/g, '/')}`
          : foundPath
        : `./tools/${IS_WIN ? spec.exeWin : spec.exePosix}`;
      const pinnedVersion = spec.pinned.pinnedVersion;

      if (!foundPath) {
        return {
          id: spec.id,
          name: spec.name,
          role: spec.role,
          sourceLabel: spec.sourceLabel,
          installed: false,
          version: '—',
          pinnedVersion,
          isPinnedMatch: false,
          binaryPath: displayRelPath,
          status: 'missing',
        };
      }

      const check = await runQuickVersion(foundPath, spec.versionArgs);
      if (!check.ok) {
        return {
          id: spec.id,
          name: spec.name,
          role: spec.role,
          sourceLabel: spec.sourceLabel,
          installed: false,
          version: '—',
          pinnedVersion,
          isPinnedMatch: false,
          binaryPath: displayRelPath,
          status: 'error',
          error: check.error,
        };
      }

      const versionText = check.version || 'installed';
      const isPinnedMatch =
        stamp[spec.id] === spec.pinned.pinnedTag ||
        versionText.toLowerCase().includes(spec.pinned.versionMatchToken.toLowerCase());

      return {
        id: spec.id,
        name: spec.name,
        role: spec.role,
        sourceLabel: spec.sourceLabel,
        installed: true,
        version: versionText,
        pinnedVersion,
        isPinnedMatch,
        binaryPath: displayRelPath,
        status: 'ready',
      };
    })
  );
}

function validateAllowedUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS download URL: ${parsed.protocol}`);
  }
  if (!ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Host not in trusted tool allowlist: ${parsed.hostname}`);
  }
  return parsed;
}

export async function safeFetchFollowingAllowlist(urlStr: string, headers: Record<string, string>, maxRedirects = 5): Promise<Response> {
  let current = urlStr;
  for (let i = 0; i <= maxRedirects; i++) {
    validateAllowedUrl(current);
    const resp = await fetch(current, {
      headers,
      redirect: 'manual',
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) throw new Error('Redirect without Location header');
      current = new URL(loc, current).toString();
      continue;
    }
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} while downloading ${current}`);
    }
    return resp;
  }
  throw new Error('Too many redirects while downloading tool');
}

function findExtractedBinary(dir: string, targetNames: string[]): string[] {
  const found: string[] = [];
  const lowerTargets = new Set(targetNames.map((n) => n.toLowerCase()));
  const walk = (cur: string) => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (lowerTargets.has(entry.name.toLowerCase())) {
        found.push(full);
      }
    }
  };
  walk(dir);
  return found;
}

function spawnCommand(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { shell: false, windowsHide: true, env });
    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(0, 300)}`));
    });
  });
}

async function extractArchiveSafe(archivePath: string, extractDir: string): Promise<void> {
  const lower = archivePath.toLowerCase();

  if (lower.endsWith('.zip')) {
    if (IS_WIN) {
      await spawnCommand(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Expand-Archive -LiteralPath $env:MN_SRC -DestinationPath $env:MN_DST -Force',
        ],
        { ...process.env, MN_SRC: archivePath, MN_DST: extractDir }
      );
      return;
    }
    try {
      await spawnCommand('unzip', ['-o', archivePath, '-d', extractDir]);
      return;
    } catch {
      const pyScript = [
        'import os, sys, zipfile',
        'src, dst = sys.argv[1], os.path.realpath(sys.argv[2])',
        'with zipfile.ZipFile(src) as zf:',
        '  for m in zf.infolist():',
        '    target = os.path.realpath(os.path.join(dst, m.filename))',
        '    if not (target == dst or target.startswith(dst + os.sep)):',
        '      raise RuntimeError("Unsafe zip path")',
        '    zf.extract(m, dst)',
      ].join('\n');
      await spawnCommand('python3', ['-c', pyScript, archivePath, extractDir]);
      return;
    }
  }

  if (lower.endsWith('.tar.xz') || lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) {
    const tarCmd = IS_WIN ? 'tar.exe' : 'tar';
    try {
      await spawnCommand(tarCmd, ['-xf', archivePath, '-C', extractDir]);
      return;
    } catch (tarErr) {
      if (IS_WIN) {
        throw tarErr;
      }
      const pyScript = [
        'import os, sys, tarfile',
        'src, dst = sys.argv[1], os.path.realpath(sys.argv[2])',
        'with tarfile.open(src, "r:*") as tf:',
        '  for m in tf.getmembers():',
        '    if not m.isfile(): continue',
        '    target = os.path.realpath(os.path.join(dst, m.name))',
        '    if not (target == dst or target.startswith(dst + os.sep)):',
        '      raise RuntimeError("Unsafe tar path")',
        '    tf.extract(m, dst)',
      ].join('\n');
      await spawnCommand('python3', ['-c', pyScript, archivePath, extractDir]);
      return;
    }
  }
}

interface DownloadAssetCandidate {
  name: string;
  url: string;
  size?: number;
  tag?: string;
}

async function resolveDownloadCandidates(
  spec: ToolSpec,
  onProgress: (stage: 'downloading' | 'extracting', percent: number, msg: string) => void
): Promise<DownloadAssetCandidate[]> {
  if (spec.customInstaller === 'mkvtoolnix' && !IS_WIN) {
    const hint = IS_MAC
      ? 'On macOS, install via Homebrew ("brew install mkvtoolnix") or install MKVToolNix.app — it will be detected automatically.'
      : 'On Linux, install via your package manager (e.g. "sudo apt install mkvtoolnix" or "sudo pacman -S mkvtoolnix-cli") — it will be detected automatically.';
    throw new Error(
      `Automatic portable archive for ${spec.name} is only published for Windows on mkvtoolnix.download. ${hint}`
    );
  }

  onProgress(
    'downloading',
    5,
    `Using app-verified ${spec.name} release (${spec.pinned.pinnedVersion})...`
  );

  const candidates = spec.pinned.candidates();
  if (candidates.length > 0) {
    return candidates;
  }

  const osLabel = IS_WIN ? 'Windows' : IS_MAC ? 'macOS' : 'Linux';
  const extraHint =
    IS_MAC && spec.id === 'SvtAv1EncApp'
      ? ' You can install SVT-AV1 via Homebrew ("brew install svt-av1") and it will be detected automatically.'
      : IS_LINUX && spec.id === 'SvtAv1EncApp'
        ? ' You can install SVT-AV1 via your package manager (e.g. "sudo apt install svt-av1") and it will be detected automatically.'
        : '';
  throw new Error(
    `No prebuilt ${osLabel} binary is bundled for verified ${spec.name} (${spec.pinned.pinnedVersion}).${extraHint}`
  );
}

export type ToolProgressCallback = (
  stage: 'downloading' | 'extracting',
  percent: number,
  msg: string,
  logToFile?: boolean
) => void;

interface StagedDownloadAttempt {
  asset: DownloadAssetCandidate;
  stagedFiles: string[];
  verify: QuickVersionResult;
}

async function downloadAndStageCandidate(
  spec: ToolSpec,
  toolId: ToolId,
  asset: DownloadAssetCandidate,
  attemptDir: string,
  onProgress: ToolProgressCallback,
  verboseProgress: boolean
): Promise<StagedDownloadAttempt> {
  fs.mkdirSync(attemptDir, { recursive: true });
  const safeAssetName = path.basename(asset.name).replace(/[^a-zA-Z0-9._-]/g, '_');
  const archivePath = path.resolve(attemptDir, safeAssetName);
  const extractDir = path.resolve(attemptDir, 'extracted');
  fs.mkdirSync(extractDir, { recursive: true });

  const sizeLabel =
    asset.size && asset.size > 0
      ? ` (${(asset.size / (1024 * 1024)).toFixed(1)} MB)`
      : '';
  const tagSuffix = asset.tag ? ` [${asset.tag}]` : '';
  onProgress(
    'downloading',
    verboseProgress ? 15 : 55,
    `Downloading ${safeAssetName}${tagSuffix}${sizeLabel}...`,
    true
  );

  const dlResp = await safeFetchFollowingAllowlist(asset.url, {
    'User-Agent': 'MutedNoiseMediaEncoder/1.0',
  });

  const totalBytes = Number(dlResp.headers.get('content-length') || asset.size || 0);
  const reader = dlResp.body?.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let lastDlPct = -1;
  let nextLogMilestone = 25;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        if (verboseProgress && totalBytes > 0) {
          const dlPct = Math.min(100, Math.round((received / totalBytes) * 100));
          if (dlPct !== lastDlPct) {
            lastDlPct = dlPct;
            const barPct = Math.min(82, 15 + Math.round((dlPct / 100) * 67));
            const shouldLog = dlPct >= nextLogMilestone;
            if (shouldLog) {
              while (nextLogMilestone <= dlPct) {
                nextLogMilestone += 25;
              }
            }
            onProgress(
              'downloading',
              barPct,
              `Downloading ${safeAssetName} (${dlPct}%)`,
              shouldLog
            );
          }
        }
      }
    }
  }

  fs.writeFileSync(archivePath, Buffer.concat(chunks));

  onProgress(
    'extracting',
    verboseProgress ? 88 : 75,
    `Extracting ${safeAssetName}${tagSuffix}...`,
    verboseProgress
  );
  const isDirectBinary =
    safeAssetName.toLowerCase().endsWith('.exe') ||
    (!safeAssetName.toLowerCase().endsWith('.zip') &&
      !safeAssetName.toLowerCase().endsWith('.tar.xz') &&
      !safeAssetName.toLowerCase().endsWith('.tar.gz') &&
      !safeAssetName.toLowerCase().endsWith('.tgz'));

  const primaryExeName = IS_WIN ? spec.exeWin : spec.exePosix;
  let stagedFiles: string[] = [];

  if (isDirectBinary) {
    const stagedPath = path.resolve(extractDir, primaryExeName);
    fs.copyFileSync(archivePath, stagedPath);
    stagedFiles = [stagedPath];
  } else {
    await extractArchiveSafe(archivePath, extractDir);
    // For FFmpeg bundles, install both ffmpeg and ffprobe if present
    const targetBinaries =
      toolId === 'ffmpeg' || toolId === 'ffprobe'
        ? IS_WIN
          ? ['ffmpeg.exe', 'ffprobe.exe']
          : ['ffmpeg', 'ffprobe']
        : [primaryExeName];

    const foundFiles = findExtractedBinary(extractDir, targetBinaries);
    if (foundFiles.length === 0) {
      return {
        asset,
        stagedFiles: [],
        verify: {
          ok: false,
          version: '—',
          error: `Could not locate ${targetBinaries.join(', ')} inside downloaded archive.`,
        },
      };
    }

    for (const srcFile of foundFiles) {
      if (!isPathInsideDir(srcFile, extractDir)) {
        throw new Error('Blocked unsafe extracted path outside staging folder');
      }
      stagedFiles.push(srcFile);
    }
  }

  for (const file of stagedFiles) {
    if (!IS_WIN) {
      fs.chmodSync(file, 0o755);
    }
    if (IS_MAC) {
      await spawnCommand('xattr', ['-d', 'com.apple.quarantine', file]).catch(() => {});
    }
  }

  const primaryStaged =
    stagedFiles.find((f) => path.basename(f).toLowerCase() === primaryExeName.toLowerCase()) ??
    stagedFiles[0];
  const verify = await runQuickVersion(primaryStaged, spec.versionArgs);
  return { asset, stagedFiles, verify };
}

export async function installOrUpdateTool(
  toolId: ToolId,
  onProgress: ToolProgressCallback
): Promise<ToolInfo> {
  ensurePortableDirs();
  const spec = TOOL_SPECS.find((s) => s.id === toolId);
  if (!spec) throw new Error(`Unknown tool: ${toolId}`);

  const candidates = await resolveDownloadCandidates(spec, (stage, percent, msg) =>
    onProgress(stage, percent, msg, true)
  );

  const scratchId = `dl_${crypto.randomBytes(4).toString('hex')}`;
  const scratchDir = path.resolve(TEMP_DIR, scratchId);
  if (!isPathInsideDir(scratchDir, TEMP_DIR)) {
    throw new Error('Invalid temporary extraction directory');
  }
  fs.mkdirSync(scratchDir, { recursive: true });

  try {
    let selected = await downloadAndStageCandidate(
      spec,
      toolId,
      candidates[0],
      path.resolve(scratchDir, 'try_0'),
      onProgress,
      true
    );

    // On Linux, newer Uranite/svt-av1-tritium releases may link against newer GLIBC (e.g. GLIBC_2.43)
    // than Ubuntu LTS / Debian ships. Binary-search older releases to find the newest runnable build.
    if (
      !selected.verify.ok &&
      IS_LINUX &&
      spec.id === 'SvtAv1EncApp' &&
      candidates.length > 1 &&
      /GLIBC_|GLIBCXX_|shared libraries|SIGILL|Terminated by signal/i.test(
        selected.verify.error || ''
      )
    ) {
      onProgress(
        'downloading',
        45,
        `Latest build incompatible with this Linux system (${selected.verify.error}); searching for newest compatible release...`,
        true
      );

      let lo = 1;
      let hi = candidates.length - 1;
      let bestCompatible: StagedDownloadAttempt | null = null;
      let attemptCount = 0;

      while (lo <= hi && attemptCount < 6) {
        const mid = Math.floor((lo + hi) / 2);
        attemptCount++;
        const probe = await downloadAndStageCandidate(
          spec,
          toolId,
          candidates[mid],
          path.resolve(scratchDir, `try_${mid}`),
          onProgress,
          false
        );
        if (probe.verify.ok) {
          bestCompatible = probe;
          hi = mid - 1; // try newer release to get the freshest compatible build
        } else {
          lo = mid + 1; // too new for this system's glibc, check older release
        }
      }

      if (bestCompatible) {
        selected = bestCompatible;
        onProgress(
          'extracting',
          92,
          `Found compatible ${spec.name} build (${bestCompatible.asset.tag || bestCompatible.asset.name}) — installing into ./tools/...`,
          true
        );
      }
    }

    if (!selected.verify.ok) {
      const hint =
        IS_LINUX && spec.id === 'SvtAv1EncApp'
          ? ' You can also install system SVT-AV1 ("sudo apt install svt-av1") or select "SVT-AV1 (FFmpeg)" in the Video tab.'
          : '';
      throw new Error(
        `${selected.verify.error || `Failed to launch ${spec.name} after installation.`}${hint}`
      );
    }

    // Install verified binaries atomically into ./tools/
    for (const srcFile of selected.stagedFiles) {
      const dest = path.resolve(TOOLS_DIR, path.basename(srcFile));
      if (!isPathInsideDir(dest, TOOLS_DIR)) {
        throw new Error('Blocked copy outside ./tools/');
      }
      fs.copyFileSync(srcFile, dest);
      if (!IS_WIN) {
        fs.chmodSync(dest, 0o755);
      }
      if (IS_MAC) {
        await spawnCommand('xattr', ['-d', 'com.apple.quarantine', dest]).catch(() => {});
      }
    }

    // Final verification from ./tools/
    const installedPath = findToolBinaryPath(toolId);
    if (!installedPath) {
      throw new Error('Tool binary not found in ./tools/ after installation.');
    }
    const verify = await runQuickVersion(installedPath, spec.versionArgs);
    if (!verify.ok) {
      throw new Error(verify.error || `Failed to launch ${spec.name} after installation.`);
    }

    recordVerifiedToolStamp(toolId, spec.pinned.pinnedTag);
    onProgress('extracting', 100, `${spec.name} updated to verified build (${verify.version}).`, true);
    const all = await inspectAllTools();
    const updated = all.find((t) => t.id === toolId);
    if (!updated) throw new Error('Tool not found after installation');
    return updated;
  } finally {
    fs.rmSync(scratchDir, { recursive: true, force: true });
  }
}
