// Cloudflare Worker (Freebuff Sites) entry for XMarket3.
// Serves the static frontend from /public and a read-only, archive-based
// REST API. Live feeds, AI chat and the database stay on the Node gateway.

import { reference } from '../src/cognitive/reference.ts';
import { newsSnapshot, checkedSnapshot } from '../src/cognitive/news-data.ts';
import { analyze, findings, type History, type Snapshot, type SymbolId } from '../src/cognitive/model.ts';
import { InsightEngine, MemoryForecastStore } from '../src/analysis/engine.ts';
import { ANALYSIS_ROUTES, handleAnalysis } from '../src/analysis/http.ts';
import type { AnalysisConfig } from '../src/analysis/config.ts';
import type { DataSource, InstrumentMeta, NewsLike, QuoteLike } from '../src/analysis/types.ts';
import { focusPayload } from '../src/focus.ts';
import { chinaPricesPayload } from '../src/china-prices.ts';
import { aiStatus, type AiEnv } from '../src/ai.ts';

declare const __ANALYSIS_CONFIG__: {
  analysis: AnalysisConfig;
  instruments: Array<{ id: string; unit?: string; freq?: string; [key: string]: unknown }>;
};

interface Assets {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: Assets;
  // Optional Cloudflare D1 binding for China price history.
  DB?: {
    prepare: (sql: string) => {
      bind: (...values: unknown[]) => { run: () => Promise<unknown>; all: () => Promise<{ results: unknown[] }>; first: () => Promise<unknown> };
      run: () => Promise<unknown>;
      all: () => Promise<{ results: unknown[] }>;
      first: () => Promise<unknown>;
    };
  };
  // AI provider settings and keys arrive as Worker secrets or vars (string values).
  [name: string]: unknown;
}

const VERSION = '2.0.0';
let STARTED = Date.now();
const SRC: Record<string, string> = {
  LME_3M: 'WESTMETALL',
  LME_CASH: 'WESTMETALL',
  LME_STOCK: 'WESTMETALL',
  SHFE_AL: 'SINA',
  SHFE_AO: 'SINA',
  USDCNY: 'ECB',
};
const ROUTES: Partial<Record<SymbolId, string>> = {
  LME_3M: 'https://www.westmetall.com/en/markdaten.php?action=table&field=LME_Al_cash',
  LME_CASH: 'https://www.westmetall.com/en/markdaten.php?action=table&field=LME_Al_cash',
  LME_STOCK: 'https://www.westmetall.com/en/markdaten.php?action=table&field=LME_Al_cash',
  USDCNY: 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml',
};

const history = reference as History;
const snapshot: Snapshot = { history, news: newsSnapshot, issues: [], routes: ROUTES, checked: checkedSnapshot };
const ADAPTERS = {
  archive: { state: 'ok', msg: 'داده مرجع ثابت ' + new Date(checkedSnapshot).toLocaleDateString('fa-IR', { timeZone: 'Asia/Tehran' }), count: Object.keys(history).length, last: checkedSnapshot },
};

const meta: Record<string, InstrumentMeta> = {};
for (const inst of __ANALYSIS_CONFIG__.instruments) {
  if (inst.id in history) meta[inst.id] = inst as InstrumentMeta;
}

function isoDate(date: string): string {
  return `${date}T16:00:00Z`;
}

function latestQuotes(): QuoteLike[] {
  const out: QuoteLike[] = [];
  for (const id of Object.keys(history)) {
    const p = history[id as SymbolId]?.at(-1);
    if (!p) continue;
    out.push({ id, v: p[1], ts: isoDate(p[0]), src: SRC[id] ?? 'REF', cad: 'd', delayed: true });
  }
  return out;
}

