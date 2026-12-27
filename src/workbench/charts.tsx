import {useId,useState,useMemo,useRef,useEffect} from 'react'
import {ChevronDown, Download, Maximize, Minimize, ChartNoAxesCombined} from 'lucide-react'
import {instruments, symbols,fmt,digits,type Point,type Row,type SymbolId,type Snapshot,type Market} from '../cognitive/model.ts'

export function save(name:string,content:string){
 const url=URL.createObjectURL(new Blob(['\ufeff'+content],{type:name.endsWith('csv')?'text/csv;charset=utf-8':'text/plain;charset=utf-8'}))
 const a=document.createElement('a');a.download=name;a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),3000)
}
export function dateLabel(s:string,full=false){
 return new Date(s).toLocaleDateString('fa-IR',{day:'numeric',month:full?'long':'short',year:full?'numeric':undefined,timeZone:'Asia/Tehran'})
}
export function Change({value}:{value:number}){
 return <span dir="ltr" className={'delta '+(value>=0?'pos':'neg')}>
 <svg width="14" height="14" viewBox="0 0 16 16" fill="none" style={{transform:value>=0?'':'scaleY(-1)'}}><path d="M2 12L12 2.5M4.5 2.5H12V10" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/></svg>{fmt(Math.abs(value))}%</span>
}
export function Flag({country}:{country:string}){
 return <span className="flag" aria-hidden="true">{country==='gb'?<svg viewBox="0 0 36 36"><path fill="#123780" d="M0 0h36v36H0z"/><path stroke="white" strokeWidth="7" d="M-8 1l52 34M44 1L-8 35"/><path stroke="#e12741" strokeWidth="3" d="M-8 1l52 34M44 1L-8 35"/><path stroke="white" strokeWidth="12" d="M18 0v36M0 18h36"/><path stroke="#e12741" strokeWidth="7" d="M18 0v36M0 18h36"/></svg>:country==='cn'?<svg viewBox="0 0 36 36"><rect height="36" width="36" fill="#e93037"/>{[[11,14,6],[18,6,1.9],[22,10,1.9],[22,16,1.9],[18,21,1.9]].map(([x,y,r])=><polygon key={y} fill="#ffea53" points={Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,rad=i%2?r*.4:r;return [x+Math.sin(a)*rad,y-Math.cos(a)*rad].join(',')}).join(' ')}/>)}</svg>:<span>$</span>}</span>
}
export function Spark({points,up}:{points:Point[],up:boolean}){
 const name=useId(),data=points.slice(-30).map(p=>p[1]),low=Math.min(...data),gap=Math.max(...data)-low||1
 const path=data.map((v,i)=>[100*i/(data.length-1),36-32*(v-low)/gap].join(',')).join(' L')
 return <svg className="spark" viewBox="0 0 100 44" preserveAspectRatio="none" style={{color:up?'var(--good)':'var(--bad)'}} aria-hidden="true"><defs><linearGradient id={name} x1="0" x2="0" y1="0" y2="1"><stop stopColor="currentColor" stopOpacity=".18"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
 <path fill={'url(#'+name+')'} d={'M'+path+' L100 44H0Z'}/><path d={'M'+path} stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></svg>
}

