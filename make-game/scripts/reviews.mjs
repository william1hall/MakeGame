import {projectBrief} from './position.mjs'
import {direction} from './direction.mjs'
import {boundary,requestStage,enterStage,stageEvidence} from './milestones.mjs'
import {text,id,unique,missing,sessions} from './planning.mjs'
import {confirmed} from './policy.mjs'
import {risks,updateRules} from './risk.mjs'

export const checklist=Object.freeze({
  策划:'玩法规则、数值边界和需求一致性',架构:'系统边界、数据契约和兼容性',
  程序:'实现缺陷、异常路径和测试覆盖',文案:'剧情因果、术语、对白与实际规则',
  interview:'访谈完整性、歧义和用户确认来源',concept:'立项范围、核心循环和反馈',
  design:'系统方案、接口和架构可行性',change:'重大变更的影响、授权与回归范围',
  stage:'阶段退出条件、整合回归、重要风险、需求与成果一致性，最终阶段包含交付检查',
 core:'核心系统闭环和边界用例',playable:'可玩里程碑整合和试玩准备',release:'交付范围、回归证据、遗留风险与验收'
})
export const roles=Object.keys(checklist).slice(0,4)
const early=['interview','concept','design']
export const reviewActions=['requestStage','riskRules','openReview','reportReview','withdrawReview','revise','arbitrate']
const require=(ok,msg)=>{if(!ok)throw Error(msg)}
const jobs=s=>s.reviews||[]
const issues=s=>s.issues||[]
const blocking=i=>i.status==='open'&&i.level<=1

const belongs=(j,t)=>j.tasks.includes(t.id)
const documents=n=>early.includes(n)||n==='change'
function version(s,t,n,build){
  const base=[s.game,s.planRevision||0,s.requirementRevision||0]
  if(documents(n))return JSON.stringify([...base,n==='change'?t.id:'project'])
  if(roles.includes(n))return JSON.stringify([...base,t.id,t.invalidAfter||0,t.externalRevision||0,s.manifest?null:build])
  return JSON.stringify([...base,build,s.releaseIds,s.tasks.map(x=>[x.id,x.invalidAfter,x.externalRevision,risks(s,x)]),
    jobs(s).filter(j=>j.specialist&&j.status!=='withdrawn').map(j=>[j.key,j.status])])
}
function roleSnapshot(s,b,role){
  const tasks=specialty(s.tasks.filter(t=>b.ids.includes(t.id)),role)
  return JSON.stringify([b.scope,b.request?.revision,tasks.map(t=>[t.id,t.invalidAfter,t.externalRevision,risks(s,t)])])
}
const current=(s,j,build)=>j.stage?(j.snapshot===snapshot(s,build)||
  j.specialist&&j.status==='done'&&j.results.every(r=>r.pass)&&s.build===build&&text(build)&&
  j.roleSnapshot===roleSnapshot(s,boundary(s),j.nodes[0])):j.nodes.every(n=>j.versions[n]===version(s,s.tasks.find(t=>t.id===j.id),n,build))
