import {authority} from './authority.mjs'
import {stamp,version,schema,rulesVersion} from './version.mjs'
import {positionEvent,positionStatus} from './position.mjs'
import {enterStage,order} from './milestones.mjs'
import guard from './guard.mjs'
import {prepareQuestion,parseReply} from './interaction.mjs'
import {reviewActions,reviewEvent,roles} from './reviews.mjs'
import {risks} from './risk.mjs'
import {defaults,confirmed as confirmedPlan} from './policy.mjs'
import {auditPlan,id,impact,missing,sessions,text,unique,safePath} from './planning.mjs'

const requireValue=(ok,msg)=>{if(!ok)throw Error(msg)}
const copy=x=>JSON.parse(JSON.stringify(x))
const run=['start','resume','write','merge','complete','release']
export function create({name,owner,lead,game,requirements=[],newProduct=false}){
  requireValue([name,owner,lead,game].every(text)&&unique(requirements)&&requirements.every(id),'缺少项目基本信息或需求编号重复')
  return {name,owner,lead,game,format:schema,skill:version,rulesVersion,...(newProduct?{baselineRequired:true}:{}),newProduct:!!newProduct,revision:0,requirements:[...requirements],
    tasks:[],grants:[],sessions:{},answers:{},rules:[],waivers:[],results:[],next:'确认核心循环与首版范围'}
}
function invalidate(s,scope){
  const affected=impact(s,scope)
  for(const t of s.tasks.filter(t=>affected.includes(t.id))){
    if(t.status==='已完成')t.status='待验收'
    t.invalidated=true
    t.invalidAfter=s.revision+1
    if(t.worker)t.waiting=true
    delete t.accepted
  }
  return affected
}
function validateGrant(s,g){
  requireValue(g&&unique(g.ids)&&g.ids.length&&g.ids.every(i=>s.tasks.some(t=>t.id===i)),'授权对象无效')
  requireValue(unique(g.actions)&&g.actions.length&&g.actions.every(a=>run.includes(a)),'未列明允许动作')
  requireValue(!g.once||id(g.operation)&&g.ids.length===1&&g.actions.length===1,'单次授权须绑定一次操作')
  if(g.actions.some(a=>['write','merge'].includes(a)))
    requireValue(unique(g.files)&&g.files.length&&g.files.every(f=>safePath(f)&&s.tasks.some(t=>g.ids.includes(t.id)&&t.files.includes(f))),'授权文件与任务不符')
}
function apply(s,e,c,decision){
  const t=s.tasks.find(t=>t.id===e.id)
  const selected=e.id===undefined?s.tasks:[t]
  const now=c.time
  const check=(condition,msg)=>requireValue(condition,msg)
  const userRef=e.userRef
  const action=e.action
  const until=e.until
  if(until)check(Date.parse(until)>Date.parse(now),'期限已过或非法')
  if(reviewActions.includes(action)){
    const job=reviewEvent(s,e,c)
    if(job)decision.job=job
    return
  }
  if(['pause','stop','revoke'].includes(action)){
    check(selected.every(Boolean),'未知暂停对象')
    if(!e.id&&e.dispatchOnly&&action==='pause'){s.dispatchPaused=true;return}
    if(!e.id)s.stop=true
    for(const x of selected){
      x.pause=e.reason||action
      if(x.worker)x.waiting=true
    }
    if(action==='revoke')for(const g of s.grants){
      g.ids=g.ids.filter(i=>!selected.some(x=>x.id===i))
      if(!g.ids.length)g.revoked=true
    }
    return
  }
  switch(action){
    case 'redirect':
      check(!s.pending&&text(e.reason)&&['已认可','已有项目'].includes(positionStatus(s))&&!s.tasks.some(x=>x.worker||x.waiting),'改向需确认原因并收回工作')
      s.baselineRequired=true
      s.newProduct=true
      delete s.position
      s.requirementRevision=s.revision+1
      decision.affected=invalidate(s,'project')
      break
    case 'propose':
    case 'position':
      positionEvent(s,e)
      break
    case 'plan':{
      if(e.tasks?.length)check(['已有项目','已认可'].includes(positionStatus(s)),'先完成人工定位判断')
      s.planRevision=s.revision+1
      if(s.releaseIds&&e.releaseIds)check(confirmedPlan(e,c),'变更交付范围须确认')
      check(Array.isArray(e.tasks||[])&&Array.isArray(e.requirements||[]),'计划须为数组')
      s.requirements.push(...(e.requirements||[]))
      for(const x of e.tasks||[]){
        const {id,title,milestone,systems,requirements,deps,files,outputs,acceptance,changes}=x
        check(!s.tasks.some(t=>t.id===id),'任务编号已存在')
        s.tasks.push({id,title,milestone,systems,requirements,deps,files,outputs,acceptance,changes,
          status:'待开始',manual:x.manual!==false,important:!!x.important,authors:[],tags:x.tags||[],
          core:!!x.core,playable:!!x.playable,majorChange:!!x.majorChange||x.tags?.some(k=>['存档损坏风险','不兼容架构','推翻核心玩法','不可逆损失'].includes(k))===true})
        if(x.domain!==undefined){
          const task=s.tasks.at(-1)
          check(authority(x.domain)!=='L1','用户决策不得作为自动任务')
          task.domain=x.domain
          if(!task.important&&!task.majorChange&&!changes?.length&&x.technical===undefined){
            task.derived={basis:systems.join('、'),proof:acceptance.join('、')}
          }
        }
        if(x.technical!==undefined){
          check(x.manual===false&&!x.important&&!s.tasks.at(-1).majorChange&&!changes?.length&&text(x.technical?.proof)&&text(x.technical?.basis),'仅普通技术任务可派生，须注明验证方法及依据')
          s.tasks.at(-1).technical={proof:x.technical.proof,basis:x.technical.basis}
        }
        if(x.reviewRoles!==undefined){
          check(unique(x.reviewRoles)&&x.reviewRoles.length&&x.reviewRoles.every(k=>roles.includes(k)),'专项归属无效')
          s.tasks.at(-1).reviewRoles=x.reviewRoles
        }
        check(Array.isArray(x.tags||[])&&(x.tags||[]).every(text),'任务风险标签异常')
      }
      const keys=order(s)
      const active=keys.indexOf(s.entered)
      check(active<0||keys.slice(0,active).every(k=>s.crossings?.some(x=>x.from===k)),'不可在当前阶段之前插入阶段')
      check(!(e.tasks||[]).some(x=>s.crossings?.some(y=>y.from===x.milestone)),'已结束阶段不能新增任务')
      for(const x of s.tasks)check(x.deps.every(k=>keys.indexOf(s.tasks.find(y=>y.id===k)?.milestone)<=keys.indexOf(x.milestone)||x.status==='取消'),'不可依赖后续阶段')
      if(e.releaseIds){
        check(unique(e.releaseIds)&&e.releaseIds.length&&e.releaseIds.every(i=>s.tasks.some(x=>x.id===i)),'无效交付范围')
        s.releaseIds=e.releaseIds
      }
      break
    }
    case 'ask':{
      check(e.scope&&id(e.field)&&e.key===e.scope+'.'+e.field,'问题标识必须与范围、字段一致')
      const standard=missing(s,e.scope).some(q=>q.key===e.key&&q.question===e.question)
      check(standard||typeof e.critical==='boolean'&&text(e.basis),'动态问题缺少依据或影响级别')
      const entry=s.sessions[e.scope]??={answers:{},questions:[]}
      entry.questions??=[]
      if(!standard)entry.questions.push({key:e.key,text:e.question,critical:e.critical,requirement:e.requirement,impact:e.impact,basis:e.basis})
      s.pending=prepareQuestion(e)
      break
    }
    case 'answer':{
      check(e.scope==='project'||s.tasks.some(x=>sessions(x).includes(e.scope)),'未知访谈对象')
      check(id(e.field)&&text(e.value),'答案不完整')
      const key=e.scope+'.'+e.field
      let value=e.value
      if(s.pending){
        check(s.pending.key===key,'先回答当前问题')
        const parsed=parseReply(s.pending,e.choice??e.value)
        if(e.choice!==undefined)check(parsed.choice===e.choice&&parsed.value===e.value,'选项与答案不符')
        value=parsed.value
      }
      const entry=s.sessions[e.scope]??={answers:{},questions:[]}
      const q=entry.questions?.find(q=>q.key===key)
      const old=entry.answers[e.field]
      check(q||old||missing(s,e.scope).some(x=>x.key===key),'未知问题')
      check(!old||old!==value&&text(e.reason),'重复确认或缺少变更原因')
      entry.answers[e.field]=value
      if(old||!e.scope.startsWith('task:'))s.requirementRevision=s.revision+1
      if(q)q.answer=value
      s.answers[key]=value
      if(s.pending?.key===key)delete s.pending
      if(old||s.tasks.some(x=>x.status==='已完成'&&sessions(x).includes(e.scope)))decision.affected=invalidate(s,e.scope)
      break
    }
    case 'approve':{
      check(text(e.reason),'须记录批准依据')
      if(e.waiver){
        const w=e.waiver
        check(t&&w.task===t.id&&t.acceptance.includes(w.check)&&e.build===c.build&&text(c.build),'豁免范围无效')
        s.waivers.push({task:t.id,check:w.check,build:c.build,userRef,reason:e.reason,until})
      }else{
        validateGrant(s,e.grant)
        const {ids,actions,files,special,once,operation}=e.grant
        s.grants.push({ids,actions,files,special,once,operation,userRef,reason:e.reason,owner:s.owner,until})
      }
      break
    }
    case 'rule':{
      check(Object.hasOwn(defaults,e.key)&&['INFO','WARNING','APPROVAL','BLOCK'].includes(e.level)&&text(e.reason),'无效规则')
      check(/^(global|project|(op|task|milestone|version):[^:]+)$/.test(e.scope),'规则范围无效')
      const prior=s.rules.filter(r=>r.key===e.key&&r.scope===e.scope&&!r.revoked&&!r.used&&(!r.until||Date.parse(r.until)>Date.parse(now)))
      decision.previous=copy(prior)
      for(const r of prior)if(!until||r.until)r.revoked=true
      s.rules.push({scope:e.scope,key:e.key,level:e.level,userRef,reason:e.reason,until})
      decision.affected=s.tasks.map(x=>x.id)
      break
    }
    case 'start':{
      enterStage(s,t.milestone,c.build)
      t.authors=[...new Set([...(t.authors||[]),s.lead,e.worker].filter(Boolean))]
      t.startRisks=risks(s,t)
      t.status='执行中'
      if(e.worker){
        check(text(e.worker)&&e.worker!==s.lead&&c.isolated===true&&c.parallel===true,'未确认并行与隔离能力')
        t.worker=e.worker
      }
      break
    }
    case 'ack':
      check(t?.worker&&c.stoppedWorker===t.worker&&text(e.receipt),'外部任务缺少停止回执')
      delete t.waiting;delete t.worker
      break
    case 'resume':
      check(!s.stop||e.global===true,'全局停止尚未解除')
      if(e.global){delete s.stop;delete s.dispatchPaused}
      delete t.pause
      if(t.status==='阻塞')t.status='待开始'
      break
    case 'record':{
      const r=c.result
      check(t&&r?.task===t.id&&t.acceptance.includes(r.id)&&r.build===c.build&&text(c.build)&&
        ['通过','失败','未验证','不适用'].includes(r.status)&&text(r.proof)&&text(r.actual),'证据缺项或版本不符')
      s.results.push({...r,time:now,revision:s.revision+1,invalidates:r.status==='失败'})
      if(r.status!=='通过')decision.affected=invalidate(s,'task:'+t.id)
      else if(t.status==='执行中'&&!t.worker)t.status='待验收'
      break
    }
    case 'rework':
      check(text(e.reason),'须说明返工原因')
      check(!s.issues?.some(i=>i.tasks.includes(t.id)&&i.status==='open'&&i.level<=1),'审查返工请使用 revise')
      decision.affected=invalidate(s,'task:'+t.id)
      t.status='执行中'
      t.rework={reason:e.reason,revision:s.revision+1}
      delete s.stageRequest
      break
    case 'write':
      t.authors=[...new Set([...(t.authors||[]),c.actor])]
      t.invalidAfter=s.revision+1
      decision.affected=[...new Set(e.files.flatMap(f=>invalidate(s,f)))]
      if(t.worker&&!t.pause)delete t.waiting
      break
    case 'block':
    case 'cancel':
      check(t&&text(e.reason)&&!t.worker&&!t.waiting&&t.status!=='取消','缺少原因或外部工作未收回')
      decision.affected=invalidate(s,'task:'+t.id)
      t.status=action==='cancel'?'取消':'阻塞'
      t.reason=e.reason
      break
    case 'complete':
      t.status='已完成';delete t.invalidated;t.accepted={build:c.build,userRef,at:now,warnings:decision.warnings}
      break
    case 'merge':t.merged=c.build;break
    case 'release':s.released={ids:s.releaseIds,build:c.build,userRef,time:now,
      reviews:s.reviews.filter(j=>j.status==='done'&&j.tasks.some(k=>s.releaseIds.includes(k))).map(j=>[j.key,j.independence])};break
    case 'transfer':
      check(text(e.owner)&&text(e.lead)&&text(e.next),'缺交接目标、主持人或下一步')
      s.owner=e.owner;s.lead=e.lead
      for(const g of s.grants)if(g.special)g.revoked=true
      break
    case 'note':
    case 'handoff':
      if(action==='note'&&e.reconcile)delete s.stageRequest
      check(text(e.next)||text(e.text),'缺少记录')
      if(action==='handoff')check(!s.tasks.some(x=>x.worker||x.waiting)&&text(e.next),'未收回全部工作或缺少下一步')
      break
    default:throw Error('未实现的状态改变 '+action)
  }
  if(e.next){check(text(e.next),'下一步不能为空');s.next=e.next}
  if(decision.matchedGrant>=0&&s.grants[decision.matchedGrant].once)s.grants[decision.matchedGrant].used=true
  for(const rule of s.rules)if(e.operation&&rule.scope==='op:'+e.operation&&decision.decisions?.some(d=>d.source===rule.scope))rule.used=true
}
export function transition(state,event,context={}){
  try{
    const s=copy(state), e=copy(event)
    requireValue(!['role','ref'].some(k=>Object.hasOwn(e,k)),'事件不可携带宿主身份字段')
    const c={...context,time:context.time||new Date().toISOString()}
    s.rules??=[];s.waivers??=[];s.results??=[];s.answers??={};s.grants??=[]
    const decision=guard(s,e,c)
    if(!decision.allow||e.action==='read')return {...decision,state}
    if(!decision.freeze)stamp(s)
    apply(s,e,c,decision)
    if(!decision.freeze){
      const report=auditPlan(s)
      requireValue(report.ok,report.reasons.join('、'))
    }
    s.revision++
    return {...decision,state:copy(s),event:{revision:s.revision,time:c.time,actor:c.actor,owner:c.owner,request:e,build:c.build,decision}}
  }catch(err){return {allow:false,state,reasons:[err.message],warnings:[]}}
}
