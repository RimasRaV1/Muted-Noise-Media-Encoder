import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AppUpdatePlatformAsset,
  AppUpdateReleaseInfo,
  AppUpdateState,
  LogLevel,
  UpdatePlatformKey,
  UpdatePolicy,
} from '../src/types/encoder.ts';
import { IS_ARM64, IS_MAC, IS_WIN, UPDATES_DIR, WORKSPACE_ROOT } from './toolManager.ts';

const REPO_SLUG = 'RimasRaV1/Muted-Noise-Media-Encoder';
const LATEST_MANIFEST_URL = `https://github.com/${REPO_SLUG}/releases/latest/download/latest.json`;
const MAX_UPDATE_BYTES = 512 * 1024 * 1024; // 512 MB safety cap

const ALLOWED_UPDATE_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
]);

const VALID_POLICIES = new Set<UpdatePolicy>(['auto_on_restart', 'manual_confirm', 'disabled']);
const SHA256_RE = /^[a-f0-9]{64}$/i;

const SETTINGS_FILE = path.resolve(UPDATES_DIR, 'update-settings.json');
const PENDING_FILE = path.resolve(UPDATES_DIR, 'pending-update.json');
const STAGED_DIR = path.resolve(UPDATES_DIR, 'staged');

interface PersistedUpdateSettings {
  policy: UpdatePolicy;
  lastCheckedAt: string | null;
}

interface PendingUpdateRecord {
  version: string;
  displayVersion: string;
  platformKey: UpdatePlatformKey;
  stagedFilePath: string;
  fileName: string;
  sha256: string;
  createdAt: string;
}

interface RawManifestPlatform {
  fileName?: unknown;
  url?: unknown;
  size?: unknown;
  sha256?: unknown;
}

interface RawReleaseManifest {
  schemaVersion?: unknown;
  version?: unknown;
  displayVersion?: unknown;
  tagName?: unknown;
  releaseDate?: unknown;
  releaseUrl?: unknown;
  notes?: {
    en?: unknown;
    lt?: unknown;
  };
  platforms?: Record<string, RawManifestPlatform>;
}

function isPathInsideDir(targetPath: string, baseDir: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw.trim());
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new Error('Invalid update package filename');
  }
  return cleaned;
}

function validateUpdateUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS update URL: ${parsed.protocol}`);
  }
  if (!ALLOWED_UPDATE_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Blocked untrusted update host: ${parsed.hostname}`);
  }
  return parsed;
}

