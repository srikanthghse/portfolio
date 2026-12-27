const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)]
document.documentElement.classList.add('js')

// Menu
const menu = $('#menu'), nav = $('#nav')
menu.hidden = false
const showMenu = open => {
  nav.classList.toggle('show', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.textContent = open ? 'Close' : 'Menu'
}
menu.onclick = () => showMenu(!nav.classList.contains('show'))
nav.addEventListener('click', e => { if (e.target.closest('a')) showMenu(false) })
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('show')) { showMenu(false); menu.focus() }
})

// Underline the section being read. It stays on until the next one arrives.
const links = all('#nav a')
const watched = links.map(a => ({a, el: a.hash === '#home' ? $('.hero') : $(a.hash)}))
function markSection() {
  const line = innerHeight * .4
  let now = watched[0]
  for (const w of watched) if (w.el.getBoundingClientRect().top <= line) now = w
  // The last section is short, so the end of the page counts as Contact
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4) now = watched.at(-1)
  for (const w of watched) {
    if (w === now) w.a.setAttribute('aria-current', 'true')
    else w.a.removeAttribute('aria-current')
  }
}
addEventListener('scroll', markSection, {passive: true})
addEventListener('resize', markSection)
markSection()

// Everything plays by itself from the moment the page opens
const root = document.documentElement, onMotion = [], moving = () => true, mode = 'full'
root.classList.add('go')
const bar = $('.bar'), solid = () => bar.classList.toggle('solid', scrollY > 40)
addEventListener('scroll', solid, {passive: true}); solid()

// Opening slideshow. A band of warm light crosses the screen as each photo fades into the next.
const sweep = document.createElement('div'); sweep.className = 'sweep'; $('.top').append(sweep)
const slideshow = $('.show'), track = $('.track'), slides = all('.slide')
const HOLD = 6500
let at = 0, onScreen = true, timer, startX = null, startY = 0
function go(i, fade = true) {
  i = (i + slides.length) % slides.length
  if (fade && i !== at) { sweep.classList.remove('run'); void sweep.offsetWidth; sweep.classList.add('run') }
  slides.forEach((s, n) => {
    s.classList.toggle('old', fade && n === at && n !== i)
    s.classList.toggle('now', n === i)
    s.classList.toggle('fade', fade && n === i)
    s.inert = n !== i
  })
  at = i
}
function wait() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const reading = slideshow.querySelector(':focus-visible')
    if (mode !== 'still' && onScreen && !document.hidden && startX === null && !reading) {
      await slides[(at + 1) % slides.length].querySelector('.photo img').decode().catch(() => {})
      go(at + 1)
    }
    wait()
  }, HOLD)
}
track.addEventListener('keydown', e => {
  if (e.target !== track || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
  e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1)); wait()
})
track.addEventListener('touchstart', e => { startX = e.touches[0].clientX; startY = e.touches[0].clientY }, {passive: true})
track.addEventListener('touchend', e => {
  const x = e.changedTouches[0].clientX - startX, y = e.changedTouches[0].clientY - startY
  startX = null
  if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y)) go(at + (x < 0 ? 1 : -1))
  wait()
})
track.addEventListener('touchcancel', () => { startX = null; wait() })
new IntersectionObserver(e => { onScreen = e[0].isIntersecting }, {threshold: .15}).observe(slideshow)
for (const s of slides) {
  const im = s.querySelector('img'), box = document.createElement('div'), glow = new Image()
  im.loading = 'eager'; box.className = 'photo'; im.before(box); box.append(im)
  glow.className = 'glow'; glow.alt = ''; glow.src = im.getAttribute('src').replace('hero-', 'glow-'); box.before(glow)
}
go(0, false); wait()

