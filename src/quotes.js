import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const BASE_URL = 'https://quotes.toscrape.com';
const MAX_PAGES = 100;
const TIMEOUT = 15_000;

async function loadPage(page, pageNumber, timeout, action) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) => {
        const url = new URL(response.url());

        return (
          url.origin === BASE_URL &&
          url.pathname === '/api/quotes' &&
          url.searchParams.get('page') === String(pageNumber)
        );
      },
      { timeout },
    ),
    action(),
  ]);

  if (!response.ok()) {
    throw new Error(
      `Ошибка загрузки страницы ${pageNumber}: HTTP ${response.status()}`,
    );
  }

  const data = await response.json();
  return data;
}

async function collectQuotes(page, firstTimeout) {
  let expectedCount = 0;

  for (let pageNumber = 1; pageNumber <= MAX_PAGES; pageNumber++) {
    const timeout = pageNumber === 1 ? firstTimeout : TIMEOUT;
    const data = await loadPage(page, pageNumber, timeout, async () => {
      if (pageNumber === 1) {
        const response = await page.goto(`${BASE_URL}/scroll`, {
          waitUntil: 'domcontentloaded',
          timeout,
        });

        if (!response?.ok()) {
          throw new Error('Не удалось открыть страницу');
        }

        await page.addStyleTag({
          content: '#loading { position: fixed !important; bottom: 0; left: 0; }',
        });
      } else {
        await page.evaluate(async () => {
          window.scrollTo(0, 0);

          await new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          });

          window.scrollTo(0, document.documentElement.scrollHeight);
        });
      }
    });

    expectedCount += data.quotes.length;

    await page.waitForFunction(
      (count) => document.querySelectorAll('.quote').length >= count,
      expectedCount,
      { timeout: TIMEOUT },
    );

    console.log(
      `Страница ${pageNumber}: загружено карточек ${expectedCount}`,
    );

    if (!data.has_next) {
      const quotes = await page.locator('.quote').evaluateAll((cards) =>
        cards.map((card) => ({
          text: card.querySelector('.text')?.textContent?.trim() ?? '',
          author: card.querySelector('.author')?.textContent?.trim() ?? '',
          tags: Array.from(
            card.querySelectorAll('.tag'),
            (tag) => tag.textContent.trim(),
          ),
        })),
      );

      if (
        quotes.length === 0 ||
        quotes.some((quote) => !quote.text || !quote.author)
      ) {
        throw new Error('Цитаты отсутствуют или содержат пустые поля');
      }

      const unique = new Map();

      for (const quote of quotes) {
        const key = JSON.stringify([quote.text, quote.author]);

        if (!unique.has(key)) {
          unique.set(key, quote);
        }
      }

      return [...unique.values()];
    }
  }

  throw new Error(`Превышен предел ${MAX_PAGES} страниц`);
}

export async function scrape(signal) {
  signal?.throwIfAborted();
  const browser = await chromium.launch({ headless: true, timeout: TIMEOUT });
  const cancel = () => browser.close().catch(() => {});
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const attempts = signal ? 6 : 1;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      signal?.throwIfAborted();
      const page = await browser.newPage();
      try {
        // The external stylesheet can block scripts that load the first quotes.
        await page.route(/^https?:\/\/fonts\.(?:googleapis|gstatic)\.com\//i,
          route => route.abort('blockedbyclient'));
        return await collectQuotes(page, signal ? 30_000 : TIMEOUT);
      } catch (error) {
        const transient = error.name === 'TimeoutError' || error.message.includes('net::ERR_');
        if (!transient || attempt === attempts || signal?.aborted) throw error;
        console.warn(`Попытка ${attempt}: ${error.message}. Повтор сбора.`);
      } finally {
        await page.close();
      }
      await delay(1000 * attempt, undefined, { signal });
    }
  } finally {
    signal?.removeEventListener('abort', cancel);
    await browser.close();
  }
}
