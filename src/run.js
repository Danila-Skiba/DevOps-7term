import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { GetQueueAttributesCommand, SendMessageCommand } from '@aws-sdk/client-sqs';
import { connect } from './cloud.js';
import { resultKey, validateQuotes } from './jobs.js';

const { sqs, s3, QueueUrl, Bucket } = await connect();
const jobId = randomUUID();
const Key = resultKey(jobId);
const abortSignal = AbortSignal.timeout(270_000);
await sqs.send(new SendMessageCommand({
  QueueUrl, MessageBody: JSON.stringify({ jobId }),
}), { abortSignal });
console.log(`Sent job ${jobId}`);

async function waitForResult() {
  while (true) {
    try {
      const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }), { abortSignal });
      const quotes = JSON.parse(await Body.transformToString());
      validateQuotes(quotes);
      console.log(`Validated ${quotes.length} quotes in s3://${Bucket}/${Key}`);
      return;
    } catch (error) {
      if (error.name !== 'NoSuchKey' && error.$metadata?.httpStatusCode !== 404) throw error;
    }
    await delay(1000, undefined, { signal: abortSignal });
  }
}

await waitForResult();
const AttributeNames = ['ApproximateNumberOfMessages', 'ApproximateNumberOfMessagesNotVisible'];
while (true) {
  const { Attributes } = await sqs.send(new GetQueueAttributesCommand({
    QueueUrl, AttributeNames,
  }), { abortSignal });
  if (AttributeNames.every(name => Attributes?.[name] === '0')) break;
  await delay(1000, undefined, { signal: abortSignal });
}
console.log('Queue empty (visible=0, in flight=0)');
