'use strict'
const $=s=>document.querySelector(s)
const html=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const I=(k,w=18)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]||''}</svg>`
const action=(key,id='')=>`data-act="${key}" data-id="${html(id)}"`
const btn=(label,key,id='',cls='',tip='')=>`<button ${action(key,id)} class="${cls}" ${tip?`title="${html(tip)}" aria-label="${html(tip)}"`:''}>${label}</button>`
const icon=(ic,key,id,tip)=>btn(I(ic),key,id,'ib',tip)
const select=(name,pairs,value,label='选择范围')=>`<label class="select"><select id="${name}" aria-label="${label}">${pairs.map(([id,n])=>`<option value="${html(id)}" ${value===id?'selected':''}>${html(n)}</option>`).join('')}</select>${I('ChevronDown',14)}</label>`
const empty=t=>`<div class="empty">${I('CloudMoon',32)}<p>${t}</p></div>`
const num=n=>n.toLocaleString('zh-CN')
const dotdate=t=>t?.slice(0,10).replaceAll('-','.')||'—'
const range=ms=>ms.length?dotdate(ms[0].time)+'  —  '+dotdate(ms.at(-1).time):'暂无记录'
const palette=['#ff966f','#8d9aff','#5bd1c8','#e897bc','#f4c36f','#82baff','#c89bff']
const nav=[['home','总览','Home'],['chat','聊天记录','MessagesSquare'],['people','人物档案','Users'],['map','关系图谱','Network'],['events','事件簿','FolderClock'],['report','时光报告','ChartNoAxesCombined']]
let data,db,A,me,demo,year='',kind='',page='home',period='7',q='',sender='',room='',date='',match='all',sort='desc',peopleFilter='',eventFilter='',edgeType='',center='',target='',focusMsg='',count=60,personal,localData,storage,pending,tipTimer,searchTimer
const main=$('#main'),drawer=$('#drawer'),modal=$('#modal')
const nameOf=id=>personal.aliases[id]||db.people.get(id)?.name||id
const who=id=>html(nameOf(id))
const roomName=id=>db.rooms.get(id)?.name||id
function avatar(id,size=38){
 const style=`style="width:${size}px;height:${size}px;--av:${palette[Math.abs([...id].reduce((n,ch)=>n+ch.codePointAt(0),0))%7]}"`
 return demo?`<img class="avatar" ${style} src="${avatarURL(id)}" alt="">`:`<span class="avatar initials" ${style}>${html(Array.from(nameOf(id))[0])}</span>`
}
function toast(s){clearTimeout(tipTimer);$('#toast').textContent=s;$('#toast').className='visible';tipTimer=setTimeout(()=>$('#toast').className='',2800)}
function store(key,val){
 return new Promise((resolve,reject)=>{
  if(!storage)return reject(new Error('浏览器存储不可用'))
  const tx=storage.transaction('shelf',val===undefined?'readonly':'readwrite'),s=tx.objectStore('shelf')
  const r=val===undefined?s.get(key):val===null?s.delete(key):s.put(val,key)
  tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
 })
}
function save(){store('notes-'+(demo?'demo':data.batch),personal).catch(()=>toast('未能保存到浏览器，本次会话中有效'))}
async function load(src){
 data=src;demo=data===DEMO;db=indexArchive(src);me=db.owner
 personal=await store('notes-'+(demo?'demo':data.batch)).catch(()=>null)||{stars:[],notes:{},aliases:{},edits:{}}
 for(const k of ['notes','aliases','edits'])personal[k]=Object.assign(Object.create(null),personal[k])
 year=kind=peopleFilter=eventFilter=edgeType=target='';center=me;resetChat();page='home';closeLayers()
 try{localStorage.setItem('archiveMode',demo?'demo':'local')}catch{}
 compute();render();scrollTo(0,0)
}
function compute(){personal.stories??=[];db.manual=personal.stories;A=analyze(db,year,kind,personal.edits)}
function resetChat(){q=sender=room=date=focusMsg='';count=60;sort='desc';match='all'}
function closeLayers(){if(modal.open)modal.close();if(drawer.open)drawer.close()}
function go(dest){
 closeLayers();if(dest==='chat')resetChat()
 if(dest==='people')peopleFilter=''
 if(dest==='events')eventFilter=''
 page=dest;render();scrollTo(0,0)
}
function header(){
 $('#top').innerHTML=`<div class="wrap bar">
 ${btn(`<img src="${avatarURL('logo')}" alt="">洄游档案`,'go','home','brand')}
 <nav>${nav.map(([id,n,ic])=>btn(n,'go',id,page===id?'active':'')).join('')}</nav>
 <div class="tools">${btn(I('Search',17)+'<span>搜索档案</span><kbd>Ctrl K</kbd>','search','','searchBtn','搜索档案 Ctrl+K')}
 ${sourceLink()}${icon('Bookmark','stars','','我的收藏')}
 ${btn(avatar(me,32)+`<span>${demo?'示例库':'本地库'}</span>`+I('ChevronDown',14),'go','data','account','数据管理和切换档案')}</div></div>`
 $('footer').innerHTML=`<div class="wrap row"><span>${I('Waves',16)} 洄游档案　·　${demo?'虚构示例数据':'本地导入数据'}</span><div class="row">${btn(gitMark()+' GitHub 源码','source','','link')}${btn(I('Database',15)+' 数据管理与备份体检','go','data','link')}</div></div>`
}
function controls(){
 return `<div class="row controls">${select('year',[['','全部年份'],...db.years.map(y=>[y,y+' 年'])],year,'按年份筛选')}${select('kind',[['','全部会话'],['private','仅私聊'],['group','仅群聊']],kind,'按会话类型筛选')}</div>`
}
function heading(title,desc,extra=controls()){
 return `<div class="heading row"><div><h1>${title}</h1><p>${desc}</p></div>${extra}</div>`
}
function panelTitle(ic,title,side=''){
 return `<div class="row panelTitle"><h2>${I(ic,21)}${title}</h2>${side}</div>`
}
function more(page,title='查看全部'){return btn(title+I('ChevronRight',15),'go',page,'link')}
function metrics(){
 const items=[['消息总数',A.ms.length,'条','chat'],['发言人数',A.talkers,'人','talkers'],['活跃天数',A.active,'天','calendar'],['归档事件',A.events.length,'件','events']]
 return `<div class="metrics">${items.map(([t,n,u,k],i)=>btn(`<img alt="" src="${objects[i]}"><div><div class="metricName">${t}</div><strong>${num(n)}</strong> <small>${u}</small></div>${I('ChevronRight',17)}`,'metric',k,'panel metric')).join('')}</div>`
}
function home(){
 return `<section class="hero">
 <div class="sky"><canvas id="harbor"></canvas></div>
 <div class="welcome"><div class="overline"><i></i> ${demo?'虚构示例库':'本地档案库'}<span></span>${range(A.ms)}</div>
 <h1>欢迎回来，${who(me)}</h1>
 <div class="row">${btn(I('Shuffle',17)+'随机漫游','random','','primary')}${btn(I('Database',16)+'数据管理','go','data','glass')}</div></div>
 ${btn(I('CalendarDays',15)+(year||'全部年份')+' · '+(kind==='group'?'群聊':kind?'私聊':'全部会话')+I('ChevronDown',14),'scope','','scope')}</section>
 ${metrics()}
 <div class="grid2"><section class="panel plot">
 ${panelTitle('Waves','消息潮汐',select('period',[['7','近 7 天'],['14','近 14 天'],['30','近 30 天'],['month','按月'],['hour','按时段']],period,'趋势时间范围'))}
 <div id="chart">${chart()}</div></section>
 <section class="panel"><div>${panelTitle('Users','互动排行',more('people'))}</div>${ranking()}</section></div>
 <section class="panel shelf">${panelTitle('FolderClock','近期事件',more('events','打开事件簿'))}${eventCards(A.events.slice(0,3))}</section>
 <div class="grid2">${rhythm()}${topics()}</div>`
}
function ranking(){
 const rows=A.contacts.filter(c=>c.links.length).slice(0,5)
 return `<div class="ranks">${rows.map(({id,links},i)=>btn(`<span class="ranknum">0${i+1}</span>${avatar(id,36)}<strong>${who(id)}</strong><div class="track"><i style="width:${links.length/rows[0].links.length*100}%;background:${palette[i]}"></i></div><span>${num(links.length)} <small>条</small></span>`,'person',id,'rank')).join('')||empty('没有可确认的直接互动')}</div>`
}
function chart(){
 if(!A.ms.length)return empty('此范围暂无消息')
 const end=day(A.ms.at(-1)),hours=period==='hour',monthly=period==='month'
 let keys=[]
 if(hours)keys=Array.from({length:24},(_,i)=>String(i).padStart(2,'0'))
 else if(monthly){
  const d=new Date(day(A.ms[0]).slice(0,7)+'-01T00:00Z')
  while(d.toISOString().slice(0,7)<=end.slice(0,7)){keys.push(d.toISOString().slice(0,7));d.setUTCMonth(d.getUTCMonth()+1)}
  keys=keys.slice(-120)
 }else for(let i=+period-1;i>=0;i--)keys.push(new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10))
 const grouped=group(A.ms,m=>hours?m.time.slice(11,13):m.time.slice(0,monthly?7:10))
 const arr=keys.map(k=>{let rows=grouped.get(k)||[],g=rows.filter(m=>m.group).length;return [g,rows.length-g]})
 const step=Math.max(1,Math.ceil(Math.max(...arr.flat())/4)),max=step*4
 const x=i=>keys.length===1?50:i/(keys.length-1)*100,y=v=>100-v/max*100
 const lines=[0,1].filter(j=>kind===''||kind===(j?'private':'group')).map(j=>{
  const color=j?'#9395ff':'#ff966f'
  let path='M0 '+y(arr[0][j])+(keys.length===1?' H100':'')
  for(let i=1;i<keys.length;i++){
   let mid=(x(i-1)+x(i))*.5
   path+=` C ${mid} ${y(arr[i-1][j])} ${mid} ${y(arr[i][j])} ${x(i)} ${y(arr[i][j])}`
  }
  return `<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="fill${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity=".34"/><stop offset="100%" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs><path d="${path} L100 100 H0Z" fill="url(#fill${j})"/><path d="${path}" fill="none" vector-effect="non-scaling-stroke" stroke="${color}" stroke-width="2.5"/></svg>`+
  arr.map((a,i)=>`<i class="point" style="border-color:${color};left:${x(i)}%;top:${y(a[j])}%"></i>`).join('')
 }).join('')
 return `<div class="legend">${kind!=='private'?'<span class="coral">群聊</span>':''}${kind!=='group'?'<span class="purple">私聊</span>':''}<small>${hours?'北京时间':monthly?'最近 '+keys.length+' 个月':'截至 '+dotdate(end)}</small></div>
 <div class="graph" title="仅统计已收录的消息，零条也可能是缺档">${[0,1,2,3,4].map(i=>`<div class="guide" style="top:${i*25}%"><span>${(4-i)*step}</span></div>`).join('')}${lines}
 ${keys.map((k,i)=>{
 let lab=hours?k+':00':monthly?k.slice(2).replace('-','/'):k.slice(5).replace('-','/')
 let tip=`${hours?k+' 时':k}　群聊 ${arr[i][0]} · 私聊 ${arr[i][1]}`
 return `<button class="axis" ${action('bucket',k)} style="left:${x(i)}%;width:${Math.min(9,100/keys.length)}%" aria-label="${tip}"><b>${tip}</b>${i%Math.ceil(keys.length/7)===0?`<span>${lab}</span>`:''}</button>`
 }).join('')}</div>`
}

