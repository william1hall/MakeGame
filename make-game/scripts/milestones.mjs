// A signed transition is consumed by the first start in the next milestone.
// Later builds do not reopen historical transitions.
import {confirmed} from './policy.mjs'
import {text,unique} from './planning.mjs'

export function order(s){
  const keys=[...new Set(s.tasks.map(t=>t.milestone))]
  if(keys.every(k=>/^M\d+$/i.test(k)))keys.sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)))
  return keys.filter(k=>s.tasks.some(t=>t.milestone===k&&t.status!=='取消'))
}
export function boundary(s){
  const keys=order(s)
  const from=keys.includes(s.entered)?s.entered:keys.find(k=>!s.crossings?.some(x=>x.from===k))
  const to=keys[keys.indexOf(from)+1]??null
  const tasks=s.tasks.filter(t=>t.status!=='取消'&&(t.milestone===from||to===null&&s.releaseIds?.includes(t.id)))
  const ids=tasks.map(t=>t.id)
  const ready=!!from&&!s.stop&&!s.dispatchPaused&&!s.pending&&tasks.every(t=>t.status==='已完成'&&!t.invalidated&&!t.worker&&!t.waiting&&!t.pause)
    &&(to!==null||!!s.releaseIds?.length&&s.releaseIds.every(id=>ids.includes(id)))
  const scope=JSON.stringify([from,to,ids,s.releaseIds,s.planRevision,s.requirementRevision])
  const request=s.stageRequest?.scope===scope?s.stageRequest:null
  return {from,to,ids,ready,scope,request}
}
// Only controlled writes keep an older task result valid within a non-final M.
// External edits and changes in the dependency closure invalidate that shortcut.
export function stageEvidence(s,b,build){
  const gaps=[],proofs=[]
  for(const t of s.tasks.filter(t=>b.ids.includes(t.id))){
    for(const id of t.acceptance){
      const r=s.results?.findLast(r=>r.task===t.id&&r.id===id)
      const reusable=b.to!==null&&s.build===build&&t.accepted?.build===r?.build&&
        !t.invalidated&&(!t.externalRevision||r?.revision>t.externalRevision)
      if(r&&text(build)&&text(r.build)&&(r.build===build||reusable)&&r.status==='通过'&&text(r.proof)&&text(r.actual)&&
        (!t.invalidAfter||r.revision>t.invalidAfter)){
        proofs.push({task:t.id,id,proof:r.proof,build:r.build})
      }else if(!s.waivers?.some(w=>w.task===t.id&&w.check===id&&w.build===build&&text(w.userRef)&&(!w.until||Date.parse(w.until)>Date.now()))){
        gaps.push(t.id+'/'+id)
      }
    }
  }
  return {gaps,proofs}
}
export function requestStage(s,e,c,roles){
  const b=boundary(s)
  if(!confirmed(e,c)||!text(c.build)||e.build!==c.build)throw Error('需要真人确认当前构建转段或交付')
  if(!b.ready||e.from!==b.from||e.to!==b.to||JSON.stringify(e.ids)!==JSON.stringify(b.ids))
    throw Error('阶段范围不符或尚未完成')
  if(stageEvidence(s,b,c.build).gaps.length)throw Error('阶段证据缺失或过期')
  if(!unique(e.roles)||!e.roles.every(k=>roles.includes(k)))throw Error('阶段专项岗位无效')
  if(b.request&&b.request.build===c.build)throw Error('当前阶段已确认')
  s.stageRequest={from:b.from,to:b.to,scope:b.scope,roles:e.roles,ref:e.userRef,build:c.build,revision:s.revision+1}
}

export function enterStage(s,target,build){
  const b=boundary(s)
  if(target===b.to){
    s.crossings??=[]
    s.crossings.push({from:b.from,to:b.to,build,request:b.request,revision:s.revision+1})
    delete s.stageRequest
  }
  s.entered=target
}
