import { S3Client } from '@aws-sdk/client-s3';
import { GetQueueUrlCommand, SQSClient } from '@aws-sdk/client-sqs';

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export async function connect() {
  const config = {
    endpoint: required('AWS_ENDPOINT_URL'),
    region: required('AWS_REGION'),
    credentials: {
      accessKeyId: required('AWS_ACCESS_KEY_ID'),
      secretAccessKey: required('AWS_SECRET_ACCESS_KEY'),
    },
    requestHandler: { connectionTimeout: 5000, requestTimeout: 20000, throwOnRequestTimeout: true },
  };
  const Bucket = required('BUCKET_NAME');
  const sqs = new SQSClient({ ...config, useQueueUrlAsEndpoint: false });
  const s3 = new S3Client({ ...config, forcePathStyle: true });
  const { QueueUrl } = await sqs.send(new GetQueueUrlCommand({
    QueueName: required('QUEUE_NAME'),
  }));
  if (!QueueUrl) throw new Error('Missing queue URL');
  return { sqs, s3, QueueUrl, Bucket };
}
