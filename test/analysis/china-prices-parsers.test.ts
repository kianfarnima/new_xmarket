process.env.CHINA_PRICES_TEST = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as cp from '../../scripts/update-china-prices.mjs';

test('parseChalcoQuote extracts date and tables', () => {
  const md = `# 中国铝业2026年12月28日产品报价\n| 铝锭 | AL99.70 | 现货 | 18510 | 18450 | 18450 | 18380 |\n| 氧化铝 | 现货 | 2685 | 2710 | 2710 | 2715 | 2630 |`;
  const r = (cp as any).parseChalcoQuote(md);
  assert.equal(r.date, '2026-12-28');
  assert.equal(r.al.east, 18510);
  assert.equal(r.ao.shandong, 2685);
});

test('parseAluSeek finds Hongqiao row', () => {
  const md = `| [Hongqiao Aluminium Ingot] | 18600-18700 | 18690 | +10 | CNY/t | 2026-12-28 |`;
  const r = (cp as any).parseAluSeek(md, 'Hongqiao Aluminium Ingot');
  assert.equal(r.value, 18690);
  assert.equal(r.date, '2026-12-28');
  assert.equal(r.unit, 'CNY/t');
});

test('parseWorthwill parses latest price', () => {
  const md = `| 2026-12-28 | 18400 | 18600 | 18450 | 18510 CNY/mt | +10 | +0.05% |\nLast Update: 2026-12-28`;
  const r = (cp as any).parseWorthwill(md);
  assert.equal(r.date, '2026-12-28');
  assert.equal(r.value, 18510);
});

test('verify accepts same-date agreeing sources', () => {
  const sources = [
    {name:'a',url:'https://a.com',domain:'a.com',value:100,date:'2026-12-28'},
    {name:'b',url:'https://b.com',domain:'b.com',value:100.2,date:'2026-12-28'},
  ];
  const v = (cp as any).verify('x','CNY/t',sources);
  assert.equal(v.verified, true);
  assert.equal(v.date, '2026-12-28');
});

test('verify rejects single source', () => {
  const sources = [{name:'a',url:'https://a.com',domain:'a.com',value:100,date:'2026-12-28'}];
  const v = (cp as any).verify('x','CNY/t',sources);
  assert.equal(v.verified, false);
});

test('verify rejects disagreeing values', () => {
  const sources = [
    {name:'a',url:'https://a.com',domain:'a.com',value:100,date:'2026-12-28'},
    {name:'b',url:'https://b.com',domain:'b.com',value:120,date:'2026-12-28'},
  ];
  const v = (cp as any).verify('x','CNY/t',sources);
  assert.equal(v.verified, false);
});