// Globe: the four countries are lit; everywhere else is dim
function makeGlobe() {
  const box = $('.globe'), cv = document.createElement('canvas'), c = cv.getContext('2d'), links = all('.route a')
  box.append(cv)
  const read = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); const n = new Int16Array(a.buffer), o = new Float32Array(n.length / 2 * 3)
    for (let i = 0; i < n.length / 2; i++) o.set(xyz(n[i * 2] / 100, n[i * 2 + 1] / 100), i * 3); return o }
  const R = Math.PI / 180, xyz = (lon, lat) => [Math.cos(lat * R) * Math.sin(lon * R), Math.sin(lat * R), Math.cos(lat * R) * Math.cos(lon * R)]
  const land = read(LAND), lit = read(LIT), ends = LIT_COUNT.map((_, i) => LIT_COUNT.slice(0, i + 1).reduce((a, b) => a + b))
  const pins = [[80, 20], [51.4, 25.4], [45, 24.5], [-101, 39.5]], view = [[72, 14], [54, 18], [44, 18], [-92, 28]]
  let lon = view[0][0] - 50, lat = 10, on = 0, seen = false, raf = 0, W = 0, H = 0, hop = 0, held = false, glow = [1, 0, 0, 0], last = 0
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); if (!moving()) { [lon, lat] = view[on]; paint() } }
  const arc = (a, b) => { const p = xyz(...a), q = xyz(...b), g = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), out = []
    for (let i = 0; i <= 60; i++) { const f = i / 60, s = Math.sin(g), x = Math.sin((1 - f) * g) / s, y = Math.sin(f * g) / s, l = 1 + Math.sin(f * Math.PI) * Math.min(.2, g * .2); out.push([0, 1, 2].map(k => (p[k] * x + q[k] * y) * l)) } return out }
  const arcs = [0, 1, 2].map(i => arc(pins[i], pins[i + 1]))
  function paint() {
    const r = Math.min(W, H) * .43, x0 = W * .5, y0 = H * .5, sl = Math.sin(lon * R), cl = Math.cos(lon * R), sa = Math.sin(lat * R), ca = Math.cos(lat * R)
    const turn = (x, y, z) => { const X = x * cl - z * sl, Z = x * sl + z * cl; return [X, y * ca - Z * sa, y * sa + Z * ca] }
    c.clearRect(0, 0, W, H)
    let g = c.createRadialGradient(x0, y0, r * .82, x0, y0, r * 1.22); g.addColorStop(0, '#1e3a6600'); g.addColorStop(.42, '#5b8fd04d'); g.addColorStop(1, '#1e3a6600'); c.fillStyle = g; c.fillRect(0, 0, W, H)
    g = c.createRadialGradient(x0 - r * .35, y0 - r * .45, r * .1, x0, y0, r); g.addColorStop(0, '#142747'); g.addColorStop(1, '#070d1a'); c.fillStyle = g; c.beginPath(); c.arc(x0, y0, r, 0, 7); c.fill()
    const s = Math.max(1.5, r / 210)
    c.fillStyle = '#a9c8ee'
    for (let i = 0; i < land.length; i += 3) { const [X, Y, Z] = turn(land[i], land[i + 1], land[i + 2]); if (Z < .02) continue; c.globalAlpha = .26 + Z * .5; const q = s * (.55 + Z * .5); c.fillRect(x0 + X * r - q / 2, y0 - Y * r - q / 2, q, q) }
    c.fillStyle = '#ffb648'; let k = 0
    for (let i = 0; i < lit.length / 3; i++) { while (i >= ends[k]) k++; const [X, Y, Z] = turn(lit[i * 3], lit[i * 3 + 1], lit[i * 3 + 2]); if (Z < .02) continue; c.globalAlpha = (.4 + .6 * glow[k]) * (.35 + Z * .65); const q = s * (.72 + glow[k] * .5) * (.6 + Z * .5); c.fillRect(x0 + X * r - q / 2, y0 - Y * r - q / 2, q, q) }
    c.lineCap = 'round'
    arcs.forEach((a, n) => { const full = n < on ? 1 : 0; c.strokeStyle = '#ffe0ad'; c.lineWidth = Math.max(1.4, r / 260); c.globalAlpha = full ? .9 : .22; c.beginPath(); let pen = false
      for (const pt of a) { const [X, Y, Z] = turn(...pt); if (Z < 0 && X * X + Y * Y < 1) { pen = false; continue } pen ? c.lineTo(x0 + X * r, y0 - Y * r) : c.moveTo(x0 + X * r, y0 - Y * r); pen = true } c.stroke() })
    pins.forEach((p, n) => { const [X, Y, Z] = turn(...xyz(...p)); if (Z < .05 || glow[n] < .05) return; const x = x0 + X * r, y = y0 - Y * r, w = r * .16; c.globalAlpha = glow[n] * .75; g = c.createRadialGradient(x, y, 0, x, y, w); g.addColorStop(0, '#ffd99a'); g.addColorStop(.25, '#ffb64866'); g.addColorStop(1, '#ffb64800'); c.fillStyle = g; c.fillRect(x - w, y - w, 2 * w, 2 * w) })
    c.globalAlpha = 1
  }
  function tick(now) {
    raf = 0; if (!seen || document.hidden || !moving()) return
    const dt = Math.min(50, now - (last || now)); last = now; const e = 1 - Math.exp(-dt / 620)
    let d = view[on][0] - lon; d = ((d + 540) % 360) - 180
    lon += d * e; lat += (view[on][1] + Math.sin(now / 2600) * 2 - lat) * e
    glow = glow.map((g, i) => g + ((i === on ? 1 : 0) - g) * e)
    paint(); raf = requestAnimationFrame(tick)
  }
  const wake = () => { last = 0; if (!raf) raf = requestAnimationFrame(tick) }
  const pick = i => { on = i; links.forEach((a, n) => a.classList.toggle('on', n === i)); if (!moving()) { [lon, lat] = view[i]; glow = [0, 1, 2, 3].map(n => +(n === i)); paint() } }
  links.forEach((a, i) => { a.addEventListener('pointerenter', () => { held = true; pick(i) }); a.addEventListener('pointerleave', () => { held = false }); a.addEventListener('focus', () => { held = true; pick(i) }); a.addEventListener('blur', () => { held = false }) })
  setInterval(() => { if (seen && !held && !document.hidden && mode !== 'still') pick((on + 1) % 4) }, 3600)
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) { if (moving()) wake(); else paint() } }, {threshold: .1}).observe(box)
  new ResizeObserver(size).observe(box); document.addEventListener('visibilitychange', wake)
  onMotion.push(() => { if (moving()) wake(); else pick(on) })
  size(); pick(0)
}
makeGlobe()
// Small drawn icons for the certificate viewer
const icon = (d, name) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', name); b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="' + d + '"/></svg>'; return b }
const arrow = {back: 'M15 5l-7 7 7 7', on: 'M9 5l7 7-7 7', shut: 'M6 6l12 12M18 6L6 18'}

