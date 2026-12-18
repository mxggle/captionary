import { expect, it } from 'vitest';
import { readInBatches } from './readings';

it('reads past the service worker’s 5,000-line cap in order', async () => {
  const lines = Array.from({ length: 5001 }, (_, i) => String(i));
  const result = await readInBatches(
    lines,
    async (batch) => {
      expect(batch.length).toBeLessThanOrEqual(500);
      return batch.slice(0, 5000);
    },
    () => true,
  );
  expect(result).toEqual(lines);
});

it('stops requesting batches after the document changes', async () => {
  let active = true;
  const result = await readInBatches(
    Array<string>(501).fill('東京'),
    async (batch) => {
      active = false;
      return batch;
    },
    () => active,
  );
  expect(result).toHaveLength(500);
});
