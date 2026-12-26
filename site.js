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

// Slideshow: cross-fades by itself. It waits while someone reads a caption or tabs in.
const slideshow = $('.show'), track = $('.track'), slides = all('.slide')
let at = 0, paused = matchMedia('(prefers-reduced-motion: reduce)').matches, onScreen = true, timer, startX = null, startY = 0
function go(i, fade = true) {
  i = (i + slides.length) % slides.length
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
    const reading = slideshow.querySelector('.cap:hover, :focus-visible')
    if (!paused && onScreen && !document.hidden && startX === null && !reading) {
      // Have the next photo ready, so it never fades in half loaded
      await slides[(at + 1) % slides.length].querySelector('img').decode().catch(() => {})
      go(at + 1)
    }
    wait()
  }, 4000)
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
new IntersectionObserver(e => { onScreen = e[0].isIntersecting }, {threshold: .4}).observe(slideshow)
for (const s of slides) s.querySelector('img').loading = 'eager'
go(0, false); wait()
// Slideshow buttons: previous, pause, next
const icon = (d, name) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', name); b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="' + d + '"/></svg>'; return b }
const arrow = {back: 'M15 5l-7 7 7 7', on: 'M9 5l7 7-7 7', shut: 'M6 6l12 12M18 6L6 18'}
const steer = document.createElement('div'), before = icon(arrow.back, 'Previous photo'), hold = icon('', 'Pause slideshow'), after = icon(arrow.on, 'Next photo')
steer.className = 'steer'; steer.append(before, hold, after); slideshow.prepend(steer)
const setPaused = v => { paused = v; hold.setAttribute('aria-label', v ? 'Play slideshow' : 'Pause slideshow'); hold.querySelector('path').setAttribute('d', v ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14') }
setPaused(paused)
hold.onclick = () => { setPaused(!paused); wait() }
before.onclick = () => { go(at - 1); wait() }
after.onclick = () => { go(at + 1); wait() }
new ResizeObserver(() => { steer.style.top = slides[at].querySelector('img').offsetHeight - steer.offsetHeight + 'px' }).observe(slides[0].querySelector('img'))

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
  const bar = $('.bar').offsetHeight
  for (const el of [phead, toolsBar]) {
    const r = el.getBoundingClientRect()
    el.classList.toggle('stuck', getComputedStyle(el).position === 'sticky' && r.top <= bar + 1 && $('#projects').getBoundingClientRect().top < bar - 16)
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
const openView = (group, n) => { set = group; look(n); viewer.showModal() }
vBack.onclick = () => look(nth - 1); vNext.onclick = () => look(nth + 1); vShut.onclick = () => viewer.close()
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close() })
viewer.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') look(nth - 1); if (e.key === 'ArrowRight') look(nth + 1) })
for (const wall of all('.credwall, .awards')) { const group = [...wall.querySelectorAll('img')]; group.forEach((i, n) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-haspopup', 'dialog'); i.before(b); b.append(i); b.onclick = () => openView(group, n) }) }
const proof = {'Accident Investigation': 'oregon', 'NFPA 70E': 'nfpa', 'Personnel Safety': 'psms', 'OSHA 30': 'osha30', 'ISO 45001': 'iso', 'ESG Reporting': 'esg', 'First Aid': 'aha', 'Managing Safely': 'iosh', 'Fire Risk': 'fire'}
const shown = all('#credentials .credwall img')
for (const row of all('.creds li')) { const title = row.querySelector('b').textContent, key = Object.keys(proof).find(k => title.includes(k)), n = key ? shown.findIndex(i => i.src.includes('cred-' + proof[key] + '.')) : -1; if (n < 0) continue; const b = document.createElement('button'); b.type = 'button'; b.className = 'see'; b.textContent = 'View'; b.setAttribute('aria-label', 'View certificate: ' + title); b.setAttribute('aria-haspopup', 'dialog'); b.onclick = () => openView(shown, n); row.append(b) }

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
