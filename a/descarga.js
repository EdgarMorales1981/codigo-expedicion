(() => {
  const spanish = document.documentElement.lang === 'es'
  const label = (es, en) => spanish ? es : en
  let loading = false
  let result
  async function prepare(button) {
    const file = button.dataset.file
    const total = Number(button.dataset.count)
    const parts = []
    for (let i = 1; i <= total; i++) {
      button.textContent = label('Preparando ', 'Preparing ') + i + '/' + total
      const response = await fetch('apk/' + file + '.' + i, { cache: 'no-store' })
      if (!response.ok) throw Error('HTTP ' + response.status)
      parts.push(await response.arrayBuffer())
    }
    const blob = new Blob(parts, {type: 'application/vnd.android.package-archive'})
    parts.length = 0
    button.textContent = label('Verificando…', 'Verifying…')
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    if (hash !== button.dataset.sha256) throw Error('SHA-256')
    return URL.createObjectURL(blob)
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-file]')
    if (!button || loading) return
    loading = true
    const original = button.innerHTML
    const caption = button.getAttribute('aria-label')
    button.removeAttribute('aria-label')
    button.disabled = true
    try {
      if (!result) result = await prepare(button)
      const link = document.createElement('a')
      link.href = result
      link.download = button.dataset.file
      document.body.appendChild(link)
      link.click()
      link.remove()
      button.innerHTML = original
      button.setAttribute('aria-label', caption)
    } catch {
      button.textContent = label('Reintentar descarga', 'Retry download')
      button.setAttribute('aria-label', button.textContent)
    } finally {
      button.disabled = false
      loading = false
    }
  })
  window.addEventListener('pagehide', () => {
    if (result) URL.revokeObjectURL(result)
    result = undefined
  })
})()
