const buttons = [...document.querySelectorAll('button[data-option]')];
const languageLinks = document.querySelectorAll('nav a');
const art = document.querySelector('#art-label');
const description = art.dataset.description;

function choose(button) {
  const index = buttons.indexOf(button);
  const name = button.getAttribute('aria-label');
  document.body.dataset.colour = index;
  document.querySelector('#chosen').textContent = name;
  document.querySelector('#index').textContent = '0' + (index + 1) + ' / 03';
  art.textContent = description.replace('{colour}', name);
  for (const other of buttons) other.setAttribute('aria-pressed', String(button === other));
  for (const link of languageLinks) link.hash = button.dataset.option;
}

for (const button of buttons) button.addEventListener('click', () => choose(button));
const selected = buttons.find(button => button.dataset.option === location.hash.slice(1));
choose(selected || buttons[0]);
document.documentElement.classList.add('interactive');
