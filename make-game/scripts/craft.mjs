import {id,text,unique} from './planning.mjs'
import {direction} from './direction.mjs'

// Recommendations only. Never write grants, project scope, test results or approvals.
export function scopePlan(features,budget){
  const tiers=['必要','增强','可选']
  if(!Number.isFinite(budget)||budget<0||!Array.isArray(features)||!features.length||
    !unique(features.map(f=>f.id)))throw Error('请提供同一单位的预算和唯一功能编号')
  const byId=new Map(features.map(f=>[f.id,f]))
  const required=new Set(),seen=new Set(),visiting=new Set()
  function visit(f){
    if(!f||visiting.has(f.id))throw Error('未知依赖或循环依赖')
    if(seen.has(f.id))return
    if(!id(f.id)||!tiers.includes(f.tier)||!Number.isFinite(f.cost)||f.cost<=0||
      !Number.isFinite(f.value)||f.value<0||!unique(f.deps??[]))throw Error('功能分级、成本、收益或依赖无效')
    visiting.add(f.id)
    for(const dep of f.deps??[])visit(byId.get(dep))
    visiting.delete(f.id)
    seen.add(f.id)
  }
  features.forEach(visit)
  function include(f){
    if(required.has(f.id))return
    required.add(f.id)
    for(const dep of f.deps??[])include(byId.get(dep))
  }
  features.filter(f=>f.tier==='必要').forEach(include)
  if(!required.size)throw Error('先确定最小可玩体验所需功能')
  const minimum=features.reduce((n,f)=>n+(required.has(f.id)?f.cost:0),0)
  const chosen=[],later=[],pending=new Set(features)
  const rank=f=>required.has(f.id)?0:tiers.indexOf(f.tier)
  let used=0
  while(pending.size){
    const f=[...pending].filter(x=>(x.deps??[]).every(k=>!pending.has(byId.get(k))))
      .sort((a,b)=>rank(a)-rank(b)||Number(!!b.experiment)-Number(!!a.experiment)||b.value/b.cost-a.value/a.cost)[0]
    pending.delete(f)
    if((f.deps??[]).some(k=>!chosen.includes(k)))later.push({id:f.id,reason:'依赖暂缓'})
    else if(!required.has(f.id)&&used+f.cost>budget)later.push({id:f.id,reason:'预算不足'})
    else {chosen.push(f.id);used+=f.cost}
  }
  return {minimum,used,shortfall:Math.max(0,minimum-budget),chosen,later,
    decision:minimum>budget?'缩小验证范围或调整预算，暂不承诺排期':'先验证核心风险，增强项按试玩结果决定'}
}

const positive=n=>Number.isFinite(n)&&n>0
const report=errors=>({ok:!errors.length,errors})
// User-selected device budgets, never infer a pass from a target FPS alone.
export function auditRun({flow,events,frames=[],fps,device,inputMs,maxInputMs,errors}){
  const faults=[]
  if(!text(device))faults.push('缺少测试设备')
  if(!Array.isArray(flow)||!flow.length||!flow.every(text)||!Array.isArray(events))faults.push('需要预期流程与实际事件')
  else {
    let i=0
    for(const e of events)if(e===flow[i])i++
    if(i<flow.length)faults.push('流程未走通 '+flow[i])
  }
  if(!Array.isArray(errors)||errors.length)faults.push('有未解决运行错误')
  let p95=null
  if(fps!==undefined||frames?.length){
    if(!positive(fps)||!Array.isArray(frames)||!frames.length||!frames.every(positive))faults.push('帧耗时样本或目标无效')
    else {
      p95=[...frames].sort((a,b)=>a-b)[Math.ceil(frames.length*.95)-1]
      if(p95>1000/fps)faults.push('P95 帧耗时超预算')
    }
  }
  if(maxInputMs!==undefined||inputMs!==undefined){
    if(!positive(maxInputMs)||!Number.isFinite(inputMs)||inputMs<0||inputMs>maxInputMs)faults.push('输入响应未达标或缺样本')
  }
  return {...report(faults),p95,samples:frames?.length??0}
}

// Each row is a controlled situation. Equal units, larger payoff preferred.
export function compareChoices(rows){
  if(!Array.isArray(rows)||rows.length<2)throw Error('至少两种可比较局面')
  const names=Object.keys(rows[0])
  if(names.length<2||rows.some(r=>Object.keys(r).length!==names.length||names.some(k=>!Number.isFinite(r[k]))))
    throw Error('需相同策略和有限数值')
  const dominated=[]
  for(const a of names)for(const b of names)if(a!==b&&rows.every(r=>r[b]>=r[a])&&rows.some(r=>r[b]>r[a]))
    dominated.push({weaker:a,stronger:b})
  return {dominated,flat:rows.every(r=>names.every(k=>r[k]===r[names[0]]))}
}

