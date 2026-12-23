import { supabase } from './supabase.js';

const scene = document.querySelector('#scene');
const cord = document.querySelector('#cord');
const panel = document.querySelector('#login-panel');
const title = document.querySelector('#login-title');
const subtitle = document.querySelector('#auth-subtitle');
const loginForm = document.querySelector('#login-form');
const signupForm = document.querySelector('#signup-form');
const mfaForm = document.querySelector('#mfa-form');
const emailInput = document.querySelector('#email');
const passwordInput = document.querySelector('#password');
const loginSubmit = loginForm.querySelector('button[type="submit"]');
const signupName = document.querySelector('#signup-name');
const signupEmail = document.querySelector('#signup-email');
const signupPassword = document.querySelector('#signup-password');
const signupPasswordConfirm = document.querySelector('#signup-password-confirm');
const signupSubmit = signupForm.querySelector('button[type="submit"]');
const mfaCode = document.querySelector('#mfa-code');
const mfaSubmit = mfaForm.querySelector('button[type="submit"]');
const providerArea = document.querySelector('#provider-area');
const authModeSwitch = document.querySelector('#auth-mode-switch');
const message = document.querySelector('#login-message');
let startY = null;
let dragged = false;
let pendingMfa;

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

function setAuthMode(mode) {
  const signup = mode === 'signup';
  loginForm.hidden = signup;
  signupForm.hidden = !signup;
  mfaForm.hidden = true;
  providerArea.hidden = signup;
  authModeSwitch.hidden = false;
  authModeSwitch.dataset.authMode = signup ? 'login' : 'signup';
  authModeSwitch.textContent = signup ? 'Já tenho conta' : 'Criar conta';
  title.textContent = signup ? 'Crie sua conta' : 'Bem-vindo de volta';
  subtitle.textContent = signup ? 'Comece a organizar sua vida pessoal.' : 'Entre para acessar seu espaço pessoal.';
  message.textContent = '';
}

authModeSwitch.addEventListener('click', () => {
  setAuthMode(authModeSwitch.dataset.authMode);
});

signupPasswordConfirm.addEventListener('input', () => {
  signupPasswordConfirm.setCustomValidity('');
});

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  loginSubmit.disabled = true;
  message.textContent = 'Entrando...';
  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value,
  });
  if (error) {
    message.textContent = error.status === 429 || error.message.toLowerCase().includes('too many')
      ? 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'
      : 'E-mail ou senha incorretos.';
    passwordInput.value = '';
    loginSubmit.disabled = false;
    return;
  }
  await checkMfaAndRedirect();
});

signupForm.addEventListener('submit', async e => {
  e.preventDefault();
  if (signupPassword.value !== signupPasswordConfirm.value) {
    signupPasswordConfirm.setCustomValidity('As senhas não coincidem.');
    signupPasswordConfirm.reportValidity();
    return;
  }
  signupSubmit.disabled = true;
  message.textContent = 'Criando conta...';
  const { data, error } = await supabase.auth.signUp({
    email: signupEmail.value.trim(),
    password: signupPassword.value,
    options: {
      emailRedirectTo: `${location.origin}/login.html`,
      data: { name: signupName.value.trim() },
    },
  });
  signupSubmit.disabled = false;
  if (error) {
    message.textContent = `Não foi possível criar a conta: ${error.message}`;
    return;
  }
  if (data.session) {
    location.replace('/');
    return;
  }
  signupForm.reset();
  setAuthMode('login');
  message.textContent = 'Conta criada. Confirme seu e-mail para concluir o cadastro.';
});

async function showMfaChallenge() {
  const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) {
    message.textContent = `Não foi possível carregar a autenticação em duas etapas: ${factorsError.message}`;
    return;
  }
  const factor = factorsData.totp.find(item => item.status === 'verified');
  if (!factor) {
    message.textContent = 'Nenhum fator de autenticação em duas etapas foi encontrado.';
    return;
  }
  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
    factorId: factor.id,
  });
  if (challengeError) {
    message.textContent = `Não foi possível iniciar a autenticação em duas etapas: ${challengeError.message}`;
    return;
  }
  pendingMfa = { factorId: factor.id, challengeId: challengeData.id };
  loginForm.hidden = true;
  signupForm.hidden = true;
  mfaForm.hidden = false;
  providerArea.hidden = true;
  authModeSwitch.hidden = true;
  title.textContent = 'Autenticação em duas etapas';
  subtitle.textContent = 'Digite o código de seis dígitos do seu aplicativo autenticador.';
  message.textContent = '';
  mfaCode.focus();
}

async function checkMfaAndRedirect() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) {
    message.textContent = `Não foi possível verificar a autenticação: ${error.message}`;
    return;
  }
  if (data.nextLevel === 'aal2' && data.currentLevel === 'aal1') {
    await showMfaChallenge();
    return;
  }
  location.replace('/');
}

mfaForm.addEventListener('submit', async e => {
  e.preventDefault();
  mfaSubmit.disabled = true;
  message.textContent = 'Confirmando código...';
  const { error } = await supabase.auth.mfa.verify({
    factorId: pendingMfa.factorId,
    challengeId: pendingMfa.challengeId,
    code: mfaCode.value.trim(),
  });
  mfaSubmit.disabled = false;
  if (error) {
    message.textContent = 'Código inválido. Tente novamente.';
    mfaCode.select();
    return;
  }
  location.replace('/');
});

document.querySelectorAll('[data-provider]').forEach(button => {
  button.addEventListener('click', async () => {
    const provider = button.dataset.provider.toLowerCase();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${location.origin}/login.html` },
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
  if (data.session) {
    await checkMfaAndRedirect();
    return;
  }
  setAuthMode('login');
}

boot();
