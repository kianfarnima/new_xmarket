import {useState,useEffect,useMemo} from 'react'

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
 const [selected,setSelected]=useState<string>('')
 useEffect(()=>{
  fetch('/api/china-prices').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setErr('دریافت قیمت‌های چین ممکن نشد.'))
  fetch('/api/china-prices/history?days=365').then(r=>r.ok?r.json():null).then(d=>{if(d?.rows)setHist(d.rows)}).catch(()=>{})
  .finally(()=>setBusy(false))
 },[])

 const groups=useMemo(()=>{
  const m=new Map<string,HistRow[]>()
  for(const r of hist){ if(r.value==null) continue; if(!m.has(r.row_id)) m.set(r.row_id,[]); m.get(r.row_id)!.push(r) }
  for(const v of m.values()) v.sort((a,b)=>a.generated_at<b.generated_at?-1:1)
  return m
 },[hist])

 const ids=useMemo(()=>Array.from(groups.keys()),[groups])
 useEffect(()=>{ if(!selected && ids.length) setSelected(ids[0]) },[ids,selected])

 const series=selected?groups.get(selected)??[]:[]
 const values=series.map(s=>s.value as number)
 const min=values.length?Math.min(...values):null
 const max=values.length?Math.max(...values):null
 const first=series[0]
 const last=series[series.length-1]

 // SVG chart dimensions
 const W=480,H=160,pad=24
 const xs=series.map((_,i)=>pad+(W-2*pad)*(i/(Math.max(series.length-1,1))))
 const ymin=min??0, ymax=max??1, span=(ymax-ymin)||1
 const ys=series.map(s=>H-pad-((s.value as number)-ymin)/span*(H-2*pad))
 const points=xs.map((x,i)=>`${x},${ys[i]}`).join(' ')

 if(busy) return <section className="box pad"><h2>قیمت‌های تأییدشدهٔ چین</h2><p>در حال دریافت…</p></section>
 if(err||!data) return <section className="box pad"><h2>قیمت‌های تأییدشدهٔ چین</h2><p className="warn">{err||'داده‌ای در دسترس نیست.'}</p></section>
 const ageDays=Math.floor((Date.now()-new Date(data.generatedAt).getTime())/86400000)
 const stale=ageDays>3
 return <section className="box pad">
  <div className="flex between boxTitle"><h2>قیمت‌های تأییدشدهٔ چین (حداقل دو منبع مستقل)</h2>
   <span className={"badge "+(stale?'warn':'ok')}>آخرین به‌روزرسانی: {new Date(data.generatedAt).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}{stale?' · قدیمی':''}</span></div>
  {stale&&<p className="warn">داده قدیمی است ({ageDays} روز). به‌روزرسانی توصیه می‌شود.</p>}
  <p className="note">ردیف‌های تأییدشده: {data.summary.verifiedRows} · شرکت‌های تأییدشده: {data.summary.companiesVerified} از {data.summary.companiesChecked} · دامنه‌های منبع: {data.summary.sourceDomains}</p>
  {hist.length>0&&<div className="stack">
   <div className="flex between"><h3>نمودار روند (تاریخچهٔ D1)</h3>
    <select value={selected} onChange={e=>setSelected(e.target.value)}>{ids.map(id=><option key={id} value={id}>{id}</option>)}</select></div>
   {series.length>=2?<>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{maxWidth:W}} role="img" aria-label="trend">
     <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2"/>
     {xs.map((x,i)=><circle key={i} cx={x} cy={ys[i]} r="3" fill="currentColor"/>)}
    </svg>
    <p className="note">نسخه‌ها: {series.length} · واحد: {series[0]?.unit} · کمترین: {min?.toLocaleString('en-US')} · بیشترین: {max?.toLocaleString('en-US')} · اولین: {first?.value?.toLocaleString('en-US')} ({first?new Date(first.generated_at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):''}) · آخرین: {last?.value?.toLocaleString('en-US')} ({last?new Date(last.generated_at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):''})</p>
   </>:<p className="note">برای این ردیف تاریخچهٔ کافی وجود ندارد (حداقل دو نسخه).</p>}
  </div>}
  <div className="scroll"><table><thead><tr>{['شرکت','محصول','مقدار','واحد','تاریخ','منابع'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
  {data.rows.map(r=><tr key={r.id}><td>{r.companyFa||r.company}</td><td>{r.product}<small className="en">{r.productEn}</small></td><td className="en"><b>{r.value!=null?r.value.toLocaleString('en-US'):''}</b></td><td>{r.unit}</td><td>{r.date}</td><td>{r.verifiedBy}/{r.sources.length}</td></tr>)}
  </tbody></table></div>
  {data.rows.length===0&&<p className="note">ردیف تأییدشده‌ای وجود ندارد.</p>}
  <details><summary>شرکت‌های بدون قیمت تأییدشده ({data.companies.filter(c=>c.status!=='verified').length})</summary>
  <ul className="prose">{data.companies.filter(c=>c.status!=='verified').map(c=><li key={c.name}><b>{c.nameFa}</b> — {c.note}{c.source&&<> · <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.name}</a></>}</li>)}</ul></details>
 </section>
}