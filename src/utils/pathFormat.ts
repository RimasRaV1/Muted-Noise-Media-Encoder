export interface ParsedPathParts {
  sep: '\\' | '/';
  root: string;
  dirs: string[];
  fileName: string;
  stem: string;
  ext: string;
}

export function parsePathParts(rawPath: string): ParsedPathParts {
  const sep: '\\' | '/' = rawPath.includes('\\') ? '\\' : '/';
  let root = '';
  let rest = rawPath;

  // 1) UNC network share: \\SERVER\Share\...
  const uncMatch = rawPath.match(/^(\\\\[^\\/]+\\[^\\/]+\\?)(.*)$/);
  if (uncMatch) {
    root = uncMatch[1].endsWith('\\') ? uncMatch[1] : `${uncMatch[1]}\\`;
    rest = uncMatch[2].replace(/^[\\/]+/, '');
  } else {
    // 2) Windows drive root: C:\... or C:/...
    const driveMatch = rawPath.match(/^([a-zA-Z]:[\\/])(.*)$/);
    if (driveMatch) {
      root = driveMatch[1];
      rest = driveMatch[2].replace(/^[\\/]+/, '');
    } else if (rawPath.startsWith('/')) {
      // 3) POSIX root: /...
      root = '/';
      rest = rawPath.replace(/^\/+/, '');
    }
  }

  const segments = rest.split(/[\\/]+/).filter(Boolean);
  const fileName = segments.length > 0 ? segments[segments.length - 1] : '';
  const dirs = segments.length > 1 ? segments.slice(0, -1) : [];

  let stem = fileName;
  let ext = '';
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot > 0 && lastDot < fileName.length - 1 && fileName.length - lastDot <= 12) {
    stem = fileName.slice(0, lastDot);
    ext = fileName.slice(lastDot);
  }

  return { sep, root, dirs, fileName, stem, ext };
}

function truncateMiddleStem(
  stem: string,
  ext: string,
  maxWidthPx: number,
  measureText: (text: string) => number
): string {
  if (!stem) return ext;
  if (measureText(`…${ext}`) > maxWidthPx) {
    return ext || stem.slice(0, 1);
  }

  // Binary search longest prefix of stem such that prefix + '…' + ext fits
  let lo = 1;
  let hi = stem.length;
  let best = '';
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = `${stem.slice(0, mid)}…${ext}`;
    if (measureText(candidate) <= maxWidthPx) {
      best = candidate;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best || `…${ext}`;
}

/**
 * Formats a file path to fit within `maxWidthPx` using strict user-specified priorities:
 * 1. Always keep file extension (.mkv, .mp4, etc.)
 * 2. Keep filename (or at least its beginning + '…' + extension if it does not fit)
 * 3. Keep full path if it fits; otherwise prioritize:
 *    (a) root / drive / UNC share (e.g. \\SERVER\Public\, C:\, /)
 *    (b) final immediate parent directory (e.g. Jachtklubas\)
 *    (c) remaining middle directories as space allows, collapsing omitted segments into '…'
 */
export function formatPriorityPath(
  rawPath: string,
  maxWidthPx: number,
  measureText: (text: string) => number
): string {
  if (!rawPath || maxWidthPx <= 12) return rawPath;

  // Full path fits cleanly — show everything
  if (measureText(rawPath) <= maxWidthPx) {
    return rawPath;
  }

  const { sep, root, dirs, fileName, stem, ext } = parsePathParts(rawPath);
  if (!fileName) {
    // Path ends with separator or only root
    return truncateMiddleStem(rawPath, '', maxWidthPx, measureText);
  }

  // Priority 1 & 2: If even filename + extension alone cannot fit, keep extension + longest filename prefix
  if (measureText(fileName) > maxWidthPx) {
    return truncateMiddleStem(stem, ext, maxWidthPx, measureText);
  }

  // Filename fits completely. Now build directory context in exact priority order: 3a -> 3b -> 3c.
  let best = fileName;

  if (dirs.length === 0) {
    const withRoot = `${root}${fileName}`;
    return measureText(withRoot) <= maxWidthPx ? withRoot : fileName;
  }

  const lastDir = dirs[dirs.length - 1];
  const middleDirs = dirs.slice(0, -1);

  // Priority 3a: Root / Drive / UNC share + … + filename
  let rootFits = false;
  if (root) {
    const withRootOnly = `${root}…${sep}${fileName}`;
    if (measureText(withRootOnly) <= maxWidthPx) {
      best = withRootOnly;
      rootFits = true;
    }
  }

  // Priority 3b: Root + … + final parent folder + filename
  const buildCandidate = (leftParts: string[], rightParts: string[], hasOmitted: boolean): string => {
    const chunks: string[] = [];
    if (leftParts.length > 0) chunks.push(leftParts.join(sep));
    if (hasOmitted) chunks.push('…');
    if (rightParts.length > 0) chunks.push(rightParts.join(sep));
    chunks.push(fileName);
    return `${root}${chunks.join(sep)}`;
  };

  const withRootAndLastDir = buildCandidate([], [lastDir], middleDirs.length > 0);
  if (measureText(withRootAndLastDir) <= maxWidthPx) {
    best = withRootAndLastDir;

    // Priority 3c: Fill in remaining middle folders while staying within maxWidthPx
    const leftKept: string[] = [];
    const rightKept: string[] = [lastDir];
    let leftIdx = 0;
    let rightIdx = middleDirs.length - 1;
    let preferRight = true;

    while (leftIdx <= rightIdx) {
      let added = false;
      const tryOrder: ('right' | 'left')[] = preferRight ? ['right', 'left'] : ['left', 'right'];

      for (const side of tryOrder) {
        if (side === 'right') {
          const nextRight = [middleDirs[rightIdx], ...rightKept];
          const remaining = rightIdx - leftIdx;
          const cand = buildCandidate(leftKept, nextRight, remaining > 0);
          if (measureText(cand) <= maxWidthPx) {
            rightKept.unshift(middleDirs[rightIdx]);
            rightIdx -= 1;
            best = cand;
            added = true;
            preferRight = false;
            break;
          }
        } else {
          const nextLeft = [...leftKept, middleDirs[leftIdx]];
          const remaining = rightIdx - leftIdx;
          const cand = buildCandidate(nextLeft, rightKept, remaining > 0);
          if (measureText(cand) <= maxWidthPx) {
            leftKept.push(middleDirs[leftIdx]);
            leftIdx += 1;
            best = cand;
            added = true;
            preferRight = true;
            break;
          }
        }
      }

      if (!added) break;
    }

    return best;
  }

  // If root did not fit with lastDir, check if …\lastDir\fileName fits when root itself didn't fit
  if (!rootFits) {
    const withLastDirOnly = `…${sep}${lastDir}${sep}${fileName}`;
    if (measureText(withLastDirOnly) <= maxWidthPx) {
      return withLastDirOnly;
    }
  }

  return best;
}
