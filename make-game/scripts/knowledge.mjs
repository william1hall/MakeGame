import {matchCreators,unpack} from './creators.mjs'
import {readFileSync} from 'node:fs'
import {projectBrief,positionStatus} from './position.mjs'
import {engineProbe} from './practice.mjs'
import {routine} from './planning.mjs'
const routes={
 mechanics:[/玩法|机制|战斗|关卡|原型|策略|定位/,'product'],
 visual:[/美术|视觉|配色|镜头|角色造型|动画|场景构图|特效|剪影/,'art'],
 interaction:[/界面|交互|菜单|按钮|布局|HUD|(?<![a-z])(?:UI|UX)(?![a-z])/i,'interface'],
 story:[/剧情|对白|文案|叙事|故事|台词|伏笔/,'story'],
 audio:[/声音|音效|音乐|音频|混音|听感/,'audio'],
 technology:[/实现|工程|代码|性能|引擎|存档|加载|架构|unity|godot|unreal|UE[45]|phaser|canvas/i,'engineering'],
 balance:[/数值|经济|平衡|收益|资源曲线/,'balance'],
 onboarding:[/新手|引导|教学|教程/,'onboarding'],
 feedback:[/试玩|手感|打击感|反馈诊断|卡关/,'feedback']
}
export function scheduler(){
 let basis
 const seen=new Set(),usage={calls:0,bytes:0,chars:0}
 return function knowledge(state,{taskId,task='',expand=[],refresh=false,creators=false,budget=1600}={}){
   const t=state.tasks.find(x=>x.id===taskId&&x.status!=='取消')
   if(taskId!==undefined&&!t)throw Error('无效任务')
   if(!Array.isArray(expand)||expand.some(k=>!Object.hasOwn(routes,k))||!Number.isInteger(budget)||budget<1||budget>12000)throw Error('无效领域或预算')
   task=[t?.title,task].join(' ')
   const brief=projectBrief(state),simple=routine(task)
   const current=JSON.stringify([state.position?.revision,positionStatus(state),state.sessions?.project?.answers])
   if(current!==basis){seen.clear();basis=current}
   const fields=Object.keys(routes).filter(k=>(routes[k][0].test(task)||expand.includes(k))&&!(k==='story'&&(brief.story==='关闭'||brief.story===false)))
   const files=new Set(fields.filter(k=>!simple||expand.includes(k)).map(k=>routes[k][1]).filter(Boolean))
   if(!fields.includes('mechanics')&&fields.some(k=>['onboarding','balance'].includes(k)))fields.push('mechanics')
   const base={},notes={},deferred=[]
   let bytes=0,left=budget
   function add(k,v,out){
     if(typeof v!=='string'||!v)return
     const key=JSON.stringify([k,v])
     if(!refresh&&seen.has(key))return
     if(v.length>left){deferred.push(k);return}
     out[k]=v;left-=v.length;seen.add(key)
   }
   for(const k of ['exclude','later',...fields,...(fields.includes('mechanics')?['experience','loop','promise']:[])])add(k,brief[k],base)
   if(fields.includes('technology')&&!simple)add('engine',engineProbe(brief.technology||task),base)
   for(const file of files){
     if(!refresh&&seen.has(file))continue
     const data=readFileSync(new URL('../references/'+file+'.md',import.meta.url),'utf8')
     bytes+=Buffer.byteLength(data)
     add(file,data,notes)
     if(notes[file])seen.add(file)
   }
   if(creators&&!simple){
     const cache=new Map()
     for(const item of matchCreators(brief,{task,limit:2})){
       const name=item.key+'.'+item.area
       if(!refresh&&seen.has(name))continue
       if(!cache.has(item.key)){
         const data=readFileSync(new URL('../references/creators/'+item.key+'.md',import.meta.url),'utf8')
         cache.set(item.key,data)
         bytes+=Buffer.byteLength(data)
       }
       const {title,method}=unpack(item,cache.get(item.key))
       add(name,title+'\n'+method,notes)
       if(notes[name])seen.add(name)
     }
   }
   const result={position:positionStatus(state),fields,base,notes,deferred,simple}
   const chars=JSON.stringify(result).length
   usage.calls++;usage.bytes+=bytes;usage.chars+=chars
   return {...result,usage:{bytes,chars,total:{...usage}}}
 }
}
