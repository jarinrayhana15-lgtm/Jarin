export type DiffLineType = 'same' | 'add' | 'remove';

export interface DiffLine {
  type: DiffLineType;
  text: string;
  oldNum?: number;
  newNum?: number;
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
}

const MAX_LCS_CELLS = 250_000;

export function computeLineDiff(before: string, after: string): DiffResult {
  const oldLines = before === '' ? [] : before.replace(/\r\n/g, '\n').split('\n');
  const newLines = after === '' ? [] : after.replace(/\r\n/g, '\n').split('\n');

  const n = oldLines.length;
  const m = newLines.length;

  // Trim shared prefix and suffix to keep LCS table tiny and fast
  let start = 0;
  while (start < n && start < m && oldLines[start] === newLines[start]) {
    start++;
  }

  let endOld = n - 1;
  let endNew = m - 1;
  while (endOld >= start && endNew >= start && oldLines[endOld] === newLines[endNew]) {
    endOld--;
    endNew--;
  }

  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;

  for (let i = 0; i < start; i++) {
    lines.push({ type: 'same', text: oldLines[i], oldNum: i + 1, newNum: i + 1 });
  }

  const midOldLen = Math.max(0, endOld - start + 1);
  const midNewLen = Math.max(0, endNew - start + 1);

  if (midOldLen === 0) {
    for (let j = start; j <= endNew; j++) {
      lines.push({ type: 'add', text: newLines[j], newNum: j + 1 });
      added++;
    }
  } else if (midNewLen === 0) {
    for (let i = start; i <= endOld; i++) {
      lines.push({ type: 'remove', text: oldLines[i], oldNum: i + 1 });
      removed++;
    }
  } else if (midOldLen * midNewLen > MAX_LCS_CELLS) {
    // Fallback for huge files to prevent UI stalls
    for (let i = start; i <= endOld; i++) {
      lines.push({ type: 'remove', text: oldLines[i], oldNum: i + 1 });
      removed++;
    }
    for (let j = start; j <= endNew; j++) {
      lines.push({ type: 'add', text: newLines[j], newNum: j + 1 });
      added++;
    }
  } else {
    const dp: Int32Array[] = Array.from(
      { length: midOldLen + 1 },
      () => new Int32Array(midNewLen + 1)
    );

    for (let i = midOldLen - 1; i >= 0; i--) {
      const a = oldLines[start + i];
      for (let j = midNewLen - 1; j >= 0; j--) {
        if (a === newLines[start + j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < midOldLen && j < midNewLen) {
      if (oldLines[start + i] === newLines[start + j]) {
        lines.push({
          type: 'same',
          text: oldLines[start + i],
          oldNum: start + i + 1,
          newNum: start + j + 1,
        });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        lines.push({ type: 'remove', text: oldLines[start + i], oldNum: start + i + 1 });
        removed++;
        i++;
      } else {
        lines.push({ type: 'add', text: newLines[start + j], newNum: start + j + 1 });
        added++;
        j++;
      }
    }

    while (i < midOldLen) {
      lines.push({ type: 'remove', text: oldLines[start + i], oldNum: start + i + 1 });
      removed++;
      i++;
    }
    while (j < midNewLen) {
      lines.push({ type: 'add', text: newLines[start + j], newNum: start + j + 1 });
      added++;
      j++;
    }
  }

  for (let i = endOld + 1; i < n; i++) {
    const newIndex = endNew + 1 + (i - (endOld + 1));
    lines.push({ type: 'same', text: oldLines[i], oldNum: i + 1, newNum: newIndex + 1 });
  }

  return { lines, added, removed };
}
