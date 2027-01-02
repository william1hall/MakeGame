import test from 'node:test'
import assert from 'node:assert/strict'
import {example} from './examples.mjs'
import {transition} from './engine.mjs'
import {reviewGaps,board} from './reviews.mjs'
import {risks,trackChanges} from './risk.mjs'

function setup(){
  const {state,context}=example()
  const x={s:state,c:{...context,build:'reward-v2',verifiedProofs:['proof','rules.json:1+dialogue.txt:1']}}
  x.act=(action,data={},host={})=>transition(x.s,{id:'T01',revision:x.s.revision,action,...data},{...x.c,...host})
  x.go=(...args)=>{
    const r=x.act(...args)
    assert.ok(r.allow,r.reasons.join(','))
    x.s=r.state
    return r.job
  }
  x.request=(roles=[],to=null)=>{
    x.s.results=x.s.tasks.filter(t=>t.status==='已完成').map(t=>({task:t.id,id:'A01',build:x.c.build,status:'通过',actual:'已测',proof:'proof',revision:x.s.revision}))
    const e={action:'requestStage',from:'M1',to,ids:x.s.tasks.filter(t=>t.milestone==='M1').map(t=>t.id),roles,revision:x.s.revision,id:'T01',userRef:'fixture-grant',build:x.c.build}
    x.go(e.action,e,{confirmation:{...e,role:'user',ref:e.userRef}})
  }
  x.open=(nodes,extra={})=>{
    const stage=nodes[0]!=='change'
    if(stage&&!x.s.stageRequest)x.request(nodes[0]==='stage'?[]:nodes)
    return x.go('openReview',{nodes,stage,...extra})
  }
  x.receipt=(j,agent='reader')=>({job:j.key,build:j.build,mode:'native',invoked:true,readOnly:true,verified:true,agent,fresh:true})
  x.pass=(j,agent,extra={})=>x.go('reportReview',{job:j.key,results:j.nodes.map(node=>({node,pass:true,proof:'proof',summary:'核对一致',findings:[],resolved:j.findings}))},
    {reviewReceipt:{...x.receipt(j,agent),...extra}})
  x.fail=(j,key='bug')=>x.go('reportReview',{job:j.key,results:[{node:j.nodes[0],pass:false,proof:'proof',summary:'不通过',findings:[{key,level:1,detail:'不一致'}]}]},{reviewReceipt:x.receipt(j)})
  x.s.tasks[0].status='已完成'
  x.s.releaseIds=['T01']
  x.s.tasks[0].authors=['main','writer']
  x.s.tasks[0].important=true
  return x
}
test('文案快照回放：50 与 100 的冲突阻断交付，原作者修订，原审查者复核',()=>{
  const x=setup(),j=x.open(['文案'])
  assert.equal(j.key,'J3')
  const results=[{node:'文案',pass:false,summary:'对白承诺的奖励比配置多50金币。',proof:'rules.json:1+dialogue.txt:1',findings:[{key:'reward-mismatch',detail:'配置奖励为50金币，对白却提示领取100金币，误导玩家。',level:1}]}]
  x.go('reportReview',{job:j.key,results},{reviewReceipt:{...x.receipt(j,'copy_review'),verifiable:false}})
  assert.ok(board(x.s,x.c.build).tasks[0].complete.includes('P0/P1 未关闭'))
  assert.throws(()=>x.open(['stage']),/专项/)
  x.s.tasks[0].status='待验收'
  x.go('revise',{issue:'reward-mismatch',reason:'修正对白'})
  assert.equal(x.s.tasks[0].status,'执行中')
  x.go('write',{files:['src/route.mjs']},{pathsVerified:true})
  x.c.build='reward-v3'
  x.s.results=[{task:'T01',id:'A01',build:x.c.build,status:'通过',actual:'已测',proof:'proof',revision:x.s.revision+1}]
  x.s.tasks[0].status='已完成';delete x.s.tasks[0].invalidated
  const k=x.open(['文案'],{parent:j.key,proof:'proof'})
  assert.equal(k.key,'J7')
  x.go('reportReview',{job:k.key,results:[{node:'文案',pass:true,summary:'对白与配置均为50金币，奖励数值已一致。',proof:'rules.json:1+dialogue.txt:1',findings:[],resolved:['reward-mismatch']}]},
    {reviewReceipt:{...x.receipt(k,'copy_review'),verifiable:false}})
  assert.deepEqual(reviewGaps(x.s,x.s.tasks[0],'complete',x.c.build),[])
  assert.equal(x.s.issues[0].status,'closed')
})
test('已交回的作者不能独立自审、无证据不能通过、拒绝冒充或重放',()=>{
  const x=setup()
  x.request(['程序','文案'])
  const j=x.open(['程序'])
  assert.throws(()=>x.pass(j,'writer',{verifiable:false}),/自审/)
  assert.throws(()=>x.pass(j,'reader',{verified:false}),/核验/)
  assert.throws(()=>x.pass(j,'reader',{mode:'self'}),/不可用/)
  x.c.verifiedProofs=[]
  assert.throws(()=>x.pass(j),/证据/)
  x.c.verifiedProofs=['proof']
  x.pass(j)
  assert.throws(()=>x.pass(j),/已处理/)
  assert.throws(()=>x.pass(x.open(['文案'])),/混岗/)
})
test('依赖、版本、暂停和只读检查',()=>{
  const x=setup()
  x.request(['程序','文案'])
  const j=x.open(['程序'])
  assert.throws(()=>x.open(['文案'],{deps:[j.key]}),/依赖/)
  assert.throws(()=>x.pass(j,'reader',{readOnly:false}),/只读/)
  x.go('pause')
  assert.throws(()=>x.pass(j),/不可用/)
  x.s.tasks[0].pause=false
  x.c.build='new'
  assert.throws(()=>x.pass(j),/过期/)
  assert.throws(()=>x.open(['stage']),/证据/)
})
test('最终总审记录阻断结论，禁止复用旧审查者',()=>{
  const x=setup()
  x.pass(x.open(['程序']))
  const j=x.open(['stage'])
  assert.throws(()=>x.pass(j),/全新/)
  assert.throws(()=>x.pass(j,'fresh',{fresh:false}),/核验/)
  const results=j.nodes.map(node=>({node,pass:node!=='stage',proof:'proof',summary:'逐项核验',findings:node==='stage'?[{key:'X',level:0,detail:'无法打开'}]:[]}))
  x.go('reportReview',{job:j.key,results},{reviewReceipt:x.receipt(j,'fresh')})
  const gaps=board(x.s,x.c.build).tasks[0].release
  assert.ok(gaps.includes('stage')&&!gaps.includes('core')&&!gaps.includes('playable'))
})
test('返工两轮不能自动重置，严重度从高，重大争议需真人',()=>{
  const x=setup()
  let j=x.open(['程序'])
  x.fail(j)
  x.go('arbitrate',{issue:'bug',kind:'severity',reason:'无法读取存档',level:0})
  assert.throws(()=>x.go('arbitrate',{issue:'bug',kind:'major',reason:'需求'}),/用户/)
  assert.throws(()=>x.go('arbitrate',{issue:'bug',kind:'fact',reason:'证据'}),/验证/)
  for(let n=0;n<2;n++){
    x.go('revise',{issue:'bug',reason:'修复'})
    x.s.tasks[0].status='已完成';delete x.s.tasks[0].invalidated
    j=x.open(['程序'],{parent:j.key,proof:'proof'})
    x.fail(j)
    x.s=JSON.parse(JSON.stringify(x.s))
  }
  assert.equal(x.s.issues[0].level,0)
  assert.throws(()=>x.go('revise',{issue:'bug',reason:'第三次'}),/两轮/)
})
test('原审查者丢失，主制作人接手，不覆盖独立初审',()=>{
  const x=setup(),j=x.open(['文案'])
  x.fail(j)
  x.go('revise',{issue:'bug',reason:'修复'})
  x.s.tasks[0].status='已完成';delete x.s.tasks[0].invalidated
  const k=x.open(['文案'],{parent:j.key,proof:'proof'})
  assert.throws(()=>x.pass(k,'new'),/原审查者/)
  x.pass(k,'main',{mode:'self',originalLost:true})
  assert.deepEqual(x.s.reviews.slice(-2).map(j=>j.independence),['独立性已验证','未独立审查'])
})
test('通用与项目规则、实改字段、动态升降和撤单',()=>{
  const x=setup()
  x.s.tasks[0].important=false
  trackChanges(x.s,['src/route.mjs'],['{"fuel":5}'],false)
  const rules=[{id:'fuel',kind:'field',value:'fuel'}]
  x.go('riskRules',{rules,reason:'燃料为核心'})
  assert.deepEqual(risks(x.s,x.s.tasks[0]),['项目/fuel'])
  const j=x.open(['策划'])
  assert.throws(()=>x.go('withdrawReview',{job:j.key,reason:'停止'}),/强制/)
  x.go('riskRules',{rules:[],reason:'移除'})
  x.go('withdrawReview',{job:j.key,reason:'无需继续'})
  assert.deepEqual(board(x.s,x.c.build).tasks[0].complete,[])
  trackChanges(x.s,['src/route.mjs'],['function migrateSaveGame(){}'],false)
  assert.ok(risks(x.s,x.s.tasks[0]).includes('存档与迁移'))
})
test('P2 入待办、P3 仅记录，不阻止总审',()=>{
  const x=setup(),j=x.open(['文案'])
  x.go('reportReview',{job:j.key,results:[{node:'文案',pass:true,summary:'有建议',proof:'proof',findings:[2,3].map(level=>({key:'f'+level,level,detail:'优化'}))}]},{reviewReceipt:x.receipt(j)})
  assert.deepEqual(x.s.issues.map(i=>i.status),['backlog','record'])
  assert.ok(x.open(['stage']))
})
test('变更节点缺失阻止开工，重大变更复核后可继续',()=>{
  const x=setup()
  x.s.tasks[0].majorChange=true
  assert.deepEqual(board(x.s,x.c.build).tasks[0].start,['change'])
  x.pass(x.open(['change']))
  assert.deepEqual(board(x.s,x.c.build).tasks[0].start,[])
})
test('未确认不能派单，拒绝冒充、跳级和遗漏任务',()=>{
  const x=setup()
  assert.equal(x.act('openReview',{nodes:['stage']}).allow,false)
  assert.equal(x.act('openReview',{nodes:['程序'],stage:true}).allow,false)
  assert.equal(x.act('requestStage',{from:'M1',to:null,ids:['T01'],roles:[],build:x.c.build}).allow,false)
  assert.throws(()=>x.request([],'M3'),/范围/)
  x.s.tasks.push({...x.s.tasks[0],id:'T02',status:'执行中'})
  assert.throws(()=>x.request(),/未完成/)
})
test('同阶段50次写入及核心玩法标记不触发审查',()=>{
  const x=setup(),t=x.s.tasks[0]
  Object.assign(t,{status:'执行中',core:true,playable:true,tags:['核心玩法','存档']})
  for(let i=0;i<50;i++)x.go('write',{files:t.files},{pathsVerified:true})
  assert.equal(x.s.reviews.length,0)
  assert.deepEqual(board(x.s,x.c.build).tasks[0].complete,[])
  assert.equal(x.act('openReview',{nodes:['core']}).allow,false)
})
test('跨阶段确认、可选专项、独立总审、构建过期与历史复用',()=>{
  const x=setup(),a=x.s.tasks[0]
  for(const n of [3,2]){
    const id='T0'+n
    x.s.tasks.push({...a,id,milestone:'M'+n,status:'待开始',important:false,files:[id],outputs:[id]})
    x.s.sessions['task:'+id]=x.s.sessions['task:T01']
    x.s.grants[0].ids.push(id)
  }
  const start={id:'T02'}
  assert.equal(x.act('start',start).allow,false)
  x.request(['程序'],'M2')
  assert.throws(()=>x.open(['stage']),/专项/)
  x.pass(x.open(['程序']))
  const j=x.open(['stage'])
  assert.throws(()=>x.pass(j,'main',{mode:'self',unavailable:true}),/独立/)
  x.pass(j,'fresh')
  assert.throws(()=>x.open(['stage']),/已审查/)
  assert.equal(x.act('start',{id:'T03'}).allow,false)
  assert.equal(x.act('start',start,{build:'changed'}).allow,false)
  x.go('start',start)
  x.c.build='new'
  assert.equal(board(x.s,x.c.build).stage.from,'M2')
  assert.deepEqual(board(x.s,x.c.build).tasks.find(t=>t.id===start.id).complete,[])
  assert.equal(x.act('start',{id:'T03'}).allow,false)
})
test('多任务合并总审保持完整交付版本，并逐任务检查证据',()=>{
  const x=setup(),a=x.s.tasks[0]
  a.important=false
  x.s.tasks.push({...a,id:'T02',files:['other.mjs'],outputs:['other.mjs']})
  x.s.sessions['task:T02']=x.s.sessions['task:T01']
  x.s.releaseIds=['T01','T02']
  x.s.grants[0].ids=x.s.releaseIds
  x.s.planRevision=2
  assert.equal(x.s.reviews.length,0)
  for(const t of x.s.tasks)t.status='已完成'
  x.pass(x.open(['stage']),'final')
  const e={action:'release',revision:x.s.revision,id:'T01',userRef:'fixture-grant',build:x.c.build}
  const c={...x.c,confirmation:{...e,role:'user',ref:e.userRef},present:[...a.files,'other.mjs'],
    results:x.s.tasks.map(t=>({task:t.id,id:'A01',build:e.build,status:'通过',proof:'proof'}))}
  const r=transition(x.s,e,c)
  assert.ok(r.allow,r.reasons.join(','))
  c.results.pop()
  assert.ok(transition(x.s,e,c).reasons.some(m=>m.includes('T02')))
})

