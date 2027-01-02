import {version,rulesVersion,compatible as supported,stamp} from './version.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {create,transition} from './engine.mjs'
import {safePath,text,auditPlan} from './planning.mjs'
import {confirmed} from './policy.mjs'
import {trackChanges} from './risk.mjs'
import {questionText} from './interaction.mjs'

const hash=x=>createHash('sha256').update(x).digest('hex')
const json=x=>JSON.stringify(x,null,2)+'\n'
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
const stat=f=>fs.lstatSync(f,{throwIfNoEntry:false})
const read=f=>fs.readFileSync(f,'utf8')
function atom(file,data){
  const tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,data,{flag:'wx',flush:true})
  fs.renameSync(tmp,file)
}
function summary(s){
  // Preserve the exact old summary for read-only 1.5 projects until their next commit.
  if(s.rulesVersion){
    const live=s.tasks.filter(t=>!['已完成','取消'].includes(t.status))
    const issues=(s.issues||[]).filter(i=>i.status==='open'&&i.level<=1)
    return ['# '+s.name,'记录 '+s.revision+' · 主持 '+s.owner+' · 技能 '+s.skill+' · 游戏 '+s.game,
      '全局状态 '+(s.stop?'停止':s.dispatchPaused?'暂停派单':'正常'),'下一步 '+s.next,
      s.pending?'待答 '+questionText(s.pending):'无待答访谈题',
      '未完成 '+live.length+' · 阻断 '+issues.length+' · 待收回 '+s.tasks.filter(t=>t.waiting||t.worker).length,
      ...live.sort((a,b)=>Number(b.status==='执行中')-Number(a.status==='执行中')).slice(0,5)
        .map(t=>'- '+t.milestone+' '+t.id+' '+t.title+' / '+t.status+(t.pause?' 暂停':'')+(t.waiting?' 待收回':'')),
      '摘要仅列前五项。用 context 核对进度与定位，执行前核对授权、暂停和当前证据。',
      '[正式状态](state.json) · [历史](history/)',''].join('\n')
  }
  return ['# '+s.name,'记录 '+s.revision+' · 主持 '+s.owner+' · 技能 '+s.skill+' · 游戏 '+s.game,
    '', '下一步 '+s.next,'全局状态 '+(s.stop?'停止':s.dispatchPaused?'暂停派单':'正常'),
    s.pending?'待答 '+questionText(s.pending):'无待答问题','',
    ...s.tasks.map(t=>'- '+t.id+' '+t.title+' / '+t.status+(t.pause?' 暂停 '+t.pause:'')+
      (t.waiting?' 等待停止回执':'')+(t.worker?' 执行者 '+t.worker:'')+
      (t.accepted?.build===s.build&&!t.invalidated?' 已有当前验收':' 当前版本待验证')),
    ...(s.reviews||[]).map(j=>'- '+j.key+' '+j.nodes.join('、')+' '+j.status+' '+(j.independence||'')),
    ...(s.issues||[]).map(i=>'- '+i.key+' P'+i.level+' '+i.status+' 返工 '+i.rounds),
    '', '授权记录（启动前核对用户来源、范围与期限）',
    ...s.grants.filter(g=>!g.revoked&&!g.used).map(g=>'- '+g.ids.join('、')+' '+g.actions.join('、')+' '+(g.until||'无固定期限')+' '+g.userRef),
    '', '[正式状态](state.json) · [历史](history/)',''].join('\n')
}
export function project(root){
  assert(path.isAbsolute(root),'需要明确的项目绝对路径')
  root=fs.realpathSync(root)
  const dir=path.join(root,'.makegame'),file=path.join(dir,'state.json'),handoff=path.join(dir,'HANDOFF.md')
  const history=path.join(dir,'history'),lock=path.join(dir,'writer.lock')
  function validate(){
    for(const f of [dir,file,handoff,history,lock])assert(!stat(f)?.isSymbolicLink(),'记录路径存在链接')
  }
  // Only advisory reads use file metadata. All commits and releases rehash content.
  const cache=new Map()
  function inspect(fast=false){
    const manifest=Object.create(null)
    function visit(d,prefix){
      for(const name of fs.readdirSync(d).sort()){
        const key=prefix+name,f=path.join(d,name)
        if(!safePath(key))continue
        const info=stat(f)
        if(info.isDirectory())visit(f,key+'/')
        else if(info.isFile()){
          const fingerprint=[info.dev,info.ino,info.size,info.mtimeMs,info.ctimeMs].join('/')
          const old=cache.get(key)
          manifest[key]=fast&&old?.fingerprint===fingerprint?old.value:hash(fs.readFileSync(f))
          cache.set(key,{fingerprint,value:manifest[key]})
        }
      }
    }
    visit(root,'')
    return {manifest,build:hash(json(manifest))}
  }
  function status({fast=false}={}){
    validate()
    const state=JSON.parse(read(file)), view=inspect(fast)
    const changes=[...new Set([...Object.keys(state.manifest||{}),...Object.keys(view.manifest)])].filter(k=>view.manifest[k]!==state.manifest?.[k])
    const compatible=supported(state)
    const stale=!compatible||!stat(handoff)||read(handoff)!==summary(state)||state.build!==view.build
    return {state,...view,changes,compatible,stale,locked:!!stat(lock),clean:compatible&&!changes.length&&!stale}
  }
  function exclusive(fn){
    validate()
    fs.writeFileSync(lock,json({pid:process.pid,at:new Date().toISOString()}),{flag:'wx'})
    try{return fn()}finally{fs.unlinkSync(lock)}
  }
  function save(state,view,event){
    const next={...state,manifest:view.manifest,build:view.build,lastEvent:event}
    const data=json(next), title=summary(next)
    if(stat(file)){
      const old=read(file)
      const archive=path.join(history,JSON.parse(old).revision+'-'+hash(old)+'.json')
      if(!stat(archive))fs.writeFileSync(archive,old,{flag:'wx'})
      else assert(!stat(archive).isSymbolicLink()&&read(archive)===old,'历史记录不一致')
    }
    atom(file,data)
    atom(handoff,title)
    return next
  }
  function init(info){
    const state=create(info)
    validate()
    fs.mkdirSync(dir);fs.mkdirSync(history)
    return exclusive(()=>save(state,inspect(),{action:'init',time:new Date().toISOString()}))
  }
  function commit(event,host={}){
    return exclusive(()=>{
      const view=status(), {state:s,build,manifest}=view
      assert(view.compatible,'不兼容，保留只读接手')
      const freezing=['pause','stop','revoke'].includes(event.action)
      const reconcile=event.action==='note'&&event.reconcile===true
      if(reconcile)assert(host.reviewedBuild===build&&event.build===build&&text(event.text),'核对差异后提供当前构建与说明')
      const proofs=Array.isArray(host.verifiedProofs)?host.verifiedProofs:[]
      const c={...host,time:new Date().toISOString(),skill:version,clean:view.clean||reconcile,build,
        present:Object.keys(manifest),results:s.results.filter(r=>r.build===build).map(r=>proofs.includes(r.proof)?r:{...r,status:'未验证'})}
      if(event.action==='record')assert(proofs.includes(host.result?.proof),'证据未核实')
      if(['write','merge'].includes(event.action)){
        c.pathsVerified=event.files?.every(key=>{
          if(!safePath(key))return false
          let f=root
          for(const part of key.split('/')){f=path.join(f,part);if(stat(f)?.isSymbolicLink())return false}
          return !stat(f)||stat(f).isFile()&&stat(f).nlink===1
        })
      }
      if(event.action==='read')return view
      if(event.action==='merge')assert(event.build===build,'合并必须绑定当前构建')
      const r=transition(s,event,c)
      if(!r.allow)return r
      if(reconcile||event.action==='write'){
        const paths=reconcile?view.changes:event.files
        const content=paths.map(k=>safePath(k)&&Object.hasOwn(manifest,k)?read(path.join(root,k)):'')
        if(!reconcile)content.push(...paths.map(k=>host.changes?.[k]??''))
        trackChanges(r.state,paths,content,reconcile)
      }
      if(event.action==='write'){
        assert(!s.tasks.find(t=>t.id===event.id)?.worker,'子任务仅允许在隔离副本中编辑，由主控收回')
        const entries=Object.entries(host.changes||{})
        assert(entries.length===event.files.length&&entries.every(([f,v])=>event.files.includes(f)&&(typeof v==='string'||Buffer.isBuffer(v))),'实际改动和声明范围不一致')
        for(const [name,content] of entries){
          const f=path.join(root,name)
          fs.mkdirSync(path.dirname(f),{recursive:true})
          assert((stat(f)?hash(fs.readFileSync(f)):undefined)===manifest[name],'写入前文件变化')
          atom(f,content)
        }
      }
      const after=freezing?s:inspect()
      if(!freezing){
        const allowed=event.action==='write'?event.files:[]
        for(const k of new Set([...Object.keys(manifest),...Object.keys(after.manifest)])){
          if(!allowed.includes(k))assert(manifest[k]===after.manifest[k],'有并发改动，请核对 '+k)
          else assert(after.manifest[k]===hash(host.changes[k]),'写入内容不一致')
        }
      }
      if(reconcile)r.event.changes=view.changes
      r.state=save(r.state,after,r.event)
      return r
    })
  }
  function rebuildIndex(DatabaseSync){
    return exclusive(()=>{
      const {state,compatible}=status()
      assert(compatible,'版本不兼容')
      const f=path.join(dir,'index.sqlite'),temp=f+'.'+randomUUID()
      const db=new DatabaseSync(temp)
      try{
        db.exec('CREATE TABLE tasks(id TEXT PRIMARY KEY,title TEXT,status TEXT,revision INTEGER)')
        const insert=db.prepare('INSERT INTO tasks VALUES(?,?,?,?)')
        for(const t of state.tasks)insert.run(t.id,t.title,t.status,state.revision)
      }finally{db.close()}
      fs.renameSync(temp,f)
      return state.tasks.length
    })
  }
  function migrate(event,host){
    return exclusive(()=>{
      const {state:s,changes,build,manifest}=status()
      assert(event.action==='migrate'&&event.revision===s.revision&&event.build===build&&confirmed(event,host)&&
        host.owner===s.owner&&host.actor===s.lead&&text(event.reason)&&!changes.length,'迁移范围、影响说明或审批不符')
      assert((s.rulesVersion===undefined||s.rulesVersion===rulesVersion)&&[0,1].includes(s.format)&&['1.0.0','1.1.0','1.2.0','1.3.0','1.4.0','1.5.0','1.6.0',version].includes(s.skill)&&(!event.pin||event.pin===version)&&!s.tasks.some(t=>t.worker||t.waiting),'未知迁移路径或外部工作未停止')
      const old=read(file),oldSummary=stat(handoff)&&read(handoff)
      const backup=path.join(dir,'backup-'+randomUUID()+'.json')
      fs.writeFileSync(backup,old,{flag:'wx'})
      try{
        const n={...s,skill:version,format:1,pin:event.pin||null,revision:s.revision+1,sessions:s.sessions||{},rules:s.rules||[],waivers:s.waivers||[],results:s.results||[]}
        stamp(n)
        if(n.pending&&!n.pending.options)n.pending.options=[]
        if(s.skill==='1.0.0'){
          n.reviews=[];n.issues=[]
          for(const t of n.tasks)t.authors=[s.lead]
          trackChanges(n,Object.keys(manifest),Object.keys(manifest).map(k=>read(path.join(root,k))),true)
        }
        assert(auditPlan(n).ok,'任务图异常')
        save(n,{build,manifest},{...event,time:new Date().toISOString()})
        assert(status().clean,'迁移复核失败')
        return backup
      }catch(error){
        atom(file,old)
        if(oldSummary!==undefined)atom(handoff,oldSummary)
        else if(stat(handoff))fs.unlinkSync(handoff)
        throw error
      }
    })
  }
  return {init,status,commit,rebuildIndex,migrate}
}
