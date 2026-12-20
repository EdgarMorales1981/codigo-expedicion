document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-apk]')
 if(!b||b.disabled)return
 const {apk,parts,hash}=b.dataset,en=document.documentElement.lang==='en',original=b.textContent
 b.disabled=true
 try{
  const blocks=[]
  for(let i=1;i<=Number(parts);i++){
   b.textContent=(en?'Downloading ':'Descargando ')+Math.round((i-1)*100/parts)+'%'
   const r=await fetch('apk/'+apk+'.'+String(i).padStart(2,'0'))
   if(!r.ok)throw Error()
   blocks.push(await r.arrayBuffer())
  }
  b.textContent=en?'Checking…':'Verificando…'
  const file=new Blob(blocks,{type:'application/vnd.android.package-archive'})
  blocks.length=0
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))
  if(Array.from(sum,x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download=apk
  a.className=b.className
  a.textContent=en?'Save APK':'Guardar APK'
  if(b.isConnected)b.replaceWith(a)
  else document.body.appendChild(a)
  a.click()
  setTimeout(()=>{URL.revokeObjectURL(a.href);b.textContent=original;b.disabled=false;a.replaceWith(b)},120000)
 }catch(err){b.disabled=false;b.textContent=en?'Retry download':'Reintentar descarga'}
})
