const button = document.querySelector('header button')
const menu = document.getElementById('menu')
const set = (open) => {
  menu.classList.toggle('is-open', open)
  button.setAttribute('aria-expanded', String(open))
}
button.addEventListener('click', () => set(!menu.classList.contains('is-open')))
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { set(false); button.focus() } })