export function Orb(){
 // Tilted, rippling latitudes of a sphere form a luminous woven surface.
 const lines=useMemo(()=>Array.from({length:70},(_,i)=>{
   const u=i/69*Math.PI,rad=Math.sin(u),z=Math.cos(u)
   return Array.from({length:125},(_,j)=>{
    const theta=j*Math.PI/62
    const wave=.095*Math.sin(3*theta+u*4)+.055*Math.cos(5*theta-u*3)
    const x=rad*Math.cos(theta)*(1+wave),y=rad*Math.sin(theta)*(1+wave),v=z+rad*wave*1.6
    return (108+85*(.84*x+.54*(y*.46+v*.89))).toFixed(1)+','+(110+85*(-.54*x+.84*(y*.46+v*.89))).toFixed(1)
   }).join(' ')
 }),[])
 return <svg className="orb" viewBox="0 0 220 220" aria-hidden="true">
 <defs><linearGradient id="wire" x1="0" x2="1" y1=".3" y2=".7"><stop stopColor="#7893ff"/><stop offset=".33" stopColor="#54dbff"/><stop offset=".66" stopColor="#b7f3ff"/><stop offset="1" stopColor="#5984ff"/></linearGradient></defs>
 <g fill="none" stroke="url(#wire)">{lines.map((p,i)=><polyline key={i} points={p} strokeWidth={i%7===0?1.35:.75} opacity={.42+.38*Math.cos(i/7)}/>)}</g>
 {Array.from({length:95},(_,i)=><circle key={i} cx={(i*73.41)%220} cy={(i*i*31.13)%220} r={i%7===1?1.26:.62} fill="#a8eaff" opacity=".66"/>)}
 </svg>
}

function Plot({row,points,forecast}:{row:Row,points:Point[],forecast:boolean}){
 const [hover,setHover]=useState<number|null>(null),ref=useRef<HTMLDivElement>(null)
 const [width,resize]=useState(660)
 useEffect(()=>{
   const observer=new ResizeObserver(entries=>resize(Math.max(220,entries[0].contentRect.width)))
   observer.observe(ref.current!)
   return ()=>observer.disconnect()
 },[])
 const values=points.map(p=>p[1])
 const f=forecast?row.outlook.filter(x=>x.h<=10):[]
 const all=[...values,...f.flatMap(x=>[x.low,x.high])]
 const bottom=223,top=16,min=Math.min(...all),span=Math.max(...all)-min||1
 const low=min-.1*span,high=min+span*1.1
 const left=width<460?47:58,end=width-12,n=points.length-1
 const extra=f.length?Math.min(10,n*.27):0
 const X=(i:number)=>left+(end-left)*i/(n+extra)
 const Y=(v:number)=>top+(high-v)/(high-low)*(bottom-top)
 const line=values.map((v,i)=>X(i)+','+Y(v)).join(' ')
 const focus=hover===null?null:points[hover]
 const count=width<450?3:6
 const dp=digits(row.id)
 const cone=(k:'low'|'center'|'high')=>[X(n)+','+Y(row.spot),...f.map(o=>X(n+o.h/10*extra)+','+Y(o[k]))]
 return <div className="plot" dir="ltr" ref={ref} onPointerMove={e=>{
   const x=e.clientX-e.currentTarget.getBoundingClientRect().x
   setHover(Math.min(n,Math.max(0,Math.round((x-left)/(X(1)-left)))))
 }} onPointerLeave={()=>setHover(null)}>
 <svg viewBox={'0 0 '+width+' 260'} preserveAspectRatio="none" role="img" aria-label={'روند '+instruments[row.id][0]}>
 <defs><linearGradient id="fillBlue" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#3077ff" stopOpacity=".26"/><stop offset="1" stopColor="#448aff" stopOpacity=".015"/></linearGradient></defs>
 {Array.from({length:6},(_,i)=>{
   const v=low+(high-low)*i/5
   return <g key={i}><path d={'M'+left+' '+Y(v)+' H'+end} stroke="var(--grid)" strokeDasharray="4 4"/><text x={left-9} y={Y(v)+4} textAnchor="end">{fmt(v,row.id==='USDCNY'?3:0)}</text></g>
 })}
 {Array.from({length:count},(_,i)=>{
   const index=Math.round(i*n/(count-1))
   return <text key={i} y="251" textAnchor={i===count-1&&!extra?'end':'middle'} x={X(index)}>{dateLabel(points[index][0])}</text>
 })}
 <polygon points={line+' '+X(n)+','+bottom+' '+left+','+bottom} fill="url(#fillBlue)"/>
 <polyline points={line} fill="none" stroke="var(--blue)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
 {f.length>0&&<><polygon points={[...cone('low'),...cone('high').reverse()].join(' ')} fill="#9559f5" opacity=".15"/>
 <polyline points={cone('center').join(' ')} stroke="#935deb" fill="none" strokeDasharray="6 4" strokeWidth="2.5"/><path stroke="var(--muted)" opacity=".5" strokeDasharray="4 4" d={'M'+X(n)+' '+top+'V'+bottom}/></>}
 <circle cx={X(n)} cy={Y(row.spot)} r="9" fill="var(--blue)" opacity=".15"/>
 <circle cx={X(n)} cy={Y(row.spot)} r="4.7" fill="var(--blue)" stroke="var(--paper)" strokeWidth="2"/>
 {focus&&<><path d={'M'+X(hover!)+' '+top+'V'+bottom} stroke="var(--muted)" strokeDasharray="3 3"/><circle cx={X(hover!)} cy={Y(focus[1])} r="5" fill="var(--blue)" stroke="white" strokeWidth="2"/></>}
 </svg>
 {focus&&<div className="tooltip" style={{left:Math.max(0,Math.min(width-126,X(hover!)-60)),top:Y(focus[1])>100?'12%':'64%'}}>{dateLabel(focus[0],true)}<strong>{fmt(focus[1],dp)}</strong></div>}
 </div>
}

