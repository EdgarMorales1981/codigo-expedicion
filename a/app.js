(() => {
  const $ = selector => document.querySelector(selector)
  const all = selector => [...document.querySelectorAll(selector)]
  document.documentElement.classList.add('js')
  const nav = $('#links'), menu = $('#menu'), modal = $('#modal'), body = $('#inside')
  function openMenu(state) {
    nav.classList.toggle('opened', state)
    menu.setAttribute('aria-expanded', String(state))
  }
  menu.addEventListener('click', () => openMenu(!nav.classList.contains('opened')))
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) openMenu(false)
  })
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && nav.classList.contains('opened')) {
      openMenu(false)
      menu.focus()
    }
  })
  const headings = all('main>section[id]')
  function onScroll() {
    const footerInView = (innerHeight + scrollY >= document.documentElement.scrollHeight - 28)
    const active = footerInView ? 'contacto' : headings.filter(h=>h.getBoundingClientRect().top <= innerHeight*.3).pop()?.id
    all('header a[href^="#"]').forEach(a => {
      if(a.hash==='#'+active) a.setAttribute('aria-current','location')
      else a.removeAttribute('aria-current')
    })
  }
  window.addEventListener('scroll', onScroll, {passive:true})
  onScroll()
  const search = $('#search'), tabs = all('.filters button'), cards=all('#educacion .course')
  let category='all'
  const normalized = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  function filter() {
    const text=normalized(search.value.trim())
    let n=0
    cards.forEach(c => {
      const show=(category==='all'||c.dataset.category===category)&&(text==='c'?c.querySelector('h3').textContent==='C':normalized(c.dataset.search).includes(text))
      c.hidden=!show
      if(show)n++
    })
    tabs.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.id===category)))
    $('#none').hidden=n!==0
    $('#count').textContent=n+' / '+cards.length
  }
  tabs.forEach(b=>b.addEventListener('click',()=>{category=b.dataset.id;filter()}))
  search.addEventListener('input',filter)
  $('#reset').onclick=()=>{search.value='';category='all';filter();search.focus()}
  function copyEmail(){
    const email=$('#mail').textContent.trim()
    const status=$('#copy-status')
    const select=()=>{
      const r=document.createRange()
      r.selectNodeContents($('#mail'))
      const s=getSelection()
      s.removeAllRanges(); s.addRange(r)
      try{if(document.execCommand('copy')){s.removeAllRanges();return true}}catch{}
      return false
    }
    ;(async()=>{
      let copied=false
      try{await navigator.clipboard.writeText(email);copied=true}catch{copied=select()}
      status.textContent=copied?status.dataset.done:status.dataset.copy
      clearTimeout(copyEmail.timer)
      copyEmail.timer=setTimeout(()=>status.textContent='',3700)
    })()
  }
  $('#copy').addEventListener('click',copyEmail)
  let from
  function reveal(trigger) {
    if(!modal.open) {
      from=trigger
      modal.showModal()
      modal.scrollTop=0
      document.documentElement.classList.add('dialog-active')
      $('#close').focus({preventScroll:true})
    }
  }
  document.addEventListener('htmx:afterSwap',e=>{
    if(e.detail.target!==body)return
    const title=body.querySelector('h1#dialog-title')
    if(title){
      const h=document.createElement('h2')
      h.id=title.id
      h.textContent=title.textContent
      title.replaceWith(h)
    }
    reveal(e.detail.requestConfig.elt)
  })
  document.addEventListener('htmx:responseError',e=>{
    const link=e.detail.requestConfig.elt
    if(link?.href)location.assign(link.href)
  })
  $('#close').onclick=()=>modal.close()
  modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
  modal.addEventListener('close',()=>{
    const video=body.querySelector('video')
    if(video){video.pause();video.removeAttribute('src');video.load()}
    body.replaceChildren()
    document.documentElement.classList.remove('dialog-active')
    if(from)from.focus({preventScroll:true})
  })
  document.querySelector('.installLink').addEventListener('click',()=>{$('details.help').open=true})
  const language=$('#language')
  if(language)language.addEventListener('click',()=>{language.hash=location.hash})
  filter()
})()

