import {version} from './version.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {example,runChecks} from './examples.mjs'
import {studio} from './studio.mjs'
import {project} from './project.mjs'
import {transition} from './engine.mjs'
import {auditPlan,taskCard,nextQuestion,impact,safePath} from './planning.mjs'
import {csv,validateTable,backlog,generateTests} from './data.mjs'
import {DatabaseSync} from 'node:sqlite'
const {state:sample}=example()
import {designDraft,auditDesign,auditMap,taskCSV,verificationMatrix,verificationCSV,auditCases,compareState} from './studio.mjs'
const root=()=>fs.mkdtempSync(path.join(process.env.MAKEGAME_TEST_ROOT||tmpdir(),'make-game-check-'))
function withRoot(t){
  const dir=root()
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  return dir
}
for(const r of runChecks())test(r.name,()=>assert.ok(r.pass,JSON.stringify(r.result)))
test('路径隔离',()=>{for(const f of ['../x','.git/x','D:/secret','aux.txt','a/..','a\\x','a//b','.makegame/state.json'])assert.equal(safePath(f),false)})
test('题目及卡片',()=>{
  const {state}=example()
  delete state.sessions.project.answers.scope
  assert.equal(nextQuestion(state,'T01').key,'project.scope')
  assert.equal(taskCard(state,'T01').gaps.length,1)
  state.tasks.push({...state.tasks[0],id:'T02',deps:['T01']})
  assert.deepEqual(impact(state,'task:T01'),['T01','T02'])
})
test('任务图、验收映射和导出回读',()=>{
  const {state}=example()
  state.tasks=Array.from({length:14},(_,i)=>({...sample.tasks[0],
    id:'T'+(i+1),title:'第 '+i+' 项,"范围"\n第二行',deps:i<2?[]:['T'+i,'T'+(i-1)],
    acceptance:['A'+i],files:['data/step '+i+'.json'],outputs:['out/'+i]}))
  state.tasks.reverse()
  const tasks=backlog(csv(taskCSV(state)))
  assert.equal(tasks.length,14)
  for(const [index,t] of tasks.entries())
    for(const k of ['id','title','deps','systems','requirements','acceptance','files','outputs'])
      assert.deepEqual(t[k],state.tasks[index][k])
  const s={tasks,requirements:state.requirements}
  const report=auditPlan(s,{full:true})
  assert.ok(report.ok)
  assert.ok(tasks.every(t=>t.deps.every(d=>report.order.indexOf(d)<report.order.indexOf(t.id))))
  s.requirements.push('R999')
  assert.equal(auditPlan(s,{full:true}).ok,false)
})
test('复合主键、范围和引用',()=>{
  const rows=csv('group,slot,count\nfront,left,0\nfront,right,9\nback,left,1')
  const spec={key:['group','slot'],refs:{group:['front','back']},numbers:{count:[0,9]}}
  assert.deepEqual(validateTable(rows,spec),[])
  rows.push({...rows[0]}, {...rows[0],group:'missing',count:'10'})
  assert.deepEqual(validateTable(rows,spec).map(e=>e.field),['group+slot','count','group'])
})
test('带 BOM、换行与转义的 CSV',()=>{
  assert.equal(csv('\ufeffA,B\r\nx,"a""b\r\nc"')[0].B,'a"b\nc')
  for(const s of ['a,a\n1,2','a,b\n1','a\n"oops'])assert.throws(()=>csv(s))
})
test('自建规则生成测试，替换成错误实现后失败',t=>{
  const dir=withRoot(t)
  // Independently chosen fixed inputs. Redelivery is idempotent across a save/restore.
  const cases=[
    ['正常',[{total:1,seen:[]},'a',3],{total:4,seen:['a']}],
    ['边界',[{total:0,seen:[]},'a',0],{total:0,seen:['a']}],
    ['失败',[{total:0,seen:[]},'a',-2],{total:0,seen:[]}],
    ['重复',[{total:4,seen:['a']},'a',3],{total:4,seen:['a']}],
    ['恢复',[{total:4,seen:['a']},'b',3],{total:7,seen:['a','b']}]
  ].map(([kind,args,expected],i)=>({kind,id:'N'+i,requirement:'R1',rule:'每个来源仅入账一次',args,expected}))
  assert.equal(auditCases(cases).ok,true)
  assert.equal(auditCases(cases.slice(1)).ok,false)
  fs.writeFileSync(path.join(dir,'rule.mjs'),
    'export default (s,id,n)=>n<0||s.seen.includes(id)?s:{total:s.total+n,seen:[...s.seen,id]}')
  fs.writeFileSync(path.join(dir,'case.test.mjs'),generateTests('./rule.mjs',cases))
  const env={...process.env}
  delete env.NODE_TEST_CONTEXT
  const run=()=>execFileSync(process.execPath,['--test','--test-reporter=tap','case.test.mjs'],{cwd:dir,stdio:'pipe',env,encoding:'utf8'})
  assert.match(run(),/# pass 5/)
  fs.writeFileSync(path.join(dir,'rule.mjs'),'export default ()=>({total:0,seen:[]})')
  assert.throws(run,err=>err.stdout.includes('# fail 4'))
})
test('单次授权被消耗，输入不突变',()=>{
  const {state,event,context}=example()
  Object.assign(state.grants[0],{once:true,operation:'one'})
  event.operation='one'
  const r=transition(state,event,context)
  assert.equal(r.allow,true)
  assert.equal(r.state.grants[0].used,true)
  assert.equal(state.grants[0].used,undefined)
})
test('开工批准不能当验收',()=>{
  const {state,event,context}=example(),t=state.tasks[0]
  Object.assign(t,{status:'待验收',manual:true})
  Object.assign(event,{action:'complete',userRef:'fixture-grant',build:'b'})
  Object.assign(context,{build:'b',confirmation:{...event,action:'start',role:'user',ref:event.userRef},present:t.outputs,
    results:[{task:t.id,id:'A01',build:'b',status:'通过',proof:'P'}]})
  assert.equal(transition(state,event,context).allow,false)
})
function fixture(t){
  const dir=withRoot(t),p=project(dir)
  p.init({name:'自建灯塔',owner:'demo',lead:'main',game:'0.1',requirements:['R01']})
  const host={actor:'main',owner:'demo',verifiedUserRefs:[]}
  const act=(a,extra={},approve=false)=>{
    const e={revision:p.status().state.revision,...a}, c={...host,...extra}
    if(approve){
      e.userRef='fixture-'+e.revision
      host.verifiedUserRefs.push(e.userRef)
      c.confirmation={...e,ref:e.userRef,role:'user'}
    }
    return p.commit(e,c)
  }
  const go=(...args)=>{const r=act(...args);assert.ok(r.allow,JSON.stringify(r.reasons));return r}
  const task=sample.tasks[0]
  go({action:'plan',tasks:[task],releaseIds:['T01']})
  function reviewNodes(nodes){
    const j=go({action:'openReview',id:'T01',nodes}).job
    go({action:'reportReview',id:'T01',job:j.key,results:nodes.map(node=>({node,summary:'测试通过',proof:'fixture',pass:true,findings:[]}))},
      {verifiedProofs:['fixture'],reviewReceipt:{job:j.key,build:j.build,readOnly:true,mode:'native',agent:'fresh',verified:true,invoked:true,fresh:true}})
  }
  function start(){
    for(const [scope,o] of Object.entries(sample.sessions))for(const [field,value] of Object.entries(o.answers))
      go({action:'answer',scope,field,value},{},true)
    go({action:'approve',grant:{...sample.grants[0],actions:[...sample.grants[0].actions,'resume']},reason:'虚构用例'},{},true)
    assert.equal(p.status().state.reviews?.length||0,0)
    go({action:'start',id:'T01'})
  }
  function prepare(roles){
    const build=p.status().build
    const result={task:'T01',id:'A01',build,proof:'src:1',status:'通过',actual:'测试'}
    go({action:'record',id:'T01'},{verifiedProofs:['src:1'],result})
    go({action:'complete',id:'T01'},{verifiedProofs:['src:1']})
    go({action:'requestStage',from:'M1',to:null,ids:['T01'],build,roles},{},true)
  }
  return {dir,p,host,act,go,start,reviewNodes,prepare}
}
test('真实文件差异触发风险，动态并行后串行依赖，回执按单登记',async t=>{
  const {dir,host,go,start,p,prepare}=fixture(t)
  start()
  go({action:'write',id:'T01',files:['src/route.mjs']},{changes:{'src/route.mjs':'export const saveGame = { fuel: 3 }'}})
  const receipts=new Map()
  let active=0,peak=0
  const instance=studio(dir,e=>({...host,allow:true,verifiedProofs:['src:1'],reviewReceipt:receipts.get(e.job)}),{
    capacity:2,async run(job){
      active++;peak=Math.max(active,peak)
      await new Promise(resolve=>setTimeout(resolve,5))
      active--
      receipts.set(job.key,{mode:'native',invoked:true,readOnly:true,job:job.key,build:job.build,verified:true,agent:job.key})
      return job.nodes.map(node=>({node,summary:'检查通过',pass:true,proof:'src:1',findings:[]}))
    }
  })
  const build=p.status().build
  assert.ok(instance.review().reviews.tasks[0].risks.includes('存档与迁移'))
  prepare(['策划','程序','文案'])
  const requests=['策划','程序','文案'].map((key,i)=>({key,id:'T01',stage:true,nodes:[key],after:i===2?['策划','程序']:[]}))
  const r=await instance.dispatch(requests)
  assert.equal(peak,2)
  assert.deepEqual(r.waiting,[])
  assert.ok(r.out.length===3&&r.out.every(x=>x.ok))
  assert.equal(p.status().build,build)
  assert.deepEqual(instance.review().reviews.tasks[0].complete,[])
  assert.deepEqual(instance.review().reviews.stage.gaps,['stage'])
})
test('宿主失败保持未完成，依赖不启动',async t=>{
  const {dir,host,start,go,prepare}=fixture(t)
  start()
  go({action:'write',id:'T01',files:['src/route.mjs']},{changes:{'src/route.mjs':'test'}})
  prepare(['文案','程序'])
  const app=studio(dir,()=>({...host,allow:true}),{run(){throw Error('不可用')}})
  const r=await app.dispatch([{key:'A',id:'T01',stage:true,nodes:['文案']},{key:'B',id:'T01',nodes:['程序'],after:['A']}])
  assert.equal(r.out[0].ok,false)
  assert.equal(r.waiting.length,1)
  assert.equal(app.review().reviews.jobs.at(-1).status,'open')
})
test('旧版必须经人工批准迁移，备份保留且不继承虚构通过记录',t=>{
  const {dir,p,host}=fixture(t)
  const file=path.join(dir,'.makegame/state.json')
  const s=p.status().state
  s.skill='1.0.0'
  fs.writeFileSync(file,JSON.stringify(s))
  assert.equal(p.status().compatible,false)
  const e={action:'migrate',reason:'版本升级',revision:s.revision,build:p.status().build,userRef:'upgrade'}
  assert.throws(()=>p.migrate(e,host))
  const backup=p.migrate(e,{...host,verifiedUserRefs:['upgrade'],confirmation:{...e,ref:'upgrade',role:'user'}})
  assert.equal(JSON.parse(fs.readFileSync(backup)).skill,'1.0.0')
  assert.equal(p.status().state.skill,version)
  assert.deepEqual(p.status().state.reviews,[])
})
test('完整接续、写入、验收、交付和索引重建',t=>{
  const {dir,act,go,start,p,reviewNodes}=fixture(t)
  start()
  const e={action:'write',id:'T01',files:['src/route.mjs']}
  assert.throws(()=>act(e,{changes:{'README.md':'bad'}}))
  go(e,{changes:{'src/route.mjs':'export default (a,b)=>a>=b'}})
  const {state,build,clean}=project(dir).status()
  assert.equal(clean,true)
  assert.equal(state.tasks[0].status,'执行中')
  assert.equal(act({action:'complete',id:'T01'}).allow,false)
  const result={task:'T01',id:'A01',build,proof:'fixture-proof',status:'通过',actual:'3格到达'}
  const proofs={verifiedProofs:[result.proof]}
  go({action:'record',id:'T01'},{...proofs,result})
  go({action:'complete',id:'T01'},proofs)
  assert.equal(act({action:'release',id:'T01',build},proofs,true).allow,false)
  go({action:'requestStage',from:'M1',to:null,ids:['T01'],build,roles:[]},{},true)
  reviewNodes(['stage'])
  go({action:'release',id:'T01',build},proofs,true)
  assert.equal(p.status().state.released.build,build)
  assert.equal(p.rebuildIndex(DatabaseSync),1)
  fs.unlinkSync(path.join(dir,'.makegame/index.sqlite'))
  assert.equal(p.status().clean,true)
  assert.equal(p.rebuildIndex(DatabaseSync),1)
})
test('抢写、脏工作区、紧急停止与交接修复',t=>{
  const {dir,p,act,go}=fixture(t)
  assert.equal(act({action:'note',text:'过期',revision:0}).allow,false)
  const lock=path.join(dir,'.makegame/writer.lock')
  fs.writeFileSync(lock,'occupied')
  assert.throws(()=>act({action:'note',text:'busy'}))
  fs.unlinkSync(lock)
  fs.writeFileSync(path.join(dir,'unsaved.txt'),'draft')
  const build=p.status().build
  assert.equal(act({action:'note',text:'忘记差异'}).allow,false)
  go({action:'stop'})
  assert.deepEqual(p.status().changes,['unsaved.txt'])
  fs.writeFileSync(path.join(dir,'.makegame/HANDOFF.md'),'old')
  assert.equal(p.status().stale,true)
  go({action:'note',text:'保留隔离草稿',reconcile:true,build},{reviewedBuild:build})
  assert.ok(p.status().clean&&p.status().state.stop)
})
test('暂停、恢复、撤权不能复用',t=>{
  const {act,go,start}=fixture(t)
  start()
  go({action:'pause',id:'T01'})
  go({action:'resume',id:'T01'},{},true)
  go({action:'revoke',id:'T01'})
  assert.equal(act({action:'resume',id:'T01'},{},true).allow,false)
})
test('范围受限的动态访谈',t=>{
  const {act,go}=fixture(t)
  const e={action:'ask',scope:'task:T01',key:'task:T01.cost',field:'cost',question:'失败消耗燃料吗？',impact:'影响余量',basis:'R01',critical:true,requirement:'R01'}
  go(e)
  assert.equal(act(e).allow,false)
  go({action:'answer',scope:e.scope,field:'cost',value:'不消耗'},{},true)
  assert.equal(act(e).allow,false)
})
test('格式迁移及失败恢复',t=>{
  const {dir,p,host}=fixture(t)
  const f=path.join(dir,'.makegame/state.json')
  const s=p.status().state
  s.format=0
  fs.writeFileSync(f,JSON.stringify(s))
  const e={action:'migrate',reason:'补全缺失记录',revision:s.revision,build:p.status().build,userRef:'test'}
  const c={...host,verifiedUserRefs:['test'],confirmation:{...e,ref:'test',role:'user'}}
  assert.ok(fs.existsSync(p.migrate(e,c)))
  assert.equal(p.status().compatible,true)
  s.tasks[0].deps=['bad']
  fs.writeFileSync(f,JSON.stringify(s))
  assert.throws(()=>p.migrate(e,c),/任务图异常/)
  assert.equal(fs.readFileSync(f,'utf8'),JSON.stringify(s))
})

test('宿主接口默认只读，不能夹带文件',async t=>{
  const {dir,p,host}=fixture(t)
  const s=studio(dir)
  const note={action:'note',revision:s.review().revision,text:'当前进展'}
  await assert.rejects(s.submit(note),/只读/)
  const live=studio(dir,()=>({...host,allow:true}))
  await assert.rejects(live.submit(note,{'victim':'text'}),/未声明的文件写入/)
  assert.equal((await live.submit(note)).allow,true)
  assert.equal(p.status().state.revision,note.revision+1)
})
test('不能更改已审批的文件和授权范围',t=>{
  const {p,host}=fixture(t)
  const e={action:'approve',revision:p.status().state.revision,userRef:'X',reason:'特定任务',grant:{ids:['T01'],actions:['start']}}
  const confirmation={...structuredClone(e),ref:'X',role:'user'}
  e.grant.actions.push('release')
  assert.equal(p.commit(e,{...host,verifiedUserRefs:['X'],confirmation}).allow,false)
})
test('取消保留编号，禁止重新登记',t=>{
  const {act,go}=fixture(t)
  go({action:'cancel',id:'T01',reason:'缩减范围'},{},true)
  assert.equal(act({action:'plan',tasks:sample.tasks}).allow,false)
})
test('问答改变后旧验收证据失效',t=>{
  const {go,act,start,p}=fixture(t)
  start()
  go({action:'write',id:'T01',files:['src/route.mjs']},{changes:{'src/route.mjs':'test'}})
  const proofs={verifiedProofs:['proof']}
  go({action:'record',id:'T01'},{...proofs,result:{task:'T01',id:'A01',proof:'proof',build:p.status().build,status:'通过',actual:'测试'}})
  go({action:'complete',id:'T01'},proofs)
  go({action:'answer',scope:'system:S01',field:'rules',value:'额外消耗一点油',reason:'调整成本'},{},true)
  assert.equal(act({action:'complete',id:'T01'},proofs).allow,false)
})
test('主持方切换后旧主持者不可继续写入',t=>{
  const {go,act}=fixture(t)
  go({action:'transfer',owner:'new',lead:'new-agent',next:'复核决定'})
  assert.equal(act({action:'note',text:'old'}).allow,false)
  go({action:'note',text:'new'},{owner:'new',actor:'new-agent'})
})
test('过期的操作级配置恢复到项目规则',()=>{
  const {state,event,context}=example()
  event.operation='op1'
  context.risks=['delete']
  state.rules=['project','op:op1'].map((scope,i)=>({scope,key:'delete',reason:'测试',userRef:'fixture-grant',level:i?'INFO':'BLOCK',until:i?'2026-01-01':null}))
  assert.equal(transition(state,event,context).allow,false)
})


test('通用开工图不预设玩法，缺口可定位',()=>{
  const d=designDraft(sample)
  assert.equal('map' in d,false)
  assert.equal(d.cards[0].title,sample.tasks[0].title)
  assert.equal(d.systems[0].rules,sample.sessions['system:S01'].answers.rules)
  assert.ok(auditDesign(d).errors.includes('project 缺少 steps'))
  d.project.steps.push({action:'选择',feedback:'显示',change:'更新',next:'重试'})
  Object.assign(d.milestones[0],{outcome:'可操作',exit:'到达目标'})
  d.systems[0].source='S01-v1'
  assert.deepEqual(auditDesign(d).errors,[])
  assert.ok(designDraft(sample,{spatial:true}).map)
})
test('状态唯一修改方，双向接口独立于任务依赖',()=>{
  const d=designDraft(sample)
  const s=d.systems[0]
  s.writes=['a']
  d.systems.push({...s,id:'S02',writes:['b']})
  const link={trigger:'input',payload:'value',failure:'rollback',retry:'manual',duplicate:'ignore',save:'commit'}
  d.links.push({...link,from:'S01',to:'S02',writes:'b'},{...link,from:'S02',to:'S01',writes:'a'})
  assert.equal(auditDesign(d).errors.some(x=>x.includes('接口')),false)
  d.systems[1].writes=['a']
  const errors=auditDesign(d).errors
  assert.ok(errors.some(x=>x.includes('冲突')))
  assert.ok(errors.some(x=>x.includes('无权')))
})
test('场景独立坐标、返回出口及规划引用',()=>{
  const scenes=['a','b'].map(id=>({id,min:[0,0],max:[10,10],status:'active'}))
  const exit={status:'active',door:[0,1],interact:[1,1],target:[10,10]}
  const map={scenes,axes:'xy',unit:'格',exits:[
    {...exit,id:'go',from:'a',to:'b',returnId:'back'},
    {...exit,id:'back',from:'b',to:'a',returnId:'go'},
    {...exit,id:'later',from:'b',to:'future',status:'planned'}]}
  assert.deepEqual(auditMap(map),{ok:true,errors:[],planned:['later']})
  map.exits[0].target=[11,0]
  map.exits[1].returnId='wrong'
  map.exits[2].status='active'
  const issues=auditMap(map).errors.join(' ')
  for(const word of ['落点','配对','未开放'])assert.ok(issues.includes(word))
})
test('空白任务表和验收表可由代码生成',()=>{
  assert.ok(taskCSV({tasks:[]}).startsWith('\uFEFF"任务ID"'))
  assert.deepEqual(csv(taskCSV({tasks:[]})),[])
  assert.equal(csv(verificationCSV(sample,'test'))[0].结论,'未验证')
})
test('验收矩阵优先使用当前构建最新证据，不继承旧结论',()=>{
  const {state}=example()
  const r={id:'A01',task:'T01',build:'b',status:'通过',actual:'已复现',proof:'p',revision:3}
  state.results=[r]
  assert.equal(verificationMatrix(state,'b')[0].status,'通过')
  assert.equal(verificationMatrix(state,'b2')[0].status,'未验证')
  state.results.push({...r,status:'失败',revision:4})
  assert.equal(verificationMatrix(state,'b')[0].status,'失败')
  state.tasks[0].invalidAfter=4
  assert.equal(verificationMatrix(state,'b')[0].status,'未验证')
})
test('持久化往返保持零值、实例唯一和重复提交结果',t=>{
  const save=path.join(withRoot(t),'save.json')
  const original={count:0,owned:['u1','u2'],commits:['s1']}
  fs.writeFileSync(save,JSON.stringify(original))
  const after=JSON.parse(fs.readFileSync(save,'utf8'))
  after.owned.reverse()
  const spec={unchanged:['commits'],conserved:['owned'],expected:{count:0}}
  assert.ok(compareState(original,after,spec).ok)
  after.commits.push('s1');after.owned.push('u1');delete after.count
  assert.equal(compareState(original,after,spec).errors.length,3)
})
test('同条件前后对照，其他条件变化不能充当效果证据',()=>{
  const before={input:{seed:1,base:20},score:20}
  const spec={unchanged:['input'],expected:{score:25}}
  assert.ok(compareState(before,{input:{base:20,seed:1},score:25},spec).ok)
  assert.equal(compareState(before,{input:{seed:2,base:20},score:25},spec).ok,false)
})
test('宿主复核自动生成分案、缺口与验收视图',t=>{
  const {dir}=fixture(t)
  const session=studio(dir)
  const {design,designReport,verification}=session.review()
  assert.equal(designReport.ok,false)
  assert.equal(verification[0].status,'未验证')
  assert.equal(design.cards[0].id,'T01')
  design.revision--
  assert.match(session.review({design}).designReport.errors.join(' '),/版本不匹配/)
})
test('只读生成草稿不得修改原始任务',()=>{
  const {state}=example()
  const d=designDraft(state)
  d.cards[0].files.push('outside')
  assert.deepEqual(state.tasks[0].files,['src/route.mjs'])
})

test('真实项目 M1 到 M2：未确认不启动，零专项一次总审，重新打开后不重派',async t=>{
  const {dir,host,act,go,start,p}=fixture(t)
  const next={...sample.tasks[0],id:'T02',milestone:'M2',files:['two.js'],outputs:['two.js']}
  go({action:'plan',tasks:[next],releaseIds:['T01','T02']},{},true)
  start()
  for(const [field,value] of Object.entries(sample.sessions['task:T01'].answers))
    go({action:'answer',scope:'task:T02',field,value},{},true)
  go({action:'approve',grant:{ids:['T02'],actions:['start']},reason:'允许开发'},{},true)
  const receipts=new Map()
  const app=studio(dir,e=>({...host,allow:true,verifiedProofs:['ok'],reviewReceipt:receipts.get(e.job)}),{
    run(j){
      receipts.set(j.key,{mode:'native',agent:j.key,verified:true,fresh:true,invoked:true,job:j.key,build:j.build,readOnly:true})
      return [{node:'stage',pass:true,proof:'ok',summary:'通过',findings:[]}]
    }
  })
  for(let i=0;i<5;i++)go({action:'write',id:'T01',files:['src/route.mjs']},{changes:{'src/route.mjs':'export const saveGame='+i}})
  const {build}=p.status(),proofs={verifiedProofs:['ok']}
  go({action:'record',id:'T01'},{...proofs,result:{task:'T01',id:'A01',build,status:'通过',proof:'ok',actual:'通过'}})
  go({action:'complete',id:'T01'},proofs)
  await assert.rejects(app.reviewStage(),/用户/)
  assert.equal(act({action:'start',id:'T02'}).allow,false)
  go({action:'requestStage',from:'M1',to:'M2',ids:['T01'],roles:[],build},{},true)
  assert.equal((await app.reviewStage()).out[0].ok,true)
  assert.deepEqual((await app.reviewStage()).out,[])
  assert.equal(project(dir).status().state.reviews.length,1)
  go({action:'start',id:'T02'})
  assert.equal(app.review().reviews.stage.from,'M2')
})

test('关联制作维度使用当前证据，实测通过不自动代签手感',t=>{
  const {dir,go,p,start}=fixture(t)
  start()
  const app=studio(dir)
  const craft={bindings:[{area:'操作手感',task:'T01',id:'A01'}]}
  const get=()=>app.review({craft}).production.checks.find(c=>c.area==='操作手感')
  assert.equal(get().next,'补充验证')
  for(const status of ['失败','通过']){
    go({action:'record',id:'T01'},{verifiedProofs:['demo'],result:{task:'T01',id:'A01',status,actual:'test',proof:'demo',build:p.status().build}})
    assert.equal(get().next,status==='失败'?'定位失败':'核对真人意见')
  }
  assert.throws(()=>app.review({craft:{bindings:[{area:'错误',task:'T01',id:'A01'}]}}))
})
