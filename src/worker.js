import { PutObjectCommand } from '@aws-sdk/client-s3';
import { DeleteMessageCommand, ReceiveMessageCommand } from '@aws-sdk/client-sqs';
import { setTimeout as delay } from 'node:timers/promises';
import { connect } from './cloud.js';
import { processJob } from './jobs.js';
import { scrape } from './quotes.js';

const { sqs, s3, QueueUrl, Bucket } = await connect();
console.log('Waiting for jobs');

while (true) {
  try {
    const { Messages } = await sqs.send(new ReceiveMessageCommand({
      QueueUrl, MaxNumberOfMessages: 1, WaitTimeSeconds: 10,
    }));
    if (!Messages?.length) continue;

    // Stop before the 300-second visibility timeout allows another delivery.
    const abortSignal = AbortSignal.timeout(240_000);
    const key = await processJob(Messages[0], {
      scrape: () => scrape(abortSignal),
      put: (Key, Body) => s3.send(new PutObjectCommand({
        Bucket, Key, Body, ContentType: 'application/json',
      }), { abortSignal }),
      remove: ReceiptHandle => sqs.send(new DeleteMessageCommand({
        QueueUrl, ReceiptHandle,
      }), { abortSignal }),
    });
    console.log(`Stored s3://${Bucket}/${key} and deleted message`);
  } catch (error) {
    console.error('Worker error:', error.message);
    await delay(2000);
  }
}