function passed(s,t,n,build){
  const j=jobs(s).findLast(j=>j.nodes.includes(n)&&belongs(j,t)&&(n!=='change'||j.id===t.id)&&j.status!=='withdrawn'&&current(s,j,build))
  return j?.status==='done'&&j.results.some(r=>r.node===n&&r.pass)
}
function snapshot(s,build){
  const b=boundary(s)
  return JSON.stringify([b.scope,b.request?.revision,build,s.tasks.filter(t=>b.ids.includes(t.id))
    .map(t=>[t.id,t.invalidAfter,t.externalRevision,risks(s,t)])])
}
export function stageStatus(s,build){
  const b=boundary(s), gaps=[]
  if(!b.ready)gaps.push('阶段任务未完成')
  const missingEvidence=b.ready?stageEvidence(s,b,build).gaps:[]
  if(missingEvidence.length){b.ready=false;gaps.push('阶段证据缺失或过期')}
  if(!b.request)gaps.push('待用户确认转段或交付')
  const token=b.request&&snapshot(s,build)
  const reviews=jobs(s).filter(j=>j.stage&&j.status!=='withdrawn'&&(j.snapshot===token||j.specialist&&current(s,j,build)))
  for(const role of [...(b.request?.roles||[]),'stage']){
    const j=reviews.findLast(j=>j.nodes[0]===role)
    if(j?.status!=='done'||!j.results[0].pass)gaps.push(role)
  }
  if(issues(s).some(i=>blocking(i)&&i.tasks.some(k=>b.ids.includes(k))))gaps.push('P0/P1 未关闭')
  return {...b,gaps,missingEvidence}
}
export function reviewGaps(s,t,action,build,b=stageStatus(s,build)){
  const gaps=[]
  if(action==='release'){
    if(b.to!==null||!b.ids.includes(t.id))gaps.push('尚未到最终阶段')
    gaps.push(...b.gaps)
  }else if(t.milestone!==b.from){
    const past=(s.crossings||[]).some(x=>x.from===t.milestone)
    if(!past){
      if(t.milestone!==b.to)gaps.push('禁止跳过阶段')
      else gaps.push(...b.gaps)
    }else if(action==='start')gaps.push('已结束阶段，请在当前阶段登记新任务')
  }
  if(t.majorChange&&action==='start'&&!passed(s,t,'change',build))gaps.push('change')
  if(issues(s).some(i=>i.tasks.includes(t.id)&&blocking(i)&&!(i.ready&&action!=='release')))gaps.push('P0/P1 未关闭')
  return [...new Set(gaps)]
}
export function board(s,build){
  const stage=stageStatus(s,build)
  return {stage,jobs:jobs(s).map(j=>({...j,current:current(s,j,build)})),issues:issues(s),
    tasks:s.tasks.map(t=>({id:t.id,risks:risks(s,t),start:reviewGaps(s,t,'start',build,stage),
      complete:reviewGaps(s,t,'complete',build,stage),release:reviewGaps(s,t,'release',build,stage)}))}
}
// Keep unclassified tasks and direct dependencies. Explicit scopes never shrink the final review.
export function specialty(group,role){
  const own=group.filter(t=>{
    if(t.majorChange||t.important)return true
    if(t.reviewRoles)return t.reviewRoles.includes(role)
    const label=[t.title,...(t.tags??[])].join(' ')
    const matches=roles.filter((_,i)=>[/策划|玩法|数值|平衡|关卡|经济/,/架构|接口|契约|存档|迁移/,/程序|实现|性能|异常|算法|修复|测试/,/对白|剧情|文案|叙事|台词|世界观/][i].test(label))
    return !matches.length||matches.includes(role)
  })
  if(!own.length)return group
  const deps=new Set(own.flatMap(t=>t.deps))
  return group.filter(t=>own.includes(t)||deps.has(t.id))
}
function open(s,t,e,c){
  const {nodes}=e
  require(unique(nodes)&&nodes.length&&nodes.every(n=>Object.hasOwn(checklist,n)),'审查节点无效或重复')
  const specialist=roles.includes(nodes[0]), doc=documents(nodes[0])
  require(specialist?nodes.length===1:nodes.every(n=>!roles.includes(n)&&documents(n)===doc),'专项须分岗，总审须同版本')
  const boundaryInfo=stageStatus(s,c.build)
  const stage=nodes.includes('stage')||e.stage===true||!!jobs(s).find(j=>j.key===e.parent)?.stage
  const prior=e.parent&&jobs(s).find(j=>j.key===e.parent)
  if(stage){
    require(boundaryInfo.request&&boundaryInfo.ready&&text(c.build),'尚未确认阶段或成果未就绪，检查任务和证据')
    require(c.verifiedUserRefs?.includes(boundaryInfo.request.ref),'转段确认来源失效')
    require(boundaryInfo.request.build===c.build||s.issues.some(i=>i.ready&&i.tasks.some(id=>boundaryInfo.ids.includes(id)))||
      jobs(s).some(j=>j.parent&&j.stage&&j.status==='done'&&current(s,j,c.build)),'构建变化须重新确认转段')
    require(nodes.length===1&&(specialist?boundaryInfo.request.roles.includes(nodes[0]):nodes[0]==='stage'),'未选择此专项或总审节点错误')
    require(boundaryInfo.gaps.includes(nodes[0])||prior,'该阶段已审查')
    if(!specialist)require(!s.tasks.some(x=>boundaryInfo.ids.includes(x.id)&&x.majorChange&&!jobs(s).some(j=>j.id===x.id&&j.results?.some(r=>r.node==='change'&&r.pass))),'重大变更未审查')
    if(!specialist)require(!boundaryInfo.gaps.some(k=>roles.includes(k)),'专项审查未通过')
    if(!specialist)require(!issues(s).some(i=>blocking(i)&&i.tasks.some(k=>boundaryInfo.ids.includes(k))&&i.node!=='stage'),'专项或前置问题未关闭')
  }else if(!prior){
    require(t.majorChange&&nodes.length===1&&nodes[0]==='change','阶段内仅重大变更可提前总审，专项须等用户确认转段')
  }
  if(!stage&&!prior)require((t.milestone===boundaryInfo.from||t.milestone===boundaryInfo.to&&!boundaryInfo.gaps.length)&&!passed(s,t,'change',c.build),'变更不在当前阶段或已审查')
  let group=stage?s.tasks.filter(x=>boundaryInfo.ids.includes(x.id)):prior?s.tasks.filter(x=>prior.tasks.includes(x.id)):[t]
  if(stage&&specialist)group=specialty(group,nodes[0])
  require(group.includes(t)&&group.every(x=>!x.pause&&!x.worker&&!x.waiting),'任务暂停、未收回或不在范围')
  if(doc){
    require(!s.pending&&!missing(s,'project').length,'项目访谈未完成')
    require(group.every(x=>sessions(x).filter(k=>!k.startsWith('task:')).every(k=>!missing(s,k).length)),'系统或变更访谈未完成')
  }
  const tasks=group.map(x=>x.id)
  const parent=e.parent&&jobs(s).find(j=>j.key===e.parent)
  const overlap=i=>i.tasks.some(k=>tasks.includes(k))
  // Independent failed nodes must be able to re-enter review separately.
  if(!specialist&&!doc)require(!issues(s).some(i=>blocking(i)&&overlap(i)&&documents(i.node)),'前置总审仍有阻断问题')
  if(!specialist&&doc)require(!issues(s).some(i=>blocking(i)&&overlap(i)&&roles.includes(i.node)&&!i.ready),'仍有未修复的专项问题')
  const deps=e.deps||[]
  require(unique(deps)&&deps.every(k=>jobs(s).some(j=>j.key===k&&j.status==='done'&&current(s,j,c.build)&&j.results.every(r=>r.pass))),'依赖审查未通过')
  require(!jobs(s).some(j=>j.status==='open'&&overlap(j)&&nodes.some(n=>j.nodes.includes(n))&&current(s,j,c.build)),'重复派单')
  const pending=issues(s).filter(i=>overlap(i)&&nodes.includes(i.node)&&(blocking(i)||i.ready)&&(!e.parent||i.job===e.parent))
  if(e.parent||pending.length){
    require(parent?.status==='done'&&parent.id===t.id&&nodes.every(n=>parent.nodes.includes(n))&&pending.length&&pending.every(i=>i.job===parent.key&&i.ready),'复审须绑定原报告及修复记录')
    require(text(e.proof)&&c.verifiedProofs?.includes(e.proof),'复审缺少验证证据')
  }
  const versions=stage?{}:Object.fromEntries(nodes.map(n=>[n,version(s,t,n,c.build)]))
  const j={stage,roleSnapshot:stage&&specialist?roleSnapshot(s,boundaryInfo,nodes[0]):undefined,
    summaries:stage&&!specialist?boundaryInfo.request.roles.map(role=>{
      const done=jobs(s).findLast(x=>x.stage&&x.status==='done'&&x.nodes[0]===role&&current(s,x,c.build))
      return {role,job:done.key,summary:done.results[0].summary.slice(0,200),proof:done.results[0].proof}
    }):undefined,
    snapshot:stage?snapshot(s,c.build):undefined,from:stage?boundaryInfo.from:undefined,to:stage?boundaryInfo.to:undefined,key:'J'+(s.revision+1),id:t.id,tasks,nodes,versions,deps,status:'open',specialist,
    build:doc?versions[nodes[0]]:c.build,parent:e.parent,proof:e.proof,
    direction:stage?direction(projectBrief(s)):undefined,
    milestones:stage?group.map(x=>({id:x.id,title:x.title,milestone:x.milestone,acceptance:x.acceptance})):undefined,
    checks:nodes.map(n=>checklist[n]),files:[...new Set(group.flatMap(x=>x.files))],
    authors:[...new Set([s.lead,...group.flatMap(x=>x.authors||[])])],
    risks:group.map(x=>({id:x.id,hits:risks(s,x)})),readOnly:true,
    previous:parent?.reviewer,findings:pending.map(i=>i.key),basis:pending.map(i=>i.history.at(-2)),
    evidence:stage?[...new Set(stageEvidence(s,boundaryInfo,c.build).proofs.filter(p=>tasks.includes(p.task)).map(p=>p.proof))]:s.results?.filter(r=>tasks.includes(r.task)&&r.build===c.build).map(r=>r.proof)||[]}
  s.reviews.push(j)
  return j
}
function identity(s,j,c){
  const h=c.reviewReceipt
  require(h&&h.job===j.key&&h.build===j.build&&h.readOnly===true,'缺少对应版本的只读回执')
  if(h.mode==='self'){
    require(!j.stage||j.specialist||j.parent,'阶段总审须独立 Agent')
    require(h.unavailable===true||j.parent&&h.originalLost===true,'未确认独立审查不可用')
    return {reviewer:s.lead,independence:'未独立审查'}
  }
  require(h.mode==='native'&&h.invoked===true,'缺少宿主调用记录')
  require(!Object.hasOwn(h,'agent')||text(h.agent),'无效身份')
  if(h.agent){
    require(text(h.agent)&&!j.authors.includes(h.agent)&&h.agent!==s.lead&&!s.tasks.some(x=>j.tasks.includes(x.id)&&x.authors?.includes(h.agent)),'制作人不得独立自审')
    if(j.parent&&j.previous&&j.previous!==s.lead)require(h.agent===j.previous,'须由原审查者复审')
    if(!j.specialist&&!j.parent)require(!jobs(s).some(x=>x.reviewer===h.agent)&&!s.tasks.some(x=>x.authors?.includes(h.agent)),'总审须为全新 Agent')
    if(j.specialist)require(!jobs(s).some(x=>x.reviewer===h.agent&&x.specialist&&x.nodes[0]!==j.nodes[0]),'专项不能混岗')
  }
  require(h.verified!==false&&(h.verifiable===false||text(h.agent)&&h.verified===true&&(j.specialist||j.parent||h.fresh===true)),'宿主身份核验失败')
  return {reviewer:h.agent,independence:h.verifiable===false?'独立性未验证':'独立性已验证'}
}
function report(s,j,e,c){
  if(j.stage){
    const b=boundary(s)
    require(b.ready,'阶段任务未就绪或不可用')
    require(c.verifiedUserRefs?.includes(b.request?.ref),'转段确认来源失效')
    require(!stageEvidence(s,b,c.build).gaps.length,'审查版本过期或缺少证据')
  }
  require(current(s,j,c.build)&&j.tasks.every(k=>{const x=s.tasks.find(t=>t.id===k);return !x.pause&&!x.worker&&!x.waiting}),'审查版本过期或任务已暂停')
  Object.assign(j,identity(s,j,c))
  const rows=e.results
  require(Array.isArray(rows)&&unique(rows.map(r=>r.node))&&rows.length===j.nodes.length,'须逐节点提交结论')
  for(const r of rows){
    require(j.nodes.includes(r.node)&&typeof r.pass==='boolean'&&text(r.summary)&&text(r.proof)&&c.verifiedProofs?.includes(r.proof)&&Array.isArray(r.findings),'缺节点结论或证据')
    const old=s.issues.filter(i=>j.findings.includes(i.key)&&i.node===r.node)
    require(unique(r.findings.map(f=>f.key)),'重复问题')
    for(const f of r.findings){
      require(id(f.key)&&text(f.detail)&&[0,1,2,3].includes(f.level),'问题编号、描述或严重度无效')
      let i=s.issues.find(x=>x.key===f.key)
      if(i){
        require(i.node===r.node&&i.tasks.includes(j.id),'请保留不同来源的问题编号')
        i.level=Math.min(i.level,f.level)
      }else{
        i={key:f.key,node:r.node,tasks:j.tasks,level:f.level,rounds:0,history:[]}
        s.issues.push(i)
      }
      i.history.push({job:j.key,detail:f.detail,level:f.level})
      Object.assign(i,{job:j.key,ready:false,status:i.level===3?'record':i.level===2?'backlog':'open'})
    }
    for(const i of old)if(!r.findings.some(f=>f.key===i.key)){
      require(r.resolved?.includes(i.key),'复审须明确解决或保留原问题')
      i.status='closed';i.history.push({job:j.key,resolved:true,proof:r.proof})
    }
    require(r.pass===!s.issues.some(i=>i.job===j.key&&i.node===r.node&&blocking(i)),'结论与阻断问题不符')
  }
  Object.assign(j,{status:'done',results:rows})
  // A migrated project may already have started every task in the next M.
  if(j.stage&&!j.specialist&&j.to&&!stageStatus(s,c.build).gaps.length&&
    s.tasks.some(t=>t.milestone===j.to&&['执行中','待验收','已完成'].includes(t.status))){
    enterStage(s,j.to,c.build)
  }
}
export function reviewEvent(s,e,c){
  s.reviews??=[];s.issues??=[]
  if(e.action==='requestStage')return requestStage(s,e,c,roles)
  if(e.action==='riskRules')return updateRules(s,e)
  const t=s.tasks.find(x=>x.id===e.id)
  require(t&&!t.pause&&!t.waiting&&!t.worker,'未知任务或任务不可用')
  if(e.action==='openReview')return open(s,t,e,c)
  const j=s.reviews.find(x=>x.key===e.job&&x.id===e.id)
  if(e.action==='reportReview'||e.action==='withdrawReview'){
    require(j?.status==='open','审查单不存在或已处理')
    if(e.action==='reportReview')return report(s,j,e,c)
    require(text(e.reason)&&(!current(s,j,c.build)||!j.stage&&j.specialist&&!risks(s,t).length),'不可取消强制审查')
    Object.assign(j,{status:'withdrawn',reason:e.reason});return
  }
  const i=s.issues.find(x=>x.key===e.issue&&x.tasks.includes(t.id))
  require(i&&i.status!=='closed','问题不存在或已关闭')
  if(e.action==='arbitrate'){
    require(text(e.reason)&&['fact','technical','major','experience','severity','exhausted'].includes(e.kind),'裁决缺少依据')
    if(e.kind==='fact')require(text(e.proof)&&c.verifiedProofs?.includes(e.proof),'事实争议须验证')
    if(['major','experience','exhausted'].includes(e.kind)||i.rounds>=2)require(confirmed(e,c),'需要用户裁决')
    if(e.kind==='severity'){
      require([0,1,2,3].includes(e.level),'无效等级')
      i.level=Math.min(i.level,e.level)
      if(i.level<=1)i.status='open'
    }
    i.history.push({decision:e,actor:e.userRef&&confirmed(e,c)?e.userRef:c.actor})
    return
  }
  require((blocking(i)||i.status==='backlog')&&!i.ready&&text(e.reason),'须指定未修复的问题和原因')
  require(i.rounds<2||confirmed(e,c),'已达两轮，须用户裁决')
  i.ready=true;i.rounds++;i.history.push({round:i.rounds,reason:e.reason,userRef:e.userRef})
  if(['待验收','已完成'].includes(t.status)){
    t.status='执行中';t.invalidated=true;delete t.accepted
  }
}
