import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {example} from './examples.mjs'
import {project} from './project.mjs'
import {studio,contextView,board,positioning,decisions,transition,taskCard,nextQuestion} from './studio.mjs'
import {compatible} from './version.mjs'
import {specialty} from './reviews.mjs'
import {matchCreators} from './creators.mjs'
const brief={baseline:{mechanics:'风险选择',visual:'剪影',interaction:'点选',audio:'门铃',story:'关闭',technology:'网页',business:'免费',exclude:'联机',later:'装修',similarity:'柜台构图',adaptation:'改为账本',creator:'暂不引用'},audience:'短局玩家',promise:'冒险接单',risk:'是否总拒绝',cost:'一个场景',prototype:'三次入住',success:'选择随现金改变',stop:'永远拒绝',recommendation:'先验证',
 references:['成长','玩法','操作'].map((axis,i)=>({axis,game:'虚构样例'+i,lesson:'节奏',difference:'风险变化',source:'待核实'})),
 ideas:[{kind:'原创机制候选',rule:'深夜涨价',without:'价格固定'}]}
function temp(t,newProduct=false){
  const dir=fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'mg-compact-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const p=project(dir)
  p.init({owner:'demo',lead:'main',name:'测试',game:'0.1',requirements:['R01'],newProduct})
  const app=studio(dir,e=>({actor:'main',owner:'demo',allow:true,verifiedUserRefs:['fixture'],
    ...(e.userRef==='fixture'?{confirmation:{...e,ref:e.userRef,role:'user'}}:{})}))
  const send=e=>app.act({...e,revision:app.context().revision})
  return {dir,p,app,send}
}
function step(state,action,data={},host={}){
  const c=example().context
  return transition(state,{revision:state.revision,action,id:'T01',...data},{...c,build:'b',...host})
}
test('立项核查优先玩法，空泛创新降级，保留未知来源',()=>{
  const out=positioning(brief)
  assert.equal(out.references[0].axis,'玩法')
  assert.equal(out.ideas[0].kind,'差异待证')
  assert.ok(out.warnings.length>=2)
  assert.throws(()=>positioning({...brief,references:[]}),/局限/)
  assert.throws(()=>positioning({...brief,references:[...brief.references,brief.references[0]]}),/重复/)
  const p=positioning({...brief,limits:'暂无资料',references:[],ideas:[{...brief.ideas[0],decision:'要钱还是安全',test:'记录接单变化'}]})
  assert.equal(p.ideas[0].kind,'原创机制候选')
})
test('新游戏须人工确认定位。重复投递、错版、自批和改向后开工均受限',async t=>{
  const {app,send,p}=temp(t,true)
  const plan={action:'plan',tasks:example().state.tasks}
  assert.equal((await send(plan)).allow,false)
  for(const field of ['experience','loop'])
    assert.ok((await send({action:'answer',scope:'project',field,value:field,userRef:'fixture'})).allow)
  const propose={action:'propose',report:brief}
  assert.ok((await send(propose)).allow)
  const q=await app.askPosition()
  assert.equal(q.kind,'text')
  assert.equal((await app.askPosition()).kind,'waiting')
  const decision={action:'position',decision:decisions[0],proposal:q.proposal,userRef:'fixture'}
  assert.equal((await send({...decision,userRef:'AI'})).allow,false)
  assert.equal((await send({...decision,proposal:77})).allow,false)
  assert.ok((await send({...decision,decision:decisions[1]})).allow)
  assert.equal((await send(plan)).allow,false)
  assert.ok((await send(propose)).allow)
  assert.ok((await send({...decision,proposal:app.pitch().proposal})).allow)
  assert.ok((await send(plan)).allow)
  assert.equal(p.status().state.grants.length,0)
  await send({action:'answer',scope:'project',field:'loop',value:'new',reason:'用户改方向',userRef:'fixture'})
  assert.equal(app.context().position,'需重评')
})
test('兼容未锁定的 1.5，尊重版本锁、未知规则与结构',()=>{
  const s={format:1,skill:'1.5.0'}
  assert.ok(compatible(s))
  assert.ok(compatible({...s,skill:'1.6.1',rulesVersion:2}))
  for(const bad of [{format:2},{pin:'1.5.0'},{skill:'9.0.0'},{rulesVersion:99}])assert.ok(!compatible({...s,...bad}))
})
test('读取层级、精简提交、旧接口和快照保持兼容',async t=>{
  const {app,send,p,dir}=temp(t)
  const r=await send({action:'plan',tasks:example().state.tasks})
  assert.ok(r.allow&&!r.state)
  const before=p.status().state
  assert.equal(app.context().current.id,'T01')
  assert.equal(app.context({level:1}).card.id,'T01')
  assert.equal(app.context({level:2}).related.length,1)
  assert.equal(app.context({level:3}).tasks.length,1)
  assert.deepEqual(app.context({level:4}),app.review())
  assert.deepEqual(p.status().state,before)
  fs.writeFileSync(path.join(dir,'new.txt'),'external')
  assert.equal(app.context().clean,false)
  assert.equal((await send({action:'note',text:'未核对'})).allow,false)
})
test('百任务摘要不重复任务卡，分页和超限提示可用',()=>{
  const {state:s}=example()
  s.tasks=Array.from({length:100},(_,i)=>({...s.tasks[0],id:'T'+i}))
  assert.ok(JSON.stringify(contextView(s,'b')).length<600)
  assert.equal(contextView(s,'b',{level:2,id:'T0',offset:5,limit:2}).related[0].id,'T5')
  s.next='长'.repeat(8000)
  assert.ok(contextView(s,'b').overflow)
  assert.throws(()=>contextView(s,'b',{level:9}))
})
test('技术卡继承规则，不冒充真人回答，重要任务不得派生',()=>{
  const {state:s}=example()
  const t={...s.tasks[0],id:'T02',technical:{basis:'S01 规则',proof:'验证边界'}}
  const r=step(s,'plan',{tasks:[t]})
  assert.ok(r.allow)
  assert.equal(nextQuestion(r.state,t.id),null)
  assert.match(taskCard(r.state,t.id).input,/S01/)
  assert.equal(r.state.sessions['task:T02'],undefined)
  assert.equal(step(s,'plan',{tasks:[{...t,important:true}]}).allow,false)
  delete r.state.sessions.project.answers.loop
  assert.equal(nextQuestion(r.state,t.id).key,'project.loop')
})
test('普通返工需有效写入授权，作废关联证据，不绕开审查返工',()=>{
  const {state:s}=example()
  s.tasks[0].status='待验收'
  const info={reason:'用户试玩要求'}
  assert.equal(step(s,'rework',info,{verifiedUserRefs:[]}).allow,false)
  const r=step(s,'rework',info)
  assert.ok(r.allow)
  assert.equal(r.state.tasks[0].status,'执行中')
  assert.ok(r.state.tasks[0].invalidated)
  assert.ok(step(r.state,'write',{files:s.tasks[0].files},{pathsVerified:true}).allow)
  s.issues=[{tasks:['T01'],level:1,status:'open',ready:true}]
  assert.equal(step(s,'rework',info).allow,false)
})
test('自动分岗保留依赖和未知任务',()=>{
  const group=['计算机冷却算法','对白','未知','经济平衡'].map((title,i)=>({title,id:'T'+i,deps:i===1?['T3']:[]}))
  assert.deepEqual(specialty(group,'文案').map(t=>t.id),['T1','T2','T3'])
  assert.deepEqual(specialty(group,'程序').map(t=>t.id),['T0','T2'])
})
test('纯测试和修复跳过创作者，伏笔与分支正常匹配',()=>{
  const p={genre:'机甲'}
  for(const task of ['修复按钮点击崩溃','存档界面自动化测试'])assert.deepEqual(matchCreators(p,{task}),[])
  assert.equal(matchCreators(p,{task:'铺设伏笔'})[0].key,'takumi')
  assert.equal(matchCreators(p,{task:'编写分支条件'})[0].key,'uchikoshi')
})
test('旧构建缺证据不得转段，非交付阶段只复用无影响的验收',()=>{
  const {state:s}=example()
  s.tasks[0].status='已完成'
  s.releaseIds=['T01']
  s.build='b'
  s.tasks[0].accepted={build:'a'}
  s.results=[{task:'T01',build:'a',id:'A01',status:'通过',actual:'ok',proof:'ref',revision:2}]
  assert.equal(board(s,'b').stage.ready,false)
  s.tasks.push({...s.tasks[0],id:'T02',milestone:'M2',status:'待开始'})
  assert.equal(board(s,'b').stage.ready,true)
  s.tasks[0].invalidAfter=3
  assert.equal(board(s,'b').stage.ready,false)
})
test('确认来源撤销后不创建审查单',()=>{
  const {state:s}=example()
  s.tasks[0].status='已完成'
  s.releaseIds=['T01']
  s.results=[{task:'T01',build:'b',id:'A01',status:'通过',actual:'ok',proof:'ref',revision:2}]
  const e={action:'requestStage',id:'T01',revision:s.revision,roles:[],from:'M1',to:null,ids:['T01'],build:'b',userRef:'fixture-grant'}
  const r=step(s,e.action,e,{confirmation:{...e,role:'user',ref:e.userRef}})
  assert.ok(r.allow)
  assert.equal(step(r.state,'openReview',{nodes:['stage']},{verifiedUserRefs:[]}).allow,false)
})
