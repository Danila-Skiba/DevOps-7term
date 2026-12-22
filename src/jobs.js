export function resultKey(jobId) {
  if (typeof jobId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(jobId)) {
    throw new Error('Expected a UUID v4 jobId');
  }
  return `results/${jobId}.json`;
}

export function validateQuotes(quotes) {
  if (!Array.isArray(quotes) || !quotes.length || quotes.some(q =>
    typeof q?.text !== 'string' || !q.text.trim() ||
    typeof q.author !== 'string' || !q.author.trim() ||
    !Array.isArray(q.tags) || q.tags.some(tag => typeof tag !== 'string')
  )) {
    throw new Error('Invalid quotes');
  }
}

export async function processJob(message, { scrape, put, remove }) {
  const key = resultKey(JSON.parse(message.Body)?.jobId);
  if (!message.ReceiptHandle) throw new Error('Missing receipt');
  const quotes = await scrape();
  validateQuotes(quotes);
  await put(key, JSON.stringify(quotes));
  await remove(message.ReceiptHandle);
  return key;
}