export function Chart({snap,market,id,choose}:{snap:Snapshot,market:Market,id:SymbolId,choose:(id:SymbolId)=>void}){
 const [days,setDays]=useState(90),[expand,setExpand]=useState(false),[forecast,setForecast]=useState(true)
 const r=market[id],info=instruments[id]
 const data=snap.history[id].filter(p=>Date.parse(p[0])>=Date.parse(r.date)-days*86400000)
 useEffect(()=>{function escape(e:KeyboardEvent){if(e.key==='Escape')setExpand(false)}window.addEventListener('keydown',escape);return ()=>window.removeEventListener('keydown',escape)},[])
 return <section className={'box chart '+(expand?'expanded':'')}>
 <div className="flex between chartHead"><div className="flex"><ChartNoAxesCombined className="accent" size={23}/><h2>روند قیمت</h2>
 <label className="select"><select aria-label="شاخص نمودار" value={id} onChange={e=>choose(e.target.value as SymbolId)}>{symbols.map(s=><option value={s} key={s}>{instruments[s][0]}</option>)}</select><ChevronDown size={15}/></label></div>
 <div className="flex tight"><button className="icon" title="دانلود داده CSV" onClick={()=>save(id+'.csv',['date,'+id+' ('+info[2]+')',...data.map(p=>p.join(','))].join('\n'))}><Download/></button><button className="icon" title={expand?'بازگشت':'تمام صفحه'} onClick={()=>setExpand(!expand)}>{expand?<Minimize/>:<Maximize/>}</button></div>
 </div>
 <div className="flex between chartBar">
 <div className="ranges">{[[7,'هفته'],[30,'ماه'],[90,'۳ ماه'],[180,'۶ ماه'],[365,'سال']].map(([d,t])=><button key={d} onClick={()=>setDays(+d)} className={days===d?'chosen':''}>{t}</button>)}</div>
 <span className="unit en">{info[1]} &nbsp;·&nbsp; {info[2]}</span>
 </div>
 <Plot key={id+days} points={data} row={r} forecast={forecast}/>
 <div className="legend flex"><span><i/>قیمت پایانی</span>{r.outlook.length?<button onClick={()=>setForecast(!forecast)} aria-pressed={forecast} className={forecast?'':'off'}><i/>برآورد ۱۰ جلسه آینده</button>:<small>برآورد متوقف شده</small>}<small className="source">{info[4]} · {dateLabel(r.date)}</small></div>
 </section>
}