// Project filter
const jobs = all('.jobs details'), buttons = all('.filters button')
$('.tools-bar').hidden = false
function show(type) {
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.show === type))
  for (const j of jobs) j.hidden = type !== 'all' && j.dataset.type !== type
  for (const p of all('.place')) p.hidden = !p.querySelector('details:not([hidden])')
  $('#count').textContent = jobs.filter(j => !j.hidden).length + ' projects shown'
}
// Keep the reader's place: stay on the same country, or go to the start if it's filtered out
const phead = $('.phead'), toolsBar = $('.tools-bar')
for (const b of buttons) b.onclick = () => {
  const edge = b.getBoundingClientRect().bottom + 30
  const here = all('.place:not([hidden])').findLast(p => p.getBoundingClientRect().top < edge)
  const before = here && here.getBoundingClientRect().top
  show(b.dataset.show)
  if (!here) return
  if (here.hidden) $('#projects').scrollIntoView({behavior: 'instant'})
  else scrollBy({top: here.getBoundingClientRect().top - before, behavior: 'instant'})
}
// A thin line under the bar, only while it is stuck
const markStuck = () => {
  const top = bar.offsetHeight
  for (const el of [phead, toolsBar]) {
    const r = el.getBoundingClientRect()
    el.classList.toggle('stuck', getComputedStyle(el).position === 'sticky' && r.top <= top + 1 && $('#projects').getBoundingClientRect().top < top - 16)
  }
}
addEventListener('scroll', markStuck, {passive: true})

// Links to a project open it. Addresses from the earlier site keep working.
const moved = {'#construction': '#projects', '#analytics-projects': '#projects'}
function openTarget() {
  const id = moved[location.hash] || location.hash
  const el = id.length > 1 && document.getElementById(id.slice(1))
  if (!el) return
  if (el.matches('details')) {
    if (el.hidden) show('all')
    el.open = true
    el.querySelector('summary').focus({preventScroll: true})
  }
  requestAnimationFrame(() => el.scrollIntoView())
}
addEventListener('hashchange', openTarget)
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]')
  if (a && a.hash === location.hash) openTarget()
})