test('阶段同岗位合并多任务，确认过期不得进入下一阶段',()=>{
  const x=setup(),a=x.s.tasks[0]
  x.s.tasks.push({...a,id:'T02',files:['other.js'],outputs:['other.js']},{...a,id:'T03',milestone:'M2',status:'待开始'})
  x.request(['架构'],'M2')
  const j=x.open(['架构'])
  assert.deepEqual(j.tasks,['T01','T02'])
  assert.ok(j.files.includes('other.js'))
  x.pass(j)
  x.pass(x.open(['stage']),'new')
  assert.match(x.act('start',{id:'T03'},{verifiedUserRefs:[]}).reasons.join(),/转段确认来源/)
})
test('总审的 P1 必须经修复、测试、原审查者复核才放行',()=>{
  const x=setup()
  x.s.tasks[0].important=false
  const j=x.open(['stage'])
  x.fail(j)
  x.go('revise',{issue:'bug',reason:'修正逻辑'})
  x.go('write',{files:['src/route.mjs']},{pathsVerified:true})
  x.c.build='new'
  const result={task:'T01',id:'A01',build:'new',proof:'proof',actual:'修复后通过',status:'通过'}
  x.go('record',{},{result})
  x.go('complete',{},{present:['src/route.mjs'],results:x.s.results})
  assert.ok(board(x.s,x.c.build).stage.gaps.includes('P0/P1 未关闭'))
  const k=x.open(['stage'],{parent:j.key,proof:'proof'})
  assert.throws(()=>x.pass(k,'replacement'),/原审查者/)
  x.pass(k)
  assert.deepEqual(board(x.s,x.c.build).stage.gaps,[])
})
test('外部变更核对后旧的转段请求失效',()=>{
  const x=setup()
  x.pass(x.open(['stage']))
  x.go('note',{reconcile:true,text:'外部变更'})
  assert.equal(board(x.s,x.c.build).stage.request,null)
})

