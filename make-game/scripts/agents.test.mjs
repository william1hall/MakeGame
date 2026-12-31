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
  x.open=(nodes,extra={})=>x.go('openReview',{nodes,...extra})
  x.receipt=(j,agent='reader')=>({job:j.key,build:j.build,mode:'native',invoked:true,readOnly:true,verified:true,agent,fresh:true})
  x.pass=(j,agent,extra={})=>x.go('reportReview',{job:j.key,results:j.nodes.map(node=>({node,pass:true,proof:'proof',summary:'核对一致',findings:[],resolved:j.findings}))},
    {reviewReceipt:{...x.receipt(j,agent),...extra}})
  x.fail=(j,key='bug')=>x.go('reportReview',{job:j.key,results:[{node:j.nodes[0],pass:false,proof:'proof',summary:'不通过',findings:[{key,level:1,detail:'不一致'}]}]},{reviewReceipt:x.receipt(j)})
  x.s.tasks[0].status='执行中'
  x.s.tasks[0].authors=['main','writer']
  x.s.tasks[0].important=true
  return x
}
test('文案快照回放：50 与 100 的冲突阻断交付，原作者修订，原审查者复核',()=>{
  const x=setup(),j=x.open(['文案'])
  assert.equal(j.key,'J2')
  const results=[{node:'文案',pass:false,summary:'对白承诺的奖励比配置多50金币。',proof:'rules.json:1+dialogue.txt:1',findings:[{key:'reward-mismatch',detail:'配置奖励为50金币，对白却提示领取100金币，误导玩家。',level:1}]}]
  x.go('reportReview',{job:j.key,results},{reviewReceipt:{...x.receipt(j,'copy_review'),verifiable:false}})
  assert.ok(board(x.s,x.c.build).tasks[0].complete.includes('P0/P1 未关闭'))
  assert.throws(()=>x.open(['core']),/专项/)
  x.s.tasks[0].status='待验收'
  x.go('revise',{issue:'reward-mismatch',reason:'修正对白'})
  assert.equal(x.s.tasks[0].status,'执行中')
  x.go('write',{files:['src/route.mjs']},{pathsVerified:true})
  x.c.build='reward-v3'
  const k=x.open(['文案'],{parent:j.key,proof:'proof'})
  assert.equal(k.key,'J6')
  x.go('reportReview',{job:k.key,results:[{node:'文案',pass:true,summary:'对白与配置均为50金币，奖励数值已一致。',proof:'rules.json:1+dialogue.txt:1',findings:[],resolved:['reward-mismatch']}]},
    {reviewReceipt:{...x.receipt(k,'copy_review'),verifiable:false}})
  assert.deepEqual(reviewGaps(x.s,x.s.tasks[0],'complete',x.c.build),[])
  assert.equal(x.s.issues[0].status,'closed')
})
test('已交回的作者不能独立自审、无证据不能通过、拒绝冒充或重放',()=>{
  const x=setup(),j=x.open(['程序'])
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
  const x=setup(),j=x.open(['程序'])
  assert.throws(()=>x.open(['文案'],{deps:[j.key]}),/依赖/)
  assert.throws(()=>x.pass(j,'reader',{readOnly:false}),/只读/)
  x.go('pause')
  assert.throws(()=>x.pass(j),/不可用/)
  x.s.tasks[0].pause=false
  x.c.build='new'
  assert.throws(()=>x.pass(j),/过期/)
  assert.throws(()=>x.open(['core']),/专项/)
})
test('合并总审独立记录节点，禁止复用旧审查者',()=>{
  const x=setup()
  x.pass(x.open(['程序']))
  const j=x.open(['core','playable','release'])
  assert.throws(()=>x.pass(j),/全新/)
  assert.throws(()=>x.pass(j,'fresh',{fresh:false}),/核验/)
  const results=j.nodes.map(node=>({node,pass:node!=='release',proof:'proof',summary:'逐项核验',findings:node==='release'?[{key:'X',level:0,detail:'无法打开'}]:[]}))
  x.go('reportReview',{job:j.key,results},{reviewReceipt:x.receipt(j,'fresh')})
  const gaps=board(x.s,x.c.build).tasks[0].release
  assert.ok(gaps.includes('release')&&!gaps.includes('core')&&!gaps.includes('playable'))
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
  assert.ok(x.open(['core']))
})
test('变更节点缺失阻止开工，重大变更复核后可继续',()=>{
  const x=setup()
  x.s.tasks[0].majorChange=true
  assert.deepEqual(board(x.s,x.c.build).tasks[0].start,['change'])
  x.pass(x.open(['change']))
  assert.deepEqual(board(x.s,x.c.build).tasks[0].start,[])
})
test('两个文档节点同时失败时可以分别复审',()=>{
  const x=setup(),a=x.open(['interview']),b=x.open(['concept'])
  x.fail(a,'A')
  x.go('reportReview',{job:b.key,results:[{node:'concept',pass:false,proof:'proof',summary:'矛盾',findings:[{key:'B',level:1,detail:'缺少反馈'}]}]},{reviewReceipt:x.receipt(b,'second')})
  for(const [j,issue,agent] of [[a,'A','reader'],[b,'B','second']]){
    x.go('revise',{issue,reason:'修改方案'})
    x.pass(x.open(j.nodes,{parent:j.key,proof:'proof'}),agent)
  }
  assert.deepEqual(board(x.s,x.c.build).tasks[0].start,[])
})
test('合并变更和设计总审不能缩小设计范围',()=>{
  const x=setup()
  x.s.tasks.push({...x.s.tasks[0],id:'T02',systems:['unknown']})
  assert.throws(()=>x.open(['design','change']),/访谈/)
})
test('同一岗位不同报告的 P2 升级后逐单复审，全部关闭后放行',()=>{
  const x=setup(),jobs=[]
  for(const key of ['A','B']){
    const j=x.open(['程序'])
    jobs.push(j)
    x.go('reportReview',{job:j.key,results:[{node:'程序',pass:true,proof:'proof',summary:'暂缓',findings:[{key,level:2,detail:'提示'}]}]},{reviewReceipt:x.receipt(j)})
  }
  for(const issue of ['A','B']){
    x.go('arbitrate',{issue,kind:'severity',level:1,reason:'影响扩大'})
    x.go('revise',{issue,reason:'修复'})
  }
  for(const [k,j] of jobs.entries()){
    x.pass(x.open(['程序'],{parent:j.key,proof:'proof'}))
    assert.equal(board(x.s,x.c.build).tasks[0].complete.length===0,k===1)
  }
})
test('多任务合并总审保持完整交付版本，并逐任务检查证据',()=>{
  const x=setup(),a=x.s.tasks[0]
  a.important=false
  x.s.tasks.push({...a,id:'T02',files:['other.mjs'],outputs:['other.mjs']})
  x.s.sessions['task:T02']=x.s.sessions['task:T01']
  x.s.releaseIds=['T01','T02']
  x.s.grants[0].ids=x.s.releaseIds
  x.s.planRevision=2
  x.pass(x.open(['interview','concept','design']),'planner')
  for(const t of x.s.tasks)t.status='已完成'
  x.pass(x.open(['core','playable','release']),'final')
  const e={action:'release',revision:x.s.revision,id:'T01',userRef:'fixture-grant',build:x.c.build}
  const c={...x.c,confirmation:{...e,role:'user',ref:e.userRef},present:[...a.files,'other.mjs'],
    results:x.s.tasks.map(t=>({task:t.id,id:'A01',build:e.build,status:'通过',proof:'proof'}))}
  const r=transition(x.s,e,c)
  assert.ok(r.allow,r.reasons.join(','))
  c.results.pop()
  assert.ok(transition(x.s,e,c).reasons.some(m=>m.includes('T02')))
})
