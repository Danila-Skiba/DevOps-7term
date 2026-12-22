import { mkdir, rm, writeFile } from 'node:fs/promises';
import { scrape } from './quotes.js';

const result = 'out/result.json';
try {
  await mkdir('out', { recursive: true });
  await rm(result, { force: true });
  const quotes = await scrape();
  await writeFile(result, JSON.stringify(quotes, null, 2) + '\n', 'utf8');
} catch (error) {
  console.error('Ошибка скрапера:', error.message);
  process.exitCode = 1;
}
