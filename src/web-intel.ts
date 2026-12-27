// Shared web-intelligence client for the platform: Tavily (search + extract) and
// Firecrawl (search + scrape). Runs in Node and in the Cloudflare Worker: it uses
// only fetch/AbortSignal/Map, no Node built-ins.
//
// Keys are read from the environment: TAVILY_API_KEY, FIRECRAWL_API_KEY.
// They must be stored as secrets (Freebuff → Settings → Project settings → Secrets).
// Never hardcode a key here.

export interface WebIntelEnv {
  TAVILY_API_KEY?: string;
  FIRECRAWL_API_KEY?: string;
}

export type WebProvider = 'tavily' | 'firecrawl';

export interface WebIntelStatus {
  ready: boolean;
  providers: { tavily: boolean; firecrawl: boolean };
  missing: string[];
  endpoints: { tavily: string; firecrawl: string };
}

export interface WebSearchOptions {
  limit?: number;
  topic?: 'general' | 'news';
  searchDepth?: 'basic' | 'advanced';
  days?: number;
  timeoutMs?: number;
}

export interface WebSearchHit {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  provider: WebProvider;
  publishedAt?: string;
  score?: number;
}

export interface ProviderOutcome {
  configured: boolean;
  ok: boolean;
  count: number;
  error?: string;
}

export interface WebSearchResult {
  query: string;
  generatedAt: string;
  results: WebSearchHit[];
  providers: { tavily: ProviderOutcome; firecrawl: ProviderOutcome };
}

export interface WebDocument {
  url: string;
  title: string;
  markdown: string;
  via: WebProvider;
  links?: string[];
}

export interface FigureCandidate {
  value: number;
  unit: string;
  context: string;
  url?: string;
}

export interface ResearchExtractOptions {
  urls?: string[];
  query?: string;
  limit?: number;
  maxChars?: number;
  topic?: 'general' | 'news';
}

export interface ResearchExtractResult {
  query?: string;
  generatedAt: string;
  documents: WebDocument[];
  errors: string[];
  searched?: WebSearchResult;
}

export interface ResearchInstrumentDef {
  id: string;
  label: string;
  unit: string;
  queries: string[];
}

export interface ResearchInstrumentOptions {
  extract?: boolean;
  limit?: number;
  scrapeLimit?: number;
  maxChars?: number;
  topic?: 'general' | 'news';
}

export interface ResearchInstrumentResult {
  id: string;
  label: string;
  unit: string;
  generatedAt: string;
  queries: string[];
  providers: WebSearchResult['providers'];
  results: WebSearchHit[];
  documents: WebDocument[];
  figures: FigureCandidate[];
  errors: string[];
}

const TAVILY_BASE = 'https://api.tavily.com';
const FIRECRAWL_BASE = 'https://api.firecrawl.dev/v2';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function trimKey(value: string | undefined): string {
  return String(value || '').trim();
}

export function webIntelStatus(env: WebIntelEnv): WebIntelStatus {
  const tavily = Boolean(trimKey(env?.TAVILY_API_KEY));
  const firecrawl = Boolean(trimKey(env?.FIRECRAWL_API_KEY));
  const missing: string[] = [];
  if (!tavily) missing.push('TAVILY_API_KEY');
  if (!firecrawl) missing.push('FIRECRAWL_API_KEY');
  return {
    ready: tavily || firecrawl,
    providers: { tavily, firecrawl },
    missing,
    endpoints: { tavily: TAVILY_BASE, firecrawl: FIRECRAWL_BASE },
  };
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// --------------------------------------------------------------------------- small in-memory TTL cache
const cache = new Map<string, { exp: number; value: unknown }>();
const CACHE_LIMIT = 180;

export function clearWebIntelCache(): void {
  cache.clear();
}

function cacheGet<T>(key: string): T | null {
  const row = cache.get(key);
  if (!row) return null;
  if (row.exp <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return row.value as T;
}

function cacheSet(key: string, value: unknown, ttlMs: number): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { exp: Date.now() + ttlMs, value });
}

// --------------------------------------------------------------------------- helpers
function cleanText(value: unknown, max = 500): string {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function safeHttpUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    for (const key of Array.from(u.searchParams.keys())) {
      if (/^utm_/i.test(key) || key === 'gclid' || key === 'fbclid') u.searchParams.delete(key);
    }
    return u.toString().replace(/\/+$/, '');
  } catch {
    return raw.trim().replace(/\/+$/, '');
  }
}

