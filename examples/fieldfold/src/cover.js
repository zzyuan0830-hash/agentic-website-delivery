const buttons = [...document.querySelectorAll('button[data-option]')];
const languageLinks = document.querySelectorAll('nav a');
const art = document.querySelector('#art-label');
const description = art.dataset.description;

let current;
function choose(button) {
  // A click applies the colour immediately, before its hashchange event.
  if (current === button) return;
  current = button;
  const index = buttons.indexOf(button);
  const name = button.getAttribute('aria-label');
  document.body.dataset.colour = index;
  document.querySelector('#chosen').textContent = name;
  document.querySelector('#index').textContent = '0' + (index + 1) + ' / 03';
  art.textContent = description.replace('{colour}', () => name);
  for (const other of buttons) other.setAttribute('aria-pressed', String(button === other));
  for (const link of languageLinks) link.hash = button.dataset.option;
}

function followFragment() {
  const option = location.hash.slice(1);
  choose(buttons.find(button => button.dataset.option === option) || buttons[0]);
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    location.hash = button.dataset.option;
    choose(button);
  });
}
window.addEventListener('hashchange', followFragment);
followFragment();
document.documentElement.classList.add('interactive');
