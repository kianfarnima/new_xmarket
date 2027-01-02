import {useState,useMemo,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,ChartCandlestick,BrainCircuit,MessagesSquare,Factory,ChevronDown,Bell,Moon,Sun,UserRound,Menu,Download,RefreshCw,CalendarDays,Clock3,Sparkles,ArrowLeft,TrendingDown,TrendingUp,PackageOpen,Scale,ChevronLeft,Activity,Globe2,FileText,Database,Box,Layers,TriangleAlert,X,History as HistoryIcon,Network} from 'lucide-react'
import {analyze,findings,fmt,digits,instruments,symbols,age,type Snapshot,type Market,type SymbolId,type News} from '../cognitive/model.ts'
import {reference} from '../cognitive/reference.ts'
import {Chart,Flag,Change,Spark,Orb,dateLabel,save} from './charts.js'
import {Agent,Assistant,Connections,Archive,api,type Run} from './pages.js'
import {ChinaPrices} from './china-prices-view.tsx'
import {MarketIndices} from './market-indices-view.tsx'
import {DataGraph} from './insight.js'
import './style.css'

const pages=[
 ['home','داشبورد',LayoutDashboard],['markets','بازارها',ChartCandlestick],['data','داده و گراف',Network],['agent','عامل هوشمند',BrainCircuit],
 ['chat','دستیار هوش مصنوعی',MessagesSquare],['supply','تأمین و تولید',Factory],
 ['archive','گزارش‌ها',HistoryIcon],['sources','منابع داده',Database],
] as const
const current=()=>pages.find(p=>p[0]===location.hash.slice(1))?.[0]??'home'
const bootstrap:Snapshot={history:reference,issues:[],checked:null,routes:{},news:[]}
const clock=(s:string)=>new Date(s).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'})

export function report(state:Run){
 const s=state.snapshot,m=analyze(s)
 const sections=['XMarket3 | گزارش بازار آلومینیوم',s.checked??'آرشیو',...findings(m).map(f=>f.detail),state.memo||'',...s.issues]
 for(const id of symbols){
   const a=m[id],info=instruments[id]
   sections.push('',info.join(' · '),a.date+'   '+fmt(a.spot,digits(id))+'   '+fmt(a.day)+'%','تغییر پنج جلسه '+fmt(a.week)+'٪')
   if(!a.outlook.length)sections.push('برآورد متوقف است')
   for(const f of a.outlook)sections.push(f.h+' جلسه | '+f.model+' | '+fmt(f.center,digits(id))+' ['+fmt(f.low,digits(id))+' – '+fmt(f.high,digits(id))+'] | خطای روش آزمایشی '+fmt(f.error)+'٪ | خطای مبنا '+fmt(f.naive)+'٪ | پوشش '+fmt(f.coverage)+'٪ | n='+f.n)
   sections.push(s.routes[id]||'آرشیو اولیه')
 }
 sections.push('رویدادهای نیازمند بررسی',...s.news.map((n: News)=>[n.date,n.title,n.url].join(' ')),'دامنه تجربی با پوشش هدف ۸۰٪ است. تحلیل روزانه تضمین یا توصیه معامله نیست.')
 save('XMarket3-'+m.LME_3M.date+'.txt',sections.join('\n'))
}
function Summary({market:m}:{market:Market}){
 const icons=[m.LME_3M.week<0?TrendingDown:TrendingUp,PackageOpen,Scale]
 return <aside className="aiCard">
 <Orb/>
 <div className="aiHead"><h2><Sparkles size={23}/>عامل هوشمند</h2><span className="flex"><i className="dot"/>{symbols.some(id=>m[id].stale)?'مرور آرشیو':'تحلیل روزانه بازار'}</span></div>
 <div className="insights">{findings(m).map((f,i)=>{
  const Icon=icons[i]
  return <div key={i}><div className="tile"><Icon size={19}/></div><div><b>{f.name}</b><p>{f.detail}</p></div></div>
 })}</div>
 <a className="cta" href="#agent">مشاهده تحلیل کامل<ArrowLeft size={18}/></a>
 </aside>
}
function Watch({s,m,select}:{s:Snapshot,m:Market,select:(x:SymbolId)=>void}){
 return <section className="box watch"><div className="flex between boxTitle"><h2><Activity/>دیده‌بان بازار</h2><a href="#markets">همه بازارها<ChevronLeft/></a></div><div className="scroll">
 <table><thead><tr><th>نماد</th><th>آخرین مقدار</th><th>تغییر روزانه</th><th>تغییر هفتگی</th><th>روند ۳۰ جلسه</th></tr></thead>
 <tbody>{symbols.map(id=>{const info=instruments[id],r=m[id]
 return <tr key={id} onClick={()=>select(id)}><td><button className="asset"><Flag country={info[3]}/><span>{info[0]}<small>{info[1]}</small></span></button></td><td><b className="en">{fmt(r.spot,digits(id))}</b> <small className="en">{info[2]}</small></td><td><Change value={r.day}/></td><td><Change value={r.week}/></td><td><Spark points={s.history[id]} up={r.day>=0}/></td></tr>
 })}</tbody></table></div></section>
}
function Events({m,s,all=false}:{m:Market,s:Snapshot,all?:boolean}){
 const changes=[...symbols].sort((a,b)=>Math.abs(m[b].day)-Math.abs(m[a].day))
 return <section className="box events"><div className="flex between boxTitle"><h2><Globe2/>رویدادهای بازار</h2>{!all&&<a href="#markets">مشاهده همه<ChevronLeft/></a>}</div>
 {changes.slice(0,all?6:3).map(id=>{
  const r=m[id],Icon=id==='LME_STOCK'?Layers:r.day<0?TrendingDown:TrendingUp
  return <div className="event" key={id}><span className={'tile '+(id==='LME_STOCK'?'purple':r.day<0?'red':'green')}><Icon size={19}/></span><div><b>{r.day<0?'افت':'رشد'} {fmt(Math.abs(r.day))}٪ {instruments[id][0]}</b><small>{dateLabel(r.date)} · {instruments[id][4]}</small></div></div>
 })}
 {s.news.slice(0,all?12:2).map(n=><a className="event" key={n.url} href={n.url} rel="noreferrer" target="_blank"><span className="tile"><FileText size={18}/></span><div><b>{n.tag} · {n.source}</b><p dir="auto">{n.title}</p><small>{dateLabel(n.date)} · تیتر تأییدنشده</small></div></a>)}
 {all&&!s.news.length&&<p className="note">خبر تازه‌ای از منبع خبری در دسترس نیست.</p>}
 </section>
}