function domainOf(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeDate(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    return new Date(ms).toISOString();
  }
  const s = String(raw).trim();
  if (!s) return undefined;
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
}

class NonRetryableError extends Error {}

async function postJson<T>(
  url: string,
  key: string,
  body: unknown,
  opts: { label: string; timeoutMs?: number; attempts?: number },
): Promise<T> {
  const attempts = Math.max(1, opts.attempts ?? 2);
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) await sleep(700 * attempt);
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      });
      if (r.status === 429 || r.status >= 500) {
        const retryAfter = Number(r.headers.get('retry-after'));
        lastErr = new Error(`${opts.label} HTTP ${r.status}`);
        if (attempt < attempts - 1) {
          if (Number.isFinite(retryAfter) && retryAfter > 0) await sleep(Math.min(2500, retryAfter * 1000));
          continue;
        }
        throw lastErr;
      }
      if (!r.ok) {
        const detail = await r.text().catch(() => '');
        throw new NonRetryableError(
          `${opts.label} HTTP ${r.status}${detail ? `: ${detail.replace(/\s+/g, ' ').slice(0, 160)}` : ''}`,
        );
      }
      return (await r.json()) as T;
    } catch (e) {
      if (e instanceof NonRetryableError) throw e;
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastErr || new Error(`${opts.label} failed`);
}

// --------------------------------------------------------------------------- Tavily
export async function tavilySearch(
  env: WebIntelEnv,
  query: string,
  opts: WebSearchOptions = {},
): Promise<WebSearchHit[]> {
  const key = trimKey(env?.TAVILY_API_KEY);
  if (!key) throw new Error('TAVILY_API_KEY is not set');
  const q = query.trim();
  if (!q) throw new Error('query is required');
  const limit = clamp(opts.limit ?? 8, 1, 20);
  const topic = opts.topic === 'news' ? 'news' : 'general';
  const cacheKey = `tavily:search:${topic}:${limit}:${q}`;
  const cached = cacheGet<WebSearchHit[]>(cacheKey);
  if (cached) return cached;

  const body: Record<string, unknown> = {
    query: q,
    max_results: limit,
    search_depth: opts.searchDepth === 'advanced' ? 'advanced' : 'basic',
    topic,
    include_answer: false,
  };
  if (topic === 'news' && opts.days) body.days = clamp(opts.days, 1, 30);

  const j = await postJson<{
    results?: Array<{ title?: string; url?: string; content?: string; score?: number; published_date?: string }>;
  }>(`${TAVILY_BASE}/search`, key, body, {
    label: 'Tavily search',
    timeoutMs: opts.timeoutMs ?? 25_000,
  });

  const hits: WebSearchHit[] = [];
  for (const item of j.results || []) {
    const url = safeHttpUrl(item.url);
    if (!url) continue;
    hits.push({
      title: cleanText(item.title, 240) || domainOf(url),
      url,
      domain: domainOf(url),
      snippet: cleanText(item.content, 600),
      provider: 'tavily',
      publishedAt: normalizeDate(item.published_date),
      score: typeof item.score === 'number' && Number.isFinite(item.score) ? item.score : undefined,
    });
  }
  cacheSet(cacheKey, hits, 10 * 60_000);
  return hits;
}

export async function tavilyExtract(
  env: WebIntelEnv,
  urls: string[],
  opts: { timeoutMs?: number } = {},
): Promise<WebDocument[]> {
  const key = trimKey(env?.TAVILY_API_KEY);
  if (!key) throw new Error('TAVILY_API_KEY is not set');
  const clean = Array.from(new Set(urls.map(safeHttpUrl).filter(Boolean))).slice(0, 10);
  if (clean.length === 0) return [];
  const cacheKey = `tavily:extract:${clean.join('|')}`;
  const cached = cacheGet<WebDocument[]>(cacheKey);
  if (cached) return cached;

  const j = await postJson<{
    results?: Array<{ url?: string; raw_content?: string; title?: string }>;
    failed_results?: Array<{ url?: string; error?: string }>;
  }>(`${TAVILY_BASE}/extract`, key, { urls: clean, format: 'markdown' }, {
    label: 'Tavily extract',
    timeoutMs: opts.timeoutMs ?? 45_000,
  });

  const docs: WebDocument[] = [];
  for (const item of j.results || []) {
    const url = safeHttpUrl(item.url);
    const markdown = String(item.raw_content || '').trim();
    if (!url || !markdown) continue;
    docs.push({ url, title: cleanText(item.title, 240) || domainOf(url), markdown, via: 'tavily' });
  }
  cacheSet(cacheKey, docs, 30 * 60_000);
  return docs;
}