const ds: DataSource = {
  instruments: () => meta,
  latest: (id) => {
    const q = latestQuotes().find((x) => x.id === id);
    return q ? [q] : [];
  },
  history: (id, days) =>
    (history[id as SymbolId] ?? []).slice(-days).map(([date, v]) => ({ date, v, src: SRC[id] ?? 'REF' })),
  news: (): NewsLike[] => [],
  now: () => Date.now(),
};

let engine: InsightEngine | null = null;
function analysis(): InsightEngine {
  engine ??= new InsightEngine(ds, __ANALYSIS_CONFIG__.analysis, new MemoryForecastStore());
  return engine;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

function deskState() {
  return { snapshot, memo: null, id: null, saved: false };
}

async function handleApi(request: Request, url: URL, env: Env): Promise<Response> {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === '/api/health') {
    return json({
      ok: true,
      version: VERSION,
      uptime_s: STARTED > 0 ? Math.max(0, Math.round((Date.now() - STARTED) / 1000)) : 0,
      clients: 0,
      adapters: ADAPTERS,
      events: [],
    });
  }

  if (path === '/api/desk' && method === 'GET') return json(deskState());
  if ((path === '/api/desk/run' || path === '/api/desk') && method === 'POST') {
    return json(deskState());
  }
  if (path === '/api/desk/chat' && method === 'POST') {
    const m = analyze(snapshot);
    return json({
      answer: findings(m).map((f) => f.detail).join('\n') + '\nاین پاسخ محاسباتی از آرشیو مرجع است و بازبینی مدل هوش مصنوعی ندارد.',
      verified: false,
      checked: snapshot.checked,
    });
  }
  if (path === '/api/desk/log' && method === 'GET') return json({ log: [], settled: [] });
  if (path.startsWith('/api/desk/log/')) return json({ detail: 'not found' }, 404);
  if (path.startsWith('/api/desk/offers')) {
    return json({ error: 'سرویس ذخیره‌سازی در این استقرار فعال نیست' }, 503);
  }

  if (path.startsWith('/api/analysis/')) {
    const route = path.slice('/api/analysis/'.length);
    if (!(ANALYSIS_ROUTES as readonly string[]).includes(route)) return json({ detail: 'not found' }, 404);
    const q: Record<string, string | undefined> = {};
    url.searchParams.forEach((v, k) => {
      q[k] = v;
    });
    const out = handleAnalysis(route, q, analysis(), __ANALYSIS_CONFIG__.analysis, ds);
    if (out.type === 'json') return json(out.body, out.status);
    return new Response(String(out.body), {
      status: out.status,
      headers: { 'Content-Type': `${out.type}; charset=utf-8`, 'Cache-Control': 'no-store' },
    });
  }

  if (path === '/api/snapshot') {
    return json({ quotes: latestQuotes(), news: { items: [] }, adapters: ADAPTERS });
  }
  if (path === '/api/bootstrap') {
    return json({ history, quotes: latestQuotes(), news: { items: [] }, adapters: ADAPTERS });
  }
  if (path === '/api/catalog') {
    return json({ instruments: Object.values(meta) });
  }
  if (path === '/api/history') {
    const id = url.searchParams.get('id') ?? '';
    if (!(id in history)) return json({ detail: 'unknown id' }, 404);
    const rawDays = Number(url.searchParams.get('days') ?? 400);
    const days = Number.isFinite(rawDays) ? rawDays : 400;
    return json({ id, points: history[id as SymbolId].slice(-days).map(([d, v]) => [d, v]) });
  }
  if (path === '/api/news') return json({ items: [] });

  if (path === '/api/focus') {
    const hub = {
      instruments: meta,
      snapshot: () => ({}),
      store: {
        history: (id: string, days = 40) =>
          (history[id as SymbolId] ?? []).slice(-days).map(([d, v]) => [d, v, SRC[id] ?? 'REF'] as [string, number, string]),
      },
    };
    return json(focusPayload(hub as never, {}));
  }
  if (path === '/api/china-prices') return json(chinaPricesPayload());
  if (path === '/api/metalchart/prices') {
    const key = String(env.METALCHART_API_KEY ?? '');
    if (!key) return json({ ok: false, error: 'METALCHART_API_KEY not set' }, 503);
    try {
      const r = await fetch('https://api.metalcharts.org/v1/prices', { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } });
      if (!r.ok) return json({ ok: false, error: `upstream ${r.status}` }, r.status);
      const j = (await r.json()) as { data?: unknown; timestamp?: string };
      return json({ ok: true, data: j.data ?? j, timestamp: j.timestamp ?? null });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 502);
    }
  }

  // D1-backed history of real-time market index snapshots.
  if (path === '/api/market-indices/history' && method === 'GET') {
    const db = env.DB;
    if (!db) return json({ ok: false, error: 'D1 binding not configured', rows: [] }, 503);
    try {
      await db.prepare('CREATE TABLE IF NOT EXISTS market_index_history (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at TEXT NOT NULL, symbol TEXT NOT NULL, name TEXT, price REAL, currency TEXT, unit TEXT, change24h REAL, change_percent24h REAL, timestamp TEXT, created_at TEXT NOT NULL)').run();
      const days = Number(url.searchParams.get('days') ?? 30);
      const cutoff = new Date(Date.now() - (Number.isFinite(days) ? days : 30) * 86400000).toISOString();
      const symbol = url.searchParams.get('symbol');
      const sql = symbol
        ? 'SELECT generated_at, symbol, name, price, currency, unit, change24h, change_percent24h, timestamp FROM market_index_history WHERE generated_at >= ? AND symbol = ? ORDER BY generated_at ASC'
        : 'SELECT generated_at, symbol, name, price, currency, unit, change24h, change_percent24h, timestamp FROM market_index_history WHERE generated_at >= ? ORDER BY generated_at ASC';
      const stmt = symbol ? db.prepare(sql).bind(cutoff, symbol) : db.prepare(sql).bind(cutoff);
      const res = await stmt.all();
      return json({ ok: true, rows: res.results ?? [] });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e), rows: [] }, 500);
    }
  }
  if (path === '/api/market-indices/history' && method === 'POST') {
    const db = env.DB;
    if (!db) return json({ ok: false, error: 'D1 binding not configured' }, 503);
    try {
      const body = await request.json().catch(() => ({})) as { generatedAt?: string; rows?: Array<{ symbol: string; name?: string; price: number | null; currency?: string; unit?: string; change24h?: number | null; changePercent24h?: number | null; timestamp?: string | null }> };
      await db.prepare('CREATE TABLE IF NOT EXISTS market_index_history (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at TEXT NOT NULL, symbol TEXT NOT NULL, name TEXT, price REAL, currency TEXT, unit TEXT, change24h REAL, change_percent24h REAL, timestamp TEXT, created_at TEXT NOT NULL)').run();
      const ga = body.generatedAt || new Date().toISOString();
      const now = new Date().toISOString();
      let inserted = 0;
      for (const r of body.rows ?? []) {
        const exists = await db.prepare('SELECT 1 FROM market_index_history WHERE generated_at = ? AND symbol = ?').bind(ga, r.symbol).first();
        if (exists) continue;
        await db.prepare('INSERT INTO market_index_history (generated_at, symbol, name, price, currency, unit, change24h, change_percent24h, timestamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(ga, r.symbol, r.name ?? null, r.price, r.currency ?? null, r.unit ?? null, r.change24h ?? null, r.changePercent24h ?? null, r.timestamp ?? null, now).run();
        inserted++;
      }
      return json({ ok: true, inserted });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }
  if (path === '/api/china-prices/health') {
    const p = chinaPricesPayload();
    const ageDays = Math.floor((Date.now() - new Date(p.generatedAt).getTime()) / 86400000);
    return json({ ok: ageDays <= 3, generatedAt: p.generatedAt, ageDays, stale: ageDays > 3, verifiedRows: p.summary.verifiedRows, companiesVerified: p.summary.companiesVerified, companiesChecked: p.summary.companiesChecked, sourceDomains: p.summary.sourceDomains });
  }

  // D1-backed history of verified China price rows (optional; requires DB binding).
  if (path === '/api/china-prices/history' && method === 'GET') {
    const db = env.DB;
    if (!db) return json({ ok: false, error: 'D1 binding not configured', rows: [] }, 503);
    try {
      await db.prepare('CREATE TABLE IF NOT EXISTS china_price_history (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at TEXT NOT NULL, row_id TEXT NOT NULL, company TEXT, product TEXT, value REAL, unit TEXT, date TEXT, verified_by INTEGER, created_at TEXT NOT NULL)').run();
      const days = Number(url.searchParams.get('days') ?? 30);
      const cutoff = new Date(Date.now() - (Number.isFinite(days) ? days : 30) * 86400000).toISOString();
      const res = await db.prepare('SELECT generated_at, row_id, company, product, value, unit, date, verified_by FROM china_price_history WHERE generated_at >= ? ORDER BY generated_at ASC').bind(cutoff).all();
      return json({ ok: true, rows: res.results ?? [] });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e), rows: [] }, 500);
    }
  }
  if (path === '/api/china-prices/history' && method === 'POST') {
    const db = env.DB;
    if (!db) return json({ ok: false, error: 'D1 binding not configured' }, 503);
    try {
      const body = await request.json().catch(() => ({})) as { generatedAt?: string; rows?: Array<{ id: string; company: string; product: string; value: number | null; unit: string; date: string | null; verifiedBy: number }> };
      await db.prepare('CREATE TABLE IF NOT EXISTS china_price_history (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at TEXT NOT NULL, row_id TEXT NOT NULL, company TEXT, product TEXT, value REAL, unit TEXT, date TEXT, verified_by INTEGER, created_at TEXT NOT NULL)').run();
      const ga = body.generatedAt || new Date().toISOString();
      const now = new Date().toISOString();
      for (const r of body.rows ?? []) {
        await db.prepare('INSERT INTO china_price_history (generated_at, row_id, company, product, value, unit, date, verified_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(ga, r.id, r.company, r.product, r.value, r.unit, r.date, r.verifiedBy, now).run();
      }
      return json({ ok: true, inserted: (body.rows ?? []).length });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }
  if (path === '/api/china-prices/history' && method === 'DELETE') {
    const db = env.DB;
    if (!db) return json({ ok: false, error: 'D1 binding not configured' }, 503);
    try {
      const rowId = url.searchParams.get('row_id');
      if (!rowId) return json({ ok: false, error: 'row_id query param required' }, 400);
      await db.prepare('CREATE TABLE IF NOT EXISTS china_price_history (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at TEXT NOT NULL, row_id TEXT NOT NULL, company TEXT, product TEXT, value REAL, unit TEXT, date TEXT, verified_by INTEGER, created_at TEXT NOT NULL)').run();
      const res = await db.prepare('DELETE FROM china_price_history WHERE row_id = ?').bind(rowId).run();
      return json({ ok: true, deleted: res.meta?.changes ?? 0 });
    } catch (e) {
      return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }
  if (path === '/api/ai/status') {
    // Same role report as the Node gateway: names, models and hosts only, never keys.
    return json({ ok: true, ...aiStatus(env as unknown as AiEnv) });
  }

  return json({ detail: 'not found' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!(STARTED > 0)) STARTED = Date.now();

    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, url, env);
      } catch (e) {
        return json({ detail: e instanceof Error ? e.message : String(e) }, 500);
      }
    }

    if (url.pathname === '/Aluminium-Terminal-Live-FA.html') {
      const rewritten = new URL(request.url);
      rewritten.pathname = '/terminal.html';
      return env.ASSETS.fetch(new Request(rewritten.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
