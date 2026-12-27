import type {Express} from 'express'
import {eq,desc} from 'drizzle-orm'
import {offers,runs} from '../../db/schema.ts'
import {initial} from './feeds.ts'
import {execute,latest,ledger} from './agent.ts'
import {review,type Turn} from './review.ts'

let inflight:ReturnType<typeof execute>|undefined
function refresh(kind:Parameters<typeof execute>[0]){
  return inflight??=execute(kind).finally(()=>{inflight=undefined})
}
export function register(app:Express){
  app.use('/api/desk',(req,res,next)=>{
    res.setHeader('Cache-Control','private, no-store')
    if(req.get('Sec-Fetch-Site')==='cross-site'||(req.method!=='GET'&&!req.is('application/json')))return res.sendStatus(403)
    next()
  })
  app.get('/api/desk',async(_req,res)=>{
    const item=await latest().catch(()=>null)
    if(!item||Date.now()-Number(new Date(item.made))>3600000)return res.json(await refresh('همگام‌سازی'))
    res.json({...item,saved:true})
  })
  app.post('/api/desk/run',async(req,res)=>{
    if(req.body?.analyze&&inflight)await inflight
    const item=await latest().catch(()=>null)
    if(!req.body?.analyze&&item&&Date.now()-Number(new Date(item.made))<900000)return res.json({...item,saved:true})
    res.json(await refresh(req.body?.analyze?'درخواست کاربر':'همگام‌سازی'))
  })
  app.get('/api/desk/log',async(_req,res)=>res.json(await ledger()))
  app.get('/api/desk/log/:id',async(req,res)=>{
    const {db}=await import('../../db/index.ts')
    const [item]=await db.select().from(runs).where(eq(runs.id,Number(req.params.id)))
    if(!item)return res.sendStatus(404)
    res.json(item)
  })
  app.post('/api/desk/chat',async(req,res)=>{
    const question=String(req.body?.question??'').trim().slice(0,1600)
    if(!question)return res.sendStatus(422)
    const history:Turn[]=Array.isArray(req.body.history)?req.body.history.slice(-6).map((t:Turn)=>({role:t?.role==='user'?'user':'assistant',content:String(t?.content).slice(0,1500)})):[]
    const current=await latest().catch(()=>null)
    const state=current?.snapshot??initial
    res.json({...await review(state,question,history),checked:state.checked})
  })
  app.get('/api/desk/offers',async(_req,res)=>{
    const {db}=await import('../../db/index.ts')
    res.json(await db.select().from(offers).orderBy(desc(offers.id)))
  })
  app.post('/api/desk/offers',async(req,res)=>{
    const {supplier,fob,freight,expiry,quantity}=req.body??{}
    if(typeof supplier!=='string'||!supplier.trim()||supplier.length>80||
       ![fob,freight,quantity].every(x=>Number.isFinite(x)&&x>=0&&x<=1e8)||!fob||!quantity||
       !/^\d{4}-\d{2}-\d{2}$/.test(expiry)||!Number.isFinite(Date.parse(expiry))||new Date(expiry).toISOString().slice(0,10)!==expiry)return res.sendStatus(422)
    const {db}=await import('../../db/index.ts')
    res.json((await db.insert(offers).values({supplier:supplier.trim(),fob,freight,quantity,expiry}).returning())[0])
  })
  app.delete('/api/desk/offers/:id',async(req,res)=>{
    const {db}=await import('../../db/index.ts')
    res.json(await db.delete(offers).where(eq(offers.id,Number(req.params.id))).returning({id:offers.id}))
  })
  app.use('/api/desk',((_error, _req, res, _next)=>res.status(503).json({error:'سرویس موقتاً در دسترس نیست'})) as import('express').ErrorRequestHandler)
}
