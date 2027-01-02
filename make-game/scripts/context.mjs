import {taskCard,nextQuestion} from './planning.mjs'
import {stageStatus} from './reviews.mjs'
import {risks} from './risk.mjs'
import {positionStatus} from './position.mjs'
import {verificationMatrix} from './quality.mjs'

// Max serialized characters, not tokenizer-specific estimates. No clipping of control state.
const limits=[1800,4000,6500,8500]
const keyOf=t=>({id:t.id,title:t.title,status:t.status,paused:t.pause,waiting:t.waiting})
export function contextView(s,build,{level=0,id,offset=0,limit=8}={}){
  if(!Number.isInteger(level)||level<0||level>3||!Number.isSafeInteger(offset)||offset<0||
    !Number.isInteger(limit)||limit<1||limit>20)throw Error('上下文层级或分页无效')
  const stage=stageStatus(s,build)
  const local=s.tasks.filter(t=>t.milestone===stage.from&&t.status!=='取消')
  const t=id?s.tasks.find(x=>x.id===id):local.find(x=>x.status==='执行中')??
    local.find(x=>x.status==='待验收')??local.find(x=>x.status!=='已完成')
  if(id&&!t)throw Error('未知任务')
  const blocked=(s.issues??[]).filter(i=>i.status==='open'&&i.level<=1)
  const view={revision:s.revision,build,stop:!!s.stop,dispatchPaused:!!s.dispatchPaused,
    stage:{from:stage.from,to:stage.to,ready:stage.ready,requested:!!stage.request},
    position:positionStatus(s),next:s.next,current:t&&keyOf(t),pending:s.pending?.key,
    blockers:blocked.length,remaining:local.filter(x=>x.status!=='已完成').length}
  if(level===1&&t){
    const card=taskCard(s,t.id)
    const {gaps,verification,...fields}=card
    const checks=verificationMatrix({...s,tasks:[t]},build)
    if(view.position==='已认可'){
      const {promise,prototype,success}=s.position.report
      view.goal={promise,prototype,success}
    }
    Object.assign(view,{card:fields,risks:risks(s,t),missing:gaps.length,question:nextQuestion(s,t.id),
      passed:checks.filter(c=>c.status==='通过').length,unresolved:checks.filter(c=>c.status!=='通过').map(c=>[c.id,c.status])})
  }
  if(level===2&&t){
    const related=s.tasks.filter(x=>x.status!=='取消'&&(x.systems.some(k=>t.systems.includes(k))||t.deps.includes(x.id)||x.deps.includes(t.id)))
    view.systems=t.systems.map(k=>({id:k,...s.sessions?.['system:'+k]?.answers}))
    view.total=related.length
    view.related=related.slice(offset,offset+limit).map(keyOf)
  }
  if(level===3){
    view.stage={...view.stage,gaps:stage.gaps,roles:stage.request?.roles,missing:stage.missingEvidence.length,
      evidence:stage.missingEvidence.slice(offset,offset+limit),total:stage.ids.length}
    if(!stage.request&&stage.ready)view.stage.ids=stage.ids
    view.tasks=s.tasks.filter(x=>stage.ids.includes(x.id)).slice(offset,offset+limit).map(x=>({...keyOf(x),risks:risks(s,x)}))
    view.jobs=(s.reviews??[]).filter(j=>j.status==='open').slice(offset,offset+limit).map(j=>[j.key,j.id,j.nodes])
    view.issues=blocked.slice(offset,offset+limit).map(i=>({key:i.key,level:i.level,job:i.job,ready:i.ready}))
  }
  if(JSON.stringify(view).length>limits[level])return {revision:s.revision,build,stop:!!s.stop,dispatchPaused:!!s.dispatchPaused,
    pending:s.pending?.key,blockers:blocked.length,overflow:true,level,expand:'缩小分页或按需读取 L4。信息不全不得执行'}
  return view
}

// The authoritative job and its complete authorization checks stay in the host.
export function packet(j){
  const {snapshot,roleSnapshot,versions,...out}=j
  if(!j.stage)return out
  if(j.specialist&&['程序','架构'].includes(j.nodes[0]))delete out.direction
  out.risks=j.risks.filter(r=>r.hits.length)
  return out
}
export function receipt(r){
  if(typeof r==='string')return {backup:r}
  const {allow,reasons=[],warnings=[],affected=[],job,state}=r
  return {allow,revision:state?.revision,build:state?.build,reasons:reasons.slice(0,5),warnings:warnings.slice(0,5),
    more:reasons.length>5||warnings.length>5,affected:affected.length,job:job&&packet(job)}
}
