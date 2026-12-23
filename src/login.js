import { supabase } from './supabase.js';

const scene = document.querySelector('#scene');
const cord = document.querySelector('#cord');
const panel = document.querySelector('#login-panel');
const form = document.querySelector('#login-form');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const submitButton = form.querySelector('button[type="submit"]');
const message = document.querySelector('#login-message');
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

form.addEventListener('submit', async e => {
  e.preventDefault();
  const email = emailInput.value.trim();
  submitButton.disabled = true;
  message.textContent = 'Entrando...';
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: passwordInput.value,
  });
  if (error) {
    if (error.status === 429 || error.message.toLowerCase().includes('too many')) {
      message.textContent = 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.';
    } else {
      message.textContent = 'E-mail ou senha incorretos.';
    }
    passwordInput.value = '';
    submitButton.disabled = false;
    return;
  }
  location.replace('/');
});

document.querySelectorAll('[data-provider]').forEach(button => {
  button.addEventListener('click', async () => {
    const provider = button.dataset.provider.toLowerCase();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${location.origin}/` },
    });
    if (error) message.textContent = `Não foi possível entrar com ${button.dataset.provider}: ${error.message}`;
  });
});

async function boot() {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    message.textContent = `Não foi possível verificar sua sessão: ${error.message}`;
    return;
  }
  if (data.session) location.replace('/');
}

boot();
