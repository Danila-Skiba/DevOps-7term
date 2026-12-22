import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { processJob } from '../src/jobs.js';

const jobId = randomUUID();
const message = { Body: JSON.stringify({ jobId }), ReceiptHandle: 'receipt' };
const quotes = [{ text: 'A', author: 'B', tags: [] }];

test('delete only after the write resolves', async () => {
  const calls = [];
  await processJob(message, {
    scrape: async () => quotes,
    put: async (key, body) => {
      await Promise.resolve();
      calls.push([key, JSON.parse(body)]);
    },
    remove: async receipt => calls.push(receipt),
  });
  assert.deepEqual(calls, [[`results/${jobId}.json`, quotes], 'receipt']);
});

test('S3 failure leaves the message for redelivery', async () => {
  let removed = false;
  await assert.rejects(processJob(message, {
    scrape: async () => quotes,
    put: async () => { throw new Error('S3 failure'); },
    remove: async () => { removed = true; },
  }), /S3 failure/);
  assert.equal(removed, false);
});

test('reject invalid jobs and empty results before writing', async () => {
  await assert.rejects(processJob({ ...message, Body: '{}' }, {}), /UUID/);
  await assert.rejects(processJob(message, { scrape: async () => [] }), /Invalid quotes/);
});
