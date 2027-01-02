import {scheduler} from './knowledge.mjs'
export {authority,resolve} from './authority.mjs'
import {contextView,packet,receipt} from './context.mjs'
import {decisions,positionStatus,projectBrief} from './position.mjs'
import {prepareQuestion} from './interaction.mjs'
export {contextView} from './context.mjs'
export {positioning,decisions,positionStatus} from './position.mjs'
export {version,schema,rulesVersion} from './version.mjs'
import {attachEvidence,craftPlan} from './craft.mjs'
export {direction} from './direction.mjs'
export {craftPlan,scopePlan,compareChoices,auditUI,auditStory,auditRun} from './craft.mjs'
// Public integration point. Keep the host verifier private from agent-supplied events.
import {project} from './project.mjs'
import {present} from './interaction.mjs'
export {prepareQuestion,parseReply,asyncReply,answerEvent,questionText,present} from './interaction.mjs'
import {board,stageStatus,specialty} from './reviews.mjs'
export {board,checklist,roles,reviewGaps} from './reviews.mjs'
export {risks} from './risk.mjs'
import {designDraft,auditDesign} from './design.mjs'
import {verificationMatrix} from './quality.mjs'
import {nextQuestion,taskCard,auditPlan} from './planning.mjs'
export {auditPlan,taskCard,impact,nextQuestion} from './planning.mjs'
export {backlog,csv,generateTests,validateTable} from './data.mjs'
export {bank,topics} from './questions.mjs'
export {defaults,evaluate} from './policy.mjs'
export {transition,create} from './engine.mjs'
export {default as guard} from './guard.mjs'

