import {compareChoices} from './craft.mjs'
import {text} from './planning.mjs'
const requireData=(ok,msg)=>{if(!ok)throw Error(msg)}
const amount=n=>Number.isSafeInteger(n)&&n>=0
// Deterministic counterfactuals, integer resource units. No sampled player behaviour.
export function simulate({initial,target,rounds,scenarios,strategies}){
 requireData([initial,target,rounds].every(amount)&&target>0&&rounds>=1&&rounds<=10000,'无效资源或回合')
 for(const group of [scenarios,strategies])requireData(Array.isArray(group)&&group.length>=2&&group.length<=16&&group.every(r=>text(r.name))&&new Set(group.map(r=>r.name)).size===group.length,'需2至16个不同局面和策略')
 const results=scenarios.map(({name,income,upkeep})=>{
   requireData([income,upkeep].every(amount),'收支需非负整数')
   return {name,paths:strategies.map(({name,cost,gain,delay=0})=>{
     requireData([cost,gain,delay].every(amount),'策略参数无效')
     let cash=initial,min=cash,first=cash>=target?0:null,failed=null
     for(let i=1;i<=rounds;i++){
       cash+=income
       requireData(amount(cash),'数值越界')
       cash-=upkeep
       if(cash>=0)cash-=cost
       if(cash<0){failed=i;min=cash;break}
       if(i>delay)cash+=gain
       requireData(amount(cash),'数值越界')
       min=Math.min(min,cash)
       if(cash>=target&&first===null)first=i
     }
     return {name,cash,min,first,failed}
   })}
 })
 const rows=results.map(r=>Object.fromEntries(r.paths.map(p=>[p.name,p.failed?-1:p.cash])))
 return {results,...compareChoices(rows)}
}
const probes={
 visual:['轮廓可辨','路径可读','危险无遮挡','动作与判定同步'],
 audio:['关键提示可辨','静音替代','切场无残留','峰值无削波'],
 onboarding:['首次独立操作','反馈可见','失败可恢复','撤提示后迁移'],
 technology:['冷启动','切场重入','暂停恢复','目标设备构建']
}
export function probe(area,observations={}){
 requireData(Object.hasOwn(probes,area),'未知检查')
 const failed=[],missing=[]
 for(const k of probes[area]){
   const o=Object.hasOwn(observations,k)&&observations[k]
   if(!text(o?.proof)||typeof o.pass!=='boolean')missing.push(k)
   else if(!o.pass)failed.push(k)
 }
 return {failed,missing,ready:!missing.length&&!failed.length}
}
const trials={
 找不到目标:['焦点明暗差','首次定位耗时'],
 操作迟滞:['输入缓冲窗口','有效输入未响应率'],
 打击无力:['命中停顿时长','盲测命中辨认率'],
 总选同一路线:['备选路线代价','不同局面改选率'],
 看不懂失败:['失败原因提示时机','下次独立纠错率'],
 听不清提示:['背景压低幅度','提示辨认率']
}
export function diagnose(symptom,{before,after,higher,changes}={}){
 requireData(Object.hasOwn(trials,symptom),'先记录可观察症状')
 const [variable,metric]=trials[symptom]
 const result={variable,metric,status:'待对照'}
 if(before===undefined&&after===undefined)return result
 requireData(Array.isArray(changes)&&changes.length===1&&changes[0]===variable,'一次只改变指定变量')
 requireData([before,after].every(Number.isFinite),'需同口径观测值')
 const up=!['首次定位耗时','有效输入未响应率'].includes(metric)
 requireData(higher===undefined||higher===up,'指标方向不一致')
 const delta=after-before
 requireData(Number.isFinite(delta),'差值越界')
 return {...result,delta,status:delta===0?'持平':(delta>0)===up?'本次改善':'本次退步'}
}
export function engineProbe(engine=''){
 const rows=[
 [/unity/i,'切场两次后查持久对象和事件订阅，比较编辑器与独立构建的输入次数'],
 [/godot/i,'重入场景检查信号连接与自动加载状态，比较暂停时 UI 和物理更新次数'],
 [/unreal|UE[45]/i,'切关检查角色控制权与状态归属，对照编辑器和打包版的资源引用'],
 [/web|浏览器|canvas|phaser|html/i,'切后台再恢复，检查帧时间突增、重复动画循环、音频恢复和触控坐标']
 ]
 return rows.find(([re])=>re.test(engine))?.[1]??'先核对项目清单、引擎版本和目标设备，再复现生命周期与构建差异'
}
