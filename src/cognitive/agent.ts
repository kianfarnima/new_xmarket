import {desc,isNull,and,eq,isNotNull} from 'drizzle-orm'
import {runs,predictions} from '../../db/schema.ts'
import {analyze,symbols,type Snapshot,type SymbolId} from './model.ts'
import {collect,initial} from './feeds.ts'
import {review} from './review.ts'

export async function latest(){
  const {db}=await import('../../db/index.ts')
  const [record]=await db.select().from(runs).orderBy(desc(runs.made),desc(runs.id)).limit(1)
  return record?{...record,snapshot:record.snapshot as Snapshot}:null
}
export async function ledger(){
  const {db}=await import('../../db/index.ts')
  const log=await db.select({id:runs.id,made:runs.made,trigger:runs.trigger,memo:runs.memo}).from(runs).orderBy(desc(runs.made)).limit(16)
  const settled=await db.select().from(predictions).where(isNotNull(predictions.realized)).orderBy(desc(predictions.settled)).limit(60)
  return {log,settled}
}
async function reconcile(s:Snapshot){
  const {db}=await import('../../db/index.ts')
  const m=analyze(s)
  const pending=await db.select().from(predictions).where(isNull(predictions.realized))
  const updates=pending.flatMap(p=>{
    const a=s.history[p.symbol as SymbolId]
    const start=a.findIndex(x=>x[0]===p.origin)
    if(start<0||!a[start+p.horizon])return []
    const [settled,realized]=a[start+p.horizon]
    return [db.update(predictions).set({settled,realized}).where(and(eq(predictions.origin,p.origin),eq(predictions.horizon,p.horizon),eq(predictions.symbol,p.symbol)))]
  })
  for(let i=0;i<updates.length;i+=6)await Promise.all(updates.slice(i,i+6))
  const entries=symbols.flatMap(symbol=>{
    const r=m[symbol]
    // Never retroactively issue forecasts for a close before the run date.
    if(r.date!==new Date().toISOString().slice(0,10))return []
    return r.outlook.map(f=>({symbol,origin:r.date,horizon:f.h,spot:r.spot,estimate:f.center,low:f.low,high:f.high}))
  })
  if(entries.length)await db.insert(predictions).values(entries).onConflictDoNothing()
}
export async function execute(trigger:'زمان‌بندی'|'درخواست کاربر'|'همگام‌سازی'){
  const previous=await latest().catch(()=>null)
  const snapshot=await collect(previous?.snapshot??initial)
  let memo:string|null=null
  if(trigger!=='همگام‌سازی'){
    const result=await review(snapshot,'گزارش تغییر هزینه تأمین و ریسک فروش، اثر احتمالی اخبار تازه و اولویت بررسی امروز را در دو بند بده.',[],trigger==='زمان‌بندی')
    memo=result.answer
  }
  try{
    const {db}=await import('../../db/index.ts')
    const [record]=await db.insert(runs).values({snapshot,trigger,memo}).returning({id:runs.id})
    await reconcile(snapshot)
    return {snapshot,memo,id:record.id,saved:true}
  }catch{
    return {snapshot,memo,saved:false,id:null}
  }
}
