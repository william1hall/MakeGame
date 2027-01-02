import {bank} from './questions.mjs'

export const text=v=>typeof v==='string' && !!v.trim() && !/^(待定|未知|待确认|待填写|tbd|todo|[-?？]+)$/i.test(v.trim())
export const id=v=>text(v)&&/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v)
export const unique=v=>Array.isArray(v)&&new Set(v).size===v.length
export const safePath=v=>text(v)&&v.split('/').every(k=>k&&!/[\x00-\x1f:\\*?"<>|]|[. ]$|^(?:aux|prn|nul|con|lpt\d|com\d)(?:\.|$)|^(?:\.makegame|\.git|\.agents|\.codex|node_modules)$/i.test(k))
export const sessions=t=>['project',...t.systems.map(x=>'system:'+x),'task:'+t.id,...(t.changes||[]).map(x=>'change:'+x)]
// Never insert derived technical fields into the user answer ledger.
export function taskInputs(state,t){
  const explicit=state.sessions?.['task:'+t.id]?.answers??{}
  const source=t.derived??t.technical
  if(!source||!t.derived&&t.manual!==false||t.important||t.majorChange||t.changes?.length)return explicit
  const refs=t.systems.map(k=>state.sessions?.['system:'+k]?.answers?.rules).filter(text)
  return {input:[source.basis,...refs].join(' / '),scope:t.title,boundary:t.files.join('、'),
    deliverable:t.outputs.join('、'),proof:source.proof,...explicit}
}
export function missing(state,scope){
  const type=scope.split(':')[0], entry=state.sessions?.[scope]||{}
  if(!Object.hasOwn(bank,type))throw Error('无效访谈层级')
  const task=type==='task'&&state.tasks.find(t=>'task:'+t.id===scope)
  const answers=task?taskInputs(state,task):entry.answers
  const items=Object.entries(bank[type]).filter(([field])=>!text(answers?.[field]))
    .map(([field,question])=>({scope,key:scope+'.'+field,field,question}))
  for(const q of entry.questions||[])if(q.critical&&!text(q.answer))items.push({...q,scope,question:q.text})
  return items
}
export function nextQuestion(state,taskId){
  if(state.pending)return {waiting:state.pending}
  const task=state.tasks.find(t=>t.id===taskId)
  if(taskId&&!task)throw Error('未知任务')
  const scopes=task?sessions(task):['project']
  return scopes.flatMap(k=>missing(state,k))[0]??null
}
export function auditPlan(s,{full=false}={}){
  const reasons=[], tasks=new Map(), statuses=['待开始','待澄清','执行中','阻塞','待验收','已完成','取消']
  const problem=(key,msg)=>reasons.push(key+' '+msg)
  if(!unique(s.requirements)||!s.requirements.every(id))problem('R','无效或重复编号')
  for(const t of s.tasks){
    if(!id(t.id)||tasks.has(t.id))problem(t.id,'无效或重复任务')
    tasks.set(t.id,t)
    if(!text(t.title)||!text(t.milestone)||!statuses.includes(t.status))problem(t.id,'标题、里程碑或状态异常')
    for(const k of ['requirements','systems','acceptance','deps','changes']){
      const xs=k==='changes'?t[k]??[]:t[k]
      if(!unique(xs)||!xs.every(id)||(!xs.length&&!['deps','changes'].includes(k)))problem(t.id,'引用异常 '+k)
    }
    for(const r of t.requirements||[])if(!s.requirements.includes(r))problem(t.id,'未知需求 '+r)
    for(const k of ['files','outputs'])if(!unique(t[k])||!t[k].length||!t[k].every(safePath))problem(t.id,'缺少或不安全的路径 '+k)
    if(Array.isArray(t.files)&&!unique(t.files.map(x=>String(x).toLowerCase())))problem(t.id,'路径别名')
  }
  const done=new Set(), visiting=new Set()
  function visit(t){
    if(done.has(t.id))return
    if(visiting.has(t.id))return problem(t.id,'依赖循环')
    visiting.add(t.id)
    for(const d of t.deps||[]){
      if(!tasks.has(d))problem(t.id,'缺失前置 '+d)
      else visit(tasks.get(d))
    }
    visiting.delete(t.id);done.add(t.id)
  }
  s.tasks.forEach(visit)
  if(full)for(const r of s.requirements)
    if(!s.tasks.some(t=>t.status!=='取消'&&t.requirements.includes(r)&&t.acceptance.length&&(!s.releaseIds||s.releaseIds.includes(t.id))))problem(r,'交付范围没有覆盖')
  return {ok:!reasons.length,reasons,order:[...done]}
}
export function impact(s,scope){
  const affected=new Set(s.tasks.filter(t=>sessions(t).includes(scope)||t.requirements.includes(scope)||t.files.includes(scope)||t.outputs.includes(scope)).map(t=>t.id))
  let before
  do{
    before=affected.size
    for(const t of s.tasks)if(t.deps.some(d=>affected.has(d)))affected.add(t.id)
  }while(before!==affected.size)
  return [...affected]
}
export function taskCard(s,id){
  const t=s.tasks.find(t=>t.id===id)
  if(!t)throw Error('未知任务')
  const a=taskInputs(s,t)
  const gaps=sessions(t).flatMap(k=>missing(s,k))
  const deps=t.deps.filter(d=>!s.tasks.some(x=>x.id===d&&x.status==='已完成'&&!x.invalidated))
  return {id,title:t.title,...(t.technical?{derivedFrom:t.technical.basis}:{}),requirements:t.requirements,systems:t.systems,acceptance:t.acceptance,
    result:a.deliverable,scope:a.scope,boundary:a.boundary,criteria:a.proof,verification:t.acceptance,
    input:a.input,files:t.files,outputs:t.outputs,gaps,deps,needsDecision:gaps.length>0||deps.length>0}
}

export const routine=t=>/修复|调试|排错|重构|打包|编译|bug|debug|fix\b|测试|微调|纠错|小改|改错字/i.test(t)
