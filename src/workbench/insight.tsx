import {useEffect,useMemo,useRef,useState} from 'react'
import cytoscape from 'cytoscape'
import {Network,Table2,ChartNoAxesCombined,Download,RefreshCw,TriangleAlert,Info} from 'lucide-react'
import {instruments,symbols,fmt,digits,type Snapshot,type Market,type SymbolId} from '../cognitive/model.ts'
import {save,dateLabel} from './charts.js'

type Value={v:number,unit?:string,ts:string,src:string,fresh:string}
type Stats={d1:number|null,d5:number|null,d21:number|null,vol20:number|null,regime:string,breakFlag:boolean}
type HealthRow={id:string,unit:string,fresh:string,ts:string|null,src:string|null,div:boolean,histN:number}
type Signal={id:string,label?:string,unit?:string,value:Value|null}
type AnalysisState={asOf:string,generatedAt:string,dataHealth:HealthRow[],base:Record<string,{value:Value|null,stats?:Stats|null}>,signals:Signal[]}
type Edge={from:string,to:string,sign:string,mechanism:string,status:string,n:number,bestLag:number|null,rBest:number|null,pBest:number|null,grangerP:number|null,partialR:number|null,lag_days?:number,kind?:string}
type ElementData={id:string,label?:string,source?:string,target?:string,status?:string,statusFa?:string,sign?:string,lag?:number|null,r?:number|null,p?:number|null,granger?:number|null,mech?:string,n?:number}
type GraphPayload={tests:Edge[],elements:Array<{data:ElementData}>}

const statusFa:Record<string,string>={confirmed:'تأیید تجربی (پیش‌نگر)',contemporaneous:'هم‌حرکتی هم‌زمان (جهت نامشخص)',contradicted:'خلاف انتظار',unconfirmed:'فرضیهٔ تأییدنشده',insufficient:'فرضیهٔ تأییدنشده (دادهٔ ناکافی)',identity:'رابطهٔ تعریفی'}
const statusColor:Record<string,string>={confirmed:'#059e74',contemporaneous:'#225fee',contradicted:'#e6465a',unconfirmed:'#d98816',insufficient:'#95a2b8',identity:'#875de3'}
const palette=['#225fee','#059e74','#e6465a','#d98816','#875de3','#008fa8']