async function fetchUpdateUrl(urlStr: string, headers: Record<string, string>, maxRedirects = 5): Promise<Response> {
  let current = urlStr;
  for (let i = 0; i <= maxRedirects; i++) {
    validateUpdateUrl(current);
    const resp = await fetch(current, {
      headers,
      redirect: 'manual',
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) throw new Error('Update redirect missing Location header');
      current = new URL(loc, current).toString();
      continue;
    }
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} while fetching update resource`);
    }
    return resp;
  }
  throw new Error('Too many redirects while fetching update resource');
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string): number[] =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[.-]/)
      .map((part) => {
        const num = Number.parseInt(part, 10);
        return Number.isFinite(num) ? num : 0;
      });
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va !== vb) return va > vb ? 1 : -1;
  }
  return 0;
}

function sha256FileHex(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (!SHA256_RE.test(normA) || !SHA256_RE.test(normB)) return false;
  return crypto.timingSafeEqual(Buffer.from(normA, 'hex'), Buffer.from(normB, 'hex'));
}

function resolveAppVersionMeta(): { version: string; displayVersion: string } {
  const candidates: string[] = [];
  try {
    if (typeof import.meta?.url === 'string' && import.meta.url.startsWith('file:')) {
      candidates.push(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'));
    }
  } catch {
    // ignore in CJS bundle
  }
  candidates.push(path.resolve(process.cwd(), 'package.json'));
  candidates.push(path.resolve(WORKSPACE_ROOT, 'package.json'));

  for (const pkgPath of candidates) {
    try {
      if (!fs.existsSync(pkgPath)) continue;
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
        version?: string;
        displayVersion?: string;
      };
      if (parsed.version && typeof parsed.version === 'string') {
        return {
          version: parsed.version.trim(),
          displayVersion:
            typeof parsed.displayVersion === 'string' && parsed.displayVersion.trim()
              ? parsed.displayVersion.trim()
              : `v${parsed.version.trim()}`,
        };
      }
    } catch {
      // continue to fallback
    }
  }
  return { version: '2026.12.5', displayVersion: 'v2026-12.5' };
}

function resolveInstallDir(): string {
  if (process.env.APP_INSTALL_DIR && process.env.APP_INSTALL_DIR.trim()) {
    return path.resolve(process.env.APP_INSTALL_DIR.trim());
  }
  if (process.env.APP_EXE_PATH && process.env.APP_EXE_PATH.trim()) {
    return path.dirname(path.resolve(process.env.APP_EXE_PATH.trim()));
  }
  return WORKSPACE_ROOT;
}

function detectPlatformKey(): UpdatePlatformKey {
  const installDir = resolveInstallDir();
  const isPortable =
    fs.existsSync(path.join(installDir, 'portable.txt')) ||
    fs.existsSync(path.join(WORKSPACE_ROOT, 'portable.txt'));

  if (IS_WIN) {
    return isPortable ? 'windows-portable' : 'windows-setup';
  }
  if (IS_MAC) {
    return IS_ARM64 ? 'macos-arm64' : 'macos-x64';
  }
  return isPortable ? 'linux-portable' : 'linux-deb';
}

function isSeamlessPlatform(platformKey: UpdatePlatformKey): boolean {
  return (
    platformKey === 'windows-setup' ||
    platformKey === 'windows-portable' ||
    platformKey === 'linux-portable'
  );
}

export class AppUpdateManager {
  private readonly broadcastSse: (event: string, payload: unknown) => void;
  private readonly appendLog: (level: LogLevel, source: string, message: string) => void;
  private readonly isEncodingRunning: () => boolean;
  private state: AppUpdateState;
  private checkPromise: Promise<AppUpdateState> | null = null;
  private downloadPromise: Promise<AppUpdateState> | null = null;

  constructor(
    broadcastSse: (event: string, payload: unknown) => void,
    appendLog: (level: LogLevel, source: string, message: string) => void,
    isEncodingRunning: () => boolean
  ) {
    this.broadcastSse = broadcastSse;
    this.appendLog = appendLog;
    this.isEncodingRunning = isEncodingRunning;

    fs.mkdirSync(STAGED_DIR, { recursive: true });
    const versionMeta = resolveAppVersionMeta();
    const platformKey = detectPlatformKey();
    const persisted = this.readSettings();

    this.state = {
      currentVersion: versionMeta.version,
      currentDisplayVersion: versionMeta.displayVersion,
      platformKey,
      supportsSeamlessRestart: isSeamlessPlatform(platformKey),
      policy: persisted.policy,
      status: 'idle',
      updateAvailable: false,
      latest: null,
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      stagedFilePath: null,
      stagedVersion: null,
      lastCheckedAt: persisted.lastCheckedAt,
      error: null,
    };

    void this.hydratePendingStateOnBoot();

    if (this.state.policy !== 'disabled') {
      const timer = setTimeout(() => {
        void this.checkForUpdates({ silent: true });
      }, 4500);
      timer.unref?.();
    }
  }

  public getState(): AppUpdateState {
    return { ...this.state };
  }

  private emitState(): void {
    this.broadcastSse('update_state', this.getState());
  }

  private readSettings(): PersistedUpdateSettings {
    try {
      if (fs.existsSync(SETTINGS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) as Partial<PersistedUpdateSettings>;
        const policy: UpdatePolicy =
          raw.policy && VALID_POLICIES.has(raw.policy) ? raw.policy : 'manual_confirm';
        return {
          policy,
          lastCheckedAt: typeof raw.lastCheckedAt === 'string' ? raw.lastCheckedAt : null,
        };
      }
    } catch {
      // fallback to defaults
    }
    return { policy: 'manual_confirm', lastCheckedAt: null };
  }

  private writeSettings(): void {
    try {
      fs.mkdirSync(UPDATES_DIR, { recursive: true });
      const payload: PersistedUpdateSettings = {
        policy: this.state.policy,
        lastCheckedAt: this.state.lastCheckedAt,
      };
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    } catch {
      // non-fatal
    }
  }

  private readPendingRecord(): PendingUpdateRecord | null {
    try {
      if (!fs.existsSync(PENDING_FILE)) return null;
      const parsed = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8')) as Partial<PendingUpdateRecord>;
      if (
        typeof parsed.version !== 'string' ||
        typeof parsed.stagedFilePath !== 'string' ||
        typeof parsed.sha256 !== 'string' ||
        !SHA256_RE.test(parsed.sha256)
      ) {
        return null;
      }
      if (!isPathInsideDir(parsed.stagedFilePath, STAGED_DIR)) {
        return null;
      }
      return parsed as PendingUpdateRecord;
    } catch {
      return null;
    }
  }

  private removePendingFile(): void {
    try {
      if (fs.existsSync(PENDING_FILE)) fs.unlinkSync(PENDING_FILE);
    } catch {
      // ignore
    }
  }

  private cleanupStagedDir(keepFileName?: string): void {
    try {
      if (!fs.existsSync(STAGED_DIR)) return;
      for (const entry of fs.readdirSync(STAGED_DIR)) {
        if (keepFileName && entry === keepFileName) continue;
        const full = path.join(STAGED_DIR, entry);
        if (isPathInsideDir(full, STAGED_DIR)) {
          fs.rmSync(full, { recursive: true, force: true });
        }
      }
    } catch {
      // ignore
    }
  }

  private async hydratePendingStateOnBoot(): Promise<void> {
    const pending = this.readPendingRecord();
    if (!pending) return;

    // If current app is already at or newer than the staged version, clean up old staged files.
    if (compareSemver(pending.version, this.state.currentVersion) <= 0) {
      this.removePendingFile();
      this.cleanupStagedDir();
      return;
    }

    if (!fs.existsSync(pending.stagedFilePath)) {
      this.removePendingFile();
      return;
    }

    try {
      const actualHash = await sha256FileHex(pending.stagedFilePath);
      if (!constantTimeHexEqual(actualHash, pending.sha256)) {
        this.removePendingFile();
        this.cleanupStagedDir();
        return;
      }
      const stat = fs.statSync(pending.stagedFilePath);
      this.state = {
        ...this.state,
        status: 'staged',
        updateAvailable: true,
        downloadProgress: 100,
        downloadedBytes: stat.size,
        totalBytes: stat.size,
        stagedFilePath: pending.stagedFilePath,
        stagedVersion: pending.version,
      };
      this.emitState();
    } catch {
      this.removePendingFile();
    }
  }

  public setPolicy(policy: UpdatePolicy): AppUpdateState {
    if (!VALID_POLICIES.has(policy)) {
      throw new Error(`Invalid update policy: ${String(policy)}`);
    }
    this.state = {
      ...this.state,
      policy,
      error: null,
    };
    this.writeSettings();
    this.emitState();

    if (policy === 'auto_on_restart') {
      if (
        this.state.updateAvailable &&
        this.state.status === 'available' &&
        this.state.latest?.asset
      ) {
        void this.downloadUpdate();
      } else if (this.state.status === 'idle') {
        void this.checkForUpdates({ silent: true });
      }
    }
    return this.getState();
  }

  public async checkForUpdates(options?: { silent?: boolean }): Promise<AppUpdateState> {
    if (this.checkPromise) return this.checkPromise;
    this.checkPromise = this.runCheckForUpdates(Boolean(options?.silent)).finally(() => {
      this.checkPromise = null;
    });
    return this.checkPromise;
  }

  private async runCheckForUpdates(silent: boolean): Promise<AppUpdateState> {
    if (this.state.status === 'downloading' || this.state.status === 'applying') {
      return this.getState();
    }

    const prevStatus = this.state.status;
    this.state = {
      ...this.state,
      status: 'checking',
      error: null,
    };
    this.emitState();

    try {
      // Note: GitHub's /releases/download/<tag>/<asset> endpoint returns HTTP 404
      // if Accept: application/json is sent; use Accept: */* so GitHub redirects cleanly to the CDN asset.
      const resp = await fetchUpdateUrl(LATEST_MANIFEST_URL, {
        'User-Agent': `Muted-Noise-Media-Encoder/${this.state.currentVersion}`,
        Accept: '*/*',
        'Cache-Control': 'no-cache',
      });

      const rawText = await resp.text();
      if (rawText.length > 1024 * 1024) {
        throw new Error('Update manifest exceeds maximum safe size');
      }
      const manifest = JSON.parse(rawText) as RawReleaseManifest;
      if (typeof manifest.version !== 'string' || !manifest.version.trim()) {
        throw new Error('Update manifest missing valid version');
      }

      const latestVersion = manifest.version.trim();
      const displayVersion =
        typeof manifest.displayVersion === 'string' && manifest.displayVersion.trim()
          ? manifest.displayVersion.trim()
          : `v${latestVersion}`;
      const tagName =
        typeof manifest.tagName === 'string' && manifest.tagName.trim()
          ? manifest.tagName.trim()
          : displayVersion;
      const releaseDate =
        typeof manifest.releaseDate === 'string' && manifest.releaseDate.trim()
          ? manifest.releaseDate.trim()
          : '';
      const rawReleaseUrl =
        typeof manifest.releaseUrl === 'string' && manifest.releaseUrl.trim()
          ? manifest.releaseUrl.trim()
          : `https://github.com/${REPO_SLUG}/releases/tag/${encodeURIComponent(tagName)}`;
      // Validate release URL protocol/host before exposing to UI
      const safeReleaseUrl = (() => {
        try {
          return validateUpdateUrl(rawReleaseUrl).toString();
        } catch {
          return `https://github.com/${REPO_SLUG}/releases`;
        }
      })();

      const enNotes = typeof manifest.notes?.en === 'string' ? manifest.notes.en.trim() : '';
      const ltNotes =
        typeof manifest.notes?.lt === 'string' && manifest.notes.lt.trim()
          ? manifest.notes.lt.trim()
          : enNotes;

      let platformAsset: AppUpdatePlatformAsset | null = null;
      const rawPlatform = manifest.platforms?.[this.state.platformKey];
      if (
        rawPlatform &&
        typeof rawPlatform.fileName === 'string' &&
        typeof rawPlatform.url === 'string' &&
        typeof rawPlatform.sha256 === 'string' &&
        SHA256_RE.test(rawPlatform.sha256.trim())
      ) {
        validateUpdateUrl(rawPlatform.url.trim());
        platformAsset = {
          platformKey: this.state.platformKey,
          fileName: sanitizeFileName(rawPlatform.fileName),
          url: rawPlatform.url.trim(),
          size: typeof rawPlatform.size === 'number' && Number.isFinite(rawPlatform.size) ? rawPlatform.size : 0,
          sha256: rawPlatform.sha256.trim().toLowerCase(),
        };
      }

      const releaseInfo: AppUpdateReleaseInfo = {
        version: latestVersion,
        displayVersion,
        tagName,
        releaseDate,
        releaseUrl: safeReleaseUrl,
        notes: { en: enNotes, lt: ltNotes },
        asset: platformAsset,
      };

      const isNewer = compareSemver(latestVersion, this.state.currentVersion) > 0;
      const nowIso = new Date().toISOString();

      // Check whether this exact version is already verified & staged locally
      let alreadyStaged = false;
      if (isNewer && this.state.stagedFilePath && this.state.stagedVersion === latestVersion && platformAsset) {
        if (fs.existsSync(this.state.stagedFilePath)) {
          try {
            const hash = await sha256FileHex(this.state.stagedFilePath);
            alreadyStaged = constantTimeHexEqual(hash, platformAsset.sha256);
          } catch {
            alreadyStaged = false;
          }
        }
      }

      this.state = {
        ...this.state,
        status: isNewer ? (alreadyStaged ? 'staged' : 'available') : 'up_to_date',
        updateAvailable: isNewer,
        latest: releaseInfo,
        lastCheckedAt: nowIso,
        error: null,
        ...(!isNewer
          ? {
              stagedFilePath: null,
              stagedVersion: null,
              downloadProgress: 0,
              downloadedBytes: 0,
              totalBytes: 0,
            }
          : {}),
      };
      this.writeSettings();
      this.emitState();

      if (isNewer) {
        this.appendLog(
          'info',
          'Updater',
          `Update available: ${this.state.currentDisplayVersion} -> ${displayVersion} (${this.state.platformKey})`
        );
        if (this.state.policy === 'auto_on_restart' && !alreadyStaged && platformAsset) {
          void this.downloadUpdate();
        }
      } else if (!silent) {
        this.appendLog('info', 'Updater', `Application is up to date (${this.state.currentDisplayVersion})`);
      }

      return this.getState();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (silent) {
        // Silent background check (e.g. offline or before first release has latest.json): stay unobtrusive
        this.state = {
          ...this.state,
          status: prevStatus === 'checking' ? 'idle' : prevStatus,
          error: null,
        };
        this.emitState();
        return this.getState();
      }
      this.appendLog('warn', 'Updater', `Update check failed: ${message}`);
      this.state = {
        ...this.state,
        status: 'error',
        error: message,
      };
      this.emitState();
      return this.getState();
    }
  }

  public async downloadUpdate(): Promise<AppUpdateState> {
    if (this.downloadPromise) return this.downloadPromise;
    this.downloadPromise = this.runDownloadUpdate().finally(() => {
      this.downloadPromise = null;
    });
    return this.downloadPromise;
  }

  private async runDownloadUpdate(): Promise<AppUpdateState> {
    if (!this.state.latest || !this.state.updateAvailable) {
      await this.checkForUpdates({ silent: false });
    }
    const latest = this.state.latest;
    const asset = latest?.asset;
    if (!latest || !this.state.updateAvailable) {
      throw new Error('No newer update available');
    }
    if (!asset) {
      throw new Error(`No prebuilt release package found for platform "${this.state.platformKey}"`);
    }

    fs.mkdirSync(STAGED_DIR, { recursive: true });
    const safeName = sanitizeFileName(asset.fileName);
    const finalPath = path.resolve(STAGED_DIR, safeName);
    const partPath = path.resolve(STAGED_DIR, `${safeName}.part`);

    if (!isPathInsideDir(finalPath, STAGED_DIR) || !isPathInsideDir(partPath, STAGED_DIR)) {
      throw new Error('Refused unsafe update staging path');
    }

    // Re-use already verified staged file if present
    if (fs.existsSync(finalPath)) {
      try {
        const existingHash = await sha256FileHex(finalPath);
        if (constantTimeHexEqual(existingHash, asset.sha256)) {
          const stat = fs.statSync(finalPath);
          this.writePendingIfSeamless(latest, asset, finalPath);
          this.state = {
            ...this.state,
            status: 'staged',
            downloadProgress: 100,
            downloadedBytes: stat.size,
            totalBytes: stat.size,
            stagedFilePath: finalPath,
            stagedVersion: latest.version,
            error: null,
          };
          this.emitState();
          return this.getState();
        }
      } catch {
        // re-download cleanly
      }
    }

    this.state = {
      ...this.state,
      status: 'downloading',
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: asset.size,
      error: null,
    };
    this.emitState();
    this.appendLog('info', 'Updater', `Downloading update ${latest.displayVersion} (${safeName})...`);

    try {
      const resp = await fetchUpdateUrl(asset.url, {
        'User-Agent': `Muted-Noise-Media-Encoder/${this.state.currentVersion}`,
        Accept: '*/*',
      });
      if (!resp.body) {
        throw new Error('Empty download stream from update server');
      }

      const contentLengthHeader = Number(resp.headers.get('content-length') || 0);
      const totalBytes = contentLengthHeader > 0 ? contentLengthHeader : asset.size;
      if (totalBytes > MAX_UPDATE_BYTES) {
        throw new Error('Update package exceeds maximum safe file size');
      }

      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(partPath);
      const reader = resp.body.getReader();
      let downloadedBytes = 0;
      let lastBroadcastMs = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          downloadedBytes += value.byteLength;
          if (downloadedBytes > MAX_UPDATE_BYTES) {
            throw new Error('Update download exceeded maximum safe size');
          }
          hash.update(value);
          if (!out.write(value)) {
            await new Promise<void>((resolve) => out.once('drain', resolve));
          }

          const now = Date.now();
          if (now - lastBroadcastMs >= 160) {
            lastBroadcastMs = now;
            const pct = totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 0;
            this.state = {
              ...this.state,
              status: 'downloading',
              downloadProgress: pct,
              downloadedBytes,
              totalBytes,
            };
            this.emitState();
          }
        }
        await new Promise<void>((resolve, reject) => {
          out.on('error', reject);
          out.end(() => resolve());
        });
      } catch (streamErr) {
        out.destroy();
        try {
          if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        } catch {
          // ignore
        }
        throw streamErr;
      }

      const actualHash = hash.digest('hex');
      if (!constantTimeHexEqual(actualHash, asset.sha256)) {
        try {
          if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        } catch {
          // ignore
        }
        throw new Error('SHA-256 integrity verification failed for downloaded update package');
      }

      this.cleanupStagedDir(path.basename(partPath));
      if (fs.existsSync(finalPath)) {
        fs.unlinkSync(finalPath);
      }
      fs.renameSync(partPath, finalPath);
      this.writePendingIfSeamless(latest, asset, finalPath);

      this.state = {
        ...this.state,
        status: 'staged',
        downloadProgress: 100,
        downloadedBytes,
        totalBytes: totalBytes || downloadedBytes,
        stagedFilePath: finalPath,
        stagedVersion: latest.version,
        error: null,
      };
      this.emitState();
      this.appendLog(
        'success',
        'Updater',
        `Update ${latest.displayVersion} verified (SHA-256 OK) and staged cleanly.`
      );
      return this.getState();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.appendLog('error', 'Updater', `Update download failed: ${message}`);
      this.state = {
        ...this.state,
        status: 'error',
        error: message,
      };
      this.emitState();
      throw err;
    }
  }

  private writePendingIfSeamless(
    latest: AppUpdateReleaseInfo,
    asset: AppUpdatePlatformAsset,
    stagedFilePath: string
  ): void {
    if (!this.state.supportsSeamlessRestart) return;
    const record: PendingUpdateRecord = {
      version: latest.version,
      displayVersion: latest.displayVersion,
      platformKey: asset.platformKey,
      stagedFilePath,
      fileName: asset.fileName,
      sha256: asset.sha256,
      createdAt: new Date().toISOString(),
    };
    fs.writeFileSync(PENDING_FILE, JSON.stringify(record, null, 2) + '\n', 'utf8');
  }

  public async applyStagedUpdate(): Promise<{
    action: 'restarting' | 'opened_installer';
    stagedFilePath: string;
  }> {
    if (this.isEncodingRunning()) {
      throw new Error('Cannot install update while an encoding job is actively running');
    }
    const stagedPath = this.state.stagedFilePath;
    if (!stagedPath || !isPathInsideDir(stagedPath, STAGED_DIR) || !fs.existsSync(stagedPath)) {
      throw new Error('No verified staged update package found on disk');
    }

    const expectedSha = this.state.latest?.asset?.sha256 || this.readPendingRecord()?.sha256;
    if (!expectedSha) {
      throw new Error('Missing expected SHA-256 checksum for staged update');
    }
    const actualSha = await sha256FileHex(stagedPath);
    if (!constantTimeHexEqual(actualSha, expectedSha)) {
      this.removePendingFile();
      this.cleanupStagedDir();
      this.state = {
        ...this.state,
        status: 'error',
        stagedFilePath: null,
        stagedVersion: null,
        error: 'SHA-256 verification failed before applying update',
      };
      this.emitState();
      throw new Error('SHA-256 verification failed before applying update');
    }

    const platformKey = this.state.platformKey;

    // macOS .dmg and Linux .deb open the verified native package directly
    if (platformKey === 'macos-arm64' || platformKey === 'macos-x64') {
      const child = spawn('open', [stagedPath], {
        detached: true,
        stdio: 'ignore',
        shell: false,
      });
      child.unref();
      this.removePendingFile();
      this.appendLog('info', 'Updater', `Opened verified macOS disk image: ${path.basename(stagedPath)}`);
      return { action: 'opened_installer', stagedFilePath: stagedPath };
    }

    if (platformKey === 'linux-deb') {
      const child = spawn('xdg-open', [stagedPath], {
        detached: true,
        stdio: 'ignore',
        shell: false,
      });
      child.unref();
      this.removePendingFile();
      this.appendLog('info', 'Updater', `Opened verified Linux package: ${path.basename(stagedPath)}`);
      return { action: 'opened_installer', stagedFilePath: stagedPath };
    }

    const installDir = resolveInstallDir();
    const appExe = process.env.APP_EXE_PATH && process.env.APP_EXE_PATH.trim()
      ? path.resolve(process.env.APP_EXE_PATH.trim())
      : '';
    const waitPid = process.env.APP_TAURI_PID && /^\d+$/.test(process.env.APP_TAURI_PID.trim())
      ? process.env.APP_TAURI_PID.trim()
      : String(process.pid);

    this.state = {
      ...this.state,
      status: 'applying',
      error: null,
    };
    this.emitState();

    // Remove pending marker before launching the detached applier so next launch doesn't double-apply
    this.removePendingFile();

    if (platformKey === 'windows-setup') {
      const psScript = `
$waitPid = 0
[int]::TryParse($env:MN_WAIT_PID, [ref]$waitPid) | Out-Null
if ($waitPid -gt 0) {
  for ($i = 0; $i -lt 80; $i++) {
    if (-not (Get-Process -Id $waitPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 250
  }
}
if (Test-Path -LiteralPath $env:MN_UPDATER_EXE) {
  $p = Start-Process -FilePath $env:MN_UPDATER_EXE -ArgumentList '/S' -PassThru -Wait
  if ($p.ExitCode -eq 0 -and $env:MN_APP_EXE -and (Test-Path -LiteralPath $env:MN_APP_EXE)) {
    Start-Process -FilePath $env:MN_APP_EXE
  }
}
`;
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
        {
          detached: true,
          stdio: 'ignore',
          shell: false,
          windowsHide: true,
          env: {
            ...process.env,
            MN_UPDATER_EXE: stagedPath,
            MN_APP_EXE: appExe,
            MN_WAIT_PID: waitPid,
          },
        }
      );
      child.unref();
      this.appendLog('info', 'Updater', `Launched silent Windows updater for ${path.basename(stagedPath)}`);
      return { action: 'restarting', stagedFilePath: stagedPath };
    }

    if (platformKey === 'windows-portable') {
      const psScript = `
$waitPid = 0
[int]::TryParse($env:MN_WAIT_PID, [ref]$waitPid) | Out-Null
if ($waitPid -gt 0) {
  for ($i = 0; $i -lt 80; $i++) {
    if (-not (Get-Process -Id $waitPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 250
  }
}
$zipPath = $env:MN_ZIP_PATH
$installDir = $env:MN_INSTALL_DIR
$appExe = $env:MN_APP_EXE
if ((Test-Path -LiteralPath $zipPath) -and (Test-Path -LiteralPath $installDir)) {
  $tmpExtract = Join-Path $env:TEMP ("mn_update_" + [guid]::NewGuid().ToString('N'))
  try {
    Expand-Archive -LiteralPath $zipPath -DestinationPath $tmpExtract -Force
    $srcRoot = $tmpExtract
    $topEntries = Get-ChildItem -LiteralPath $tmpExtract
    if ($topEntries.Count -eq 1 -and $topEntries[0].PSIsContainer) {
      $srcRoot = $topEntries[0].FullName
    }
    $preserve = @('tools','temp','logs','updates','session.json','portable.txt')
    foreach ($item in Get-ChildItem -LiteralPath $srcRoot) {
      if ($preserve -contains $item.Name.ToLowerInvariant()) { continue }
      $dest = Join-Path $installDir $item.Name
      if ($item.PSIsContainer) {
        if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force -ErrorAction SilentlyContinue }
        Copy-Item -LiteralPath $item.FullName -Destination $dest -Recurse -Force
      } else {
        Copy-Item -LiteralPath $item.FullName -Destination $dest -Force
      }
    }
  } finally {
    if (Test-Path -LiteralPath $tmpExtract) { Remove-Item -LiteralPath $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue }
  }
  if ($appExe -and (Test-Path -LiteralPath $appExe)) {
    Start-Process -FilePath $appExe
  }
}
`;
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
        {
          detached: true,
          stdio: 'ignore',
          shell: false,
          windowsHide: true,
          env: {
            ...process.env,
            MN_ZIP_PATH: stagedPath,
            MN_INSTALL_DIR: installDir,
            MN_APP_EXE: appExe,
            MN_WAIT_PID: waitPid,
          },
        }
      );
      child.unref();
      this.appendLog('info', 'Updater', `Launched Windows Portable swap updater for ${path.basename(stagedPath)}`);
      return { action: 'restarting', stagedFilePath: stagedPath };
    }

    // linux-portable (.tar.gz)
    const shScript = `
TAR_PATH="$1"
INSTALL_DIR="$2"
APP_EXE="$3"
WAIT_PID="$4"
i=0
while [ "$i" -lt 80 ]; do
  if ! kill -0 "$WAIT_PID" 2>/dev/null; then break; fi
  sleep 0.25
  i=$((i + 1))
done
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT
tar -xzf "$TAR_PATH" -C "$TMP_DIR"
SRC_DIR="$TMP_DIR"
SUBCOUNT=$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 | wc -l)
FIRST_SUB=$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)
if [ "$SUBCOUNT" -eq 1 ] && [ -n "$FIRST_SUB" ]; then
  SRC_DIR="$FIRST_SUB"
fi
for ITEM in "$SRC_DIR"/*; do
  [ -e "$ITEM" ] || continue
  NAME=$(basename "$ITEM")
  case "$NAME" in
    tools|temp|logs|updates|session.json|portable.txt) continue ;;
  esac
  rm -rf "$INSTALL_DIR/$NAME"
  cp -a "$ITEM" "$INSTALL_DIR/$NAME"
done
if [ -n "$APP_EXE" ] && [ -x "$APP_EXE" ]; then
  nohup "$APP_EXE" >/dev/null 2>&1 &
fi
`;
    const child = spawn('/bin/sh', ['-c', shScript, '--', stagedPath, installDir, appExe, waitPid], {
      detached: true,
      stdio: 'ignore',
      shell: false,
    });
    child.unref();
    this.appendLog('info', 'Updater', `Launched Linux Portable swap updater for ${path.basename(stagedPath)}`);
    return { action: 'restarting', stagedFilePath: stagedPath };
  }
}
