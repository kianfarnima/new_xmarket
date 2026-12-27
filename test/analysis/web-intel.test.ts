import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearWebIntelCache,
  extractFigureCandidates,
  researchExtract,
  researchSearch,
  webIntelStatus,
} from '../../src/web-intel.ts';
import { RESEARCH_CATALOG, findResearchCatalog } from '../../src/research-catalog.ts';

const realFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = realFetch;
  clearWebIntelCache();
});

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    return handler(url, init);
  }) as typeof fetch;
}

test('webIntelStatus reports configured and missing providers', () => {
  const none = webIntelStatus({});
  assert.equal(none.ready, false);
  assert.deepEqual(none.missing, ['TAVILY_API_KEY', 'FIRECRAWL_API_KEY']);

  const tavilyOnly = webIntelStatus({ TAVILY_API_KEY: ' test ' });
  assert.equal(tavilyOnly.ready, true);
  assert.deepEqual(tavilyOnly.providers, { tavily: true, firecrawl: false });
  assert.deepEqual(tavilyOnly.missing, ['FIRECRAWL_API_KEY']);
});

test('researchSearch combines Tavily and Firecrawl and deduplicates URLs', async () => {
  const seenHeaders: string[] = [];
  mockFetch((url, init) => {
    const headers = init?.headers as Record<string, string>;
    seenHeaders.push(`${url}|${headers?.Authorization || ''}`);
    if (url.includes('api.tavily.com/search')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: 'Alumina index',
              url: 'https://news.metal.com/a?utm_source=x',
              content: 'SMM alumina index at 2635.88 CNY/t',
              published_date: '2026-12-15T10:00:00Z',
              score: 0.92,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.includes('api.firecrawl.dev/v2/search')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            web: [
              { title: 'Duplicate', url: 'https://news.metal.com/a/', description: 'dup' },
              { title: 'Hongqiao price', url: 'https://example.org/hq', description: 'A00 19950 CNY/t', date: '2026-12-14' },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response('not found', { status: 404 });
  });

  const out = await researchSearch(
    { TAVILY_API_KEY: 'test-tavily', FIRECRAWL_API_KEY: 'test-firecrawl' },
    'unique combined query 1',
    { limit: 5 },
  );
  assert.equal(out.providers.tavily.ok, true);
  assert.equal(out.providers.tavily.count, 1);
  assert.equal(out.providers.firecrawl.ok, true);
  assert.equal(out.providers.firecrawl.count, 2);
  assert.equal(out.results.length, 2);
  assert.equal(out.results[0].provider, 'tavily');
  assert.equal(out.results[0].domain, 'news.metal.com');
  assert.equal(out.results[1].provider, 'firecrawl');
  assert.equal(out.results[1].domain, 'example.org');
  assert.ok(seenHeaders.some((h) => h.includes('Bearer test-tavily')));
  assert.ok(seenHeaders.some((h) => h.includes('Bearer test-firecrawl')));
});

test('researchExtract falls back to Tavily extract and extracts unit candidates', async () => {
  mockFetch((url) => {
    if (url.includes('api.firecrawl.dev/v2/scrape')) {
      return new Response(JSON.stringify({ success: false, error: 'blocked' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.includes('api.tavily.com/extract')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              url: 'https://example.com/alumina',
              title: 'Alumina daily',
              raw_content: 'The SMM alumina index stood at 2,635.88 CNY/t on 15 December 2026. Social inventory was 320 kt.',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response('not found', { status: 404 });
  });

  const out = await researchExtract(
    { TAVILY_API_KEY: 'test-tavily', FIRECRAWL_API_KEY: 'test-firecrawl' },
    { urls: ['https://example.com/alumina'] },
  );
  assert.equal(out.documents.length, 1);
  assert.equal(out.documents[0].via, 'tavily');
  assert.ok(out.errors.some((e) => e.startsWith('firecrawl')));

  const figures = extractFigureCandidates(out.documents[0].markdown);
  assert.ok(figures.some((f) => f.unit === 'CNY/t' && f.value === 2635.88));
  assert.ok(figures.some((f) => f.unit === 'kt' && f.value === 320));
});

test('research catalog covers terminal SMM rows and platform data gaps', () => {
  const ids = new Set(RESEARCH_CATALOG.map((e) => e.id));
  for (const id of [
    'smm_ao',
    'smm_al',
    'YANGSHAN_PREM',
    'CN_POWER',
    'CAUSTIC_SODA',
    'CN_AL_SOCIAL',
    'CN_AO_CAP',
    'CN_AO_RUN',
    'CN_AL_RUN',
    'USDCNY_FIX',
    'LME_IV_3M',
    'AO_FOB_CN',
    'COTR_MM_NET',
  ]) {
    assert.ok(ids.has(id), `missing catalog entry ${id}`);
  }
  assert.ok((findResearchCatalog('smm_ao')?.queries.length ?? 0) >= 1);
});