function luminance(hex){
  if(typeof hex!=='string'||!/^#[a-f0-9]{6}$/i.test(hex))return NaN
  return hex.slice(1).match(/../g).reduce((sum,h,i)=>{
    const c=parseInt(h,16)/255
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
  },0)
}
export function auditUI({screens,inputs,states,foreground,background,minContrast,minTarget}){
  const errors=[],a=luminance(foreground),b=luminance(background)
  const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05)
  if(!positive(minContrast)||minContrast<1||!Number.isFinite(ratio)||ratio<minContrast)errors.push('文字对比度不足或颜色、目标无效')
  if(!Array.isArray(inputs)||!inputs.length||!inputs.every(k=>['touch','mouse','keyboard','gamepad'].includes(k)))errors.push('输入方式未声明或无效')
  else {
    const expected=new Set(['默认','按下','禁用'])
    if(inputs.includes('mouse'))expected.add('悬停')
    if(inputs.some(k=>['keyboard','gamepad'].includes(k)))expected.add('焦点')
    for(const k of expected)if(!Array.isArray(states)||!states.includes(k))errors.push('缺少状态 '+k)
  }
  if(!positive(minTarget)||!Array.isArray(screens)||!screens.length)errors.push('缺少控件尺寸目标或实测布局')
  else for(const s of screens){
    const {width,height,x,y,w,h}=s
    if(![width,height,w,h].every(positive)||![x,y].every(Number.isFinite)||x<0||y<0||x+w>width||y+h>height)
      errors.push('控件越出安全区 '+s.id)
    if(w<minTarget||h<minTarget)errors.push('命中区过小 '+s.id)
  }
  return {...report(errors),ratio:Number.isFinite(ratio)?ratio:null}
}

// Validate a single possible playthrough. Branches must not share unseen clues.
export function auditStory(events,initial=[]){
  if(!unique(initial)||!initial.every(text))throw Error('初始事实应为唯一文本数组')
  const errors=[],known=new Set(initial),pending=new Set(),used=new Set(),lines=new Set()
  if(!Array.isArray(events)||!events.length)return report(['缺少叙事路径'])
  for(const e of events){
    if(!e||['needs','resolves','promises','gives'].some(k=>e[k]!==undefined&&(!unique(e[k])||!e[k].every(text)))||
      (e.line!==undefined&&!text(e.line))){errors.push('事件内容或线索列表无效');continue}
    if(!id(e.id)||used.has(e.id))errors.push('事件编号缺失或重复 '+e.id)
    used.add(e.id)
    for(const k of e.needs??[])if(!known.has(k))errors.push(e.id+' 提前使用信息 '+k)
    for(const k of e.resolves??[])if(!pending.delete(k))errors.push(e.id+' 未铺垫 '+k)
    for(const k of e.promises??[]){
      if(pending.has(k))errors.push(e.id+' 重复铺垫编号 '+k)
      pending.add(k)
    }
    for(const k of e.gives??[])known.add(k)
    if(e.choice&&!text(e.consequence))errors.push(e.id+' 选择缺少后果')
    if(e.line){
      const key=JSON.stringify([e.speaker,e.line.trim()])
      if(lines.has(key)&&!e.intentionalRepeat)errors.push(e.id+' 重复台词')
      lines.add(key)
    }
    if(e.reward!==undefined&&e.reward!==e.actualReward)errors.push(e.id+' 文案与实际奖励不符')
  }
  for(const k of pending)errors.push('未回收 '+k)
  return report(errors)
}

const dimensions=[
 ['核心乐趣','玩家自发重试了哪次操作，为什么'],
 ['游戏深度','换一种局面后策略是否改变'],
 ['操作手感','输入与行动时点是否符合预期'],
 ['反馈表现','玩家能否说清成败原因'],
 ['视觉审美','缩小画面后视觉焦点是否仍正确'],
 ['UI/UX','不同设备上能否完成主要操作和返回'],
 ['剧本文案','对白是否符合已知事实和关系'],
 ['沉浸体验','声音、画面与行动后果是否传达同一种情绪'],
 ['技术质量','目标设备运行、恢复与性能预算是否验证'],
 ['产品完整度','从入口到结束、重开或续玩是否走通']
]
// Link existing evidence without changing its status or inferring a human verdict.
export function attachEvidence(plan,bindings,results){
  if(!Array.isArray(bindings))throw Error('验收关联须为数组')
  const byArea=new Map(plan.checks.map(c=>[c.area,[]]))
  for(const {area,task,id:check} of bindings){
    const entries=byArea.get(area)
    const r=results.find(x=>x.task===task&&x.id===check)
    if(!entries||!r)throw Error('未知检查维度或验收编号 '+area+' '+task+' '+check)
    entries.push({task,id:check,status:r.status,proof:r.proof,build:r.build})
  }
  return {...plan,checks:plan.checks.map(c=>{
    const evidence=byArea.get(c.area)
    const next=evidence.some(r=>r.status==='失败')?'定位失败':
      !evidence.length||evidence.some(r=>r.status!=='通过')?'补充验证':
      c.method==='真人试玩'?'核对真人意见':'核对实测覆盖'
    return {...c,evidence,next}
  })}
}
export function craftPlan(project,features,budget){
  const d=direction(project)
  return {direction:d,...(features?{scope:scopePlan(features,budget)}:{}),
    checks:dimensions.filter(([k])=>d.story!==null||k!=='剧本文案').map(([area,question])=>({
      area,question:area==='反馈表现'?d.probe:question,method:['技术质量','产品完整度'].includes(area)?'实测':'真人试玩'
    }))}
}