// --------------------------------------------------------------------------- Firecrawl
interface FirecrawlSearchItem {
  title?: string;
  url?: string;
  description?: string;
  snippet?: string;
  date?: string;
  publishedDate?: string;
}

export async function firecrawlSearch(
  env: WebIntelEnv,
  query: string,
  opts: WebSearchOptions = {},
): Promise<WebSearchHit[]> {
  const key = trimKey(env?.FIRECRAWL_API_KEY);
  if (!key) throw new Error('FIRECRAWL_API_KEY is not set');
  const q = query.trim();
  if (!q) throw new Error('query is required');
  const limit = clamp(opts.limit ?? 8, 1, 20);
  const topic = opts.topic === 'news' ? 'news' : 'general';
  const cacheKey = `firecrawl:search:${topic}:${limit}:${q}`;
  const cached = cacheGet<WebSearchHit[]>(cacheKey);
  if (cached) return cached;

  const j = await postJson<{
    success?: boolean;
    data?: { web?: FirecrawlSearchItem[]; news?: FirecrawlSearchItem[] } | FirecrawlSearchItem[];
    error?: string;
  }>(`${FIRECRAWL_BASE}/search`, key, {
    query: q,
    limit,
    sources: topic === 'news' ? ['web', 'news'] : ['web'],
  }, {
    label: 'Firecrawl search',
    timeoutMs: opts.timeoutMs ?? 35_000,
  });

  if (j.success === false) throw new Error(j.error || 'Firecrawl search failed');
  const data = j.data;
  const items: FirecrawlSearchItem[] = Array.isArray(data)
    ? data
    : [...(data?.web || []), ...(topic === 'news' ? data?.news || [] : [])];

  const hits: WebSearchHit[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const url = safeHttpUrl(item.url);
    if (!url) continue;
    const k = normalizeUrl(url);
    if (seen.has(k)) continue;
    seen.add(k);
    hits.push({
      title: cleanText(item.title, 240) || domainOf(url),
      url,
      domain: domainOf(url),
      snippet: cleanText(item.description || item.snippet, 600),
      provider: 'firecrawl',
      publishedAt: normalizeDate(item.date || item.publishedDate),
    });
  }
  cacheSet(cacheKey, hits, 10 * 60_000);
  return hits;
}

let lastFirecrawlAt = 0;
async function firecrawlThrottle(): Promise<void> {
  if (lastFirecrawlAt === 0) {
    lastFirecrawlAt = Date.now();
    return;
  }
  const wait = 1100 - (Date.now() - lastFirecrawlAt);
  if (wait > 0) await sleep(wait);
  lastFirecrawlAt = Date.now();
}

export async function firecrawlScrape(
  env: WebIntelEnv,
  url: string,
  opts: { timeoutMs?: number; links?: boolean } = {},
): Promise<WebDocument> {
  const key = trimKey(env?.FIRECRAWL_API_KEY);
  if (!key) throw new Error('FIRECRAWL_API_KEY is not set');
  const target = safeHttpUrl(url);
  if (!target) throw new Error('valid http(s) url is required');
  const cacheKey = `firecrawl:scrape:${target}`;
  const cached = cacheGet<WebDocument>(cacheKey);
  if (cached) return cached;

  await firecrawlThrottle();
  const j = await postJson<{
    success?: boolean;
    data?: {
      markdown?: string;
      links?: string[];
      metadata?: { title?: string; sourceURL?: string };
    };
    error?: string;
  }>(`${FIRECRAWL_BASE}/scrape`, key, {
    url: target,
    formats: opts.links === false ? ['markdown'] : ['markdown', 'links'],
    onlyMainContent: true,
    waitFor: 2500,
    timeout: 30_000,
  }, {
    label: 'Firecrawl scrape',
    timeoutMs: opts.timeoutMs ?? 50_000,
  });

  const markdown = String(j.data?.markdown || '').trim();
  if (j.success === false || !markdown) throw new Error(j.error || 'Firecrawl scrape returned no markdown');
  const doc: WebDocument = {
    url: target,
    title: cleanText(j.data?.metadata?.title, 240) || domainOf(target),
    markdown,
    via: 'firecrawl',
    links: Array.isArray(j.data?.links) ? j.data?.links.slice(0, 100) : [],
  };
  cacheSet(cacheKey, doc, 30 * 60_000);
  return doc;
}

