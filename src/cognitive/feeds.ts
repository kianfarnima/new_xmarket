import {XMLParser} from 'fast-xml-parser'
import {WestmetallAdapter} from '../adapters.ts'
import {reference} from './reference.ts'
import {symbols,age,type News,type Snapshot,type Point,type SymbolId} from './model.ts'

export const initial:Snapshot={history:reference,news:[],issues:[],routes:{},checked:null}
const rates='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml'
const rss='https://news.google.com/rss/search?q=aluminium+OR+alumina+when:7d&hl=en-US&gl=US&ceid=US:en'
const metalchartsUrl='https://api.metalcharts.org/v1/prices'
async function get(url:string,sina=false){
  const res=await fetch(url,{headers:sina?{Referer:'https://finance.sina.com.cn'}:{},signal:AbortSignal.timeout(7200)})
  if(!res.ok)throw Error('feed unavailable')
  return res.text()
}
function clean(points:Point[]){
  const sorted=[...new Map(points.filter(([d,v])=>/^\d{4}-\d\d-\d\d$/.test(d)&&age(d)>=0&&Number.isFinite(v)&&v>0)).entries()].sort(([a],[b])=>a.localeCompare(b))
  if(sorted.length<10)throw Error('insufficient records')
  return sorted
}
async function news(){
  const raw=await get(rss)
  if(/<!ENTITY/i.test(raw))throw Error('invalid feed')
  const items=new XMLParser({ignoreAttributes:true,processEntities:false}).parse(raw)?.rss?.channel?.item
  const out:News[]=[]
  for(const entry of items){
    const title=String(entry.title).replace(/&amp;/g,'&').slice(0,240)
    const url=String(entry.link)
    if(!url.startsWith('https://news.google.com/') || !Number.isFinite(Date.parse(entry.pubDate)))continue
    const date=new Date(entry.pubDate).toISOString()
    if(age(date)<0 || age(date)>7)continue
    const category= /bauxite|alumina|refinery/i.test(title)?'مواد اولیه':/squeeze|stockpile|inventor|warrant/i.test(title)?'موجودی و عرضه':/CBAM|tariff|sanction|duty/i.test(title)?'سیاست تجاری':/LME|smelter|SHFE|aluminium price|aluminum price/i.test(title)?'بازار فلزات':null
    if(!category || out.some(n=>n.title===title))continue
    const target=category==='مواد اولیه'?'SHFE_AO':/SHFE|China/i.test(title)?'SHFE_AL':category==='موجودی و عرضه'?'LME_CASH':'LME_3M'
    out.push({date,url,title,tag:category,target,source:String(entry.source||'Google News').slice(0,60)})
  }
  if(!out.length)throw Error('no news')
  return out.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,18)
}
export async function collect(last=initial):Promise<Snapshot>{
  const history={...last.history},routes={...last.routes},issues:string[]=[]
  const merge=(id:SymbolId,points:Point[],url:string)=>{
    const fresh=clean(points)
    if(fresh.at(-1)![0]<history[id].at(-1)![0])throw Error('older data')
    history[id]=clean([...history[id],...fresh]).slice(-400)
    routes[id]=url
  }
  async function london(){
    for(const url of [WestmetallAdapter.URL,WestmetallAdapter.URL+'&year='+new Date().getUTCFullYear()]){
      try {
        const data=WestmetallAdapter.parse(await get(url))
        const ids=['LME_CASH','LME_3M','LME_STOCK'] as const
        ids.forEach((id,i)=>{try{merge(id,data.map(r=>[r[0],Number(r[i+1])]),url)}catch{}})
        return
      }catch{}
    }
    issues.push('Westmetall')
  }
  async function shanghai(sym:'AL'|'AO'){
    const base='https://stock2.finance.sina.com.cn/futures/api/'
    for(const path of ['json.php/', 'jsonp.php/var%20_'+sym+'0=/']){
      try{
        const url=base+path+'InnerFuturesNewService.getDailyKLine?symbol='+sym+'0'
        const raw=await get(url,true)
        if(raw.indexOf('[')<0)continue
        const data=JSON.parse(raw.slice(raw.indexOf('['),raw.lastIndexOf(']')+1))
        merge(sym==='AO'?'SHFE_AO':'SHFE_AL',data.slice(-400).map((r:{d:string,c:string})=>[r.d,Number(r.c)]),url)
        return
      }catch{}
    }
    issues.push('Sina '+sym+'0')
  }
  async function fx(){
    const data=await get(rates)
    const points:Point[]=[]
    for(const s of data.split(/<Cube time=["']/).slice(1)){
      const r=(c:string)=>Number(s.match(new RegExp('currency=["\x27]'+c+'["\x27] rate=["\x27]([0-9.]+)'))?.[1])
      points.push([s.slice(0,10),Number((r('CNY')/r('USD')).toFixed(5))])
    }
    merge('USDCNY',points,rates)
  }
  async function lmeRealtime(){
    const key=process.env.METALCHART_API_KEY||process.env.ALX_METALCHARTS_KEY||''
    if(!key){issues.push('MetalCharts');return}
    try{
      const r=await fetch(metalchartsUrl,{headers:{Authorization:`Bearer ${key}`,Accept:'application/json'},signal:AbortSignal.timeout(15000)})
      if(!r.ok)throw Error('HTTP '+r.status)
      const j=await r.json() as {data?:Record<string,{price?:number;timestamp?:string}>;timestamp?:string}
      const q=j?.data?.ALI
      if(!q || typeof q.price!=='number' || !Number.isFinite(q.price)) throw Error('no ALI quote')
      const date=new Date().toISOString().slice(0,10)
      const val=Number(q.price.toFixed(4))
      const arr=history['LME_3M'] as [string, number][]
      const m=new Map(arr.map(([d,v])=>[d,v]))
      m.set(date,val)
      history['LME_3M']=Array.from(m.entries()).sort(([a],[b])=>a.localeCompare(b)) as [string, number][]
      routes['LME_3M']=metalchartsUrl
    }catch(e){issues.push('MetalCharts')}
  }
  const [events]=await Promise.all([news().catch(()=>{issues.push('Google News');return last.news.filter(n=>age(n.date)<=7)}),london(),shanghai('AL'),shanghai('AO'),fx().catch(()=>issues.push('ECB')),lmeRealtime()])
  for(const id of symbols)if(age(history[id].at(-1)![0])>5)issues.push(id+' قدیمی')
  return {history,routes,news:events,issues,checked:new Date().toISOString()}
}
