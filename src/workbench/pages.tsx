import {useState,useEffect,useRef,type FormEvent} from 'react'
import {Sparkles,Play,SendHorizontal,Check,Trash2,ArrowUpLeft,FileDown,TriangleAlert,MessagesSquare,ExternalLink,BrainCircuit,Database,ChevronDown,Plus} from 'lucide-react'
import {analyze,instruments,symbols,fmt,digits,findings,age,type Market,type SymbolId,type Snapshot} from '../cognitive/model.ts'
import {dateLabel,Change,Orb} from './charts.js'
export type Run={snapshot:Snapshot,id:number|null,memo:string|null,saved:boolean}
export async function api(route:string,body?:unknown,method?:string){
 const res=await fetch('/api/desk'+route,{method:method??(body?'POST':'GET'),headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(95000)})
 if(!res.ok)throw Error()
 return res.json()
}
export function Agent({m,run,start,busy}:{m:Market,run:Run,start:()=>void,busy:string}){
 const [h,horizon]=useState(10),[id,choose]=useState<SymbolId>('LME_3M')
 const r=m[id],f=r.outlook.find(p=>p.h===h),d=digits(id),s=run.snapshot
 return <div className="stack">
 <section className="agentHero"><Orb/><div><h2><Sparkles/>تحلیل زنجیره آلومینیوم</h2>
 <p>پایش خودکار در روزهای دوشنبه تا جمعه، ساعت ۱۲:۴۵ و ۲۲:۴۵ تهران</p>
 <div className="flex"><button className="btn" onClick={start} disabled={!!busy}><Play/>{busy?'در حال بررسی…':'اجرای تحلیل جدید'}</button><a className="btn ghost" href="#chat"><MessagesSquare/>پرسش از دستیار</a></div></div></section>
 <div className="split">
 <section className="box pad"><h2><BrainCircuit/>جمع‌بندی عامل</h2>
 <p className="prose">{run.memo||findings(m).map(x=>x.detail).join('\n')}</p>
 <p className="note">{run.memo?'تحلیل ثبت‌شده':'جمع‌بندی محاسباتی'} · {run.id?'اجرای '+run.id:'بدون شناسه ثبت'} · <a href="#archive">مشاهده سوابق و خطاهای واقعی</a></p>
 </section>
 <section className="box pad"><h2>کنترل اعتبار</h2>
 {[symbols.filter(k=>!m[k].stale).length+' از ۶ سری در محدوده تازگی',symbols.filter(k=>m[k].jump).length+' جهش نیازمند تأیید',s.news.length+' تیتر برای ارزیابی ریسک',run.saved?'ذخیره در سابقه انجام شد':'ثبت اجرا تأیید نشده است'].map((t,i)=><p className="flex audit" key={t}>{[symbols.some(k=>m[k].stale),symbols.some(k=>m[k].jump),!s.news.length,!run.saved][i]?<TriangleAlert size={17}/>:<Check size={17}/>}{t}</p>)}
 </section></div>
 <section className="box">
 <div className="boxTitle flex between wrapLine"><h2>برآورد و ارزیابی مدل‌ها</h2><div className="ranges">{[1,5,10,21].map(n=><button key={n} onClick={()=>horizon(n)} className={h===n?'chosen':''}>{n} جلسه</button>)}</div></div>
 <div className="scroll"><table><thead><tr><th>شاخص</th><th>مقدار مبنا</th><th>تغییر ماهانه</th><th>برآورد مرکزی</th><th>دامنه تجربی</th><th>روش منتخب</th></tr></thead>
 <tbody>{symbols.map(key=>{
  const a=m[key],b=a.outlook.find(o=>o.h===h),num=(v:number)=>fmt(v,digits(key))
  return <tr key={key} className={id===key?'highlight':''} onClick={()=>choose(key)}><td><button>{instruments[key][0]}</button><small>{dateLabel(a.date)} · {instruments[key][2]}</small></td><td>{num(a.spot)}</td><td><Change value={a.month}/></td>{b?<><td>{num(b.center)}</td><td dir="ltr">{num(b.low)} – {num(b.high)}</td><td>{b.model}{b.weak?' · کم‌اتکا':''}</td></>:<td colSpan={3}>{a.stale?'داده قدیمی':a.jump?'جهش غیرعادی':'نمونه ناکافی'}</td>}</tr>
 })}</tbody></table></div>
 <div className="pad">
 <h3>بررسی {instruments[id][0]} · {h} جلسه</h3>
 <p className="prose">{f?'خطای درصدی مطلق میانگین روش «'+f.candidate+'» در '+f.n+' مبدأ ارزیابی برابر '+fmt(f.error)+'٪ و خطای مبنای بدون تغییر '+fmt(f.naive)+'٪ بود. پوشش دامنه روش منتخب '+fmt(f.coverage,1)+'٪ با هدف ۸۰٪ است. '+(f.weak?'نمونه کوچک یا پوشش ضعیف است.':''):'برآورد این افق به دلیل کمبود یا کیفیت داده منتشر نمی‌شود.'}</p>
 <p className="prose">نوسان روزانه ۲۰ جلسه اخیر {fmt(r.v)}٪ است. محرک بررسی‌شده در مدل مرتبط، {instruments[r.driver][0]} با یک جلسه تأخیر است.</p>
 {r.event&&<div className="eventNote"><a href={r.event.url} target="_blank" rel="noreferrer">{r.event.title} ↗</a><p>سناریوی رویداد «{r.event.tag}» در صورت شوک مثبت یا منفی به اندازه یک انحراف معیار روزانه، در اطراف مبنای انتخابی</p><strong dir="ltr">{fmt((f?.center??r.spot)*Math.exp(-r.v/100),d)} – {fmt((f?.center??r.spot)*Math.exp(r.v/100),d)} {instruments[id][2]}</strong><p>این آزمون تنش فرضی است. تیتر به‌تنهایی جهت یا شدت اثر را مشخص نمی‌کند.</p></div>}
 <details><summary>روش محاسبه و محدودیت‌ها</summary><p className="prose">روش‌های بدون تغییر، تداوم روند، بازگشت به میانگین و اثر بازار مرتبط به‌صورت پیش‌رونده مقایسه می‌شوند. انتخاب اولیه روی ۶۰٪ خطاهای گذشته است. اگر بهبود نسبی در بخش بعدی کمتر از ۱٪ باشد روش بدون تغییر جایگزین می‌شود. داده‌های این بخش برای تصمیم بازگشت به مبنا استفاده شده‌اند. مبدأها ممکن است هم‌پوشانی داشته باشند. حدود تجربی از صدک ۸۰ خطای نسبی آموزش به دست می‌آیند. ارزیابی آینده‌نگر فقط در سابقه پیش‌بینی‌های ثبت‌شده قابل مشاهده است. برای داده قدیمی‌تر از پنج روز یا تغییر بیش از بزرگ‌ترِ ۶٪ و سه برابر نوسان روزانه، برآورد متوقف می‌شود.</p></details>
 </div></section></div>
}
type Message={role:'user'|'assistant',content:string}
export function Assistant({run,visible}:{run:Run,visible:boolean}){
 const [text,write]=useState(''),[messages,set]=useState<Message[]>([]),[waiting,wait]=useState(false)
 const end=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(visible&&messages.length)end.current?.scrollIntoView({block:'nearest'})},[messages,visible,waiting])
 async function ask(value:string){
   if(waiting||!value.trim())return
   set(old=>[...old,{role:'user',content:value}]);write('');wait(true)
   try{
     const out=await api('/chat',{question:value,history:messages})
     set(old=>[...old,{role:'assistant',content:out.answer+'\n\n'+(out.verified?'بازبینی مدل و کنترل ارجاع عددی · ':'')+(out.checked?dateLabel(out.checked,true):'آرشیو مرجع')}])
   }catch{set(old=>[...old,{role:'assistant',content:'پاسخ دریافت نشد. دوباره تلاش کنید.'}]);write(value)}
   finally{wait(false)}
 }
 return <div className="split">
 <section className="box conversation">
 <div className="boxTitle flex between"><h2><Sparkles/>دستیار تحلیل بازار</h2><button className="icon" disabled={waiting} title="گفتگوی جدید" onClick={()=>{set([]);write('')}}><Plus/></button></div>
 <div className="messages">{!messages.length&&<div className="welcome"><div className="orbBadge"><Orb/></div><h2>کدام بخش بازار را بررسی کنیم؟</h2>
 <p>از هزینه آلومینای چین تا ریسک قیمت فروش در لندن</p>
 {['روند هفتگی آلومینا چه اثری بر هزینه خرید دارد؟','اختلاف نقدی و سه‌ماهه لندن را تحلیل کن','چه عواملی برآورد شانگهای را بی‌اعتبار می‌کنند؟'].map(q=><button key={q} onClick={()=>ask(q)}>{q}<ArrowUpLeft size={15}/></button>)}</div>}
 {messages.map((t,i)=><div key={i} className={'bubble '+t.role}>{t.content}</div>)}{waiting&&<p className="note">در حال مقایسه شواهد و بازبینی پاسخ…</p>}<div ref={end}/></div>
 <form className="composer flex" onSubmit={e=>{e.preventDefault();ask(text)}}><textarea value={text} maxLength={1600} onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ask(text)}}} placeholder="سؤال خود را درباره بازار بنویسید…" aria-label="پیام"/><button className="btn primary" disabled={waiting||!text.trim()} title="ارسال پیام"><SendHorizontal style={{transform:'scaleX(-1)'}}/></button></form>
 <small className="note">پاسخ مدل ممکن است خطا داشته باشد. اعداد را با منابع بررسی کنید.</small></section>
 <Connections run={run} compact/></div>
}