// --------------------------------------------------------------------------- combined research
export async function researchSearch(
  env: WebIntelEnv,
  query: string,
  opts: WebSearchOptions = {},
): Promise<WebSearchResult> {
  const q = query.trim();
  if (!q) throw new Error('query is required');
  const limit = clamp(opts.limit ?? 8, 1, 20);
  const tavilyKey = trimKey(env?.TAVILY_API_KEY);
  const firecrawlKey = trimKey(env?.FIRECRAWL_API_KEY);

  const [tavily, firecrawl] = await Promise.allSettled([
    tavilyKey ? tavilySearch(env, q, { ...opts, limit }) : Promise.reject(new Error('TAVILY_API_KEY is not set')),
    firecrawlKey
      ? firecrawlSearch(env, q, { ...opts, limit })
      : Promise.reject(new Error('FIRECRAWL_API_KEY is not set')),
  ]);

  const providers: WebSearchResult['providers'] = {
    tavily: { configured: Boolean(tavilyKey), ok: false, count: 0 },
    firecrawl: { configured: Boolean(firecrawlKey), ok: false, count: 0 },
  };
  const results: WebSearchHit[] = [];
  const seen = new Set<string>();
  const add = (hits: WebSearchHit[]): void => {
    for (const hit of hits) {
      const k = normalizeUrl(hit.url);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      results.push(hit);
    }
  };

  if (tavily.status === 'fulfilled') {
    providers.tavily.ok = true;
    providers.tavily.count = tavily.value.length;
    add(tavily.value);
  } else {
    providers.tavily.error = errorMessage(tavily.reason);
  }
  if (firecrawl.status === 'fulfilled') {
    providers.firecrawl.ok = true;
    providers.firecrawl.count = firecrawl.value.length;
    add(firecrawl.value);
  } else {
    providers.firecrawl.error = errorMessage(firecrawl.reason);
  }

  const max = Math.min(40, limit * 2);
  return {
    query: q,
    generatedAt: new Date().toISOString(),
    results: results.slice(0, max),
    providers,
  };
}

function trimDocument(doc: WebDocument, maxChars: number): WebDocument {
  return {
    ...doc,
    markdown: doc.markdown.length > maxChars ? doc.markdown.slice(0, maxChars) : doc.markdown,
  };
}

export async function researchExtract(
  env: WebIntelEnv,
  opts: ResearchExtractOptions,
): Promise<ResearchExtractResult> {
  const limit = clamp(opts.limit ?? 4, 1, 8);
  const maxChars = clamp(opts.maxChars ?? 12_000, 500, 60_000);
  const errors: string[] = [];
  let searched: WebSearchResult | undefined;
  let urls = Array.from(new Set((opts.urls || []).map(safeHttpUrl).filter(Boolean)));

  if (urls.length === 0) {
    const query = String(opts.query || '').trim();
    if (!query) throw new Error('urls or query is required');
    searched = await researchSearch(env, query, { limit: Math.max(limit, 4), topic: opts.topic });
    urls = searched.results.map((r) => r.url);
  }
  urls = Array.from(new Set(urls.map(normalizeUrl))).slice(0, limit);
  if (urls.length === 0) {
    errors.push('no URLs found to extract');
    return { query: opts.query?.trim() || undefined, generatedAt: new Date().toISOString(), documents: [], errors, searched };
  }

  const documents: WebDocument[] = [];
  const fetched = new Set<string>();
  const firecrawlKey = trimKey(env?.FIRECRAWL_API_KEY);
  const tavilyKey = trimKey(env?.TAVILY_API_KEY);

  if (firecrawlKey) {
    for (const url of urls) {
      try {
        const doc = await firecrawlScrape(env, url);
        documents.push(trimDocument(doc, maxChars));
        fetched.add(url);
      } catch (e) {
        errors.push(`firecrawl ${url}: ${errorMessage(e)}`);
      }
    }
  }

  const pending = urls.filter((u) => !fetched.has(u));
  if (pending.length > 0) {
    if (tavilyKey) {
      try {
        const docs = await tavilyExtract(env, pending);
        for (const doc of docs) documents.push(trimDocument(doc, maxChars));
        if (docs.length === 0) errors.push('Tavily extract returned no documents');
      } catch (e) {
        errors.push(`tavily extract: ${errorMessage(e)}`);
      }
    } else {
      errors.push('TAVILY_API_KEY is not set (no fallback extract)');
    }
  }

  return {
    query: opts.query?.trim() || undefined,
    generatedAt: new Date().toISOString(),
    documents,
    errors,
    searched,
  };
}

