import {useState,useEffect,useMemo} from 'react'
import {Activity,RefreshCw} from 'lucide-react'

interface Quote {symbol:string;price:number;change24h:number;changePercent24h:number;currency:string;unit:string;timestamp:string}
interface Payload {ok:boolean;data:Record<string,Quote>;timestamp:string|null}

const NAMES:Record<string,string>={XAU:'طلا',XAG:'نقره',XPT:'پلاتین',XPD:'پالادیوم',HG:'مس',ALI:'آلومینیوم',NI:'نیکل',ZN:'روی',PB:'سرب',CO:'کبالت',LC:'لیتیوم',UXA:'اورانیوم'}

interface HistRow {generated_at:string;symbol:string;name:string|null;price:number|null;currency:string|null;unit:string|null;change24h:number|null;change_percent24h:number|null;timestamp:string|null}

export function MarketIndices(){
 const [data,setData]=useState<Payload|null>(null)
 const [err,setErr]=useState('')
 const [busy,setBusy]=useState(true)
 const [hist,setHist]=useState<HistRow[]>([])
 const [selected,setSelected]=useState<string>('ALI')
 const load=async()=>{
  setBusy(true);setErr('')
  try{
   const r=await fetch('/api/metalchart/prices'); if(!r.ok) throw Error()
   const j=await r.json() as Payload
   setData(j)
   // store snapshot in D1 (deduped server-side)
   const ga=new Date().toISOString()
   const rows=Object.entries(j.data||{}).map(([sym,q])=>({symbol:sym,name:NAMES[sym]??sym,price:q.price,currency:q.currency,unit:q.unit,change24h:q.change24h,changePercent24h:q.changePercent24h,timestamp:q.timestamp}))
   fetch('/api/market-indices/history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({generatedAt:ga,rows})}).catch(()=>{})
  }catch{setErr('دریافت شاخص‌های لحظه‌ای ممکن نشد.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  load()
  fetch('/api/market-indices/history?days=90').then(r=>r.ok?r.json():null).then(d=>{if(d?.rows)setHist(d.rows)}).catch(()=>{})
 },[])
 const groups=useMemo(()=>{
  const m=new Map<string,HistRow[]>()
  for(const r of hist){ if(r.price==null) continue; if(!m.has(r.symbol)) m.set(r.symbol,[]); m.get(r.symbol)!.push(r) }
  for(const v of m.values()) v.sort((a,b)=>a.generated_at<b.generated_at?-1:1)
  return m
 },[hist])
 const symbols=useMemo(()=>Array.from(groups.keys()).sort(),[groups])
 useEffect(()=>{ if(!groups.has(selected) && symbols.length) setSelected(symbols[0]) },[groups,symbols,selected])
 const series=selected?groups.get(selected)??[]:[]
 const prices=series.map(s=>s.price as number)
 const min=prices.length?Math.min(...prices):null
 const max=prices.length?Math.max(...prices):null
 const first=series[0], last=series[series.length-1]
 const W=480,H=160,pad=24
 const xs=series.map((_,i)=>pad+(W-2*pad)*(i/(Math.max(series.length-1,1))))
 const ymin=min??0, ymax=max??1, span=(ymax-ymin)||1
 const ys=series.map(s=>H-pad-((s.price as number)-ymin)/span*(H-2*pad))
 const points=xs.map((x,i)=>`${x},${ys[i]}`).join(' ')

 const entries=Object.entries(data?.data||{}).sort(([a],[b])=>a.localeCompare(b))
 const updated=data?.timestamp?new Date(data.timestamp).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}):'—'
 return <section className="box pad">
  <div className="flex between boxTitle"><h2><Activity/>شاخص‌های بازار (لحظه‌ای)</h2>
   <span className="badge ok">آخرین به‌روزرسانی: {busy?'…':updated}</span></div>
  <div className="actions flex" style={{marginBottom:8}}><button className="btn" disabled={busy} onClick={load}><RefreshCw className={busy?'spin':''}/>بروزرسانی</button></div>
  {err&&<p className="warn">{err}</p>}
  {!busy&&!err&&entries.length>0&&<div className="scroll"><table><thead><tr>{['نماد','نام','قیمت','واحد','تغییر ۲۴h','تغییر ٪ ۲۴h'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
   {entries.map(([sym,q])=><tr key={sym}><td className="en"><b>{sym}</b></td><td>{NAMES[sym]??sym}</td><td className="en">{q.price?.toLocaleString('en-US')}</td><td>{q.unit} · {q.currency}</td><td className="en"><span style={{color:q.change24h>=0?'green':'red'}}>{q.change24h>=0?'+':''}{q.change24h?.toLocaleString('en-US')}</span></td><td className="en"><span style={{color:q.changePercent24h>=0?'green':'red'}}>{q.changePercent24h>=0?'+':''}{q.changePercent24h?.toFixed(2)}%</span></td></tr>)}
  </tbody></table></div>}
  {hist.length>0&&<div className="stack" style={{marginTop:12}}>
   <div className="flex between"><h3>نمودار روند (تاریخچهٔ D1)</h3>
    <select value={selected} onChange={e=>setSelected(e.target.value)}>{symbols.map(s=><option key={s} value={s}>{s} · {NAMES[s]??s}</option>)}</select></div>
   {series.length>=2?<>
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{maxWidth:W}} role="img" aria-label="trend">
     <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2"/>
     {xs.map((x,i)=><circle key={i} cx={x} cy={ys[i]} r="3" fill="currentColor"/>)}
    </svg>
    <p className="note">نسخه‌ها: {series.length} · واحد: {series[0]?.unit} · کمترین: {min?.toLocaleString('en-US')} · بیشترین: {max?.toLocaleString('en-US')} · اولین: {first?.price?.toLocaleString('en-US')} ({first?new Date(first.generated_at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):''}) · آخرین: {last?.price?.toLocaleString('en-US')} ({last?new Date(last.generated_at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}):''})</p>
   </>:<p className="note">برای این نماد تاریخچهٔ کافی وجود ندارد (حداقل دو نسخه).</p>}
  </div>}
 </section>
}