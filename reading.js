// Positions use UTF-16 offsets in the unchanged chapter text, so changing font
// size, wrapping, and overlapping marks never change the stored selection.
let leaveReading=()=>{}
const notebookKey='xjp.reader.notes.v1'
const noteColors=['mint','rose','sky','gold']
const escapeNote=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function mountReading(){
 const root=$('.reader'),article=$('article'),ch=c
 const plain=root.textContent
 const notes=()=>JSON.parse(localStorage.getItem(notebookKey)||'[]')
 let shown=localStorage.autoInk!=='off', auto=[], current, timer
 const nodes=ch<18?atlas[ch].groups.flatMap(g=>g.nodes):[]
 const paras=root.querySelectorAll('p')
 const advantageList=ch===5?paras[26].nextElementSibling.children:null
 const offset=(node,n,container=root)=>{
  const range=document.createRange()
  range.setStart(container,0);range.setEnd(node,n)
  return range.toString().length
 }
 for(const [p,quote,q,idx,topic] of passages[ch]||[]){
  const el=p<0?advantageList[-p-1]:paras[p],pos=el?.textContent.indexOf(quote)??-1
  if(pos<0){console.warn('重点未定位',ch,p,quote);continue}
  let start=offset(el,0)+pos
  auto.push({start,end:start+quote.length,q,quote,idx,topic})
 }
 const bar=$('.page>.row')
 bar.classList.add('readBar')
 bar.insertAdjacentHTML('beforeend','<button id="inkToggle" aria-label="教材重点"><span>教材</span>重点</button><button id="allNotes"></button>')
 root.insertAdjacentHTML('beforebegin',`<div class="keyline"><span class="qKey">课后题</span><span class="gKey">图谱与导学</span><span>选中文字可划线、写批注</span></div>`)
 const tray=document.createElement('div'),dialog=document.createElement('dialog')
 tray.className='penTray';tray.hidden=true
 dialog.className='noteDialog'
 dialog.setAttribute('aria-labelledby','noteTitle')
 document.body.append(tray,dialog)
 let lastColor=localStorage.xjpColor||'mint'
 const tint=(color,active=false)=>`<button aria-label="${['薄荷绿','珊瑚粉','雾蓝','金黄'][noteColors.indexOf(color)]}划线" aria-pressed="${active}" data-tint="${color}" class="dab ${color}"></button>`
 tray.innerHTML=noteColors.map(x=>tint(x)).join('')+'<button id="writeNote">写批注</button><button id="cutNote" hidden>移除选段</button>'
 const signal=new AbortController()
 let reciting=false
 const options=JSON.parse(localStorage.xjpMask||'{"exam":true,"graph":true,"mine":true}')
 bar.insertAdjacentHTML('beforeend','<button id="maskSwitch" aria-label="背诵模式" aria-pressed="false">背诵<span>模式</span></button><div class="maskOptions" hidden><label><input type="checkbox" data-kind="exam">课后题</label><label><input type="checkbox" data-kind="graph">图谱与导学</label><label><input type="checkbox" data-kind="mine">我的划线</label><button id="coverAgain">重新遮住</button><button id="showAll">全部揭晓</button><small id="coverCount"></small></div>')
 const filters=[...bar.querySelectorAll('[data-kind]')]
 const maskKeys=m=>[...(m.dataset.notes||'').split(',').filter(x=>options.mine&&x),...(m.dataset.auto!=null&&options[m.dataset.question!=null?'exam':'graph']?['@'+m.dataset.auto]:[])]
 function conceal(m,on){
  m.classList.toggle('covered',on)
  if(on){
   if(m.title)m.dataset.tip=m.title
   m.removeAttribute('title')
   m.setAttribute('aria-label','揭晓这处重点')
  }else{
   if(m.dataset.tip)m.title=m.dataset.tip
   m.removeAttribute('aria-label')
  }
 }
 function updateCount(){
  const n=new Set([...root.querySelectorAll('.covered')].flatMap(maskKeys)).size
  $('#coverCount').textContent=n?'剩余 '+n+' 处':'已全部显示'
 }
 function resetMask(hide=true){
  root.querySelectorAll('mark.stripe').forEach(m=>{
   const enabled=reciting&&maskKeys(m).length>0
   if(enabled){m.tabIndex=0;m.setAttribute('role','button')}
   else{m.removeAttribute('role');m.removeAttribute('tabindex')}
   conceal(m,enabled&&hide)
  })
  updateCount()
 }
 function revealMark(m){
  const keys=maskKeys(m)
  const hide=!m.classList.contains('covered')
  root.querySelectorAll('mark.stripe').forEach(x=>{
   if(maskKeys(x).some(k=>keys.includes(k)))conceal(x,hide)
  })
  updateCount()
 }
 filters.forEach(box=>{
  box.checked=options[box.dataset.kind]
  box.onchange=()=>{options[box.dataset.kind]=box.checked;localStorage.xjpMask=JSON.stringify(options);resetMask()}
 })
 $('#coverAgain').onclick=()=>resetMask()
 $('#showAll').onclick=()=>resetMask(false)
 $('#maskSwitch').onclick=()=>{
  reciting=!reciting
  $('#maskSwitch').setAttribute('aria-pressed',reciting)
  $('.maskOptions').hidden=!reciting
  $('#inkToggle').disabled=reciting
  root.classList.toggle('recitingText',reciting)
  paint()
 }
 root.onkeydown=e=>{
  if(reciting&&e.target.matches('.stripe[role]')&&['Enter',' '].includes(e.key)){e.preventDefault();revealMark(e.target)}
 }
 const listen=(obj,type,fn)=>obj.addEventListener(type,fn,{signal:signal.signal})
 function closeTray(){tray.hidden=true;clearTimeout(timer)}
 function paint(){
  const entries=notes()
  $('#allNotes').innerHTML='<span>我的</span>笔记 '+entries.length
  $('#inkToggle').setAttribute('aria-pressed',shown||reciting)
  $('.keyline').classList.toggle('disabled',!shown&&!reciting)
  root.querySelectorAll('mark.stripe').forEach(mark=>mark.replaceWith(...mark.childNodes))
  root.normalize()
  const spans=shown||reciting?auto.slice():[]
  for(const note of entries)if(note.ch===ch&&plain.slice(note.start,note.end)===note.quote)spans.push(note)
  spans.sort((a,b)=>a.start-b.start)
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const work=[]
  let pos=0
  while(walker.nextNode()){
   const node=walker.currentNode,end=pos+node.length
   if(!node.parentElement.closest('svg,style,button,script')&&node.data.trim()){
    let hits=spans.filter(a=>a.start<end&&a.end>pos)
    if(hits.length)work.push({node,pos,end,hits})
   }
   pos=end
  }
  for(const {node,pos,end,hits} of work){
   const cuts=[...new Set([pos,end,...hits.flatMap(x=>[Math.max(pos,x.start),Math.min(end,x.end)])])].sort((a,b)=>a-b)
   const frag=document.createDocumentFragment()
   for(let k=1;k<cuts.length;k++){
    let a=cuts[k-1],b=cuts[k],str=node.data.slice(a-pos,b-pos)
    let matches=hits.filter(x=>x.start<=a&&x.end>=b)
    if(!matches.length||!str.trim()){frag.append(str);continue}
    const mark=document.createElement('mark'),personal=matches.filter(x=>x.id),last=personal.at(-1),ref=matches.find(x=>!x.id)
    mark.textContent=str
    mark.className='stripe '+(last?last.color:ref.q>=0?'exam':'graphInk')
    if(personal.length){
     mark.dataset.notes=personal.map(x=>x.id).join(',')
     if(personal.some(x=>x.note))mark.classList.add('annotated')
    }
    if(ref){
     mark.dataset.auto=auto.indexOf(ref);mark.dataset.topic=ref.topic
     if(ref.q>=0)mark.dataset.question=ref.q
    }
    mark.title=last?last.note||'我的划线':ref.q>=0?'课后思考 · '+chapters[ch].qs[ref.q]:ref.idx>=0?'图谱 · '+nodes[ref.idx].title:'结语重点'
    frag.append(mark)
   }
   node.replaceWith(frag)
  }
  resetMask()
 }
 const undoCut=document.createElement('button')
 undoCut.className='undoCut'
 undoCut.hidden=true
 document.body.append(undoCut)
 function persist(list,extra={}){
  const written=[]
  try{
   for(const [key,value] of Object.entries({...extra,[notebookKey]:list})){
    const previous=localStorage.getItem(key)
    localStorage.setItem(key,JSON.stringify(value))
    written.push([key,previous])
   }
  }catch{
   for(const [key,previous] of written.reverse()){
    if(previous===null)localStorage.removeItem(key)
    else localStorage.setItem(key,previous)
   }
   alert('本地存储不可用或空间不足，笔记未保存。请先导出备份。');return false
  }
  undoCut.hidden=true;undoCut.onclick=null
  closeTray();dialog.close();getSelection().removeAllRanges();paint();return true
 }
 function overlaps(n,range){
  return n.ch===ch&&n.start<range.end&&range.start<n.end&&plain.slice(n.start,n.end)===n.quote
 }
 // A selection erases every intersecting highlight. The editor targets one ID.
 function removeRange(range,edited){
  const before=notes(),extra={},changed=new Map(),created=new Map()
  if(edited&&!before.some(n=>n.id===edited.id&&n.updated===edited.updated)){
   alert('这条笔记已在其他页面修改，请重新选取。')
   dialog.close();paint();return
  }
  const list=before.flatMap(original=>{
   if(edited?original.id!==edited.id:!overlaps(original,range))return [original]
   const note=edited||original
   const updated=Math.max(Date.now(),note.updated+1)
   changed.set(note.id,updated)
   const parts=[]
   for(const [start,end] of [[note.start,range.start],[range.end,note.end]]){
    if(start>=end)continue
    const quote=note.quote.slice(start-note.start,end-note.start)
    if(!quote.trim())continue
    const id=parts.length?crypto.randomUUID():note.id
    parts.push({...note,start,end,quote,id,updated})
   }
   if(!parts.length){
    extra.xjpRemovedNotes??=JSON.parse(localStorage.xjpRemovedNotes||'{}')
    extra.xjpRemovedNotes[note.id]=updated
   }else if(parts.length===2){
    // Only the second fragment needs a new identity and a copy of review history.
    const id=parts[1].id
    created.set(id,updated)
    const cards=extra[recallStateKey]??=JSON.parse(localStorage.getItem(recallStateKey)||'{}')
    if(cards['m'+note.id])cards['m'+id]=cards['m'+note.id]
   }
   return parts
  })
  if(!changed.size){closeTray();paint();return}
  if(edited&&list.length<before.length&&!confirm('删除这条划线及其批注？'))return
  if(!persist(list,extra))return
  undoCut.textContent='撤销移除（'+changed.size+' 条）'
  undoCut.hidden=false
  undoCut.onclick=()=>{
   if(JSON.stringify(notes())!==JSON.stringify(list)){
    undoCut.hidden=true
    alert('笔记已在其他页面修改，无法撤销。');paint();return
   }
   const deleted=JSON.parse(localStorage.xjpRemovedNotes||'{}')
   const restore={}
   if(created.size){
    const cards=JSON.parse(localStorage.getItem(recallStateKey)||'{}')
    for(const [id,updated] of created){
     deleted[id]=Math.max(Date.now(),updated+1)
     delete cards['m'+id]
    }
    restore.xjpRemovedNotes=deleted
    restore[recallStateKey]=cards
   }
   // Restored notes must be newer than both the cut and its sync tombstones.
   persist(before.map(n=>changed.has(n.id)?
    {...n,updated:Math.max(Date.now(),changed.get(n.id)+1,(deleted[n.id]||0)+1)}:n),restore)
  }
 }
 function save(entry){
  const list=notes().filter(n=>n.id!==entry.id)
  entry.id??=crypto.randomUUID()
  entry.updated=Date.now()
  if(persist([...list,entry])){
   lastColor=entry.color;localStorage.xjpColor=lastColor
  }
 }
 function show(html,title){
  closeTray()
  dialog.innerHTML='<div class="noteHead"><strong id="noteTitle">'+title+'</strong><button aria-label="关闭">×</button></div>'+html
  dialog.querySelector('.noteHead button').onclick=()=>dialog.close()
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
 }
 function edit(item){
  const copy={...item}
  show(`<blockquote id="editQuote">${escapeNote(copy.quote)}</blockquote>
  ${copy.id?'<div class="row cutRow"><small>在摘录中选取要移除的文字</small><button id="trimQuote" disabled>移除选段</button></div>':''}
  <div class="palette">${noteColors.map(x=>tint(x,x===copy.color)).join('')}</div>
  <textarea rows="5" placeholder="写下你的理解、易错点或记忆方法…" aria-label="批注"></textarea>
  <div class="row">${copy.id?'<button id="erase">删除划线和批注</button>':''}<button id="commit" class="primary">保存</button></div>`,copy.id?'编辑笔记':'写批注')
  const field=dialog.querySelector('textarea')
  field.value=copy.note;field.focus()
  dialog.querySelectorAll('[data-tint]').forEach(b=>b.onclick=()=>{
   copy.color=b.dataset.tint
   dialog.querySelectorAll('[data-tint]').forEach(t=>t.setAttribute('aria-pressed',t===b))
  })
  $('#commit').onclick=()=>save({...copy,note:field.value})
  field.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')$('#commit').click()}
  if(copy.id){
   $('#erase').onclick=()=>removeRange(copy,copy)
   const trim=$('#trimQuote')
   trim.onpointerdown=e=>e.preventDefault()
   trim.onclick=()=>{
    const range=selectedRange($('#editQuote'),copy.start)
    if(range)removeRange(range,{...copy,note:field.value})
   }
  }
 }
 function context(mark){
  let ids=(mark.dataset.notes||'').split(',')
  let matches=notes().filter(n=>ids.includes(n.id))
  let ref=auto[mark.dataset.auto]
  if(!ref&&matches.length===1)return edit(matches[0])
  let html=matches.map((n,i)=>`<button class="excerpt ${n.color}" data-edit="${i}">${escapeNote(n.note||n.quote)}　· 编辑</button>`).join('')
  if(ref){
   html+='<blockquote>'+escapeNote(ref.quote)+'</blockquote>'
   if(ref.q>=0)html+=`<button class="excerpt exam" id="goQ">课后思考 · ${num(ref.q+1)}<br>${chapters[ch].qs[ref.q]} ↗</button>`
   if(ref.idx>=0)html+=`<button class="excerpt graphInk" id="goNode">知识图谱 · ${nodes[ref.idx].title} ↗</button>`
   html+='<button id="toFlash" class="excerpt graphInk">去背这组 · '+prompts[ch][ref.topic]+'</button>'
   html+='<button id="saveQuote" class="primary">批注这段重点</button>'
  }
  show(html,'重点与批注')
  dialog.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(matches[+b.dataset.edit]))
  if($('#toFlash'))$('#toFlash').onclick=()=>go(5,ch,ref.topic)
  if($('#goQ'))$('#goQ').onclick=()=>go(2,ch,ref.q)
  if($('#goNode'))$('#goNode').onclick=()=>go(0,ch,ref.idx)
  if($('#saveQuote'))$('#saveQuote').onclick=()=>edit({ch,start:ref.start,end:ref.end,quote:ref.quote,note:'',color:lastColor})
 }
 function locate(note){
  dialog.close()
  if(note.ch!==ch)go(1,note.ch)
  if($('#maskSwitch')?.getAttribute('aria-pressed')==='true')$('#maskSwitch').click()
  const mark=[...document.querySelectorAll('.reader [data-notes]')].find(el=>el.dataset.notes.split(',').includes(note.id))
  if(!mark){alert('原文位置已变化，可从笔记中查看摘录。');return}
  mark.scrollIntoView({block:'center'})
  mark.animate([{outline:'3px solid #b84628'},{outline:'3px solid transparent'}],{duration:1600})
 }
 function listNotes(){
  const entries=notes().sort((a,b)=>b.updated-a.updated)
  show(`<div class="row"><button id="exportNotes">导出备份</button><button id="importNotes">导入备份</button><input id="uploadNotes" hidden type="file" accept=".json"></div>
   <small>保存在当前浏览器本地。换浏览器、移动网页或清除数据前请导出。</small>
   ${entries.length?'':'<p>选中教材文字，点击颜色即可划线，也可以写批注。</p>'}
   ${entries.map((entry,i)=>`<section><small>${names[entry.ch]}</small><button class="excerpt ${entry.color}" data-locate="${i}">${escapeNote(entry.quote)}</button><p>${escapeNote(entry.note)}</p><button data-edit="${i}">编辑</button></section>`).join('')}`,'我的笔记 · '+entries.length)
  dialog.querySelectorAll('[data-locate]').forEach(b=>b.onclick=()=>locate(entries[+b.dataset.locate]))
  dialog.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(entries[+b.dataset.edit]))
  $('#exportNotes').onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({format:notebookKey,entries},null,2)],{type:'application/json'}))
   a.download='习概论笔记-'+new Date().toISOString().slice(0,10)+'.json'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  $('#importNotes').onclick=()=>$('#uploadNotes').click()
  $('#uploadNotes').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   try{
    const data=JSON.parse(await file.text())
    if(data.format!==notebookKey||!Array.isArray(data.entries))throw Error()
    let merged=notes()
    for(const it of data.entries){
     if(!Number.isInteger(it.ch)||!chapters[it.ch]||!Number.isInteger(it.start)||!Number.isInteger(it.end)||it.start<0||it.end<=it.start||typeof it.note!=='string'||typeof it.quote!=='string'||it.end-it.start!==it.quote.length||!noteColors.includes(it.color)||typeof it.id!=='string'||!/^[a-z0-9-]+$/i.test(it.id)||!Number.isFinite(it.updated))throw Error()
     if(merged.some(n=>n.ch===it.ch&&n.start===it.start&&n.quote===it.quote&&n.note===it.note&&n.color===it.color))continue
     const removed=JSON.parse(localStorage.xjpRemovedNotes||'{}')
     if(merged.some(n=>n.id===it.id)||removed[it.id])it.id=crypto.randomUUID()
     merged.push(it)
    }
    if(root.isConnected&&persist(merged))listNotes()
   }catch{alert('无法读取，请选用本页导出的笔记 JSON 文件。')}
  }
 }
 function selectedRange(container,base=0){
  const s=getSelection()
  if(!s.rangeCount||s.isCollapsed)return
  const range=s.getRangeAt(0)
  if(!container.contains(range.commonAncestorContainer))return
  const start=base+offset(range.startContainer,range.startOffset,container)
  const end=base+offset(range.endContainer,range.endOffset,container)
  return {start,end}
 }
 function selection(){
  closeTray()
  if(dialog.open||reciting)return
  const range=selectedRange(root)
  if(!range)return
  const {start,end}=range
  const quote=plain.slice(start,end)
  if(!quote.trim())return
  current={ch,start,end,quote,color:lastColor,note:''}
  const rect=getSelection().getRangeAt(0).getBoundingClientRect()
  const top=bar.getBoundingClientRect().bottom
  const bottom=article.getBoundingClientRect().bottom
  if(rect.bottom<top||rect.top>bottom)return
  $('#cutNote').hidden=!notes().some(n=>overlaps(n,range))
  tray.hidden=false
  tray.style.left=Math.max(8,Math.min(innerWidth-tray.offsetWidth-8,rect.left+(rect.width-tray.offsetWidth)/2))+'px'
  const gap=matchMedia('(pointer:coarse)').matches?30:8
  const y=rect.top>top+tray.offsetHeight+gap?rect.top-tray.offsetHeight-gap:rect.bottom+gap
  tray.style.top=Math.max(top,Math.min(bottom-tray.offsetHeight-6,y))+'px'
 }
 function repositionTray(){
  closeTray()
  if(!getSelection().isCollapsed)timer=setTimeout(selection,100)
 }
 listen(document,'selectionchange',()=>{
  if(dialog.open&&$('#trimQuote'))$('#trimQuote').disabled=!selectedRange($('#editQuote'))
  clearTimeout(timer);timer=setTimeout(selection,90)
 })
 listen(article,'scroll',repositionTray)
 listen(window,'resize',repositionTray)
 listen(document,'keydown',e=>{
  if(e.key==='Escape'&&!tray.hidden){e.preventDefault();closeTray();getSelection().removeAllRanges()}
 },true)
 listen(root,'click',e=>{
  const m=e.target.closest('.stripe')
  if(m&&getSelection().isCollapsed&&!e.target.closest('a')){
   if(reciting&&maskKeys(m).length)revealMark(m)
   else context(m)
  }
 })
 tray.onpointerdown=e=>e.preventDefault()
 tray.onclick=e=>{
  if(!current)return
  if(e.target.dataset.tint)save({...current,color:e.target.dataset.tint})
  if(e.target.id==='writeNote')edit(current)
  if(e.target.id==='cutNote')removeRange(current)
 }
 $('#inkToggle').onclick=()=>{shown=!shown;localStorage.autoInk=shown?'on':'off';paint()}
 $('#allNotes').onclick=listNotes
 paint()
 leaveReading=()=>{signal.abort();clearTimeout(timer);tray.remove();undoCut.remove();dialog.close();dialog.remove();leaveReading=()=>{}}
}
