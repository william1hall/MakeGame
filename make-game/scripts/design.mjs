import {id, text, taskCard, unique} from './planning.mjs'

// Drafts are derived from confirmed decisions. No default game mechanics or task grants.
export function designDraft(state,{spatial=false}={}){
  const answers=k=>state.sessions?.[k]?.answers??{}
  const included=state.tasks.filter(t=>t.status!=='取消'&&(!state.releaseIds||state.releaseIds.includes(t.id)))
  const systems=[...new Set(included.flatMap(t=>t.systems))]
  return {
    name:state.name,version:state.game,revision:state.revision,
    project:{...answers('project'),steps:[],later:[],excluded:[],risks:[]},
    milestones:[...new Set(included.map(t=>t.milestone))].map(key=>({
      id:key,tasks:included.filter(t=>t.milestone===key).map(t=>t.id),outcome:'',exit:''
    })),
    systems:systems.map(key=>{
      const tasks=included.filter(t=>t.systems.includes(key))
      return {id:key,...answers('system:'+key),tasks:tasks.map(t=>t.id),
        requirements:[...new Set(tasks.flatMap(t=>t.requirements))],
        acceptance:[...new Set(tasks.flatMap(t=>t.acceptance))],
        writes:[],fields:[],transitions:[],resources:[],source:'',replaces:[]}
    }),
    links:[],cards:included.map(t=>structuredClone(taskCard(state,t.id))),
    ...(spatial?{map:{axes:'',unit:'',scenes:[],points:[],exits:[]}}:{})
  }
}

const present=v=>Array.isArray(v)?v.length>0:text(v)
function required(o,keys,ref,errors){
  for(const key of keys)if(!present(o[key]))errors.push(ref+' 缺少 '+key)
}
export function auditDesign(draft){
  const errors=[],owners=new Map(),systems=new Set(draft.systems.map(s=>s.id))
  required(draft.project,['experience','loop','platform','limits','scope','proof','steps'],'project',errors)
  for(const [i,step] of draft.project.steps.entries())
    required(step,['action','feedback','change','next'],'step '+(i+1),errors)
  if(!draft.milestones.length||!draft.systems.length)errors.push('缺少里程碑或系统')
  for(const m of draft.milestones)required(m,['tasks','outcome','exit'],m.id,errors)
  if(systems.size!==draft.systems.length)errors.push('系统编号重复')
  for(const s of draft.systems){
    required(s,['owner','rules','interface','recovery','proof','source','tasks','requirements','acceptance'],s.id,errors)
    for(const k of s.writes){
      if(!text(k)||owners.has(k))errors.push(s.id+' 状态写入冲突 '+k+' '+(owners.get(k)??''))
      owners.set(k,s.id)
    }
    for(const field of s.fields){
      required(field,['name','type','unit','range','source'],s.id,errors)
      if(typeof field.nullable!=='boolean')errors.push(s.id+' 未声明空值语义 '+field.name)
    }
    for(const tr of s.transitions)required(tr,['from','trigger','to','failure'],s.id,errors)
    for(const r of s.resources)required(r,['name','source','usage'],s.id,errors)
  }
  // Bidirectional runtime links are allowed. Development dependencies use auditPlan.
  for(const link of draft.links){
    required(link,['trigger','payload','failure','retry','duplicate','save'],link.from,errors)
    if(!systems.has(link.from)||!systems.has(link.to))errors.push('接口引用未知系统')
    if(link.writes&&owners.get(link.writes)!==link.to)errors.push('接口接收方无权修改 '+link.writes)
  }
  for(const card of draft.cards){
    if(card.gaps.length)errors.push(card.id+' 关键输入未确认')
    for(const k of card.systems)if(!systems.has(k))errors.push(card.id+' 系统未定义 '+k)
  }
  if(draft.map)errors.push(...auditMap(draft.map).errors)
  return {ok:!errors.length,errors}
}

// Each scene has a local pair of axes. These checks make no claims about collision or playability.
export function auditMap({axes,unit,scenes,points=[],exits=[]}){
  const errors=[],planned=[]
  const bounds=new Map(),byExit=new Map(exits.map(e=>[e.id,e]))
  const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
  if(!text(axes)||!text(unit)||!scenes.length)errors.push('缺少坐标轴、单位或场景')
  for(const scene of scenes){
    if(!id(scene.id)||bounds.has(scene.id))errors.push('场景编号异常 '+scene.id)
    if(!['active','planned'].includes(scene.status))errors.push('场景状态缺失 '+scene.id)
    if(!pair(scene.min)||!pair(scene.max)||scene.min.some((n,i)=>n>=scene.max[i]))errors.push('场景边界异常 '+scene.id)
    else bounds.set(scene.id,scene)
  }
  function check(scene,pos,label){
    const b=bounds.get(scene)
    if(!b||!pair(pos)||pos.some((n,i)=>n<b.min[i]||n>b.max[i]))errors.push(label+' 场景或坐标无效 '+scene)
  }
  if(!unique(points.map(p=>JSON.stringify([p.scene,p.id]))))errors.push('同场景点位重复')
  for(const point of points){
    if(!id(point.id))errors.push('无效点位编号')
    check(point.scene,point.position,point.id)
  }
  if(exits.length!==byExit.size)errors.push('出口编号重复')
  for(const e of exits){
    if(!id(e.id))errors.push('无效出口编号')
    check(e.from,e.door,e.id+' 门')
    check(e.from,e.interact,e.id+' 交互')
    if(e.status==='planned'){planned.push(e.id);continue}
    if(e.status!=='active'||[e.from,e.to].some(k=>bounds.get(k)?.status!=='active'))
      errors.push(e.id+' 未开放的场景连接')
    check(e.to,e.target,e.id+' 落点')
    if(!e.oneWay){
      const back=byExit.get(e.returnId)
      if(!back||back.status!=='active'||back.from!==e.to||back.to!==e.from||back.returnId!==e.id)
        errors.push(e.id+' 缺少配对返回出口')
    }
  }
  return {ok:!errors.length,errors,planned}
}

