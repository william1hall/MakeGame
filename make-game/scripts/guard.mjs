import {version,compatible} from './version.mjs'
import {positionStatus} from './position.mjs'
import {text,missing,sessions,safePath,auditPlan} from './planning.mjs'
import {evaluate,confirmed} from './policy.mjs'
import {reviewActions,reviewGaps} from './reviews.mjs'
// Pure host-side preflight. No file or process access.
export default function guard(state,event,context={}){
  try{return makeGameGuard(state,event,context)}
  catch(error){return {allow:false,reasons:['数据异常 '+error.message],warnings:[],decisions:[]}}
}
function makeGameGuard(state,event,context,childCheck=false){
  const reasons=[], warnings=[]
  const now=Date.parse(context.time||new Date().toISOString())
  const list=v=>Array.isArray(v)?v:[]
  const byId=(list,id)=>list.find(x=>x.id===id)
  const active=g=>!g.revoked&&(!g.until||Date.parse(g.until)>now)&&!g.used
  const verified=ref=>text(ref)&&list(context.verifiedUserRefs).includes(ref)
  const fail=msg=>{if(!reasons.includes(msg))reasons.push(msg)}
  const tasks=list(state.tasks), t=byId(tasks,event.id)
  const action=event.action
  let matchedGrant=-1
  const decisions=[]
  function gate(key,msg){
    const result=evaluate(key,t,state,event,context)
    decisions.push(result)
    if(!result.allow)fail(msg)
    else warnings.push(msg+' · '+result.level+' / '+result.source)
  }
  if(action==='read')return {allow:true,reasons,warnings}
  if(['stop','pause','revoke'].includes(action))return {allow:true,freeze:true,reasons,warnings}
  if(![...reviewActions,'redirect','position','propose','rework','plan','block','cancel','ask','answer','note','ack','record','handoff','start','write','merge','complete','release','resume','transfer','approve','migrate','rule'].includes(action))fail('未知操作')
  if(reviewActions.includes(action)){
    if(context.actor!==state.lead)fail('仅主制作人登记审查')
    if(state.stop||state.dispatchPaused&&action==='openReview')fail('全局暂停')
  }
  if(!Number.isFinite(now))fail('时间不可用')
  if(['redirect','propose','position','rework'].includes(action)&&(state.stop||state.lead!==context.actor))fail('全局暂停或角色不符')
  if(!text(state.owner)||context.owner!==state.owner)fail('当前工具非主持方')
  if(!Number.isInteger(state.revision)||event.revision!==state.revision)fail('状态版本不一致')
  if(!compatible(state)||context.skill!==version)fail('版本不兼容')
  if(context.clean!==true)fail('文件变化尚未核对')
  if(action==='plan'&&state.baselineRequired&&event.tasks?.some(x=>x.majorChange||x.tags?.includes('推翻核心玩法'))&&!confirmed(event,context))fail('重大变更需用户确认')
  if(action==='ask'){
    if(state.stop)fail('全局暂停')
    if(state.pending)fail('上一题尚未回答')
    if(event.scope){
      const session=state.sessions?.[event.scope]
      if(event.scope!=='project'&&!tasks.some(x=>sessions(x).includes(event.scope)&&x.requirements.includes(event.requirement)))fail('问题与当前范围不符')
      if(Object.hasOwn(session?.answers||{},event.field)||session?.questions?.some(q=>q.key===event.key&&text(q.answer)))fail('已确认的答案')
    }
    if(!text(event.question)||/[？?].*[？?]/s.test(event.question)||list(event.questions).length||event.question.split(/[？?]/).filter(text).length!==1)fail('每轮只提一个问题')
    if(!text(event.impact)||!text(event.key)||!list(state.requirements).includes(event.requirement))fail('动态问题须关联需求和影响')
    if(Object.hasOwn(state.answers||{},event.key))fail('已有答案')
  }
  if(action==='answer'&&state.pending&&state.pending.key!==event.scope+'.'+event.field)fail('先回答当前问题')
  const leaderOnly=['block','cancel','ask','answer','note','ack','record','handoff','transfer','approve','migrate','rule','release','merge','complete','resume','start','plan']
  if(!text(context.actor)||leaderOnly.includes(action)&&context.actor!==state.lead)fail('角色不符')
  if(['redirect','position','cancel','answer','approve','migrate','rule','resume'].includes(action)&&!confirmed(event,context))fail('缺少人工确认')
  if(['transfer','release','migrate'].includes(action)&&tasks.some(x=>x.waiting||x.worker))fail('尚有未交回工作')
  if(['start','write','merge','complete','release','requestStage','openReview'].includes(action)&&!['已有项目','已认可'].includes(positionStatus(state)))fail('待人工判断游戏定位')
  if(['start','write','merge','complete','release','requestStage','openReview'].includes(action)&&state.position?.status==='已认可'&&!verified(state.position.ref))fail('定位确认来源失效')
  const run=['rework','start','write','merge','complete','release','resume'].includes(action)
  if(run){
    const report=auditPlan(state,{full:action==='release'})
    for(const msg of report.reasons)fail(msg)
    if(!report.ok)return {allow:false,reasons,warnings,decisions}
    if(action==='start'&&t){
      const overlaps=tasks.some(o=>o!==t&&o.status==='执行中'&&o.files.some(n=>t.files.some(f=>f.toLowerCase()===n.toLowerCase())))
      if(overlaps)gate('conflict','重复分配文件')
    }
    for(const key of list(context.risks))gate(key,key)
    if(!Array.isArray(t?.deps))fail('未声明前置关系')
    if((state.stop&&action!=='resume')||state.dispatchPaused&&action==='start')fail('全局暂停')
    if(!t)fail('未找到任务')
    const visit=(x,path)=>{
      if(path.has(x.id)){fail('循环依赖');return}
      if(done.has(x.id))return
      path.add(x.id)
      for(const id of list(x.deps)){
        const d=byId(tasks,id)
        if(!d){fail('前置不存在 '+id);continue}
        if(d.status!=='已完成'||d.invalidated)gate('dependency','前置未完成 '+id)
        visit(d,path)
      }
      done.add(x.id);path.delete(x.id)
    }
    const done=new Set()
    if(new Set(tasks.map(x=>x.id)).size!==tasks.length)fail('重复任务编号')
    if(t)visit(t,new Set())
  }
  if(run&&t){
    if(action!=='resume'){
      if(action==='rework'&&state.crossings?.some(x=>x.from===t.milestone))fail('历史阶段请登记新的修复任务')
      const phase=['write','start'].includes(action)?'start':action
      if((action==='release'||action==='start'&&state.stageRequest?.to===t.milestone)&&state.stageRequest&&!verified(state.stageRequest.ref))fail('转段确认来源失效')
      for(const gap of reviewGaps(state,t,phase,context.build))
        if(!(action==='write'&&gap==='P0/P1 未关闭'&&state.issues?.some(i=>i.ready&&i.tasks.includes(t.id))))fail('审查未完成 '+gap)
    }
    const permitted={rework:['待验收','已完成'],start:['待开始','待澄清'],write:['执行中'],merge:['执行中'],complete:['执行中','待验收'],release:['已完成'],resume:['执行中','待开始','待验收','阻塞']}
    if(!permitted[action].includes(t.status))fail('非法状态流转')
    if(t.waiting||t.pause&&action!=='resume'||t.worker&&['start','merge','complete','release'].includes(action))fail('暂停或外部任务未停止')
    const grantIndex=list(state.grants).findIndex(x=>(!['write','merge'].includes(action)||list(event.files).every(f=>list(x.files).includes(f)))&&active(x)&&verified(x.userRef)&&list(x.ids).includes(t.id)&&list(x.actions).includes(action==='rework'?'write':action)&&(action!=='rework'||!x.once&&list(x.files).some(f=>t.files.includes(f)))&&(!x.special||x.owner===state.owner)&&(!x.once||x.operation===event.operation&&text(event.operation)))
    matchedGrant=grantIndex
    const g=state.grants?.[grantIndex]
    if(!g)fail('缺少有效人工授权')
    if(action==='release'&&g?.once&&state.releaseIds?.length>1)fail('单次授权不涵盖多任务交付')
    for(const k of ['requirements','systems','acceptance'])if(!list(t[k]).length||!t[k].every(text))fail('缺少关联 '+k)
    for(const r of list(t.requirements))if(!list(state.requirements).includes(r))fail('需求不存在 '+r)
    for(const key of sessions(t))for(const gap of missing(state,key))gate('interview','待澄清 '+gap.key)
    if(action==='write'||action==='merge'){
      if(action==='write'&&context.actor!==(t.worker||state.lead))fail('任务被其他执行者领取')
      if(t.worker&&context.isolated!==true)fail('缺少工作区隔离')
      const files=list(event.files)
      if(new Set(files).size!==files.length)fail('重复写入路径')
      if(!files.length||context.pathsVerified!==true)fail('写入路径尚未核验')
      for(const name of files){
        if(!safePath(name)||!list(t.files).includes(name)||!list(g?.files).includes(name))fail('超出文件范围 '+name)
        else if((t.worker&&/^(?:\.makegame\/|HANDOFF\.md$|PROGRESS\.md$|BACKLOG\.csv$|VALIDATION\.csv$|DECISIONS\.md$|REQUIREMENTS\.csv$)/i.test(name))||tasks.some(x=>x!==t&&x.status==='执行中'&&list(x.files).some(f=>f.toLowerCase()===name.toLowerCase())))gate('conflict','文件独占冲突 '+name)
      }
    }
    if(['merge','complete','release'].includes(action)){
      if(!text(context.build)||!list(t.outputs).length||!list(t.outputs).every(f=>list(context.present).includes(f)))fail('缺少构建或交付物')
      for(const id of list(t.acceptance)){
        const e=list(context.results).filter(x=>x.id===id&&x.task===t.id&&x.build===context.build).at(-1)
        if(!e||(t.invalidAfter&&(e.revision??0)<=t.invalidAfter)||e.status!=='通过'||!text(e.proof)){
          const waiver=list(state.waivers).find(w=>active(w)&&w.task===t.id&&w.check===id&&w.build===context.build&&verified(w.userRef)&&text(w.reason))
          if(waiver)warnings.push(id+' 获准豁免，未通过或未验证')
          else gate('evidence','缺少当前构建通过证据 '+id)
        }
      }
      if((t.manual!==false||t.important||action==='release')&&(!confirmed(event,context)||event.build!==context.build))fail('待人工验收当前构建')
    }
    if(action==='release'&&(!list(state.releaseIds).includes(t.id)||!state.releaseIds.every(id=>byId(tasks,id)?.status==='已完成'&&!byId(tasks,id).invalidated)))fail('交付范围未完成')
  }
  if(action==='release'&&t&&!childCheck){
    for(const id of list(state.releaseIds)){
      if(id===t.id)continue
      const child=makeGameGuard(state,{...event,id},{...context,confirmation:confirmed(event,context)?{...context.confirmation,id}:null},true)
      for(const reason of child.reasons)fail(id+' '+reason)
      warnings.push(...child.warnings)
      decisions.push(...child.decisions)
    }
  }
  return {allow:!reasons.length,reasons,warnings,decisions,matchedGrant}
}
