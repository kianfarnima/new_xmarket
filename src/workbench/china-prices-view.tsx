import {useState,useEffect} from 'react'

interface Source {name:string;url:string;domain:string;value:number|null;date:string|null;via?:string;agrees?:boolean}
interface Row {id:string;category:string;company:string;companyFa:string;product:string;productEn:string;scope:string;value:number|null;unit:string;date:string|null;verifiedBy:number;sources:Source[];note?:string}
interface Company {name:string;nameFa:string;status:'verified'|'unverified';source?:{name:string;url:string};note:string}
interface Payload {generatedAt:string;summary:{verifiedRows:number;companiesVerified:number;companiesChecked:number;unverifiedCompanies:number;sourceDomains:number};rows:Row[];companies:Company[]}

interface HistRow {generated_at:string;row_id:string;company:string;product:string;value:number|null;unit:string;date:string|null;verified_by:number}
export function ChinaPrices(){
 const [data,setData]=useState<Payload|null>(null)
 const [hist,setHist]=useState<HistRow[]>([])
 const [err,setErr]=useState('')
 const [busy,setBusy]=useState(true)
 useEffect(()=>{
  fetch('/api/china-prices').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setErr('دریافت قیمت‌های چین ممکن نشد.'))
  fetch('/api/china-prices/history?days=90').then(r=>r.ok?r.json():null).then(d=>{if(d?.rows)setHist(d.rows)}).catch(()=>{})
  .finally(()=>setBusy(false))
 },[])
 if(busy) return <section className="box pad"><h2>قیمت‌های تأییدشدهٔ چین</h2><p>در حال دریافت…</p></section>
 if(err||!data) return <section className="box pad"><h2>قیمت‌های تأییدشدهٔ چین</h2><p className="warn">{err||'داده‌ای در دسترس نیست.'}</p></section>
 const ageDays=Math.floor((Date.now()-new Date(data.generatedAt).getTime())/86400000)
 const stale=ageDays>3
 return <section className="box pad">
  <div className="flex between boxTitle"><h2>قیمت‌های تأییدشدهٔ چین (حداقل دو منبع مستقل)</h2>
   <span className={"badge "+(stale?'warn':'ok')}>آخرین به‌روزرسانی: {new Date(data.generatedAt).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}{stale?' · قدیمی':''}</span></div>
  {stale&&<p className="warn">داده قدیمی است ({ageDays} روز). به‌روزرسانی توصیه می‌شود.</p>}
  <p className="note">ردیف‌های تأییدشده: {data.summary.verifiedRows} · شرکت‌های تأییدشده: {data.summary.companiesVerified} از {data.summary.companiesChecked} · دامنه‌های منبع: {data.summary.sourceDomains}</p>
  {hist.length>0&&<p className="note">تاریخچهٔ D1: {new Set(hist.map(h=>h.generated_at)).size} نسخهٔ ثبت‌شده · {hist.length} ردیف ذخیره‌شده (برای نمودار روند).</p>}
  <div className="scroll"><table><thead><tr>{['شرکت','محصول','مقدار','واحد','تاریخ','منابع'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
  {data.rows.map(r=><tr key={r.id}><td>{r.companyFa||r.company}</td><td>{r.product}<small className="en">{r.productEn}</small></td><td className="en"><b>{r.value!=null?r.value.toLocaleString('en-US'):''}</b></td><td>{r.unit}</td><td>{r.date}</td><td>{r.verifiedBy}/{r.sources.length}</td></tr>)}
  </tbody></table></div>
  {data.rows.length===0&&<p className="note">ردیف تأییدشده‌ای وجود ندارد.</p>}
  <details><summary>شرکت‌های بدون قیمت تأییدشده ({data.companies.filter(c=>c.status!=='verified').length})</summary>
  <ul className="prose">{data.companies.filter(c=>c.status!=='verified').map(c=><li key={c.name}><b>{c.nameFa}</b> — {c.note}{c.source&&<> · <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.name}</a></>}</li>)}</ul></details>
 </section>
}
