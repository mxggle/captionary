/** Keep requests below the worker's line limit and stop when the reader changes documents. */
export async function readInBatches<T>(lines: string[], read: (batch: string[]) => Promise<T[]>, active: () => boolean): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; active() && i < lines.length; i += 500) {
    out.push(...(await read(lines.slice(i, i + 500))));
  }
  return out;
}