export function studio(root,verify,harness){
  const p=project(root),load=scheduler()
  function knowledge(options){
    const {state,compatible}=p.status({fast:true})
    if(!compatible)throw Error('先核对版本')
    return load(state,options)
  }
  function context(options={}){
    if(options.level===4)return review(options)
    const {state,build,changes,compatible,clean,locked,stale}=p.status({fast:true})
    const status={compatible,clean,locked,stale,changed:changes.length}
    if(!compatible)return {...status,skill:state.skill,pin:state.pin}
    return {...status,...contextView(state,build,options)}
  }
  async function act(event,changes){return receipt(await submit(event,changes))}
  function pitch(){
    const {state,compatible}=p.status({fast:true})
    if(!compatible)throw Error('先核对版本')
    return {status:positionStatus(state),revision:state.revision,proposal:state.position?.revision,
      report:state.position?.report,decision:state.position?.decision}
  }
  let asked
  async function askPosition({resume=false,textOnly=false}={}){
    const {state,clean}=p.status({fast:true})
    if(!clean||state.stop||state.pending)throw Error('先处理暂停、已登记问题或文件差异')
    const info={status:positionStatus(state),proposal:state.position?.revision}
    if(info.status!=='待判断')throw Error('没有待判断的定位单')
    if(asked===info.proposal&&!resume&&!textOnly)return {kind:'waiting',proposal:info.proposal}
    asked=info.proposal
    const q=prepareQuestion({key:'position.'+info.proposal,question:'你希望怎样处理这份游戏定位方案？',options:decisions})
    return {...await present(q,{...harness,textOnly:textOnly||harness?.textOnly,askCard:harness?.askCard?.bind(harness)}),proposal:info.proposal}
  }
  function review({design,spatial=false,craft}={}){
    const {state,changes,clean,compatible,stale,locked,build}=p.status()
    const status={name:state.name,revision:state.revision,owner:state.owner,next:state.next,
      stop:state.stop,dispatchPaused:state.dispatchPaused,changes,clean,compatible,stale,locked,build}
    if(!compatible)return status
    status.reviews=board(state,build)
    const report=auditPlan(state)
    if(!report.ok)return {...status,report,pending:state.pending}
    const draft=design??designDraft(state,{spatial})
    const designReport=auditDesign(draft)
    if(draft.revision!==state.revision||draft.name!==state.name||draft.version!==state.game){
      designReport.errors.push('分案与当前项目或版本不匹配')
      designReport.ok=false
    }
    const brief=projectBrief(state,craft?.project)
    const verification=verificationMatrix(state,build)
    const plan=craftPlan(brief,craft?.features,craft?.budget)
    const production=craft?attachEvidence(plan,craft.bindings??[],verification):null
    return {...status,report,pending:state.pending,design:draft,designReport,
      direction:plan.direction,...(craft?{production}:{}),
      verification,
      tasks:state.tasks.map(t=>({
        id:t.id,title:t.title,status:t.status,paused:t.pause,waiting:t.waiting,
        current:!t.invalidated&&t.accepted?.build===build,
        card:taskCard(state,t.id),question:nextQuestion(state,t.id)
      }))}
  }
  async function submit(event,changes){
    if(typeof verify!=='function')throw Error('宿主未提供独立核验，保持只读')
    const payload=structuredClone(event),snapshot=p.status()
    const data=changes&&Object.fromEntries(Object.entries(changes).map(([k,v])=>[k,Buffer.isBuffer(v)?Buffer.from(v):v]))
    if(data&&payload.action!=='write')throw Error('禁止附带未声明的文件写入')
    const host=await verify(structuredClone(payload),snapshot,structuredClone(data))
    if(!host||host.allow!==true)throw Error('宿主未核准本次操作')
    if(payload.action==='migrate')return p.migrate(payload,host)
    return p.commit(payload,{...host,changes:data})
  }
  // Host callback receives an isolated task packet, never submit or the verifier.
  async function dispatch(requests){
    if(typeof harness?.run!=='function')throw Error('须提供宿主审查回调或改用手动回传')
    const queue=structuredClone(requests),out=[]
    if(!Array.isArray(queue)||new Set(queue.map(r=>r.key)).size!==queue.length||
      queue.some(r=>typeof r.key!=='string'||!r.key.trim()||!Array.isArray(r.after||[])||!Array.isArray(r.deps||[])))
      throw Error('审查批次须有唯一编号及有效依赖列表')
    const limit=Number.isSafeInteger(harness.capacity)&&harness.capacity>0?harness.capacity:1
    while(queue.length){
      const batch=[]
      for(let k=0;k<queue.length&&batch.length<limit;){
        const req=queue[k]
        if(req.after?.some(key=>!out.some(x=>x.key===key&&x.ok))){k++;continue}
        const deps=[...(req.deps||[]),...(req.after||[]).map(key=>out.find(x=>x.key===key).job)]
        const opened=await submit({...req,action:'openReview',deps,revision:p.status().state.revision})
        queue.splice(k,1)
        if(!opened.allow){out.push({key:req.key,ok:false,reasons:opened.reasons});continue}
        batch.push({key:req.key,job:opened.job})
      }
      if(!batch.length)break
      const results=await Promise.allSettled(batch.map(({job})=>Promise.resolve().then(()=>harness.run(structuredClone(packet(job))))))
      for(const [index,{key,job}] of batch.entries()){
        const result=results[index]
        if(result.status==='rejected'){out.push({key,job:job.key,ok:false,error:String(result.reason)});continue}
        const r=await submit({action:'reportReview',job:job.key,id:job.id,results:result.value,revision:p.status().state.revision})
        out.push({key,job:job.key,ok:r.allow&&result.value.every(x=>x.pass),reasons:r.reasons})
      }
    }
    return {out,waiting:queue}
  }
  // Reading state never sends a card. Resume explicitly when the original card is gone.
  const active=new Set()
  async function ask(event,{resume=false,textOnly=false}={}){
    let {state,clean}=p.status()
    if(!clean||state.stop)throw Error('先核对版本或暂停状态')
    if(state.pending){
      if(event&&event.key!==state.pending.key)throw Error('上一题尚未回答')
      if(!resume&&!textOnly)return {kind:'waiting',key:state.pending.key}
    }else{
      if(!event)throw Error('没有待答问题')
      const r=await submit({...event,action:'ask'})
      if(!r.allow)return r
      state=r.state
    }
    const q=state.pending
    if(active.has(q.key))return {kind:'waiting',key:q.key}
    active.add(q.key)
    try{return await present(q,{...harness,askCard:harness?.askCard?.bind(harness),textOnly:textOnly||harness?.textOnly})}
    finally{active.delete(q.key)}
  }
  async function reviewStage(){
    const {state,build,clean}=p.status()
    if(!clean)throw Error('先核对项目变更')
    const b=stageStatus(state,build)
    if(!b?.request||!b.ready)throw Error('先完成任务并由用户确认转段或交付')
    const id=b.ids[0]
    const group=state.tasks.filter(t=>b.ids.includes(t.id))
    const requests=b.request.roles.filter(k=>b.gaps.includes(k)).map(key=>({key,id:specialty(group,key)[0].id,stage:true,nodes:[key]}))
    if(b.gaps.includes('stage'))requests.push({key:'stage',id,nodes:['stage'],after:requests.map(r=>r.key)})
    return dispatch(requests)
  }
  async function creators({taskId,project={},...options}={}){
    const {state,compatible}=p.status({fast:true})
    if(!compatible)throw Error('先核对技能版本')
    if(taskId!==undefined){
      const t=state.tasks.find(t=>t.id===taskId&&t.status!=='取消')
      if(!t)throw Error('未知或已取消任务')
      options.task??=t.title
    }
    const {creatorMethods}=await import('./creators.mjs')
    return creatorMethods(projectBrief(state,project),options)
  }
  return Object.freeze({knowledge,context,act,pitch,askPosition,review,submit,dispatch,reviewStage,ask,creators})
}
export {designDraft,auditDesign,auditMap} from './design.mjs'
export {taskCSV,verificationMatrix,verificationCSV,auditCases,compareState} from './quality.mjs'


export {simulate,probe,diagnose,engineProbe} from './practice.mjs'