async function fetchJson<T>(url:string):Promise<T>{
  const res=await fetch(url,{signal:AbortSignal.timeout(95000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  return res.json() as Promise<T>
}

function corr(a:number[],b:number[]){
  const n=Math.min(a.length,b.length)
  if(n<3)return null
  let ma=0,mb=0
  for(let i=0;i<n;i++){ma+=a[i];mb+=b[i]}
  ma/=n;mb/=n
  let cov=0,va=0,vb=0
  for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;cov+=x*y;va+=x*x;vb+=y*y}
  return va>0&&vb>0?cov/Math.sqrt(va*vb):null
}

function ComparisonChart({snap}:{snap:Snapshot}){
  const [days,setDays]=useState(90)
  const [active,setActive]=useState<SymbolId[]>(['LME_3M','SHFE_AL','SHFE_AO','USDCNY'])
  const toggle=(id:SymbolId)=>setActive(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])
  const chart=useMemo(()=>{
    const selected=(active.length?active:symbols.slice(0,4))
    const last=snap.history[selected[0]]?.at(-1)?.[0]||''
    const cutoff=Date.parse(last)-days*86400000
    const dates=[...new Set(selected.flatMap(id=>snap.history[id].filter(p=>Date.parse(p[0])>=cutoff).map(p=>p[0])))].sort()
    const lines=selected.map((id,k)=>{
      const map=new Map(snap.history[id])
      let prev=snap.history[id].find(p=>Date.parse(p[0])>=cutoff)?.[1]??1
      const base=prev
      const values=dates.map(d=>{const v=map.get(d);if(v!==undefined)prev=v;return 100*prev/base})
      return {id,color:palette[k%palette.length],values}
    })
    const all=lines.flatMap(l=>l.values)
    const min=Math.min(...all,99),max=Math.max(...all,101)
    return {dates,lines,min,max}
  },[snap,days,active])
  const W=760,H=290,L=46,R=14,T=16,B=32
  const span=chart.max-chart.min||1,low=chart.min-.08*span,high=chart.max+.08*span
  const X=(i:number)=>L+(W-L-R)*(chart.dates.length>1?i/(chart.dates.length-1):0)
  const Y=(v:number)=>T+(high-v)/(high-low)*(H-T-B)
  const tickDates=[0,.25,.5,.75,1].map(p=>chart.dates[Math.round((chart.dates.length-1)*p)]).filter(Boolean)
  return <section className="box pad">
    <div className="flex between wrapLine dataHead"><h2><ChartNoAxesCombined/>نمودار مقایسه روند</h2>
      <div className="ranges">{[30,90,180,365].map(d=><button key={d} className={days===d?'chosen':''} onClick={()=>setDays(d)}>{d===30?'ماه':d===90?'۳ ماه':d===180?'۶ ماه':'سال'}</button>)}</div></div>
    <div className="chips">{symbols.map(id=><button key={id} className={active.includes(id)?'chip on':'chip'} onClick={()=>toggle(id)}>{instruments[id][0]}</button>)}</div>
    <div className="lineChart" dir="ltr">
      <svg viewBox={'0 0 '+W+' '+H} role="img" aria-label="نمودار مقایسه روند شاخص‌ها">
        {Array.from({length:5},(_,i)=>{const v=low+(high-low)*i/4;return <g key={i}><path d={'M'+L+' '+Y(v)+' H'+(W-R)} stroke="var(--grid)" strokeDasharray="4 4"/><text x={L-8} y={Y(v)+4} textAnchor="end">{fmt(v,0)}</text></g>})}
        {tickDates.map((d,i)=><text key={d+i} x={X(Math.round((chart.dates.length-1)*i/(tickDates.length-1||1)))} y={H-7} textAnchor="middle">{dateLabel(d)}</text>)}
        {chart.lines.map(line=><polyline key={line.id} points={line.values.map((v,i)=>X(i)+','+Y(v)).join(' ')} fill="none" stroke={line.color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
      </svg>
    </div>
    <div className="lineLegend">{chart.lines.map(line=><span key={line.id}><i style={{background:line.color}}/>{instruments[line.id][0]}<b className="en">{fmt(line.values.at(-1)??100,1)}</b></span>)}</div>
    <p className="note">همه سری‌ها روی ۱۰۰ در ابتدای بازه تنظیم شده‌اند تا مقایسه روند ممکن شود. تاریخ آخرین داده هر نماد ممکن است متفاوت باشد.</p>
  </section>
}

function CorrelationMatrix({snap}:{snap:Snapshot}){
  const [days,setDays]=useState(120)
  const matrix=useMemo(()=>{
    const maps=symbols.map(id=>new Map(snap.history[id]))
    const corrPair=(i:number,j:number)=>{
      const dates=[...maps[i].keys()].filter(d=>maps[j].has(d)).sort().slice(-(days+1))
      const ret=(m:Map<string,number>)=>dates.slice(1).map((d,k)=>{const a=m.get(dates[k])!,b=m.get(d)!;return a>0?100*(b/a-1):0})
      return corr(ret(maps[i]),ret(maps[j]))
    }
    return symbols.map((_,i)=>symbols.map((__,j)=>i===j?1:corrPair(i,j)))
  },[snap,days])
  const tone=(v:number|null)=>{
    if(v===null)return 'transparent'
    const c=Math.max(-1,Math.min(1,v))
    return c>=0?`rgba(5,158,116,${.1+.65*c})`:`rgba(230,70,90,${.1+.65*-c})`
  }
  return <section className="box pad">
    <div className="flex between wrapLine dataHead"><h2><Table2/>نقشه همبستگی روزانه</h2>
      <div className="ranges">{[60,120,250].map(d=><button key={d} className={days===d?'chosen':''} onClick={()=>setDays(d)}>{d} جلسه</button>)}</div></div>
    <div className="scroll"><table className="matrix"><thead><tr><th/> {symbols.map(id=><th key={id}><span className="en">{id}</span></th>)}</tr></thead>
      <tbody>{symbols.map((id,i)=><tr key={id}><th>{instruments[id][0]}</th>{symbols.map((other,j)=><td key={other} style={{background:tone(matrix[i][j])}}><span className="en">{matrix[i][j]===null?'—':fmt(matrix[i][j]!,2)}</span></td>)}</tr>)}</tbody></table></div>
    <p className="note">همبستگی پیرسون تغییرات روزانه هر جفت نماد روی تاریخ‌های مشترک همان جفت در بازه انتخابی. جفت نمادهایی که تاریخ مشترک کمتری دارند ممکن است در بازه‌های بلندتر مقدار یکسانی نشان دهند. مقدار نزدیک ۱ هم‌حرکتی مثبت و مقدار نزدیک منفی ۱ هم‌حرکتی معکوس است؛ همبستگی جهت علیت را نشان نمی‌دهد.</p>
  </section>
}

function NetworkGraph({graph}:{graph:GraphPayload}){
  const container=useRef<HTMLDivElement>(null)
  const [pick,setPick]=useState<ElementData|null>(null)
  useEffect(()=>{
    if(!container.current)return
    const elements=graph.elements.map(el=>{
      const d=el.data
      return d.source?{data:d,classes:'edge st-'+(d.status||'insufficient')}:{data:d,classes:'node'}
    })
    const cy=cytoscape({
      container:container.current,elements: elements as never,layout:{name:'cose',animate:false,padding:36,nodeRepulsion:()=>16000,idealEdgeLength:()=>145,nodeOverlap:24,componentSpacing:110,gravity:.35,fit:true},
      style:[
        {selector:'node',style:{'background-color':'#4f7cff','border-width':2,'border-color':'#ffffff','width':24,'height':24,label:'data(label)','font-size':'10px','font-family':'Arial, sans-serif','color':'#7d8ca6','text-valign':'bottom','text-margin-y':5,'text-wrap':'wrap','text-max-width':86}},
        {selector:'edge',style:{'width':1.8,'line-color':'#95a2b8','target-arrow-color':'#95a2b8','target-arrow-shape':'triangle','curve-style':'bezier','arrow-scale':.8,label:'data(sign)','font-size':'11px','font-family':'Arial, sans-serif','color':'#7d8ca6','text-background-color':'#ffffff','text-background-opacity':.78,'text-background-padding':'1px'}},
        ...Object.entries(statusColor).map(([status,color])=>({selector:'.st-'+status,style:{'line-color':color,'target-arrow-color':color,'width':status==='confirmed'?2.8:1.8}})),
      ] as never,
    })
    const select=(ev:any)=>{const d=ev.target.data();if(d&&d.id)setPick(d)}
    const clear=(ev:any)=>{if(ev.target===cy)setPick(null)}
    cy.on('tap','node',select);cy.on('tap','edge',select);cy.on('tap',clear)
    return ()=>cy.destroy()
  },[graph])
  const edge=!!pick?.source
  return <section className="box pad">
    <div className="flex between wrapLine dataHead"><h2><Network/>شبکه روابط بازار</h2><span className="note">{graph.tests.length} رابطه · {new Set(graph.tests.flatMap(t=>[t.from,t.to])).size} گره</span></div>
    <div className="netLayout">
      <div className="cy" ref={container} dir="ltr" aria-label="شبکه روابط علّی بازار"/>
      <aside className="netSide">
        <h3>{edge?'جزئیات رابطه':'جزئیات گره'}</h3>
        {pick?edge?<>
          <p className="netPair en">{pick.source} → {pick.target} <b>{pick.sign}</b></p>
          <p><span className={'badge st-'+(pick.status||'insufficient')}>{pick.statusFa||statusFa[pick.status||'']||pick.status}</span></p>
          <p className="prose">{pick.mech||'بدون توضیح'}</p>
          <dl><dt>تعداد نمونه</dt><dd className="en">{pick.n??'—'}</dd><dt>بهترین تأخیر</dt><dd className="en">{pick.lag??'—'}</dd><dt>همبستگی</dt><dd className="en">{pick.r===null||pick.r===undefined?'—':fmt(pick.r,2)}</dd><dt>p-value</dt><dd className="en">{pick.p===null||pick.p===undefined?'—':fmt(pick.p,3)}</dd><dt>Granger p</dt><dd className="en">{pick.granger===null||pick.granger===undefined?'—':fmt(pick.granger,3)}</dd></dl>
        </>:<><p className="netPair en">{pick.label||pick.id}</p><p className="prose">برای دیدن جزئیات رابطه، روی یال‌های شبکه کلیک کنید.</p></>:
        <p className="note">روی یک گره یا رابطه کلیک کنید تا جزئیات آن نمایش داده شود. جهت فلش از محرک به مقصد است.</p>}
        <div className="netLegend">{Object.entries(statusFa).map(([status,label])=><span key={status}><i style={{background:statusColor[status]}}/>{label}</span>)}</div>
      </aside>
    </div>
  </section>
}

export function DataGraph({snap,market}:{snap:Snapshot,market:Market}){
  const [state,setState]=useState<AnalysisState|null>(null)
  const [graph,setGraph]=useState<GraphPayload|null>(null)
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  async function load(){
    setBusy(true);setError('')
    try{
      const [st,gr]=await Promise.all([fetchJson<AnalysisState>('/api/analysis/state'),fetchJson<GraphPayload>('/api/analysis/graph')])
      setState(st);setGraph(gr)
    }catch{setError('موتور تحلیل در دسترس نیست. داده‌های اصلی و نمودار مقایسه نمایش داده می‌شوند.')}finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[])
  const fresh=state?state.dataHealth.filter(d=>!['NA',''].includes(d.fresh)).length:0
  const signals=state?state.signals.filter(s=>s.value):[]
  return <div className="stack">
    {(error||!state)&&<div className="flex between warn"><span className="flex"><TriangleAlert size={17}/>{busy?'در حال دریافت داده موتور تحلیل…':error||'در حال دریافت داده موتور تحلیل…'}</span><button className="btn" disabled={busy} onClick={()=>void load()}><RefreshCw className={busy?'spin':''}/>تلاش دوباره</button></div>}
    <section className="box">
      <div className="boxTitle flex between wrapLine"><h2><Table2/>داده‌های بازار</h2><span className="note">آخرین مقادیر و بازه ۳۰ جلسه · تاریخ بر اساس UTC</span></div>
      <div className="scroll"><table><thead><tr><th>نماد</th><th>آخرین مقدار</th><th>تغییر روزانه</th><th>تغییر ماهانه</th><th>کمینه / بیشینه ۳۰ جلسه</th><th>رکورد</th><th>منبع</th><th>تاریخ</th><th/></tr></thead>
        <tbody>{symbols.map(id=>{
          const r=market[id],info=instruments[id],points=snap.history[id].slice(-30),vals=points.map(p=>p[1]),low=Math.min(...vals),high=Math.max(...vals),csv=['date,'+id+' ('+info[2]+')',...snap.history[id].map(p=>p.join(','))].join('\n')
          return <tr key={id}><td><b>{info[0]}</b><small className="en">{id} · {info[1]}</small></td><td><b className="en">{fmt(r.spot,digits(id))}</b><small>{info[2]}</small></td><td className={r.day>=0?'posCell':'negCell'}><span className="en">{fmt(r.day)}٪</span></td><td className={r.month>=0?'posCell':'negCell'}><span className="en">{fmt(r.month)}٪</span></td><td className="en">{fmt(low,digits(id))} – {fmt(high,digits(id))}</td><td className="en">{snap.history[id].length}</td><td>{info[4]}<small className="en">{r.date.slice(0,10)}</small></td><td>{r.stale?'قدیمی':r.jump?'جهش':'تازه'}</td><td><button className="icon" title={'دانلود CSV '+info[0]} onClick={()=>save(id+'-history.csv',csv)}><Download/></button></td></tr>
        })}</tbody></table></div>
      {state&&<div className="pad"><p className="note">موتور تحلیل: {state.dataHealth.length} سری شناسایی‌شده · {fresh} سری دارای داده · {signals.length} شاخص محاسباتی فعال · تاریخ مرجع {state.asOf.slice(0,10)}</p>
        <details><summary>داده‌های شاخص‌های محاسباتی ({signals.length})</summary>
          <div className="scroll"><table><thead><tr><th>شناسه</th><th>عنوان</th><th>مقدار</th><th>واحد</th><th>منبع</th><th>تاریخ</th><th>وضعیت</th></tr></thead><tbody>
            {signals.map(s=><tr key={s.id}><td className="en">{s.id}</td><td>{s.label||s.id}</td><td className="en">{fmt(s.value!.v,Math.abs(s.value!.v)<10?3:1)}</td><td>{s.unit||s.value!.unit||'—'}</td><td>{s.value!.src}</td><td className="en">{s.value!.ts.slice(0,10)}</td><td>{s.value!.fresh}</td></tr>)}
          </tbody></table></div>
        </details>
      </div>}
    </section>
    <div className="split graphSplit"><ComparisonChart snap={snap}/><CorrelationMatrix snap={snap}/></div>
    {graph?<NetworkGraph graph={graph}/>:<section className="box pad"><h2><Network/>شبکه روابط بازار</h2><p className="note">{busy?'در حال دریافت شبکه روابط…':'شبکه روابط در دسترس نیست. اتصال موتور تحلیل را بررسی کنید.'}</p></section>}
    <section className="box pad"><h2><Info/>راهنمای استفاده</h2><p className="note">جدول داده‌ها آخرین مقدار و دامنه ۳۰ جلسه هر نماد را نشان می‌دهد و فایل CSV تاریخ کامل را دانلود می‌کند. نمودار مقایسه روند سری‌های انتخابی را روی ۱۰۰ تنظیم می‌کند. نقشه همبستگی رابطه آماری تغییرات روزانه را نشان می‌دهد. شبکه روابط فرضیه‌های علّی را با وضعیت تأیید تجربی نمایش می‌دهد؛ رابطه تأییدشده به‌معنای توصیه معامله نیست.</p></section>
  </div>
}