function rhythm(){
 const cell=m=>((new Date(day(m)).getUTCDay()+6)%7)*24+Number(m.time.slice(11,13))
 const map=group(A.ms,cell),max=Math.max(1,...[...map.values()].map(v=>v.length))
 return `<section class="panel">${panelTitle('Clock3','一周聊天节律',`<small>每格 1 小时 · 东八区</small>`)}<div class="heat">${['一','二','三','四','五','六','日'].map((w,i)=>`<small>周${w}</small>`+Array.from({length:24},(_,j)=>{
  const n=map.get(i*24+j)?.length||0,t=`周${w} ${j} 时 · ${n} 条`
  return `<button ${action('cell',i*24+j)} aria-label="${t}" title="${t}" style="background:${n?'rgba(255,147,109,'+(.25+.75*Math.sqrt(n/max))+')':'#242b44'}"></button>`
 }).join('')).join('')}<span></span>${Array.from({length:24},(_,i)=>`<small>${i%4?'':i}</small>`).join('')}</div></section>`
}
function topics(){
 const has=A.ms.some(m=>m.topic)
 return `<section class="panel">${panelTitle('Hash',has?'常聊话题':'活跃会话')}<div class="topics">${bySize(group(A.ms.filter(m=>!has||m.topic),m=>has?m.topic:m.room)).slice(0,6).map(([k,ms],i)=>btn(`<i style="background:${palette[i]}"></i><strong>${html(has?k:roomName(k))}</strong><span>${ms.length} 条</span>${I('ChevronRight',15)}`,has?'topic':'room',k,'row')).join('')||empty('暂无话题')}</div></section>`
}
function eventCards(arr){
 return `<div class="cards events">${arr.map((e,i)=>{
 const ids=unique(e.rows.map(m=>m.sender))
 return btn(`<div class="row"><small>${dotdate(e.date)}</small><span class="tag ${e.status==='已完成'?'green':''}">${html(e.status)}</span></div><h3>${e.manual?'我的事件 · ':''}${html(e.title)}</h3><p>${html(e.desc)}</p><div class="row"><div class="faces">${ids.slice(0,5).map(id=>avatar(id,28)).join('')}</div><small>${e.rows.length} 条原文 ${I('ArrowUpRight',15)}</small></div>`,'event',e.id,'panel eventCard')
 }).join('')||empty('当前范围内没有事件记录')}</div>`
}
function eventsPage(){
 const arr=A.events.filter(e=>!eventFilter||e.status===eventFilter)
 return heading('事件簿',demo?'从一条提议到后续反馈，沿着时间线重读这些故事。':'同一会话按话题或日期与计划用语整理，候选事件需要人工核对。')+
 `<div class="row sub">${select('eventFilter',[['','全部状态'],...unique(A.events.map(e=>e.status)).map(s=>[s,s])],eventFilter,'按事件状态筛选')}<small>共 ${arr.length} 件</small></div>`+eventCards(arr.slice(0,count))+loadMore(arr.length)
}
function openLayer(d,title,content,narrow=false){
 d.className=narrow?'narrow':''
 d.innerHTML=`<div class="row layerTop"><h2>${html(title)}</h2>${icon('X','close','','关闭')}</div><div class="inside">${content}</div>`
 if(!d.open)d.showModal()
 d.scrollTop=0
}
function eventDetail(id){
 const e=A.events.find(e=>e.id===id)
 if(!e)return
 openLayer(drawer,e.title,`<div class="row"><small>${range(e.rows)}</small>${select('status',[...unique([e.status,'已完成','进行中','待确认','已取消','待核对'])].map(k=>[k,k]),e.status,'更新事件状态')}</div><p class="desc">${html(e.desc)}</p>
 ${e.ids.length!==e.rows.length?'<p>摘要来自整个事件，以下仅列当前范围内的依据。</p>':''}
 <label class="lab">我的补记<textarea id="note" placeholder="写下后续进展或需要更正的地方…">${html(e.note)}</textarea></label>${btn(I('Check',16)+'保存状态与补记','saveEvent',id,'primary')}
 ${e.manual?btn('移除此事件','dropStory',id,'link del'):''}<h3 class="space">事件经过 · ${e.rows.length} 条原文</h3>${list(e.rows.slice(0,200))}${e.rows.length>200?btn('查看完整记录','allEvent',id,'link'):''}`)
}
function nameMatch(id,word){
 const p=db.people.get(id)
 return [id,p?.name,p?.alias,...(p?.names||[]),nameOf(id)].some(n=>n?.toLowerCase().includes(word.toLowerCase()))
}
function contactCards(word=''){
 const rows=A.contacts.filter(c=>(!peopleFilter||(peopleFilter==='direct'?c.links.length:!c.links.length))&&nameMatch(c.id,word))
 return `<div class="cards">${rows.slice(0,count).map(c=>btn(`<div class="profile">${avatar(c.id,50)}<div><h3>${who(c.id)}</h3><small>${html(demo?db.people.get(c.id)?.alias:c.id)}</small></div>${I('ChevronRight',16)}</div>
 <div class="profileStats"><span>私聊 <b>${c.priv.length}</b></span><span>群内定向 <b>${c.links.length-c.priv.length}</b></span><span>互动 <b>${c.active} 天</b></span></div>
 <small>${c.links.length?range(c.links):'仅在群内见过发言'}</small>`,'person',c.id,'panel personCard')).join('')||empty('没有符合条件的人物')}</div>`+loadMore(rows.length)
}
function peoplePage(){
 const n=A.contacts.filter(c=>c.links.length).length
 return heading('人物档案','私聊、群回复和明确 @ 计入互动。同群发言单独列出。')+
 `<div class="row sub"><label class="input">${I('Search',17)}<input id="findName" placeholder="搜索人物、曾用名或账号"></label>${select('peopleFilter',[['','全部人物 '+A.contacts.length],['direct','直接互动 '+n],['seen','仅群内见过 '+(A.contacts.length-n)]],peopleFilter,'人物分类')}</div><div id="contacts">${contactCards()}</div>`
}
function person(id){
 const c=A.contacts.find(c=>c.id===id)
 if(!c){showRows('发言记录',A.bySender.get(id)||[]);return}
 const p=db.people.get(id),first=c.links[0],groupFirst=c.links.find(m=>m.group),privFirst=c.priv[0]
 const both=groupFirst&&privFirst&&groupFirst.time<privFirst.time
 const times=c.sessions.flatMap(s=>s.slice(1).flatMap((m,i)=>s[i].sender===me&&m.sender!==me?[(stamp(m)-stamp(s[i]))/60000]:[])).sort((a,b)=>a-b)
 const median=times.length?((times[Math.floor(times.length/2)]+times[Math.ceil(times.length/2)-1])/2).toFixed(1):''
 const ms=c.links.length?c.links:c.sent
 openLayer(drawer,'人物档案',`<div class="profile">${avatar(id,60)}<div><h2>${who(id)}</h2><small>${html(unique([id,p.name,...(p.names||[]),p.alias].filter(Boolean)).join(' · '))}</small></div>${icon('Pencil','alias',id,'设置本地备注名')}</div>
 <p class="desc">${html(p.bio||'')} ${c.links.length?'可见互动  '+range(ms):'仅在群内见过发言，没有找到可确认的直接互动。'}</p>
 <div class="mini">${[['私聊',c.priv.length],['群内定向',c.links.length-c.priv.length],['互动日',c.active],['双向日',c.mutual]].map(([t,v],i)=>btn(`<strong>${v}</strong><small>${t}</small>`,'personRows',id,'',t)).join('')}</div>
 <h3 class="space">往来足迹</h3>
 ${first?btn('最早可见互动　'+dotdate(first.time)+I('ChevronRight',15),'context',first.id,'line'):''}
 ${both?btn('从群聊到私聊　'+Math.round((Date.parse(day(privFirst))-Date.parse(day(groupFirst)))/86400000)+' 天'+I('ChevronRight',15),'context',privFirst.id,'line'):''}
 ${c.returnMsg?btn('间隔 90 天以上的再次联系'+I('ChevronRight',15),'context',c.returnMsg.id,'line'):''}
 ${c.priv.length?`<p class="desc">按 8 小时间隔共 ${c.sessions.length} 段私聊。${times.length>=5?'从我一轮发言的最后一句到对方接话，中位间隔 '+median+' 分钟（'+times.length+' 轮）。':'接话轮次不足 5 次，暂不统计中位数。'}</p>`:''}
 <div class="pills">${[...group(ms,m=>m.time.slice(0,7))].map(([k,v])=>btn(k+' · '+v.length,'personMonth',id,'chip',k)).join('')}</div>
 <div class="row space"><h3>${first?'最近互动':'群内发言'}</h3>${btn('全部记录'+I('ChevronRight',14),'personRows',id,'link')}</div>${list(ms.slice(-6).reverse())}`)
}
function network(){
 const allowed=ms=>ms.filter(m=>!edgeType||m.group===(edgeType==='group'))
 const adj=bySize(new Map([...(A.graph.get(center)||[])].map(([k,ms])=>[k,allowed(ms)]).filter(x=>x[1].length)))
 const options=unique([me,...A.contacts.map(c=>c.id),...A.graph.keys()]).map(id=>[id,nameOf(id)+' · '+id])
 const path=target?findPath(A.graph,center,target,edgeType):[]
 const nodes=adj.slice(0,12)
 function node(id,x,y,mid=false){
  return `<button class="node ${mid?'mid':''}" style="left:${x}%;top:${y}%" ${action(mid?'person':'center',id)}>${avatar(id,mid?62:44)}<span>${who(id)}</span></button>`
 }
 return heading('关系图谱','点击头像切换中心，点击连线数字查看互动依据。')+
 `<div class="row sub paths">${select('center',options,center,'关系中心')}${I('ArrowRight')}${select('target',[['','查找到某人的路径'],...options.filter(([id])=>id!==center)],target,'路径终点')}${select('edgeType',[['','全部互动'],['private','仅私聊'],['group','仅群内定向']],edgeType,'关系依据')}</div>
 ${target?`<div class="pathline panel">${path.length?path.map((p,i)=>(i?btn('↔','hop',i,'chip','查看这一跳的证据'):'')+who(p)).join(''):'没有找到符合条件的路径'}</div>`:''}
 <div class="grid2 network"><section class="panel"><div class="net">${node(center,50,50,true)}
 ${nodes.map(([id,rows],i)=>{
 const a=i*2*Math.PI/nodes.length-Math.PI/2,x=42*Math.cos(a),y=40*Math.sin(a)
 return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="50" y1="50" x2="${50+x}" y2="${50+y}" stroke="${rows.some(m=>!m.group)?'#ff986c':'#9594f9'}" stroke-dasharray="${rows.some(m=>!m.group)?'none':'5 5'}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><button class="edge" style="left:${50+x*.54}%;top:${50+y*.54}%" ${action('edge',id)}>${rows.length}</button>${node(id,50+x,50+y)}`
 }).join('')}</div><div class="legend"><span class="coral">含私聊</span><span class="purple">仅群内定向</span><small>显示互动最多的 12 人</small></div></section>
 <section class="panel">${panelTitle('Network','直接互动',btn('回到我','center',me,'link'))}<div class="netlist">${adj.map(([id,rows])=>btn(avatar(id,32)+`<strong>${who(id)}</strong><small>${rows.length} 条</small>`+I('ChevronRight',14),'edge',id,'line')).join('')||empty('无可见互动')}</div><small>路径按无向连接计算。原文标明实际发言方向，同一消息对同一目标只计一次。</small></section></div>`
}

function mark(text,query){
 if(!query.trim())return html(text)
 const parts=query.trim().split(/\s+/).map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
 const re=new RegExp('('+parts.join('|')+')','ig')
 return text.split(re).map((s,i)=>i%2?'<mark>'+html(s)+'</mark>':html(s)).join('')
}
function utter(m){
 const n=m.senderName||nameOf(m.sender)
 return html(n)+(m.group&&m.targets.length?' → '+m.targets.map(who).join('、'):'')
}
function list(ms,word=''){
 return ms.map(m=>btn(avatar(m.sender,34)+`<div><div class="row"><strong>${utter(m)}</strong><small>${m.time.slice(0,16)}</small></div><p>${mark(m.text.slice(0,400),word)}${m.text.length>400?'…':''}</p><small>${html(roomName(m.room))}${personal.stars.includes(m.id)?'　★ 已收藏':''}</small></div>`,'context',m.id,'msg')).join('')
}
function loadMore(total){return total>count?btn('加载更多 · 剩余 '+num(total-count)+' 条','more','','soft more'):''}
function chat(){
 return heading('聊天记录','按原话、日期和发言人查找，点开消息可阅读上下文。')+
 `<section class="panel"><label class="input query">${I('Search')}<input id="query" maxlength="120" placeholder="搜索原话、名字、会话…  多个词用空格隔开" value="${html(q)}">${icon('X','clear','','清空搜索')}</label>
 <div class="row filters">${select('match',[['all','单条包含全部词'],['exact','整句精确匹配'],['context','相邻消息找线索']],match,'匹配方式')}
 ${select('room',[['','全部会话名称'],...[...A.byRoom.keys()].map(k=>[k,roomName(k)])],room,'按会话名称筛选')}
 ${select('sender',[['','全部发言人'],...[...A.bySender.keys()].map(k=>[k,nameOf(k)+' · '+k])],sender,'按发言人筛选')}
 <input id="date" aria-label="日期" type="date" value="${date}">${select('sort',[['desc','最新在前'],['asc','最早在前']],sort,'排序方式')}${btn('重置','go','chat','link')}</div>
 <div id="results">${results()}</div></section>`
}
function results(){
 const all=A.ms.filter(m=>(!room||m.room===room)&&(!sender||sender===m.sender)&&(!date||date===day(m)))
 const rows=searchRows(all,q,match)
 const people=q.trim()?A.contacts.filter(c=>nameMatch(c.id,q.trim())).slice(0,8):[]
 const rooms=q.trim()?[...A.byRoom.keys()].filter(r=>roomName(r).includes(q.trim())).slice(0,8):[]
 return `<div class="pills">${people.map(c=>btn(avatar(c.id,25)+who(c.id),'person',c.id,'chip')).join('')}${rooms.map(k=>btn(I('MessagesSquare',16)+html(roomName(k)),'room',k,'chip')).join('')}</div>
 <div class="sub row"><small>${match==='context'?'同一会话前后各 5 条、48 小时内 · 线索':'匹配消息'} ${num(rows.length)} 条</small>${q.includes(' ')&&match!=='context'?btn('扩大到相邻消息','expandSearch','','link'):''}</div>
 ${list((sort==='asc'?rows:rows.reverse()).slice(0,count),q)||empty('此范围没有匹配，试试其他日期或关键词')}${loadMore(rows.length)}`
}
let shown=[],shownTitle='',limit=60,around=5
function showRows(title,rows,more=false){
 if(!more){shown=rows;shownTitle=title;limit=60}
 const d=drawer.open?'modal':'drawer'
 const panel=more?(modal.open?modal:drawer):$('#'+d)
 openLayer(panel,title,`<p class="desc">${num(rows.length)} 条消息 · 点击阅读上下文</p>${list(rows.slice(0,limit))||empty('这段时间没有可见消息')}${rows.length>limit?btn('继续加载','longer','','soft more'):''}`)
}
function context(id,expand=false){
 const m=db.lookup.get(id)
 if(!m||!A.ids.has(id))return
 const rows=A.byRoom.get(m.room),i=rows.indexOf(m)
 if(!expand)around=5
 focusMsg=id
 const d=modal.open?modal:drawer.open&&!drawer.querySelector('.thread')?modal:drawer
 const star=personal.stars.includes(id)
 openLayer(d,roomName(m.room),`<div class="row readerTop"><small>${m.group?'群聊':'私聊'} · 第 ${i+1} / ${rows.length} 条</small>${btn(I('Bookmark',16)+(star?'取消收藏':'收藏原话'),'star',id,'soft')}</div>
 <div class="thread">${i>around?btn('加载更早消息','widen',id,'link more'):''}
 ${rows.slice(Math.max(0,i-around),i+around+1).map(r=>`<div class="bubble ${r.id===id?'focused':''} ${r.sender===me?'mine':''}">
 ${avatar(r.sender,31)}<div><small>${utter(r)}　${r.time.slice(0,16)}</small>
 ${btn(html(r.text),'context',r.id,'speech','选中这条原话')}
 ${personal.notes[r.id]?`<p class="annotation">补记 · ${html(personal.notes[r.id])}</p>`:''}</div></div>`).join('')}
 ${i+around+1<rows.length?btn('加载后续消息','widen',id,'link more'):''}</div>
 <div class="noteRow"><input id="msgNote" value="${html(personal.notes[id])}" placeholder="给选中的原话写补记…">${btn('保存','saveNote',id,'primary')}</div>
 <div class="pills">${A.events.filter(e=>e.rows.includes(m)).map(e=>btn(I('FolderClock',15)+html(e.title),'event',e.id,'chip')).join('')}</div>`)
 const focus=d.querySelector('.focused')
 d.scrollTop=Math.max(0,focus.offsetTop-d.clientHeight*.37)
}
function stars(){
 const rows=A.ms.filter(m=>personal.stars.includes(m.id)||personal.notes[m.id]).reverse()
 openLayer(drawer,'收藏与补记',`<div class="row" id="starList"><small>当前范围 · ${rows.length} 条</small>${rows.some(m=>personal.stars.includes(m.id))?btn('整理成事件','story','','soft'):''}</div>${rows.slice(0,300).map(m=>list([m])+(personal.notes[m.id]?`<p class="annotation">${html(personal.notes[m.id])}</p>`:'')).join('')||empty('阅读原话时点击「收藏原话」或写下补记，即可在这里回看。')}`)
}
function findings(){
 const ms=A.ms,pr=ms.filter(m=>!m.group),mine=A.bySender.get(me)||[],peak=bySize(group(ms,day))[0]
 const hour=bySize(group(ms,m=>m.time.slice(11,13)))[0]
 const c=A.contacts[0]
 return [
 [`在 ${A.active} 个有记录的日子里，你发出了 ${mine.length} 条消息，占全部消息的 ${(100*mine.length/ms.length).toFixed(1)}%。`,mine],
 [`私聊留下了 ${pr.length} 条消息，群聊则有 ${ms.length-pr.length} 条。点击查看私聊。`,pr],
 [`最热闹的一天是 ${peak[0]}，共 ${peak[1].length} 条消息。`,peak[1]],
 [`记录最密集的时段是 ${hour[0]}:00 至 ${hour[0]}:59，共 ${hour[1].length} 条。`,hour[1]],
 ...(c?.links.length?[[`与你直接互动最多的是 ${nameOf(c.id)}，有 ${c.links.length} 条互动，分布在 ${c.active} 天，其中 ${c.mutual} 天双方都说过话。`,c.links]]:[]),
 [`有 ${ms.filter(m=>m.sender===me&&/[？?]/.test(m.text)).length} 条你发出的消息里带着问号。`,mine.filter(m=>/[？?]/.test(m.text))]
 ].filter(x=>x[1].length)
}
function report(){
 return heading((year?year+' 年':'全部年份')+' · 时光报告',range(A.ms)+'　'+(demo?'虚构示例数据':'本地导入数据'))+metrics()+(!A.ms.length?empty('当前范围没有记录'):
 `<div class="grid2"><section class="panel">${panelTitle('BookOpen','这段时间的往来',btn(I('Download',16)+'导出报告','export','','soft'))}${findings().map(([text],i)=>btn(`<b>0${i+1}</b><span>${html(text)}</span>${I('ChevronRight',16)}`,'finding',i,'finding')).join('')}<p class="desc">仅统计当前范围的记录。并列峰值取最早一项，未收录的日期不代表没有联系。</p></section><section class="panel">${panelTitle('Users','互动排行',more('people'))}${ranking()}</section></div>
 ${moreAnalysis()}<div class="grid2">${rhythm()}${topics()}</div><section class="panel shelf">${panelTitle('FolderClock','事件回顾',more('events'))}${eventCards(A.events.slice(0,3))}</section>`)
}
function download(file,content){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function exportReport(){
 download('洄游档案-'+(year||'全部年份')+'.md',['# 时光报告',range(A.ms)+' · '+(demo?'虚构示例':'本地导入')+' · '+(kind==='group'?'群聊':kind?'私聊':'全部会话'),A.ms.length+' 条消息 / '+A.talkers+' 位发言人 / '+A.active+' 个活跃日 / '+A.events.length+' 件事件',...findings().map(([s])=>s),'## 我的常用词',language.map(([k,v])=>k+'（'+v.length+' 条）').join('、')||'没有重复词语','约定线索 '+promiseRows.length+' 条，按字面匹配，需自行核实。','## 事件回顾',...A.events.map(e=>[e.date,e.title,e.status,e.rows.length+' 条依据',e.note?'个人补记：'+e.note:''].join('　')),'以已收录的东八区记录为准，私聊和有明确目标的群消息计入直接互动。'].join('\n\n'))
}

function dataPage(){
 const b=inspected||window.BACKUP,gb=n=>(n/1e9).toFixed(2)+' GB',total=b?.db.reduce((s,d)=>s+d.bytes,0)
 return heading('数据管理','示例库与本地导入库独立保存。当前正在查看'+(demo?'虚构示例库。':'本地导入库。'),'')+
 `<div class="grid2 import">
 <section class="panel">${panelTitle('Upload','导入聊天记录')}
 <p class="desc">选择可读的 QQ 聊天文本或结构化消息。先核对时间、本人身份与内容，再切换到本地库。</p>
 <label class="lab">本人账号或原昵称<input id="owner" placeholder="昵称后有账号时填账号，示例文件填 me"></label>
 <label id="drop">${I('FileText',32)}<strong>选择文件或拖放到这里</strong><small>TXT / JSON / JSONL · 16 MiB 以内 · 最多 5 万条</small><input type="file" id="file" accept=".txt,.json,.jsonl,.ndjson,.bak"></label>
 <div class="row sub"><a href="sample.jsonl" download>${I('Download',15)} 14 条验收样本</a>${btn('格式说明','format','','link')}</div>
 <details class="paste"><summary>${I('Copy',16)} 直接粘贴 QQ 对话</summary>
