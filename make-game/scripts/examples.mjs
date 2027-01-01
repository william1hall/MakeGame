// Fictional inputs only. No real approvals or external files.
import guard from './guard.mjs'
import {reviewEvent} from './reviews.mjs'
export function mockReview(state,nodes,build='demo'){
  const c={build,verifiedProofs:['fixture']}
  const j=reviewEvent(state,{action:'openReview',id:'T01',nodes},c)
  c.reviewReceipt={job:j.key,build:j.build,mode:'self',readOnly:true,unavailable:true}
  reviewEvent(state,{action:'reportReview',id:'T01',job:j.key,
    results:nodes.map(node=>({node,summary:'示例检查',pass:true,proof:'fixture',findings:[]}))},c)
  return c
}
export function example(){
  const files=['src/route.mjs']
  const sample={
    state:{skill:'1.2.0',format:1,revision:1,owner:'demo',lead:'main',game:'0.1',requirements:['R01'],
      next:'测试消耗最后一点燃料后能否抵达灯塔',answers:{platform:'浏览器'},
      sessions:{
        project:{answers:{experience:'在有限燃料内选航线',loop:'选路、耗油、抵达或返航、重试',platform:'浏览器',limits:'单机占位图',scope:'一个岔路口',proof:'两条路线的结局不同'}},
        'system:S01':{answers:{owner:'航行规则',rules:'燃料够用才移动，恰好耗尽仍可抵达',interface:'油量、距离输入，返回余量与是否抵达',recovery:'失败保留原油量',proof:'3点走3格成功，2点走3格失败'}},
        'task:T01':{answers:{input:'S01 航行规则',scope:'实现单段判定',boundary:'只允许 src/route.mjs',deliverable:'纯函数 travel',proof:'固定输入检查抵达与失败'}}
      },
      tasks:[{id:'T01',title:'航线燃料结算',milestone:'M1',status:'待开始',requirements:['R01'],systems:['S01'],acceptance:['A01'],deps:[],files,outputs:files,manual:false}],
      grants:[{ids:['T01'],actions:['start','write','merge','complete','release'],files,userRef:'fixture-grant'}]},
    event:{action:'start',id:'T01',revision:1},
    context:{owner:'demo',skill:'1.2.0',actor:'main',clean:true,time:'2026-12-31T00:00:00Z',verifiedUserRefs:['fixture-grant']}
  }
  sample.state.revision=0
  mockReview(sample.state,['interview','concept','design'])
  sample.state.revision=1
  return sample
}
export function runChecks(){
  const report=[]
  function test(name,expected,edit){
    const {state:s,event:e,context:c}=example()
    const t=s.tasks[0]
    edit(s,e,c,t)
    const result=guard(s,e,c)
    report.push({name,pass:result.allow===expected,result})
  }
  const write=(s,e,c,t)=>{t.status='执行中';e.action='write';e.files=['src/route.mjs'];c.pathsVerified=true}
  const done=(s,e,c,t)=>{t.status='待验收';e.action='complete';c.present=t.files;c.build='v1';c.results=[{task:t.id,id:'A01',build:'v1',proof:'test/route#1',status:'通过'}]}
  test('普通授权',true,()=>{})
  test('重复领取',false,(s,e,c,t)=>t.status='执行中')
  test('撤权',false,s=>s.grants[0].revoked=true)
  test('过期',false,s=>s.grants[0].until='2026-01-01')
  test('已用单次授权',false,s=>s.grants[0].used=true)
  test('来源不明',false,(s,e,c)=>c.verifiedUserRefs=[])
  test('跨工具特殊授权',false,s=>Object.assign(s.grants[0],{special:true,owner:'old'}))
  test('版本锁',false,s=>s.pin='2.0.0')
  test('外部未停',false,(s,e,c,t)=>t.waiting=true)
  test('暂停',false,s=>s.stop=true)
  test('中断差异',false,(s,e,c)=>c.clean=false)
  test('摘要落后',false,s=>s.revision++)
  test('循环依赖',false,(s,e,c,t)=>t.deps=['T01'])
  test('缺失前置',false,(s,e,c,t)=>t.deps=['T02'])
  test('缺少关键答案',false,s=>delete s.sessions.project.answers.loop)
  test('授权写入',true,write)
  test('越界写入',false,(...args)=>{write(...args);args[1].files=['../other']})
  test('并行冲突',false,(...args)=>{write(...args);args[0].tasks.push({id:'T02',files:['src/route.mjs'],status:'执行中'})})
  test('技术验收',true,done)
  test('体验待人工确认',false,(...args)=>{done(...args);args[3].manual=true})
  test('证据过期',false,(...args)=>{done(...args);args[2].build='v2'})
  test('失败覆盖历史通过',false,(...args)=>{done(...args);const r=args[2].results;r.push({...r[0],status:'失败'})})
  test('自批',false,(s,e)=>Object.assign(e,{action:'approve',userRef:'agent'}))
  test('重复提问',false,(s,e)=>Object.assign(e,{action:'ask',question:'哪个平台？',key:'platform',impact:'输入方式',requirement:'R01'}))
  test('同级冲突',false,(s,e,c)=>{c.risks=['risk'];s.rules=['INFO','WARNING'].map(level=>({key:'risk',scope:'project',level,userRef:'fixture-grant',reason:'示例'}))})
  test('过期豁免恢复',false,(s,e,c)=>{c.risks=['delete'];s.rules=[{key:'delete',scope:'project',level:'INFO',until:'2025-01-01',userRef:'fixture-grant',reason:'示例'}]})
  return report
}
