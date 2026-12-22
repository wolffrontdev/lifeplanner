const scene = document.querySelector('#scene');
const cord = document.querySelector('#cord');
const panel = document.querySelector('#login-panel');
let startY = null;
let dragged = false;

function toggleLamp() {
  const lit = scene.classList.toggle('lit');
  cord.setAttribute('aria-pressed', String(lit));
  cord.setAttribute('aria-label', lit ? 'Apagar luminária' : 'Acender luminária');
  panel.inert = !lit;
  document.querySelector('#hint').textContent = lit ? '' : 'Puxe o cordão para acender';
}

cord.addEventListener('pointerdown', e => {
  startY = e.clientY;
  dragged = false;
  cord.setPointerCapture(e.pointerId);
});
cord.addEventListener('pointermove', e => {
  if (startY !== null && e.clientY - startY > 8) {
    dragged = true;
    cord.classList.add('dragging');
  }
});
cord.addEventListener('pointerup', e => {
  if (startY !== null && e.clientY - startY > 20) {
    dragged = true;
    toggleLamp();
  }
  startY = null;
  cord.classList.remove('dragging');
});
cord.addEventListener('pointercancel', () => {
  startY = null;
  dragged = false;
  cord.classList.remove('dragging');
});
cord.addEventListener('click', e => {
  if (dragged && e.detail !== 0) { dragged = false; return; }
  dragged = false;
  toggleLamp();
});
document.querySelector('#login-form').addEventListener('submit', e => {
  e.preventDefault();
  document.querySelector('#login-message').textContent = 'Tela de demonstração. O acesso por conta ainda não está conectado.';
  document.querySelector('#password').value = '';
});
document.querySelectorAll('[data-provider]').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('#login-message').textContent = `A opção ${button.dataset.provider} está disponível apenas como prévia visual.`;
  });
});