// Deterministic numeric-candidate extraction with explicit units. Candidates are evidence
// for a human/analyst, never published to the terminal as a verified figure on their own.
export function extractFigureCandidates(markdown: string, max = 25): FigureCandidate[] {
  const text = String(markdown || '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ');
  if (!text) return [];
  const patterns: Array<{ re: RegExp; unit: string }> = [
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:CNY|RMB|yuan|Yuan)\s*(?:\/|per)\s*(?:t|tonne|ton|mt)\b/gi, unit: 'CNY/t' },
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:USD|US\$|\$)\s*(?:\/|per)\s*(?:t|tonne|ton|mt|dmt)\b/gi, unit: 'USD/t' },
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:CNY|RMB|yuan|Yuan)\s*(?:\/|per)\s*kWh\b/gi, unit: 'CNY/kWh' },
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:kt|thousand tonnes|thousand tons|thousand metric tons)\b/gi, unit: 'kt' },
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:Mt|million tonnes|million tons|million metric tons)\b/gi, unit: 'Mt' },
    { re: /([0-9][0-9,]*(?:\.[0-9]+)?)\s*lots\b/gi, unit: 'lots' },
  ];
  const out: FigureCandidate[] = [];
  const seen = new Set<string>();
  for (const { re, unit } of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const value = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(value) || value <= 0 || value > 1e12) continue;
      const key = `${unit}:${value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const start = Math.max(0, m.index - 70);
      const end = Math.min(text.length, m.index + m[0].length + 70);
      out.push({ value, unit, context: cleanText(text.slice(start, end), 220) });
      if (out.length >= max) return out;
    }
  }
  return out;
}

export async function researchInstrument(
  env: WebIntelEnv,
  def: ResearchInstrumentDef,
  opts: ResearchInstrumentOptions = {},
): Promise<ResearchInstrumentResult> {
  const limit = clamp(opts.limit ?? 6, 1, 15);
  const queries = def.queries.map((q) => q.trim()).filter(Boolean).slice(0, 3);
  const errors: string[] = [];
  const results: WebSearchHit[] = [];
  const seen = new Set<string>();
  const providers: WebSearchResult['providers'] = {
    tavily: { configured: Boolean(trimKey(env?.TAVILY_API_KEY)), ok: false, count: 0 },
    firecrawl: { configured: Boolean(trimKey(env?.FIRECRAWL_API_KEY)), ok: false, count: 0 },
  };

  for (const query of queries) {
    try {
      const s = await researchSearch(env, query, { limit, topic: opts.topic });
      providers.tavily.ok = providers.tavily.ok || s.providers.tavily.ok;
      providers.firecrawl.ok = providers.firecrawl.ok || s.providers.firecrawl.ok;
      providers.tavily.count += s.providers.tavily.count;
      providers.firecrawl.count += s.providers.firecrawl.count;
      if (s.providers.tavily.error) providers.tavily.error = s.providers.tavily.error;
      if (s.providers.firecrawl.error) providers.firecrawl.error = s.providers.firecrawl.error;
      for (const hit of s.results) {
        const k = normalizeUrl(hit.url);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        results.push(hit);
      }
    } catch (e) {
      errors.push(`${query}: ${errorMessage(e)}`);
    }
  }

  let documents: WebDocument[] = [];
  if (opts.extract !== false && results.length > 0) {
    const urls = results.slice(0, clamp(opts.scrapeLimit ?? 2, 0, 5)).map((r) => r.url);
    if (urls.length > 0) {
      try {
        const ext = await researchExtract(env, { urls, limit: urls.length, maxChars: opts.maxChars ?? 9000 });
        documents = ext.documents;
        errors.push(...ext.errors);
      } catch (e) {
        errors.push(`extract: ${errorMessage(e)}`);
      }
    }
  }

  const figures: FigureCandidate[] = [];
  for (const doc of documents) {
    for (const fig of extractFigureCandidates(doc.markdown)) {
      figures.push({ ...fig, url: doc.url });
    }
  }

  return {
    id: def.id,
    label: def.label,
    unit: def.unit,
    generatedAt: new Date().toISOString(),
    queries,
    providers,
    results,
    documents,
    figures,
    errors,
  };
}