// Sample tracker. Every name and number here is invented.
const start = () => [
  ['Building 1', ['Avery', 'Blake']], ['Building 2', ['Casey', 'Devon', 'Ellis', 'Frankie']],
  ['Building 3', ['Harper']], ['Building 4', ['Jordan', 'Kai', 'Logan']], ['Staff', ['Morgan']]
].map(([name, people]) => ({name, size: 8, people: people.map(p => ({p, done: false}))}))
let areas = start(), picked = 1
const left = a => a.people.filter(p => !p.done).length
const tag = (n, cls, text) => { const e = document.createElement(n); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
const rows = areas.map((a, i) => {
  const b = tag('button', 'area'); b.type = 'button'
  const dots = tag('span', 'dots'); dots.setAttribute('aria-hidden', 'true')
  for (let n = 0; n < a.size; n++) dots.append(tag('i'))
  b.append(tag('b', '', a.name), dots, tag('span', 'left'))
  b.onclick = () => { picked = i; people(); totals() }
  $('#areas').append(b)
  return b
})
function totals() {
  const out = areas.reduce((n, a) => n + left(a), 0), of = areas.reduce((n, a) => n + a.size, 0)
  $('#total').textContent = out ? `${of - out} of ${of} submitted. ${out} still to follow up.` : `All ${of} submitted. Nobody to follow up.`
  areas.forEach((a, i) => {
    const l = left(a)
    rows[i].setAttribute('aria-pressed', String(i === picked));
    [...rows[i].querySelectorAll('i')].forEach((d, n) => d.classList.toggle('in', n < a.size - l))
    rows[i].querySelector('.left').textContent = l ? l + ' to do' : 'All in'
  })
  const a = areas[picked], l = left(a)
  $('#area-name').textContent = a.name
  $('#area-note').textContent = l ? `${a.size - l} of ${a.size} submitted. Raise it with ${a.people.filter(p => !p.done).map(p => p.p).join(', ')} at the next crew talk.` : `All ${a.size} submitted this week.`
}
function people() {
  $('#people').replaceChildren(...areas[picked].people.map(p => {
    const li = tag('li'), label = tag('label', p.done ? 'done' : ''), box = tag('input'), state = tag('span', '', p.done ? 'Submitted' : 'Not submitted')
    box.type = 'checkbox'; box.checked = p.done
    box.onchange = () => { p.done = box.checked; label.classList.toggle('done', p.done); state.textContent = p.done ? 'Submitted' : 'Not submitted'; totals() }
    label.append(box, tag('b', '', p.p), state); li.append(label)
    return li
  }))
}
$('#reset').onclick = () => { areas = start(); people(); totals() }
people(); totals()
$('#tracker').hidden = false
if (location.hash) openTarget()

// Certificates open large, one at a time
const viewer = document.createElement('dialog'), big = document.createElement('img'), words = document.createElement('p'), spot = document.createElement('p')
const vBack = icon(arrow.back, 'Previous certificate'), vNext = icon(arrow.on, 'Next certificate'), vShut = icon(arrow.shut, 'Close')
const vBar = document.createElement('div'); vBar.className = 'vbar'; vBar.append(spot, vBack, vNext, vShut)
viewer.className = 'viewer'; viewer.setAttribute('aria-label', 'Certificate'); words.className = 'words-v'; words.setAttribute('aria-live', 'polite'); viewer.append(vBar, big, words); document.body.append(viewer)
let set = [], nth = 0
const look = n => { nth = (n + set.length) % set.length; const i = set[nth]; big.src = i.src; big.width = i.getAttribute('width'); big.height = i.getAttribute('height'); big.alt = i.alt; words.textContent = i.alt.replace(/(, awarded to|,) Srikanth Gubbala[.]$/, '.'); spot.textContent = (nth + 1) + ' of ' + set.length }
const openView = (group, n, fly) => {
  const open = () => { set = group; look(n); viewer.showModal() }
  if (!fly || !moving() || !document.startViewTransition) return open()
  group[n].style.viewTransitionName = 'cert'
  const v = document.startViewTransition(() => { group[n].style.viewTransitionName = ''; open(); big.style.viewTransitionName = 'cert' })
  v.finished.finally(() => { big.style.viewTransitionName = '' })
}
vBack.onclick = () => look(nth - 1); vNext.onclick = () => look(nth + 1); vShut.onclick = () => viewer.close()
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close() })
viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') look(nth - 1); if (e.key === 'ArrowRight') look(nth + 1) })
for (const wall of all('.awards, .credwall')) {
  const group = [...wall.querySelectorAll('img')]
  group.forEach((i, n) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-haspopup', 'dialog'); i.before(b); b.append(i); if (wall.matches('.awards')) b.onclick = () => openView(group, n) })
  if (wall.matches('.credwall')) reel(wall, group)
}
// Certificate slideshow: moves on by itself, waits while someone points at it, and can be dragged, tapped or moved with the arrow keys
function reel(wall, imgs) {
  const items = [...wall.children], N = items.length, note = tag('div', 'reel-note'), name = tag('p'), spot = tag('span', 'spot')
  let mid = 0, seen = false, x0 = null, moved = 0
  note.append(name, spot); wall.after(note)
  wall.tabIndex = 0; wall.setAttribute('aria-label', 'Certificates. Use the left and right arrow keys')
  const place = () => {
    items.forEach((li, n) => {
      let d = ((n - mid) % N + N) % N; if (d > N / 2) d -= N
      const a = Math.abs(d), far = a > 3, b = li.firstElementChild
      li.style.transform = moving() ? `translateX(${Math.sign(d) * (a ? 58 + (a - 1) * 34 : 0)}%) translateZ(${-a * 130}px) rotateY(${-Math.sign(d) * Math.min(a, 1) * 42}deg)` : `translateX(${Math.sign(d) * (a ? 78 + (a - 1) * 30 : 0)}%) scale(${1 - a * .18})`
      li.style.zIndex = 10 - a; li.style.opacity = far ? 0 : 1; li.style.visibility = far ? 'hidden' : 'visible'
      li.classList.toggle('mid', !d); b.tabIndex = d ? -1 : 0
      if (a <= 4) imgs[n].loading = 'eager'
    })
    name.textContent = imgs[mid].alt.replace(/(, awarded to|,) Srikanth Gubbala[.]$/, '.'); spot.textContent = (mid + 1) + ' of ' + N
  }
  const to = n => { mid = (n + N) % N; place(); again() }
  let t; const again = (ms = 3800) => { clearTimeout(t); t = setTimeout(() => { if (seen && !document.hidden && mode !== 'still' && !viewer.open && !wall.matches(':focus-within:has(:focus-visible),:focus-visible')) to(mid + 1); else again(700) }, ms) }
  imgs.forEach((im, n) => { im.draggable = false; im.parentElement.onclick = () => { if (moved > 8) return; if (n === mid) openView(imgs, n, true); else to(n) } })
  wall.addEventListener('pointerleave', () => { x0 = null })
  wall.addEventListener('pointerdown', e => { x0 = e.clientX; moved = 0 })
  wall.addEventListener('pointermove', e => { if (x0 !== null) moved = Math.max(moved, Math.abs(e.clientX - x0)) })
  wall.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) to(mid + (d < 0 ? 1 : -1)) })
  wall.addEventListener('pointercancel', () => { x0 = null })
  wall.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); const inside = document.activeElement !== wall; to(mid + (e.key === 'ArrowRight' ? 1 : -1)); if (inside) items[mid].firstElementChild.focus({preventScroll: true}) })
  new IntersectionObserver(e => { seen = e[0].isIntersecting }, {threshold: .35}).observe(wall)
  onMotion.push(place); place(); again()
}
const proof = {'Accident Investigation': 'oregon', 'NFPA 70E': 'nfpa', 'Personnel Safety': 'psms', 'OSHA 30': 'osha30', 'ISO 45001': 'iso', 'ESG Reporting': 'esg', 'First Aid': 'aha', 'Managing Safely': 'iosh', 'Fire Risk': 'fire'}
const shown = all('.credwall').find(w => w.querySelector('[src*=cred-iso]')).querySelectorAll('img')
for (const row of all('.creds li')) { const title = row.querySelector('b').textContent, key = Object.keys(proof).find(k => title.includes(k)), n = key ? [...shown].findIndex(i => i.src.includes('cred-' + proof[key] + '.')) : -1; if (n < 0) continue; const b = document.createElement('button'); b.type = 'button'; b.className = 'see'; b.textContent = 'View'; b.setAttribute('aria-label', 'View certificate: ' + title); b.setAttribute('aria-haspopup', 'dialog'); b.onclick = () => openView([...shown], n); row.append(b) }

// Contact form writes an email draft on the visitor's own device
const form = $('form'), line = $('#status'), to = 'srigubbala11@gmail.com'
form.hidden = false
const draft = () => {
  const f = new FormData(form)
  return f.get('message').trim() + '\n\n' + f.get('person').trim() + '\n' + f.get('email').trim()
}
form.onsubmit = e => {
  e.preventDefault()
  location.href = 'mailto:' + to + '?subject=' + encodeURIComponent('Portfolio inquiry from ' + form.elements.person.value.trim()) + '&body=' + encodeURIComponent(draft())
  line.textContent = 'Send the draft from your email app. If it didn’t open, copy the message and email ' + to + '.'
}
$('#copy').onclick = async () => {
  if (!form.reportValidity()) return
  try {
    await navigator.clipboard.writeText(draft())
    line.textContent = 'Message copied. Paste it into an email to ' + to + '.'
  } catch {
    const t = form.elements.message
    t.focus(); t.select()
    line.textContent = 'Copying is blocked here. Your message is selected, so copy it by hand and email ' + to + '.'
  }
}

for (const f of onMotion) f()