function App(){
 const [page,setPage]=useState(current),[menu,show]=useState(''),[dark,theme]=useState(false)
 const [run,setRun]=useState<Run>({snapshot:bootstrap,memo:null,saved:false,id:null})
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[selected,choose]=useState<SymbolId>('LME_3M')
 const [aliSpot,setAliSpot]=useState<{price:number;time:string}|null>(null)
 useEffect(()=>{fetch('/api/metalchart/prices').then(r=>r.ok?r.json():null).then(d=>{const q=d?.data?.ALI;if(q)setAliSpot({price:q.price,time:q.timestamp||d.timestamp})}).catch(()=>{})},[])
 const s=run.snapshot,m=useMemo(()=>analyze(s),[s])
 async function load(mode:string){
   setBusy(mode);setError('')
   try{
     const out=await api(mode==='init'?'':'/run',mode==='init'?undefined:{analyze:mode==='agent'})
     if(!out.snapshot?.history?.LME_3M)throw Error()
     setRun(out)
     if(!out.saved)setError('داده دریافت شد. ذخیره در سابقه کامل نشد.')
   }catch{setError('اتصال برقرار نشد. آخرین آرشیو موجود نمایش داده می‌شود.')}
   finally{setBusy('')}
 }
 useEffect(()=>{
  load('init')
  const route=()=>{setPage(current());show('');window.scrollTo(0,0)}
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape')show('')}
  window.addEventListener('hashchange',route);window.addEventListener('keydown',close)
  return ()=>{window.removeEventListener('hashchange',route);window.removeEventListener('keydown',close)}
 },[])
 const select=(x:SymbolId)=>{choose(x);document.querySelector('.chart')?.scrollIntoView({behavior:'smooth',block:'center'})}
 const alerts=symbols.filter(id=>m[id].stale||m[id].jump||Math.abs(m[id].day)>=1.5)
 const toggle=(name:string)=>show(menu===name?'':name)
 const dashboard=page==='home'||page==='markets'
 return <div className={'shell'+(dark?' dark':'')}>
 <header><div className="wrap flex">
 <button className="icon mobile" title="فهرست" onClick={()=>toggle('menu')}><Menu/></button>
 <a href="#home" className="brand" dir="ltr"><img src="/x.svg" alt=""/>XMarket<span>3</span></a>
 <nav className={menu==='menu'?'open':''}>{pages.map(([key,name,Icon])=><a href={'#'+key} key={key} onClick={()=>show('')} className={page===key?'active':''}><Icon/>{name}</a>)}<a href="/terminal.html"><Box/>ترمینال تخصصی</a></nav>
 <div className="controls flex">
 <button className="icon" title={dark?'حالت روشن':'حالت تیره'} onClick={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</button>
 <button className="icon bell" title="هشدارها" onClick={()=>toggle('alerts')}><Bell/>{(!!alerts.length||!!s.issues.length)&&<i/>}</button>
 <span className="divider"/>
 <button className="profile flex" aria-label="گزینه‌های کاربری" onClick={()=>toggle('user')}><span><UserRound/></span><ChevronDown size={16}/></button>
 </div>
 {menu==='user'&&<div className="dropdown"><a href="#archive"><HistoryIcon/>تاریخچه گزارش‌ها</a><a href="#sources"><Database/>منابع و اتصالات</a><a href="/terminal.html"><Box/>ترمینال تخصصی</a><a href="/XMarket3.zip" download><Download/>دانلود کد کامل ZIP</a></div>}
 {menu==='alerts'&&<div className="dropdown notices"><h3>هشدارهای بازار</h3>{alerts.map(id=><a key={id} href="#markets" onClick={()=>{choose(id);show('')}}>{instruments[id][0]} · {m[id].stale?'قدیمی':m[id].jump?'جهش مشکوک':<Change value={m[id].day}/>}</a>)}{s.issues.map((i: string)=><a href="#sources" key={i}>اختلال · {i}</a>)}{!alerts.length&&!s.issues.length&&<p>هشدار فعالی وجود ندارد.</p>}</div>}
 </div></header>
 {menu&&<button aria-label="بستن" className="veil" onClick={()=>show('')}/>}
 <main className="wrap">
 <div className="intro flex between"><div><h1>{page==='home'?'نمای کلی بازار':pages.find(p=>p[0]===page)?.[1]}</h1>
 <div className="sub flex"><CalendarDays/>{new Date().toLocaleDateString('fa-IR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Tehran'})}<span className="divider"/>
 <Clock3/>{s.checked?'آخرین بررسی '+(age(s.checked)>0?dateLabel(s.checked)+' · ':'')+clock(s.checked):'آرشیو روزانه'}</div></div>
 <div className="actions flex">
 <button className="btn" title="به‌روزرسانی" disabled={!!busy} onClick={()=>load('refresh')}><RefreshCw className={busy?'spin':''}/><span>به‌روزرسانی</span></button>
 <button className="btn primary" onClick={()=>report(run)}><Download/>دریافت گزارش</button>
 </div></div>
 {(error||s.issues.length>0||symbols.some(id=>m[id].stale||m[id].jump))&&<a href="#sources" className="warn flex"><TriangleAlert size={18}/>{error||'بخشی از داده‌ها نیاز به بررسی دارند. جزئیات منابع'}<ChevronLeft size={15}/></a>}
 {dashboard&&<>
 <div className="cards">
   <button className="box price" onClick={()=>aliSpot&&select('LME_3M')}>
     <div className="asset"><Flag country="cn"/><span>آلومینیوم (لحظه‌ای)<small>ALI · MetalCharts</small></span><small className="date">{aliSpot?new Date(aliSpot.time).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}):'در حال دریافت…'}</small></div>
     <div className="priceLine"><div><div className="priceValue en">${aliSpot?fmt(aliSpot.price,2):'—'}</div><div className="movement"><small>لحظه‌ای</small></div></div></div>
   </button>
   {(['SHFE_AL','LME_STOCK','LME_CASH'] as SymbolId[]).map(id=>{
     const r=m[id],info=instruments[id]
     return <button key={id} className="box price" onClick={()=>select(id)}>
       <div className="asset"><Flag country={info[3]}/><span>{info[0]}<small>{info[1]}</small></span><small className="date">{dateLabel(r.date)} · تسویهٔ روزانه</small></div>
       <div className="priceLine"><div><div className="priceValue en">{id==='LME_CASH'?'$':id==='LME_STOCK'?'':'¥'}{fmt(r.spot,id==='LME_CASH'?2:0)}{id==='LME_STOCK'&&<small> t</small>}</div>
       <div className="movement"><Change value={r.day}/><small>روزانه</small></div></div>
       <Spark points={s.history[id]} up={r.day>=0}/></div>
     </button>
   })}
 </div>
 <div className="split"><Chart snap={s} market={m} id={selected} choose={choose}/>{page==='home'?<Summary market={m}/>:<Connections run={run} compact/>}</div>
 <div className="split lower"><Watch s={s} m={m} select={select}/><Events s={s} m={m} all={page==='markets'}/></div>
 {page==='home'&&<MarketIndices/>}
 </>}
 {page==='data'&&<DataGraph snap={s} market={m}/>}
 {page==='agent'&&<Agent run={run} m={m} start={()=>load('agent')} busy={busy}/>}
 <div hidden={page!=='chat'}><Assistant run={run} visible={page==='chat'}/></div>
 {page==='supply'&&<ChinaPrices/>}
 {page==='markets'&&<MarketIndices/>}
 {page==='sources'&&<Connections run={run}/>}
 {page==='archive'&&<Archive download={report}/>}
 </main>
 <footer className="wrap flex between"><span>داده‌های روزانه و با تأخیر · تحلیل‌ها تضمین قیمت نیستند.</span><a href="#sources">منابع داده</a><a href="/terminal.html">ترمینال تخصصی</a><a href="/XMarket3.zip" download><Download size={15}/>دانلود کد پروژه</a></footer>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