const sources:Record<string,string>={Westmetall:'https://www.westmetall.com/en/markdaten.php?action=table&field=LME_Al_cash',ECB:'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml'}
export function Connections({run,compact=false}:{run:Run,compact?:boolean}){
 const s=run.snapshot,m=analyze(s)
 return <section className="box pad connections"><h2><Database/>منابع و زمان داده‌ها</h2>
 {symbols.map(id=>{
   const r=m[id],info=instruments[id],url=s.routes[id]||sources[info[4]]||'https://stock2.finance.sina.com.cn/futures/api/json.php/InnerFuturesNewService.getDailyKLine?symbol='+info[4].split(' ')[1]
   return <a className="sourceRow flex between" key={id} href={url} target="_blank" rel="noreferrer">
    <span>{info[0]}<small>{info[4]} · {id}</small></span><span>{fmt(r.spot,digits(id))}<small>{r.stale?'قدیمی · ':r.jump?'جهش · ':''}{r.date}</small></span><ExternalLink size={15}/></a>
 })}
 <p className="note">Westmetall نرخ نقدی، سه‌ماهه و موجودی لندن را منتشر می‌کند. Sina قیمت پایانی قرارداد پیوسته شانگهای را می‌دهد. نرخ یوان به دلار از نرخ‌های مرجع یورو محاسبه شده است. این منابع روزانه و با تأخیر هستند.</p>
 {!compact&&<><h3>آخرین وضعیت دریافت</h3><p className="prose">{s.checked?new Date(s.checked).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'}):'آرشیو مرجع گردآوری‌شده در ۲۷ دسامبر ۲۰۲۶'} · {s.issues.length?'اختلال و احتمال استفاده از آرشیو در '+s.issues.join('، '):s.checked?'بدون خطای گزارش‌شده':'هنوز بررسی نشده'}</p>
 <a href="/terminal.html" className="btn">اتصالات ترمینال تخصصی<ArrowUpLeft/></a></>}
 </section>
}
type Offer={id:number,supplier:string,fob:number,freight:number,quantity:number,expiry:string}
export function Procurement({m}:{m:Market}){
 const [list,set]=useState<Offer[]>([]),[error,fail]=useState(''),[busy,wait]=useState(false)
 const [params,edit]=useState([1.92,0,0,0])
 const [ratio,conversion,extra,premium]=params
 useEffect(()=>{api('/offers').then(set).catch(()=>fail('دریافت پیشنهادها ممکن نشد.'))},[])
 async function add(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget,x=Object.fromEntries(new FormData(form))
  wait(true);fail('')
  try{const item=await api('/offers',{...x,fob:Number(x.fob),freight:Number(x.freight),quantity:Number(x.quantity)})
   set(old=>[item,...old]);form.reset()
  }catch{fail('ثبت انجام نشد. مقادیر و اتصال را بررسی کنید.')}finally{wait(false)}
 }
 async function remove(o:Offer){
  if(!confirm('حذف پیشنهاد '+o.supplier+'؟'))return
  try{await api('/offers/'+o.id,{},'DELETE');set(old=>old.filter(x=>x.id!==o.id))}catch{fail('حذف انجام نشد.')}
 }
 const cash=m.LME_CASH.spot,ref=m.SHFE_AO.spot/1.13/m.USDCNY.spot
 const valid=params.every((p,i)=>Number.isFinite(p)&&(i===3||p>=0))&&ratio>0
 return <div className="stack"><div className="split">
 <section className="box pad"><h2>پیشنهاد خرید آلومینا از چین</h2><form className="fields" onSubmit={add}>
 <label>تأمین‌کننده<input name="supplier" maxLength={80} required/></label>
 <label>حجم آلومینا (تن)<input type="number" min=".01" step=".01" name="quantity" required/></label>
 <label>قیمت FOB (دلار بر تن)<input type="number" min=".01" step=".01" name="fob" required/></label>
 <label>کرایه و بیمه تا ایران (دلار بر تن)<input type="number" min="0" step=".01" name="freight" required/></label>
 <label>اعتبار پیشنهاد تا<input type="date" name="expiry" required/></label><button disabled={busy} className="btn primary"><Plus/>ثبت پیشنهاد</button></form>
 {error&&<p className="warn">{error}</p>}
 <p className="note">قیمت مرجع تقریبی شانگهای با فرض حذف ۱۳٪ مالیات و تبدیل با نرخ ECB برابر {fmt(ref)} دلار به ازای هر تن است. این برآورد جایگزین پیشنهاد صادراتی نیست. تاریخ آلومینا {dateLabel(m.SHFE_AO.date)} و ارز {dateLabel(m.USDCNY.date)} است.</p></section>
 <section className="box pad"><h2>مفروضات تولید در ایران</h2><div className="fields one">
 {['تن آلومینا برای یک تن فلز','هزینه تبدیل و انرژی','سایر هزینه‌های تولید و فروش','پریمیوم یا تخفیف فروش'].map((l,i)=><label key={i}>{l}<input type="number" step="any" defaultValue={params[i]} onChange={e=>edit(params.map((p,j)=>i===j?e.target.valueAsNumber:p))}/></label>)}</div>
 <p className="note">هزینه‌ها و پریمیوم به دلار برای هر تن فلز وارد می‌شوند. مقادیر اولیه فرضی و موقت هستند.</p></section></div>
 <section className="box pad"><h2>مقایسه پیشنهادها با فروش نقدی لندن</h2>
 <p className="prose">مرجع فروش {fmt(cash)} دلار بر تن · {dateLabel(m.LME_CASH.date,true)} · حاشیه سناریویی پیش از هزینه‌های ثبت‌نشده و مالیات</p>
 {!valid&&<p className="warn">ضریب مصرف باید مثبت و هزینه‌ها غیرمنفی باشند.</p>}
 <div className="scroll"><table><thead><tr>{['فروشنده','حجم (تن)','تحویل هر تن خوراک','سربه‌سر LME','حاشیه هر تن فلز','با افت ۵٪ نقدی','اعتبار',''].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
 {[...list].sort((a,b)=>Number(age(a.expiry)>0)-Number(age(b.expiry)>0)||a.fob+a.freight-b.fob-b.freight).map(o=>{
   const landed=o.fob+o.freight,be=landed*ratio+conversion+extra-premium,margin=cash-be
   return <tr key={o.id}><td>{o.supplier}</td><td>{o.quantity}</td><td>{fmt(landed)}</td><td>{valid?fmt(be):'—'}</td><td>{valid?fmt(margin):'—'}</td><td>{valid?fmt(margin-cash*.05):'—'}</td><td>{age(o.expiry)>0?'منقضی':dateLabel(o.expiry,true)}</td><td><button className="icon" onClick={()=>remove(o)} title="حذف پیشنهاد"><Trash2/></button></td></tr>
 })}</tbody></table></div>
 {!list.length&&<p className="note">اولین پیشنهاد خرید را برای محاسبه حاشیه ثبت کنید.</p>}</section></div>
}
export function Archive({download}:{download:(x:Run)=>void}){
 const [data,set]=useState<any>(null),[error,fail]=useState('')
 useEffect(()=>{api('/log').then(set).catch(()=>fail('دریافت سابقه ممکن نشد.'))},[])
 return <div className="stack"><section className="box pad"><h2>سابقه اجراها</h2>
 {error&&<p className="warn">{error}</p>}{!data&&!error&&<p>در حال دریافت…</p>}
 {data?.log.map((item:any)=><div key={item.id} className="sourceRow flex between"><div>{item.trigger} · {new Date(item.made).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}<p className="prose">{item.memo}</p></div><button className="btn" onClick={()=>api('/log/'+item.id).then(download).catch(()=>fail('دریافت گزارش ممکن نشد.'))}><FileDown/>گزارش</button></div>)}
 {data&&!data.log.length&&<p className="note">هنوز اجرایی ثبت نشده است.</p>}</section>
 <section className="box pad"><h2>ارزیابی پس از تحقق</h2>{!!data?.settled.length?<div className="scroll"><table><thead><tr><th>نماد</th><th>تاریخ مبنا</th><th>افق</th><th>برآورد</th><th>واقعی</th><th>خطای مطلق</th></tr></thead><tbody>{data.settled.map((r:any)=><tr key={r.symbol+r.origin+r.horizon}><td>{r.symbol}</td><td>{r.origin}</td><td>{r.horizon}</td><td>{fmt(r.estimate)}</td><td>{fmt(r.realized)}</td><td>{fmt(Math.abs(1-r.estimate/r.realized)*100)}٪</td></tr>)}</tbody></table></div>:<p className="note">پس از رسیدن به افق پیش‌بینی‌های ثبت‌شده در روز قیمت‌گذاری، نتیجه و خطا اینجا نمایش داده می‌شود.</p>}</section></div>
}
