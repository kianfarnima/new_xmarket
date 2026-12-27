import {mean, std, quantile, logReturns, pearson} from '../analysis/stats.ts'

export const instruments = {
  LME_3M: ['آلومینیوم لندن','LME 3M','USD/t','gb','Westmetall'],
  SHFE_AL: ['آلومینیوم شانگهای','SHFE AL','CNY/t','cn','Sina AL0'],
  SHFE_AO: ['آلومینا شانگهای','SHFE AO','CNY/t','cn','Sina AO0'],
  LME_STOCK: ['موجودی انبار لندن','LME Stock','t','gb','Westmetall'],
  LME_CASH: ['آلومینیوم نقدی لندن','LME Cash','USD/t','gb','Westmetall'],
  USDCNY: ['دلار به یوان','USD/CNY','CNY','us','ECB'],
}
export type SymbolId = keyof typeof instruments
export const symbols=Object.keys(instruments) as SymbolId[]
export type Point=[string, number]
export type History=Record<SymbolId,Point[]>
export type News={title:string,source:string,url:string,date:string,tag:string,target:SymbolId}
export type Snapshot={history:History,news:News[],checked:string|null,issues:string[],routes:Partial<Record<SymbolId,string>>}
export const age=(date:string)=> Math.floor((Date.now()-Date.parse(date))/86400000)
export const pct=(v:number,base:number)=>100*(v/base-1)
export const fmt=(x:number,d=2)=>x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
export const digits=(id:SymbolId)=>id==='USDCNY'?4:id==='LME_STOCK'?0:2
const driver:Record<SymbolId,SymbolId>={LME_3M:'SHFE_AL',LME_CASH:'LME_3M',LME_STOCK:'LME_3M',SHFE_AL:'LME_3M',SHFE_AO:'SHFE_AL',USDCNY:'SHFE_AL'}
const clip=(n:number,k:number)=>Math.max(-k,Math.min(k,n))
const models=['بدون تغییر','تداوم روند','بازگشت به میانگین','اثر بازار مرتبط']

// Each feature uses only the prefix available at that origin. Lag related markets by
// one observed day to avoid using a London close before Shanghai closes.
function features(history:History,id:SymbolId){
  const series=history[id], other=new Map(history[driver[id]])
  const prices=series.map(p=>p[1])
  const related=series.map(p=>other.get(p[0]))
  return prices.map((spot,i)=>{
    if(i<30)return [0,0,0,0]
    const w=prices.slice(Math.max(0,i-59),i+1)
    const cap=std(logReturns(w))
    const x:number[]=[],y:number[]=[]
    for(let k=i-w.length+3;k<=i;k++){
      if(related[k-1] && related[k-2]){
        x.push(Math.log(related[k-1]!/related[k-2]!))
        y.push(Math.log(prices[k]/prices[k-1]))
      }
    }
    const r=x.length>=18?pearson(x,y)??0:0
    const impulse=related[i-1] && related[i-2]?Math.log(related[i-1]!/related[i-2]!):0
    return [0,clip(Math.log(spot/prices[i-10])/5,cap),
      clip(Math.log(mean(w.slice(-20))/spot)*0.3,cap),
      clip(r*impulse,cap)]
  })
}

function forecast(points:Point[], signals:number[][], h:number){
  const end=points.length-1, spot=points[end][1]
  const estimate=(i:number,m:number)=>points[i][1]*Math.exp(signals[i][m]*Math.sqrt(h))
  const errors:number[][]=[]
  for(let i=Math.max(30,end-h-139);i<=end-h;i++)
    errors.push(models.map((_,m)=>Math.abs(estimate(i,m)/points[i+h][1]-1)))
  // Separate model selection and evaluation, purging overlapping horizon labels.
  const split=Math.floor(errors.length*.6)
  const training=errors.slice(0,split),test=errors.slice(split+h-1)
  if(training.length<15 || test.length<10)return null
  const loss=models.map((_,m)=>mean(training.map(e=>e[m])))
  const pick=loss.indexOf(Math.min(...loss))
  const error=mean(test.map(e=>e[pick]))*100, naive=mean(test.map(e=>e[0]))*100
  const best=error<naive*.99?pick:0
  const radius=Math.min(.75,quantile(training.map(e=>e[best]),.8))
  const coverage=100*test.filter(e=>e[best]<=radius).length/test.length
  const center=estimate(end,best)
  return {h,center,low:center/(1+radius),high:center/(1-radius),model:models[best],
    candidate:models[pick],error,naive,coverage,n:test.length,weak:coverage<65 || test.length<20}
}

export function analyze(s:Snapshot){
  const rows=symbols.map(id=>{
    const points=s.history[id], [date,spot]=points.at(-1)!
    const prices=points.map(x=>x[1]), v=std(logReturns(prices.slice(-21)))*100
    const signals=features(s.history,id)
    const day=pct(spot,prices.at(-2)!),week=pct(spot,prices.at(-6)!),month=pct(spot,prices.at(-22)!)
    const stale=age(date)>5 || age(date)<0
    const jump=Math.abs(day)>Math.max(6,3*v)
    const outlook=stale || jump?[]:[1,5,10,21].flatMap(h=>forecast(points,signals,h)??[])
    return {id,date,spot,v,day,week,month,stale,jump,outlook,driver:driver[id],
      event:s.news.find(n=>n.target===id && age(n.date)<=7)}
  })
  return Object.fromEntries(rows.map(r=>[r.id,r])) as Record<SymbolId,typeof rows[number]>
}
export type Market=ReturnType<typeof analyze>
export type Row=Market[SymbolId]
export function findings(m:Market){
  const al=m.LME_3M,ao=m.SHFE_AO,cash=m.LME_CASH
  const move=(x:number)=>fmt(Math.abs(x))+'٪ '+(x>=0?'رشد':'افت')
  return [
    {name:'روند بازار',detail:'آلومینیوم سه‌ماهه لندن در ۵ جلسه اخیر '+move(al.week)+' داشته است.'},
    {name:'هزینه تأمین',detail:'آلومینای شانگهای با '+move(ao.week)+' هفتگی به '+fmt(ao.spot,0)+' یوان در تن رسیده است.'},
    {name:'ریسک فروش',detail:al.date===cash.date?'نرخ نقدی لندن '+fmt(Math.abs(cash.spot-al.spot))+' دلار '+(cash.spot>=al.spot?'بالاتر':'پایین‌تر')+' از قرارداد سه‌ماهه است.':'تاریخ دو قرارداد لندن برای مقایسه یکسان نیست.'}
  ]
}
