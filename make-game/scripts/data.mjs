// Strict UTF-8 CSV reader. Quoted line breaks and escaped quotes are preserved.
export function csv(source){
  const input=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  let value='',row=[],quoted=false,closed=false
  const matrix=[]
  for(let i=0;i<=input.length;i++){
    const c=input[i]??'\n'
    if(quoted){
      if(c!=='"')value+=c
      else if(input[i+1]==='"'){value+='"';i++}
      else{quoted=false;closed=true}
    }else if(c===','||c==='\n'){
      row.push(value);value='';closed=false
      if(c==='\n'){if(row.length>1||row[0])matrix.push(row);row=[]}
    }else if(closed)throw Error('结束引号后出现多余字符')
    else if(c==='"'){if(value)throw Error('非法引号');quoted=true}
    else value+=c
  }
  if(quoted)throw Error('未闭合的 CSV 引号')
  const header=matrix.shift()
  if(!header||header.some(k=>!k.trim())||new Set(header).size!==header.length)throw Error('空白或重复列名')
  return matrix.map((r,i)=>{
    if(r.length!==header.length)throw Error('第 '+(i+2)+' 条记录列数不符')
    return Object.fromEntries(header.map((k,j)=>[k,r[j]]))
  })
}
const split=s=>s.split(/[\s,，、]+/).filter(Boolean)
export function validateTable(rows,{name='CSV',key,required=[],numbers={},enums={},refs={}}){
  const errors=[],keys=new Set()
  if(!rows.length||!key?.length)throw Error('缺少记录或主键')
  const fields=Array.isArray(key)?key:[key]
  for(const [i,r] of rows.entries()){
    const bad=(field,expected)=>errors.push({name,row:i+2,field,value:r[field],expected})
    const k=JSON.stringify(fields.map(f=>r[f]))
    if(keys.has(k))bad(fields.join('+'),'主键唯一')
    keys.add(k)
    for(const f of new Set([...fields,...required,...Object.keys(numbers),...Object.keys(enums),...Object.keys(refs)]))
      if(!Object.hasOwn(r,f)||!String(r[f]??'').trim())bad(f,'必填')
    for(const [f,[low,high]] of Object.entries(numbers))
      if(!Number.isFinite(Number(r[f]))||+r[f]<low||+r[f]>high)bad(f,[low,high])
    for(const [f,values] of Object.entries(enums))if(!values.includes(r[f]))bad(f,values)
    for(const [f,allowed] of Object.entries(refs)){
      const values=split(String(r[f]??''))
      if(!values.length||values.some(v=>!allowed.includes(v)))bad(f,'引用不存在')
    }
  }
  return errors
}
function paths(value){
  if(!value)return undefined
  const a=JSON.parse(value)
  if(!Array.isArray(a)||!a.every(x=>typeof x==='string'))throw Error('文件列须为 JSON 字符串数组')
  return a
}
export function backlog(rows){
  return rows.map(r=>({id:r.任务ID,title:r.标题,milestone:r.里程碑,status:r.状态,
    deps:split(r.前置任务||'').filter(k=>!['无','-'].includes(k)),systems:split(r.关联系统||''),
    requirements:split(r.关联需求||''),acceptance:split(r.验收ID||''),files:paths(r.文件),outputs:paths(r.输出路径),source:r}))
}
// Build tests from independent expected values. Never evaluate formula strings or arbitrary source.
export function generateTests(moduleName,cases){
  if(!/^\.\/[a-zA-Z0-9_/-]+\.(mjs|js)$/.test(moduleName)||!cases.length)throw Error('应引用同目录下的规则模块并提供用例')
  const ids=new Set()
  for(const c of cases){
    if(!c.id||!c.requirement||!c.rule||!Array.isArray(c.args)||!Object.hasOwn(c,'expected')||c.expected===undefined||ids.has(c.id))
      throw Error('用例缺少依据、固定输入、期望值或编号重复')
    ids.add(c.id)
  }
  return [
    "import test from 'node:test'",
    "import assert from 'node:assert/strict'",
    'import rule from '+JSON.stringify(moduleName),
    'const cases=JSON.parse('+JSON.stringify(JSON.stringify(cases))+')',
    'for(const c of cases)test(c.id+" "+c.requirement+" "+c.rule,async()=>{',
    '  assert.deepStrictEqual(await rule(...c.args),c.expected)',
    '})',''
  ].join('\n')
}

