// Cloudflare Worker (Freebuff Sites) entry for XMarket3.
// Serves the static frontend from /public and a read-only, archive-based
// REST API. Live feeds, AI chat and the database stay on the Node gateway.

import { reference } from '../src/cognitive/reference.ts';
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
const snapshot: Snapshot = { history, news: [], issues: [], routes: ROUTES, checked: null };
const ADAPTERS = {
  archive: { state: 'ok', msg: 'داده مرجع ثابت ۲۷ دسامبر ۲۰۲۶', count: Object.keys(history).length, last: null },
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
  if (path === '/api/china-prices/health') {
    const p = chinaPricesPayload();
    const ageDays = Math.floor((Date.now() - new Date(p.generatedAt).getTime()) / 86400000);
    return json({ ok: ageDays <= 3, generatedAt: p.generatedAt, ageDays, stale: ageDays > 3, verifiedRows: p.summary.verifiedRows, companiesVerified: p.summary.companiesVerified, companiesChecked: p.summary.companiesChecked, sourceDomains: p.summary.sourceDomains, thresholdAlerts: p.rows.filter((r) => r.value != null && r.sources.some((s) => !s.agrees)).length });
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
