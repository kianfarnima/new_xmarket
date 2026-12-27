// Catalog of platform data needs that are searched with Tavily + Firecrawl.
// `id` matches the instrument id in config.yaml where one exists.
// Queries are deliberately specific (instrument + unit + period) so search results
// contain citable numbers. Nothing here is published to the terminal without
// independent verification; the catalog feeds /api/research/* and news discovery.

import type { ResearchInstrumentDef } from './web-intel.ts';

export interface ResearchCatalogEntry extends ResearchInstrumentDef {
  category: 'focus' | 'china' | 'physical' | 'macro' | 'positioning';
  note: string;
}

export const RESEARCH_CATALOG: ResearchCatalogEntry[] = [
  {
    id: 'smm_ao',
    label: 'شاخص آلومینای چین (SMM)',
    unit: 'CNY/t',
    category: 'focus',
    note: 'برای ردیف smm_ao صفحهٔ ترمینال؛ فقط عدد تأییدشدهٔ دو منبع مستقل نمایش داده می‌شود.',
    queries: [
      'SMM alumina index CNY per tonne China today',
      'SMM 氧化铝指数 今日 价格 元/吨',
    ],
  },
  {
    id: 'smm_al',
    label: 'آلومینیوم A00 چین (SMM)',
    unit: 'CNY/t',
    category: 'focus',
    note: 'برای ردیف smm_al صفحهٔ ترمینال؛ فقط عدد تأییدشدهٔ دو منبع مستقل نمایش داده می‌شود.',
    queries: [
      'SMM A00 aluminium ingot price Shanghai CNY per tonne today',
      'SMM A00 铝锭 价格 今日 上海',
    ],
  },
  {
    id: 'YANGSHAN_PREM',
    label: 'پریمیوم آلومینا یانگشان (CIF چین)',
    unit: 'USD/t',
    category: 'physical',
    note: 'سری پریمیوم یانگشان — دادهٔ شکاف پلتفرم.',
    queries: [
      'Yangshan alumina premium CIF China USD per tonne this week',
      'alumina premium Yangshan Platts SMM USD/tonne',
    ],
  },
  {
    id: 'CN_POWER',
    label: 'قیمت برق صنعتی ذوب چین',
    unit: 'CNY/kWh',
    category: 'china',
    note: 'میانگین وزنی قیمت برق صنعتی ذوب چین برای موتور تحلیل.',
    queries: [
      'China aluminium smelter industrial electricity price CNY per kWh 2026',
      '中国 电解铝 工业电价 元/千瓦时 2026',
    ],
  },
  {
    id: 'CAUSTIC_SODA',
    label: 'سود سوزآور چین (۳۲٪)',
    unit: 'CNY/t',
    category: 'china',
    note: 'هزینهٔ پالایش آلومینا؛ پایهٔ ۱۰۰٪.',
    queries: [
      'China caustic soda 32% price CNY per tonne latest',
      '中国 32% 液碱 价格 元/吨 最新',
    ],
  },
  {
    id: 'CN_AL_SOCIAL',
    label: 'موجودی اجتماعی آلومینیوم چین',
    unit: 'kt',
    category: 'china',
    note: 'موجودی اجتماعی شمش آلومینیوم چین (SMM).',
    queries: [
      'China aluminium ingot social inventory SMM thousand tonnes latest',
      '中国 电解铝 社会库存 万吨 最新',
    ],
  },
  {
    id: 'CN_AO_CAP',
    label: 'ظرفیت نصب‌شدهٔ آلومینای چین',
    unit: 'Mt/y',
    category: 'china',
    note: 'ظرفیت نصب‌شدهٔ سالانه آلومینای چین.',
    queries: [
      'China alumina installed capacity million tonnes per year 2026',
      '中国 氧化铝 建成产能 万吨 2026',
    ],
  },
  {
    id: 'CN_AO_RUN',
    label: 'ظرفیت فعال آلومینای چین',
    unit: 'Mt/y',
    category: 'china',
    note: 'ظرفیت فعال سالانه آلومینای چین.',
    queries: [
      'China alumina operating capacity million tonnes per year 2026',
      '中国 氧化铝 运行产能 万吨 2026',
    ],
  },
  {
    id: 'CN_AL_RUN',
    label: 'ظرفیت فعال ذوب چین',
    unit: 'Mt/y',
    category: 'china',
    note: 'ظرفیت فعال سالانه ذوب آلومینیوم چین در برابر سقف ظرفیت.',
    queries: [
      'China aluminium smelting operating capacity million tonnes 2026',
      '中国 电解铝 运行产能 万吨 2026',
    ],
  },
  {
    id: 'USDCNY_FIX',
    label: 'نرخ مرکزی دلار/یوان (PBOC)',
    unit: 'CNY',
    category: 'macro',
    note: 'نرخ مرکزی روزانهٔ بانک خلق چین.',
    queries: [
      'PBOC USD CNY central parity rate today',
      '人民币 对 美元 中间价 今日',
    ],
  },
  {
    id: 'LME_IV_3M',
    label: 'نوسان ضمنی ۳ماههٔ آلومینیوم LME',
    unit: '%',
    category: 'positioning',
    note: 'نوسان ضمنی اختیار ۳ماهه LME.',
    queries: [
      'LME aluminium 3 month implied volatility index today',
      'LME aluminium options implied volatility 3M',
    ],
  },
  {
    id: 'AO_FOB_CN',
    label: 'آلومینا FOB چین',
    unit: 'USD/t',
    category: 'physical',
    note: 'قیمت خرید آلومینا FOB چین به دلار (قرارداد/کارگزار).',
    queries: [
      'alumina FOB China price USD per tonne 2026',
      'alumina FOB China contract price USD/mt',
    ],
  },
  {
    id: 'COTR_MM_NET',
    label: 'خالص موقعیت صندوق‌های LME (COTR)',
    unit: 'lots',
    category: 'positioning',
    note: 'خالص موقعیت معامله‌گران مدیریت‌شده در گزارش COTR بورس LME.',
    queries: [
      'LME aluminium COTR net managed money position lots latest',
      'LME COTR aluminium investment fund net long lots',
    ],
  },
];

// Rotating topics for automatic news discovery (Tavily news + Firecrawl search).
export const WEB_NEWS_TOPICS: string[] = [
  'LME aluminium price today',
  'China alumina price SMM today',
  'bauxite Guinea alumina supply news',
  'SHFE aluminium alumina futures news',
  'aluminium smelter tariff capacity news',
];

export function findResearchCatalog(id: string): ResearchCatalogEntry | null {
  const key = id.trim().toLowerCase();
  return RESEARCH_CATALOG.find((e) => e.id.toLowerCase() === key) ?? null;
}
