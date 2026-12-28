// The fragment is read locally. Only the receiving browser merges the snapshot.
(() => {
 const url='https://flyfisho25.github.io/xjp/#sync='
 const panel=$('#transferPanel')
 const body=$('#transferBody')
 const status=$('#transferStatus')
 const format='xjp.study.snapshot.1'
 const keys={notes:notebookKey,deleted:'xjpRemovedNotes',cards:recallStateKey,ratings:'xjpReview',times:'xjpRatingTimes'}
 const maxSize=5*1024*1024

 function snapshot(){
  const data={format}
  for(const [field,key] of Object.entries(keys)){
   data[field]=JSON.parse(localStorage.getItem(key)||(field==='notes'?'[]':'{}'))
  }
  return data
 }

 function validate(data){
  const validId=id=>/^[a-z0-9-]{1,100}$/i.test(id)
  const time=n=>Number.isSafeInteger(n)&&n>=0&&n<=Date.now()+86400000
  const record=obj=>obj&&typeof obj==='object'&&!Array.isArray(obj)
  function check(ok){if(!ok)throw Error('invalid snapshot')}
  check(data.format===format&&Array.isArray(data.notes))
  check([data.cards,data.deleted,data.ratings,data.times].every(record))
  for(const n of data.notes){
   check(typeof n.id==='string'&&validId(n.id)&&time(n.updated))
   check(Number.isInteger(n.ch)&&chapters[n.ch]&&noteColors.includes(n.color))
   check(Number.isInteger(n.start)&&n.start>=0&&Number.isInteger(n.end)&&n.end>n.start)
   check(typeof n.note==='string'&&typeof n.quote==='string'&&n.quote.length===n.end-n.start)
  }
  for(const [id,at] of Object.entries(data.deleted))check(validId(id)&&time(at))
  for(const [id,card] of Object.entries(data.cards)){
   check(/^(c\d+-\d+|m[a-zA-Z0-9-]{1,100})$/.test(id)&&record(card))
   check(card.done===undefined||typeof card.done==='boolean')
   check(time(card.checkedAt??0)&&time(card.gradedAt??0))
   check(Number.isFinite(card.days??0)&&Number.isSafeInteger(card.due??0))
  }
  for(const [id,value] of Object.entries(data.ratings)){
   check(questionList.some(q=>q.id===id)&&['','again','yes'].includes(value))
   check(time(data.times[id]??0))
  }
 }

 function merge(local,other){
  const entries=new Map(local.notes.map(n=>[n.id,n]))
  for(const n of other.notes){
   if(!entries.has(n.id)||entries.get(n.id).updated<n.updated)entries.set(n.id,n)
  }
  for(const [id,at] of Object.entries(other.deleted)){
   local.deleted[id]=Math.max(local.deleted[id]||0,at)
  }
  local.notes=[...entries.values()].filter(n=>!(local.deleted[n.id]>=n.updated))
  // A rating from one device and a checkbox change from another can both win.
  for(const [id,card] of Object.entries(other.cards)){
   const prior=local.cards[id]||{}
   const check=(card.checkedAt??(card.done===undefined?-1:0))>(prior.checkedAt??(prior.done===undefined?-1:0))?card:prior
   const grade=(card.gradedAt??(card.due===undefined?-1:0))>(prior.gradedAt??(prior.due===undefined?-1:0))?card:prior
   local.cards[id]={done:check.done,checkedAt:check.checkedAt,days:grade.days,due:grade.due,gradedAt:grade.gradedAt}
  }
  for(const [id,value] of Object.entries(other.ratings)){
   if(!(id in local.ratings)||(other.times[id]||0)>(local.times[id]||0)){
    local.ratings[id]=value
    local.times[id]=other.times[id]||0
   }
  }
  return local
 }

 function save(data){
  const before=new Map()
  try{
   for(const [field,key] of Object.entries(keys)){
    before.set(key,localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify(data[field]))
   }
  }catch(error){
   for(const [key,value] of before){
    if(value===null)localStorage.removeItem(key)
    else localStorage.setItem(key,value)
   }
   throw error
  }
  marked=data.ratings
 }

 function counts(data){
  return data.notes.length+' 条划线及批注 · '+Object.keys(data.cards).length+' 张复习卡 · '+Object.values(data.ratings).filter(Boolean).length+' 道课后题'
 }

 function show(html){
  status.textContent=''
  body.innerHTML=html
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
 }

 function preview(data){
  validate(data)
  const local=snapshot()
  const countBefore=counts(local)
  const merged=merge(local,data)
  const removed=snapshot().notes.filter(n=>!merged.notes.some(x=>x.id===n.id)).length
  show('<small>本机已有</small><p>'+countBefore+'</p><small>合并后</small><p>'+counts(merged)+'</p>'+
   '<small>同一条记录保留较新的修改。'+(removed?'将同步删除 '+removed+' 条本机划线。':'')+'</small>'+
   '<div class="row"><button class="primary" id="combine">确认合并</button><button id="cancelSync">取消</button></div>')
  $('#cancelSync').onclick=()=>panel.close()
  $('#combine').onclick=()=>{
   try{save(merge(snapshot(),data))}
   catch{status.textContent='存储空间不足，合并失败。';return}
   go(mode,c)
   show('<p>已合并到本机</p><small>'+counts(snapshot())+'</small><div class="row"><button class="primary" id="finishSync">完成</button><button id="returnSync">回传合并结果</button></div>')
   $('#finishSync').onclick=()=>panel.close()
   $('#returnSync').onclick=openPanel
  }
 }

 function drawCode(link){
  const qr=new TransferQR(0,1)
  qr.addData(link)
  qr.make()
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-label','手机扫码接收学习记录')
  const cells=qr.getModuleCount()
  const scale=Math.max(2,Math.floor(360/(cells+8)))
  canvas.width=canvas.height=(cells+8)*scale
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='black'
  for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
   if(qr.isDark(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
  }
  return canvas
 }

 async function send(blob,button){
  button.disabled=true
  try{
   const stream=blob.stream().pipeThrough(new CompressionStream('gzip'))
   const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
   if(bytes.length>12000)throw Error()
   const link=url+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_')
   if(!button.isConnected||!panel.open)return
   const qr=link.length<=1750?drawCode(link):null
   show('<small>'+(qr?'用手机相机扫码，在另一台设备上确认合并。':'记录较多，请在另一台设备打开同步链接或导入文件。')+'</small>'+
    '<div id="code"></div><div class="row"><button class="primary" id="copySync">复制同步链接</button><button id="syncBack">返回</button></div>'+
    '<small>链接含个人记录，仅发给自己的设备。两边都有修改时，合并后再回传一次。</small>')
   if(qr)$('#code').append(qr)
   $('#syncBack').onclick=openPanel
   $('#copySync').onclick=async()=>{
    try{await navigator.clipboard.writeText(link);status.textContent='已复制同步链接'}
    catch{
     const field=document.createElement('textarea')
     field.readOnly=true
     field.value=link
     body.append(field)
     field.select()
     status.textContent='请手动复制所选链接'
    }
   }
  }catch{
   status.textContent='当前记录或浏览器不适合生成链接，请使用文件传输。'
   button.disabled=false
  }
 }

 function openPanel(){
  switchMode(false)
  const data=snapshot()
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'})
  show('<small>本机记录</small><p>'+counts(data)+'</p>'+
   '<div class="row"><button class="primary" id="sendSync">生成同步码 / 链接</button></div>'+
   '<small>手动同步划线、批注、清单、抽认评分和课后题掌握情况。可将文件存到个人云盘，再从另一台设备导入。</small>'+
   '<div class="row"><button id="syncExport">导出文件</button><button id="syncImport">导入合并</button></div>'+
   '<input type="file" hidden id="syncFile" accept=".json,application/json">')
  $('#sendSync').onclick=e=>send(blob,e.currentTarget)
  $('#syncExport').onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download='习概论学习记录-'+Date.now()+'.json'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  $('#syncImport').onclick=()=>$('#syncFile').click()
  $('#syncFile').onchange=async e=>{
   const file=e.target.files[0]
   if(!file)return
   e.target.value=''
   try{
    if(file.size>maxSize)throw Error()
    preview(JSON.parse(await file.text()))
   }catch{status.textContent='请使用「同步」导出的学习记录文件。'}
  }
 }

 async function receive(){
  const hash=location.hash
  if(!hash.startsWith('#sync=')&&!hash.startsWith('#pair='))return
  const payload=hash.slice(6)
  history.replaceState(null,'',location.pathname+location.search)
  if(hash.startsWith('#pair=')){
   switchMode(true)
   direct.invite(payload)
   return
  }
  switchMode(false)
  try{
   if(payload.length>16000)throw Error()
   const bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0))
   const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
   const chunks=[]
   let size=0
   while(true){
    const {value,done}=await reader.read()
    if(done)break
    size+=value.length
    if(size>maxSize){await reader.cancel();throw Error()}
    chunks.push(value)
   }
   preview(JSON.parse(await new Blob(chunks).text()))
  }catch{
   openPanel()
   status.textContent='链接无法读取，请重新生成或使用文件传输。'
  }
 }
 const direct=createPeerSync({
  snapshot,validate,merge,save,counts,show,body,status,drawCode,
  refresh:()=>go(mode,c),
  close:()=>panel.close()
 })
 function switchMode(peerMode){
  direct.stop()
  $('#manualMode').setAttribute('aria-pressed',!peerMode)
  $('#peerMode').setAttribute('aria-pressed',peerMode)
 }
 $('#manualMode').onclick=openPanel
 $('#peerMode').onclick=()=>{
  switchMode(true)
  direct.home()
 }
 $('#transfer').onclick=openPanel
 panel.querySelector('.noteHead button').onclick=()=>panel.close()
 panel.onclose=()=>{
  if(!panel.open){
   direct.stop()
   body.replaceChildren()
  }
 }
 window.addEventListener('pagehide',direct.stop)
 window.addEventListener('hashchange',receive)
 receive()
})()