<p class="desc">每条保留昵称和时间，正文换行。只有时分时请填写当天日期，每次粘贴一天。</p>
<textarea id="pasted" placeholder="小林 2024/05/03 18:00:00&#10;周六去海边吗？&#10;我 2024/05/03 18:04:00&#10;我来带伞。"></textarea>
<div class="row"><input id="pasteDay" type="date" aria-label="缺日期时使用的聊天日期">${btn('预览对话','paste','','soft')}</div></details><div id="feedback"></div></section>
 <section class="panel">${panelTitle('LibraryBig','我的档案库')}
 <div class="line">${avatarLogo()}<div><strong>虚构示例库</strong><small>${DEMO.messages.length} 条 · 2024—2026</small></div>${demo?'<span class="tag green">当前</span>':btn('切换','demo','','soft')}</div>
 <div class="line">${I('Database',26)}<div><strong>本地导入库</strong><small>${localData?num(localData.messages.length)+' 条 · '+range(localData.messages):'尚未导入可读消息'}</small></div>${localData?demo?btn('切换','local','','soft'):'<span class="tag green">当前</span>':''}</div>
 ${localData?`<p class="desc">重复跳过 ${localData.duplicates} 条 · 跳过非消息行 ${localData.skipped} 行<br>本人账号　${html(localData.owner)}</p><div class="row">${btn('导出消息 JSON','raw','','soft')}${btn('移除本地库','remove','','link')}</div>`:''}
 <p class="desc">消息与补记保存在当前浏览器的 IndexedDB。请使用同一浏览器和打开方式。导入库一次保存一批，导出消息不含收藏与补记。</p></section></div>
 <section class="panel shelf"><div class="row panelTitle"><h2>${I('FileArchive',21)}原始 BAK 体检</h2><label class="soft filebtn">${I('ScanSearch',16)} 检查另一份 BAK<input id="bakFile" type="file" accept=".bak"></label></div>
 <div id="probe"></div>${!b?'<p class="desc">请选择 QQ 备份，检查 ZIP 目录和数据库文件头。此功能不读取消息正文。</p>':`<h3>${inspected?'本次选择':'项目原件'}　·　${gb(b.bytes)}　·　${b.format}　·　${b.entries} 个条目</h3><p class="desc">原件修改时间 ${b.modified}　·　只读检查目录与数据库文件头，尚未导入聊天正文。</p>
 <div class="split"><i style="width:${100*total/b.bytes}%"></i></div>
 <div class="legend"><span class="coral">数据库 ${b.db.length} 个 · ${gb(total)}</span><span class="purple">文件 ${b.entries-b.db.length} 个 · ${gb(b.bytes-total)}</span></div>
 <p class="desc">${b.db.filter(d=>d.standard).length} / ${b.db.length} 个数据库文件头符合标准 SQLite 格式。${inspected?'此检查仅识别目录和文件头。':'文件条目数与聊天消息数无直接对应关系。'}无法据此还原人物、消息或日期。请从能正常查看记录的 QQ 客户端另存或复制可读文本，再从上方导入。</p>
 <details><summary>展开目录统计</summary>${[...b.db.map((v,i)=>['db / '+(i+1),1,v.bytes]),...b.files.map(v=>['files / '+v.folder,v.count,v.bytes])].map(([k,n,s])=>`<div class="line"><b>${html(k)}</b><span>${n} 个条目</span><small>${num(s)} 字节</small></div>`).join('')}</details>`}</section>`
}
function avatarLogo(){return `<img src="${avatarURL('logo')}" width="36" style="image-rendering:pixelated" alt="">`}
let inspected=null
async function inspectFile(file){
 const box=$('#probe')
 if(!file||!box)return
 box.textContent='正在读取 ZIP 目录与数据库文件头…'
 try{inspected=await inspectBak(file);if(page==='data'){render();$('#probe').scrollIntoView({block:'center'});toast('已更新 BAK 体检结果')}}
 catch(e){box.textContent=e.message}
}
function paste(){
 const raw=$('#pasted').value.trim(),date=$('#pasteDay').value
 const text=raw.split(/\r?\n/).map(line=>{
   const match=/^(.{1,100}?)\s+(?:(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})\s+)?(\d{1,2}[:：]\d{2}(?:[:：]\d{2})?)\s*$/.exec(line)
   if(!match||!match[2]&&!date)return line
   return (match[2]||date)+' '+match[3]+' '+match[1]
 }).join('\n')
 preview(new File([text],'粘贴.txt'))
}
async function preview(file){
 if(!file)return
 if(/\.bak$/i.test(file.name))return inspectFile(file)
 const f=$('#feedback');f.textContent='正在读取…';pending=null
 try{
 if(file.size>16777216||/\.bak$/i.test(file.name))throw Error('请提供 16 MiB 以内的可读导出文件。BAK 体检结果见下方。')
 const buf=await file.arrayBuffer(),v=new Uint8Array(buf)
 let str
 try{str=new TextDecoder(v[0]===255&&v[1]===254?'utf-16le':v[0]===254&&v[1]===255?'utf-16be':'utf-8',{fatal:true}).decode(buf)}
 catch{str=new TextDecoder('gb18030',{fatal:true}).decode(buf)}
 const d=parseArchive(str,$('#owner').value.trim()||undefined)
 if(!d.messages.length||d.messages.length>50000)throw Error('每次导入需包含 1 至 50,000 条有效消息。')
 pending=d;f.textContent=''
 openLayer(modal,'核对导入',`<p>本人　${html(d.owner)}<br>${range(d.messages)} · 东八区<br>${num(d.messages.length)} 条消息 · ${d.rooms.length} 个会话（含 ${d.rooms.filter(r=>r.kind==='group').length} 个群） · 跳过重复 ${d.duplicates} 条 · 略过 ${d.skipped} 行</p>
 ${unique([0,Math.floor(d.messages.length/2),d.messages.length-1]).map(i=>d.messages[i]).map(m=>`<div class="sample"><small>${html(m.sender)}　${m.time}</small><p>${html(m.text.slice(0,160))}</p></div>`).join('')}
 <p>${localData?'确认后会替换当前本地库，并移除该批次的收藏和补记。':'导入后自动切换至本地库，示例库仍可使用。'}</p>${btn('确认导入'+(localData?'并替换':''),'confirm','','primary')}`,true)
 }catch(e){f.textContent=e.message}
 finally{if($('#file'))$('#file').value=''}
}
async function changeBatch(next){
 const prev=localData
 if(next)next.batch=Date.now()
 await store('local',next);localData=next
 if(prev)await store('notes-'+prev.batch,null)
 await load(next||DEMO);toast(next?'本地导入成功':'已移除本地库')
}
function render(){
 header()
 main.innerHTML=({home,chat,people:peoplePage,map:network,events:eventsPage,report,data:dataPage})[page]()
 paintHero()
}
function search(){
 if(page!=='chat')go('chat')
 else closeLayers()
 $('#query').focus();$('#query').select()
}
function refreshChat(){count=60;$('#results').innerHTML=results()}
function route(act,id,el){
 const top=modal.open?modal:drawer
 const c=A.contacts.find(c=>c.id===id),rows=c?.links.length?c.links:c?.sent
 const edge=(a,b)=>showRows(nameOf(a)+' ↔ '+nameOf(b),(A.graph.get(a)?.get(b)||[]).filter(m=>!edgeType||m.group===(edgeType==='group')))
 switch(act){
 case 'go':go(id);break
 case 'search':search();break
 case 'source':sourceDialog();break
 case 'saveRepo':saveRepo();break
 case 'close':top.close();break
 case 'scope':openLayer(modal,'选择全站范围',controls()+btn('应用范围','apply','','primary more'),true);break
 case 'apply':year=$('#year').value;kind=$('#kind').value;scopeChanged();break
 case 'stars':stars();break
 case 'random':if(!A.ms.length){toast('此范围无消息，请更改年份或会话');break}context(A.ms[Math.floor(Math.random()*A.ms.length)].id);break
 case 'metric':
  if(id==='talkers')openLayer(drawer,'发言人数 · '+A.talkers,bySize(A.bySender).map(([k,v])=>btn(avatar(k,30)+who(k)+`<small>${v.length} 条</small>`,'speaker',k,'line')).join('')||empty('暂无发言'))
  else if(id==='calendar')openLayer(drawer,'活跃日 · '+A.active,`<div class="pills">${[...group(A.ms,day)].reverse().map(([d,v])=>btn(d+' · '+v.length+' 条','onDay',d,'chip')).join('')}</div>`)
  else go(id);break
 case 'speaker':showRows(nameOf(id)+' 的发言',A.bySender.get(id));break
 case 'onDay':showRows(id,A.ms.filter(m=>day(m)===id));break
 case 'bucket':showRows(id.length===2?id+' 时':id,A.ms.filter(m=>id.length===2?m.time.slice(11,13)===id:m.time.startsWith(id)));break
 case 'cell':showRows('周'+('一二三四五六日'[Math.floor(+id/24)])+' '+(+id%24)+' 时',A.ms.filter(m=>((new Date(day(m)).getUTCDay()+6)%7)*24+Number(m.time.slice(11,13))===+id));break
 case 'topic':showRows(id,A.ms.filter(m=>m.topic===id));break
 case 'room':room=id;q=sender=date='';page='chat';render();break
 case 'finding':showRows('报告依据',findings()[+id][1]);break
 case 'word':showRows(language[+id][0],language[+id][1]);break
 case 'promises':showRows('约定线索',promiseRows);break
 case 'story':newStory();break
 case 'makeStory':makeStory();break
 case 'dropStory':if(confirm('移除此手动事件？原文与收藏会保留。')){personal.stories=personal.stories.filter(e=>e.id!==id);delete personal.edits[id];save();compute();drawer.close();render()}break
 case 'export':exportReport();break
 case 'person':person(id);break
 case 'personRows':{
  const t=el.title
  let set=rows
  if(t==='私聊')set=c.priv
  if(t==='群内定向')set=c.links.filter(m=>m.group)
  if(t==='互动日')set=c.links
  if(t==='双向日')set=[...group(c.links,day).values()].filter(v=>new Set(v.map(m=>m.sender)).size>1).flat()
  showRows(t||nameOf(id),set);break
 }
 case 'personMonth':showRows(el.title,rows.filter(m=>m.time.startsWith(el.title)));break
 case 'alias':openLayer(modal,'本地备注名',`<label class="lab">留空恢复原称呼<input id="alias" maxlength="40" value="${html(personal.aliases[id]||'')}"></label>${btn('保存','saveAlias',id,'primary')}`,true);break
 case 'saveAlias':personal.aliases[id]=$('#alias').value.trim();save();modal.close();render();person(id);break
 case 'event':closeLayers();eventDetail(id);break
 case 'saveEvent':personal.edits[id]={note:$('#note').value,status:$('#status').value};save();compute();render();drawer.close();toast('已保存事件补记和状态');break
 case 'allEvent':showRows('全部事件依据',A.events.find(e=>e.id===id).rows);break
 case 'center':center=id;target='';render();break
 case 'edge':edge(center,id);break
 case 'hop':{const p=findPath(A.graph,center,target,edgeType);edge(p[id-1],p[id]);break}
 case 'context':context(id);break
 case 'longer':limit+=60;showRows(shownTitle,shown,true);break
 case 'widen':around+=10;context(id,true);break
 case 'star':{const has=personal.stars.includes(id);personal.stars=has?personal.stars.filter(k=>k!==id):[...personal.stars,id];save()
 el.innerHTML=I('Bookmark',16)+(has?'收藏原话':'取消收藏')
 if(page==='chat')refreshChat()
 if($('#starList'))stars()
 break}
 case 'saveNote':personal.notes[id]=$('#msgNote').value.trim();save();if($('#starList'))stars();context(id,true);break
 case 'clear':q='';$('#query').value='';refreshChat();$('#query').focus();break
 case 'expandSearch':match='context';$('#match').value=match;refreshChat();break
 case 'more':count+=60;if(page==='chat')$('#results').innerHTML=results();else if(page==='people')$('#contacts').innerHTML=contactCards($('#findName').value);else render();break
 case 'paste':paste();break
 case 'format':openLayer(modal,'支持的格式',`<h3>QQ 文本</h3><p>每条以时间和发言人起头，正文可换行。纯昵称填本人昵称，带括号的账号填账号。无明确群标记时请核对会话归类。</p><pre>消息对象: 小林\n2024-05-03 18:00:00 小林(12345)\n车站集合。\n2024-05-03 18:04:00 我(67890)\n好</pre><h3>JSON / JSONL</h3><p>传入消息数组或每行一个对象。必填 conversation、kind（private 或 group）、sender、time、text。可选 id、peer、sender_name、mentions、reply_to、topic。样本的本人账号是 me。</p><a href="sample.jsonl" download>下载导入样本</a>`,true);break
 case 'confirm':el.disabled=true;changeBatch(pending).catch(e=>{el.disabled=false;el.textContent='保存失败：'+e.message});break
 case 'local':load(localData);break
 case 'demo':load(DEMO);break
 case 'raw':download('本地消息.json',JSON.stringify(localData));break
 case 'remove':openLayer(modal,'移除本地库',`<p>将删除浏览器中这一批消息、收藏与补记，原始文件不会变动。</p>${btn('确认移除','delete','','primary')}`,true);break
 case 'delete':changeBatch(null).catch(e=>alert(e.message));break
 }
}
function scopeChanged(){
 resetChat();center=me;target=eventFilter=peopleFilter='';closeLayers();compute();render()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(el)route(el.dataset.act,el.dataset.id,el)
 else if(e.target.tagName==='DIALOG'){
  const r=e.target.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
 }
})
document.addEventListener('change',e=>{
 const {id,value:v}=e.target
 if(id==='bakFile')return inspectFile(e.target.files[0])
 if(id==='file')return preview(e.target.files[0])
 if(id==='period'){period=v;$('#chart').innerHTML=chart();return}
 if(id==='year'||id==='kind'){
  if(modal.open)return
  if(id==='year')year=v;else kind=v;scopeChanged();return
 }
 if(['room','sender','date','match','sort'].includes(id)){
  if(id==='room')room=v;if(id==='sender')sender=v;if(id==='date')date=v;if(id==='match')match=v;if(id==='sort')sort=v;refreshChat();return
 }
 if(id==='peopleFilter'){peopleFilter=v;count=60;$('#contacts').innerHTML=contactCards($('#findName').value);return}
 if(id==='eventFilter'){eventFilter=v;count=60}
 else if(id==='center'){center=v;target=''}
 else if(id==='edgeType')edgeType=v
 else if(id==='target')target=v
 else return
 render()
})
document.addEventListener('input',e=>{
 if(e.target.id==='query'){q=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(page==='chat')refreshChat()},100)}
 if(e.target.id==='findName'){count=60;$('#contacts').innerHTML=contactCards(e.target.value)}
})
document.addEventListener('keydown',e=>{
 if(!e.isComposing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
})
for(const type of ['drop','dragover'])document.addEventListener(type,e=>{
 e.preventDefault();if(type==='drop'&&page==='data'&&e.target.closest('#drop'))preview(e.dataTransfer.files[0])
})
async function start(){
 try{
 storage=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('huiyou-archive',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('shelf')
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 })
 localData=await store('local')
 }catch{}
 const link=document.createElement('link');link.rel='icon';link.href=avatarURL('logo');document.head.append(link)
 let active=false;try{active=localStorage.getItem('archiveMode')==='local'}catch{}
 await load(active&&localData||DEMO)
}
start()

// Word counts use distinct messages, so repetition in one message counts once.
function phrases(ms){
 const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'word'}):null
 const words=new Map(),stop=new Set('一个 一下 已经 今天 这个 那个 自己 你们 我们 他们 什么 可以 不是 怎么 还有 现在 只是 一些 没有 就是 然后 真的 知道 这种 还是 因为 所以 但是 这样 觉得 这里 好像 图片 表情 视频 语音 文件 昨天 明天'.split(' '))
 for(const m of ms){
  const text=m.text.slice(0,2048).replace(/https?:\/\/\S+/g,'').toLowerCase()
  const tokens=new Set()
  if(seg){for(const x of seg.segment(text))if(x.isWordLike&&x.segment.length>=2)tokens.add(x.segment)}
  else for(const x of text.match(/[\p{L}]{2,8}/gu)||[])tokens.add(x)
  for(const w of tokens){
   if(stop.has(w)||/^\d+$/.test(w)||w.length>16)continue
   if(!words.has(w))words.set(w,[])
   words.get(w).push(m)
  }
 }
 return bySize(words).filter(x=>x[1].length>1).slice(0,14)
}
let language=[],promiseRows=[]
function moreAnalysis(){
 const mine=A.bySender.get(me)||[]
 language=phrases(mine)
 promiseRows=mine.filter(m=>/我来|我负责|我带|我去|我帮|我请|我会|发给你|回头发|明天.{0,6}发|下周.{0,6}给/.test(m.text))
 const time=group(A.ms,m=>m.time.slice(0,year?7:4)),max=Math.max(1,...[...time.values()].map(ms=>ms.length))
 return `<section class="panel shelf">${panelTitle('CalendarDays',year?'按月回看':'跨年对比','<small>点击整行查看当期原文</small>')}
 <div class="comparison"><div><b>时间</b><span>私聊 / 群聊</span><span>消息</span><span>活跃日</span><span>发言人</span></div>
 ${[...time].map(([key,rows])=>{
  const priv=rows.filter(m=>!m.group).length
  return btn(`<b>${key}</b><div class="ratio"><i style="width:${priv/max*100}%"></i><i style="width:${(rows.length-priv)/max*100}%"></i></div><span>${num(rows.length)}</span><span>${days(rows)}</span><span>${unique(rows.map(m=>m.sender)).length}</span>`,'bucket',key,'','私聊 '+priv+' / 群聊 '+(rows.length-priv))
 }).join('')}</div><div class="legend"><span class="purple">私聊</span><span class="coral">群聊</span><small>仅列出有资料的时期</small></div></section>
 <div class="grid2"><section class="panel">${panelTitle('Quote','我的常用词','<small>按出现的消息数排序</small>')}
 <div class="words">${language.map(([word,ms],i)=>btn(html(word)+' <b>'+ms.length+'</b>','word',i,'chip')).join('')||empty('没有发现重复词语')}</div>
 <p class="desc">浏览器本地分词，略去部分常见词。单条消息中重复出现的词只算一次，长消息取前 2,048 个字符。</p></section>
 <section class="panel">${panelTitle('Flag','约定线索',`<small>${promiseRows.length} 条</small>`)}
 <p>从我的发言中找出“我来”“我帮”“发给你”等表达，点开原文看看后来发生了什么。</p>
 <p class="desc">按字面筛选，是否承诺、是否兑现都需要自己核对。</p>
 ${promiseRows.length?btn('回看线索'+I('ArrowRight',16),'promises','','soft'):''}</section></div>`
}
function newStory(){
 const all=A.ms.filter(m=>personal.stars.includes(m.id))
 if(!all.length)return
 openLayer(modal,'从收藏整理事件',`<label class="lab">事件标题<input id="storyName" maxlength="80" placeholder="给这件事起个名字"></label>
 <label class="lab">我的概述<textarea id="storyText" placeholder="提议、变化和最后的结果…"></textarea></label>
 <p>选择作为依据的原文，可以跨会话勾选。</p><div class="choices">${all.map(m=>`<label><input type="checkbox" value="${html(m.id)}" checked><span><small>${day(m)}　${who(m.sender)}</small><br>${html(m.text.slice(0,110))}</span></label>`).join('')}</div>
 ${btn('存入事件簿','makeStory','','primary more')}<p id="storyError"></p>`,true)
}
function makeStory(){
 const title=$('#storyName').value.trim(),desc=$('#storyText').value.trim(),ids=Array.from(document.querySelectorAll('.choices input:checked')).map(x=>x.value)
 if(!title||!ids.length){$('#storyError').textContent='请填写标题并选择至少一条原文。';return}
 personal.stories.push({title,desc:desc||'从收藏整理的个人事件',ids,id:'user:'+Date.now(),status:'待核对',manual:true})
 save();compute();go('events')
}

function gitMark(){
 return '<svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38l-.01-1.49c-2.23.48-2.7-.96-2.7-.96-.36-.92-.89-1.17-.89-1.17-.73-.49.05-.49.05-.49.8.06 1.22.83 1.22.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.88.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.13 0 0 .67-.21 2.2.82a7.7 7.7 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.43 1.11.16 1.93.08 2.13.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.74.54 1.49l-.01 2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8a8 8 0 0 0-8-8Z"/></svg>'
}
function validRepo(value){
 const found=/^(?:https:\/\/github\.com\/)?([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,100})\/?$/i.exec(value.trim().replace(/\.git\/?$/i,''))
 return found&&!/^\.+$/.test(found[2])?'https://github.com/'+found[1]+'/'+found[2]:''
}
function repository(){
 const defaultRepo='https://github.com/Deeps-Touch/huiyou-archive'
 try{return validRepo(localStorage.getItem('sourceRepository')||defaultRepo)}catch{return validRepo(defaultRepo)}
}
function sourceLink(){
 const repo=repository()
 return repo?`<a href="${html(repo)}" target="_blank" rel="noopener noreferrer" class="ib" aria-label="GitHub 源码" title="GitHub 源码">${gitMark()}</a>`:btn(gitMark(),'source','','ib','GitHub 源码')
}
function sourceDialog(){
 const repo=repository()
 openLayer(modal,'GitHub 源码',`<div class="row repoTitle">${gitMark()}<strong>洄游档案</strong><small>${repo?'已设置仓库':'尚未设置仓库'}</small></div>
 ${repo?`<a class="line" href="${html(repo)}" target="_blank" rel="noopener noreferrer">${html(repo.slice(19))}${I('ArrowUpRight',16)}</a>`:''}
 ${repo?`<div class="pills">${[['ANALYSIS.md','聊天分析方法'],['ARCHITECTURE.md','网站制作'],['AGENTS.md','AI 开发指南']].map(([path,title])=>`<a class="chip" target="_blank" rel="noopener noreferrer" href="${html(repo)}/blob/main/${path}">${title} ${I('ArrowUpRight',14)}</a>`).join('')}</div>`:''}
 ${window.BACKUP?`<p>下载可独立运行的源码，内含虚构示例、启动器和测试，不含聊天备份、体检数据或收藏。</p><a class="primary" href="huiyou-source.zip" download>${I('Download',17)}下载源码 ZIP</a>`:repo?`<a class="primary" href="${html(repo)}/archive/refs/heads/main.zip" target="_blank" rel="noopener noreferrer">${I('Download',17)}下载源码 ZIP</a>`:''}
 <label class="lab">GitHub 仓库地址<input id="repoURL" placeholder="https://github.com/用户名/仓库名" value="${html(repo)}" autocomplete="off"></label>
 <small id="repoHelp">顶部图标直达仓库。自定义地址仅在本浏览器生效，留空恢复项目默认地址。</small>
 <div class="row sub">${btn('保存地址','saveRepo','','soft')}<a href="https://github.com/new?name=huiyou-archive" target="_blank" rel="noopener noreferrer">新建仓库 ${I('ArrowUpRight',15)}</a></div>`,true)
}
function saveRepo(){
 const input=$('#repoURL').value.trim(),url=validRepo(input)
 if(input&&!url){$('#repoHelp').textContent='请填写 github.com 仓库首页地址或 用户名/仓库名。';return}
 try{localStorage.setItem('sourceRepository',url)}catch{$('#repoHelp').textContent='浏览器无法保存设置。';return}
 header();modal.close();toast(url?'已保存 GitHub 地址':'已清除自定义地址')
}
