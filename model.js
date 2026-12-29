/* Local calendar strings are Beijing time. Keep message IDs stable through all views. */
'use strict'
function group(rows, fn) {
  const map=new Map()
  for(const r of rows){ const key=fn(r); if(!map.has(key))map.set(key,[]);map.get(key).push(r) }
  return map
}
const day=m=>m.time.slice(0,10), stamp=m=>Date.parse(m.time.replace(' ','T')+'+08:00')
const unique=xs=>[...new Set(xs)]
const days=ms=>new Set(ms.map(day)).size
const bySize=map=>[...map].sort((a,b)=>b[1].length-a[1].length)
const splitSessions=(ms,hours=8)=>{
  const parts=[]
  for(const m of ms){
    if(!parts.length||stamp(m)-stamp(parts.at(-1).at(-1))>=hours*3600000)parts.push([])
    parts.at(-1).push(m)
  }
  return parts
}
function indexArchive(src){
  const owner=src.owner||'me'
  const people=new Map(src.people.map(p=>[p.id,p]))
  const rooms=new Map(src.rooms.map(r=>[r.id,{...r,kind:r.kind||(r.id.startsWith('g')?'group':'private'),peer:r.peer||r.id}]))
  const messages=src.messages.map(m=>({...m,sender:m.sender||m.from,group:rooms.get(m.room).kind==='group'})).sort((a,b)=>a.time.localeCompare(b.time))
  const lookup=new Map(messages.map(m=>[m.id,m]))
  for(const m of messages){
    const reply=lookup.get(m.replyTo)
    m.targets=m.group?unique([m.to,reply?.room===m.room?reply.sender:null,...(m.mentions||[])]).filter(x=>x&&x!==m.sender):
      [m.sender===owner?rooms.get(m.room).peer:owner].filter(x=>x&&x!==m.sender)
    for(const id of [owner,m.sender,...m.targets])if(!people.has(id))people.set(id,{id,name:id})
  }
  return {owner,people,rooms,messages,lookup,events:src.events||[],years:unique(messages.map(m=>m.time.slice(0,4))).reverse()}
}
function analyze(db,year='',kind='',edits={}){
  const ms=db.messages.filter(m=>m.time.startsWith(year)&&(!kind||kind===(m.group?'group':'private')))
  const ids=new Set(ms.map(m=>m.id)),bySender=group(ms,m=>m.sender),byRoom=group(ms,m=>m.room)
  const graph=new Map(),agents=new Set(bySender.keys())
  function add(a,b,m){
    if(!graph.has(a))graph.set(a,new Map())
    let adj=graph.get(a)
    if(!adj.has(b))adj.set(b,[])
    adj.get(b).push(m)
  }
  for(const m of ms)for(const t of m.targets){
    if(!m.group)agents.add(t)
    add(m.sender,t,m); add(t,m.sender,m)
  }
  agents.delete(db.owner)
  const direct=graph.get(db.owner)||new Map()
  const contacts=[...agents].map(id=>{
    const links=direct.get(id)||[],sent=bySender.get(id)||[]
    const outgoing=new Set(links.filter(m=>m.sender===db.owner).map(day))
    const priv=links.filter(m=>!m.group)
    const sessions=splitSessions(priv)
    return {id,sent,links,priv,active:days(links),mutual:days(links.filter(m=>m.sender===id&&outgoing.has(day(m)))),sessions,
      returnMsg:sessions.find((s,i)=>i>0&&stamp(s[0])-stamp(sessions[i-1].at(-1))>=90*86400000)?.[0]}
  }).sort((a,b)=>b.links.length-a.links.length||b.sent.length-a.sent.length)
  // Untagged chats are candidates only. Never infer a successful outcome.
  let catalog=db.events
  if(!catalog.length){
    catalog=[]
    for(const [rid,rows] of byRoom){
      const clusters=group(rows,m=>m.topic?'#'+m.topic:day(m))
      for(const [tag,list] of clusters){
        const first=list.find(m=>/约|改期|明天|活动|取消|计划|决定|商量|集合|下周|我来|周[一二三四五六日末]|安排|确认|发布|出发/.test(m.text))
        if(!first&&!tag.startsWith('#'))continue
        catalog.push({id:'auto:'+list[0].id,title:tag.startsWith('#')?tag.slice(1):first.text.slice(0,32),topic:db.rooms.get(rid).name,status:'待核对',desc:'按同一会话的'+(tag.startsWith('#')?'话题':'日期和计划用语')+'整理的候选片段。',ids:list.map(m=>m.id)})
      }
    }
  }
  const events=[...catalog,...(db.manual||[])].map(e=>{
    const rows=e.ids.filter(id=>ids.has(id)).map(id=>db.lookup.get(id)).sort((a,b)=>a.time.localeCompare(b.time))
    return {...e,...(Object.hasOwn(edits,e.id)?edits[e.id]:{}),rows,date:rows.at(-1)?.time.slice(0,10)}
  }).filter(e=>e.rows.length).sort((a,b)=>b.date.localeCompare(a.date))
  return {ms,ids,bySender,byRoom,graph,contacts,events,active:days(ms),talkers:bySender.size}
}
function findPath(graph,a,b,type=''){
  const back=new Map([[a,null]]),q=[a]
  for(const v of q){
    if(v===b){const path=[];for(let x=v;x!=null;x=back.get(x))path.unshift(x);return path}
    for(const [t,rows] of graph.get(v)||[]){
      if(!back.has(t)&&rows.some(m=>!type||m.group===(type==='group'))){back.set(t,v);q.push(t)}
    }
  }
  return []
}
function searchRows(ms,q,mode='all'){
  const parts=q.trim().toLowerCase().split(/\s+/),matches=(t)=>parts.every(p=>t.toLowerCase().includes(p))
  if(mode==='context'&&parts.length>1){
    const found=new Set()
    for(const rows of group(ms,m=>m.room).values()){
      for(let i=0;i<rows.length;i++){
        const r=rows[i]
        if(!parts.some(p=>r.text.toLowerCase().includes(p)))continue
        const near=rows.slice(Math.max(0,i-5),i+6).filter(m=>Math.abs(stamp(m)-stamp(r))<=48*3600000)
        if(matches(near.map(m=>m.text).join('\n')))found.add(r)
      }
    }
    return ms.filter(m=>found.has(m))
  }
  return ms.filter(m=>mode==='exact'?m.text===q:matches(m.text))
}