test('旧记录的下一阶段已完成时，确认和总审后仍可继续',()=>{
  const x=setup()
  x.s.tasks.push({...x.s.tasks[0],id:'T02',milestone:'M2'})
  x.request([],'M2')
  x.pass(x.open(['stage']))
  assert.equal(board(x.s,x.c.build).stage.from,'M2')
  assert.equal(x.s.crossings.length,1)
})

test('修正程序后文案审查可复用，总审拿到两项结论和全部任务',()=>{
  const x=setup(),a=x.s.tasks[0]
  a.important=false
  a.reviewRoles=['程序']
  const b={...a,id:'T02',files:['story.txt'],outputs:['story.txt'],reviewRoles:['文案']}
  x.s.tasks.push(b)
  x.s.tasks.push({...a,id:'T03',milestone:'M2',status:'待开始'})
  x.s.releaseIds=['T01','T02','T03']
  x.s.build=x.c.build
  x.request(['文案','程序'],'M2')
  x.s.tasks[1].accepted={build:x.c.build}
  const j=x.open(['文案'],{id:'T02'})
  assert.deepEqual(j.files,['story.txt'])
  x.go('reportReview',{id:'T02',job:j.key,results:[{node:'文案',pass:true,summary:'通过',proof:'proof',findings:[]}]},{reviewReceipt:x.receipt(j,'writer2')})
  const k=x.open(['程序'])
  assert.deepEqual(k.files,['src/route.mjs'])
  x.fail(k)
  x.go('revise',{issue:'bug',reason:'小修复'})
  x.go('write',{files:a.files},{pathsVerified:true})
  x.c.build=x.s.build='new'
  x.go('record',{},{result:{task:'T01',id:'A01',build:'new',proof:'proof',actual:'验证修正',status:'通过'}})
  x.go('complete',{},{present:a.files,results:x.s.results})
  assert.equal(board(x.s,'new').stage.gaps.includes('文案'),false)
  x.pass(x.open(['程序'],{parent:k.key,proof:'proof'}))
  const final=x.open(['stage'])
  assert.equal(final.summaries.length,2)
  assert.deepEqual(final.tasks,['T01','T02'])
  x.pass(final,'overall')
  assert.deepEqual(board(x.s,'new').stage.gaps,[])
})
