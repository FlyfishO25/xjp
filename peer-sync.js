// PeerJS handles signaling and ICE. The application protocol uses one ordered
// WebRTC data channel per pairing, with a secret that stays in the URL fragment.
function createPeerSync(store){
 const {show,body,status,counts,snapshot}=store
 const prefix='https://flyfisho25.github.io/xjp/#pair='
 const invitation=/^([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.([a-f0-9]{64})$/
 const encoder=new TextEncoder()
 const chunkSize=16*1024
 const limit=16*1024*1024
 const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
 const scripts=new Map()
 let active=null

 function load(path){
  if(!scripts.has(path)){
   scripts.set(path,new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=path
    script.onload=resolve
    script.onerror=()=>{
     scripts.delete(path)
     reject(new Error('组件加载失败，请检查网络后重试。'))
    }
    document.head.append(script)
   }))
  }
  return scripts.get(path)
 }

 function stop(){
  const session=active
  active=null
  if(!session)return
  clearTimeout(session.timer)
  cancelAnimationFrame(session.frame)
  session.stream?.getTracks().forEach(track=>track.stop())
  session.peer?.destroy()
 }

 function home(){
  stop()
  show('<p>'+counts(snapshot())+'</p>'+
   '<div class="row"><button class="primary" id="hostPair">生成配对码</button><button id="scanPair">扫一扫</button></div>'+
   '<small>在另一台设备选择「扫一扫」。配对后自动合并两端的笔记与进度，同一项以较新的修改为准，删除也会同步。</small>'+
   '<small class="peerHint">请保持两端页面打开。通过 PeerJS Cloud 建立连接，网络受限时可切回普通同步。</small>')
  $('#hostPair').onclick=()=>connect()
  $('#scanPair').onclick=scan
 }

 function invite(token){
  if(!invitation.test(token)){
   home()
   status.textContent='配对链接无效，请重新扫码。'
   return
  }
  // External links require a deliberate action before sharing local records.
  show('<p>与另一台设备双向同步？</p><small>两端将交换划线、批注和复习进度，并同步删除操作。请确认配对码来自自己的设备。</small>'+
   '<div class="row"><button class="primary" id="joinPair">连接并合并</button><button id="cancelPair">取消</button></div>')
  $('#joinPair').onclick=()=>connect(token)
  $('#cancelPair').onclick=store.close
 }

 async function scan(){
  stop()
  const session=active={}
  show('<video class="pairCamera" playsinline muted autoplay></video><small>将另一台设备的 WebRTC 配对码放入画面，识别后自动同步。</small>'+
   '<div class="row"><button id="cancelPair">取消扫码</button></div>')
  $('#cancelPair').onclick=home
  const video=body.querySelector('video')
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
   if(active!==session){stream.getTracks().forEach(track=>track.stop());return}
   session.stream=stream
   video.srcObject=stream
   await Promise.all([video.play(),load('vendor/jsQR-1.4.0.js')])
   if(active!==session)return
   const canvas=document.createElement('canvas')
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   let last=0
   function check(now){
    if(active!==session)return
    if(video.readyState>=2&&now-last>160){
     last=now
     const scale=Math.min(1,850/Math.max(video.videoWidth,video.videoHeight))
     canvas.width=Math.round(video.videoWidth*scale)
     canvas.height=Math.round(video.videoHeight*scale)
     ctx.drawImage(video,0,0,canvas.width,canvas.height)
     const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
     const result=jsQR(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'})
     if(result){
      const token=result.data.slice(prefix.length)
      if(result.data.startsWith(prefix)&&invitation.test(token)){
       connect(token)
       return
      }
      status.textContent='请扫描「WebRTC 直连」中的配对码。'
     }
    }
    session.frame=requestAnimationFrame(check)
   }
   session.frame=requestAnimationFrame(check)
  }catch{
   if(active!==session)return
   home()
   status.textContent='无法启动扫码。可以用系统相机扫码，或在此设备打开配对链接。'
  }
 }

 function displayCode(token){
  const link=prefix+token
  show('<small>另一台设备打开「同步 → WebRTC 直连 → 扫一扫」。配对码仅供本人使用，3 分钟内有效。</small>'+
   '<div id="pairCode"></div><div class="row"><button id="copyPair">复制配对链接</button><button id="cancelPair">取消配对</button></div>')
  const canvas=store.drawCode(link)
  canvas.setAttribute('aria-label','一次性 WebRTC 配对码')
  $('#pairCode').append(canvas)
  $('#cancelPair').onclick=home
  $('#copyPair').onclick=async event=>{
   const button=event.currentTarget
   try{
    await navigator.clipboard.writeText(link)
    button.textContent='已复制'
   }catch{
    if(!button.isConnected)return
    const field=document.createElement('textarea')
    field.readOnly=true
    field.value=link
    body.append(field)
    field.select()
    button.disabled=true
   }
  }
 }

 function waiting(message){
  show('<p id="pairStep" role="status"></p><progress class="pairProgress"></progress>'+
   '<div class="row"><button id="cancelPair">取消</button></div>')
  $('#pairStep').textContent=message
  $('#cancelPair').onclick=home
 }

 async function connect(token){
  stop()
  const session=active={}
  const host=!token
  function fail(reason){
   if(active!==session)return
   const saved=session.saved
   stop()
   show('<p>同步未完成</p><small id="pairError"></small>'+
    '<div class="row"><button id="retryPair" class="primary">重新配对</button><button id="backPair">返回</button></div>')
   $('#pairError').textContent=saved?'本机已保存，尚未确认对方状态。请重新配对核对记录。':reason
   $('#retryPair').onclick=host?()=>connect():scan
   $('#backPair').onclick=home
  }
  function timeout(ms,message){
   clearTimeout(session.timer)
   session.timer=setTimeout(()=>fail(message),ms)
  }
  waiting('正在连接配对服务…')
  timeout(25000,'配对服务连接超时，请检查网络或切换普通同步。')
  try{
   if(!window.RTCPeerConnection||!crypto.subtle||!crypto.randomUUID)throw Error()
   await load('vendor/peerjs-1.5.5.min.js')
   if(active!==session)return
   const id=crypto.randomUUID()
   if(host)token=id+'.'+hex(crypto.getRandomValues(new Uint8Array(32)))
   const [,target,secret]=invitation.exec(token)
   const peer=session.peer=new Peer(id,{secure:true,debug:0})
   const label='xjp-study-v1'
   function attach(conn){
    if(session.conn||conn.label!==label){conn.close();return}
    session.conn=conn
    waiting('正在建立 WebRTC 连接…')
    timeout(35000,'设备无法连接。请确认双方在线，尝试同一 Wi-Fi 或切换普通同步。')
    conn.on('error',()=>fail('传输失败，请重新配对。'))
    conn.on('close',()=>fail('连接已断开，请重新配对。'))
    conn.once('open',async()=>{
     if(active!==session)return
     session.connected=true
     const renew=()=>timeout(45000,'传输等待超时，请重新配对。')
     renew()
     try{
      await exchange(session,host,secret,renew)
      if(active!==session)return
      // Allow the final acknowledgement to drain before releasing the channel.
      active=null
      clearTimeout(session.timer)
      setTimeout(()=>peer.destroy(),1500)
      show('<p>两台设备已同步</p><small>'+counts(snapshot())+'</small>'+
       '<div class="row"><button class="primary" id="finishPair">完成</button></div>')
      $('#finishPair').onclick=store.close
     }catch(error){
      fail(error instanceof SyncError?error.message:'配对校验或传输失败，请重新配对。')
     }
    })
   }
   peer.on('error',error=>{
    if(session.connected&&['network','socket-closed','socket-error'].includes(error.type))return
    fail(error.type==='peer-unavailable'?'配对码已失效，请在另一台设备重新生成。':'配对服务暂时不可用，请重试或切换普通同步。')
   })
   peer.on('connection',conn=>{
    if(!host||active!==session){conn.close();return}
    attach(conn)
   })
   peer.once('open',()=>{
    if(active!==session)return
    if(host){
     displayCode(token)
     timeout(180000,'配对码已过期，请重新生成。')
    }else{
     attach(peer.connect(target,{label,reliable:true,serialization:'raw'}))
    }
   })
  }catch{
   fail('无法启动 WebRTC，请检查网络并使用支持 WebRTC 的浏览器。')
  }
 }

 class SyncError extends Error {}

 // Authenticate both DTLS endpoints with the QR secret before any records leave
 // the device. Role and certificate order prevent reflection of the same proof.
 async function authenticate(conn,secret,host,send,read){
  const pc=conn.peerConnection
  function fingerprint(desc){
   const match=desc.sdp.match(/^a=fingerprint:sha-256 ([a-f0-9:]+)\r?$/im)
   if(!match)throw new SyncError('无法验证连接，请使用普通同步。')
   return match[1].toUpperCase()
  }
  const local=fingerprint(pc.localDescription)
  const remote=fingerprint(pc.remoteDescription)
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
  const proof=(sender,a,b)=>encoder.encode(['xjp-study-v1',sender,a,b].join('|'))
  send(await crypto.subtle.sign('HMAC',key,proof(host,local,remote)))
  const other=await read()
  if(!(other instanceof ArrayBuffer)||other.byteLength!==32||
     !await crypto.subtle.verify('HMAC',key,other,proof(!host,remote,local))){
   throw new SyncError('配对码与当前设备不匹配，请重新扫码。')
  }
 }

 async function exchange(session,host,secret,renew){
  const conn=session.conn
  const channel=conn.dataChannel
  function check(){
   if(active!==session||channel.readyState!=='open')throw new SyncError('连接已断开。')
  }
  const send=data=>{check();channel.send(data)}
  const reader=new ReadableStream({
   start(controller){
    conn.on('data',data=>{
     if(active!==session)return
     if(controller.desiredSize<=0){conn.close();return}
     controller.enqueue(data)
    })
    conn.once('close',()=>controller.close())
   }
  },{highWaterMark:limit/chunkSize+10}).getReader()
  async function read(){
   const {done,value}=await reader.read()
   check()
   if(done)throw new SyncError('连接已断开。')
   renew()
   return value
  }
  $('#pairStep').textContent='正在验证配对码…'
  await authenticate(conn,secret,host,send,read)
  check()
  const initial=snapshot()
  store.validate(initial)
  const original=JSON.stringify(initial)
  const bytes=encoder.encode(original)
  if(bytes.length>limit)throw new SyncError('记录超出传输上限，请使用文件同步。')
  $('#pairStep').textContent='正在交换学习记录…'
  const progress=body.querySelector('progress')
  let sent=0,received=0
  send(String(bytes.length))
  const size=Number(await read())
  if(!Number.isSafeInteger(size)||size<1||size>limit)throw Error()
  const incoming=new Uint8Array(size)
  progress.max=size+bytes.length
  async function upload(){
   while(sent<bytes.length){
    // Keep the browser send queue small on slower mobile networks.
    while(channel.bufferedAmount>256*1024){
     await new Promise(resolve=>setTimeout(resolve,20))
     check()
    }
    const chunk=bytes.subarray(sent,sent+chunkSize)
    send(chunk)
    sent+=chunk.length
    progress.value=sent+received
    renew()
   }
  }
  async function download(){
   while(received<size){
    const chunk=await read()
    if(!(chunk instanceof ArrayBuffer)||chunk.byteLength!==Math.min(chunkSize,size-received))throw Error()
    incoming.set(new Uint8Array(chunk),received)
    received+=chunk.byteLength
    progress.value=sent+received
   }
  }
  await Promise.all([upload(),download()])
  check()
  $('#pairStep').textContent='正在核对合并结果…'
  const remote=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(incoming))
  store.validate(remote)
  // The same input order on both ends also resolves equal timestamps and
  // legacy entries without timestamps deterministically.
  const merged=host?store.merge(initial,remote):store.merge(remote,initial)
  const digest=hex(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(merged))))
  function unchanged(){
   check()
   if(JSON.stringify(snapshot())!==original)throw new SyncError('同步期间本机记录有变化，请重新配对。')
  }
  unchanged()
  send('ready:'+digest)
  if(await read()!=='ready:'+digest)throw new SyncError('双方合并结果不一致，请刷新页面后重试。')
  unchanged()
  try{store.save(merged)}
  catch{throw new SyncError('本机存储空间不足，无法保存合并结果。')}
  session.saved=true
  store.refresh()
  send('saved')
  if(await read()!=='saved')throw Error()
 }
 return {home,invite,stop}
}
