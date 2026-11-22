

  // Se já estiver logado, vai direto para a tela inicial
if (localStorage.getItem('token') || sessionStorage.getItem('token')) {
  window.location.replace('../tela_inicial/tela_inicial.html'); 
}

// ===== Elementos =====
const form = document.getElementById('form-login');
const inputEmail = document.getElementById('email');
const inputSenha = document.getElementById('senha');
const botaoOlho = document.getElementById('mostrar');
const checkLembrar = document.getElementById('lembrar');

// ===== Mostrar / ocultar senha =====
const olhoFechado = document.getElementById('olho-fechado');
const olhoAberto = document.getElementById('olho-aberto');

botaoOlho.addEventListener('click', () => {
  const mostrar = inputSenha.type === 'password';   // estava escondida: agora mostra
  inputSenha.type = mostrar ? 'text' : 'password';
  // SVG não tem a propriedade .hidden: é preciso mexer no atributo
  olhoAberto.toggleAttribute('hidden', !mostrar);   // olho aberto = senha visível
  olhoFechado.toggleAttribute('hidden', mostrar);   // olho fechado = senha escondida
  botaoOlho.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
  botaoOlho.setAttribute('aria-pressed', String(mostrar));
  inputSenha.focus();
});

// ===== Preencher e-mail salvo =====
const emailSalvo = localStorage.getItem('emailLembrado');
if (emailSalvo) {
  inputEmail.value = emailSalvo;
  checkLembrar.checked = true;
}

// ===== Mensagem de erro =====
function mostrarErro(mensagem, campo) {
  let aviso = document.getElementById('aviso-erro');

  if (!aviso) {
    aviso = document.createElement('p');
    aviso.id = 'aviso-erro';
    aviso.setAttribute('role', 'alert');
    aviso.style.cssText = 'color:#b3261e;font-size:14px;margin-top:16px;';
    form.querySelector('.botao').insertAdjacentElement('afterend', aviso);
  }

  aviso.textContent = mensagem;
  if (campo) campo.focus();
}

function limparErro() {
  const aviso = document.getElementById('aviso-erro');
  if (aviso) aviso.remove();
}

inputEmail.addEventListener('input', limparErro);
inputSenha.addEventListener('input', limparErro);

// ===== Enviar formulário =====
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  limparErro();

  const email = inputEmail.value.trim();
  const senha = inputSenha.value;

  if (!email) return mostrarErro('Digite seu e-mail ou CPF.', inputEmail);
  if (email.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return mostrarErro('Digite um e-mail válido.', inputEmail);
  } else {
    // sem @ é CPF: somente números, 11 dígitos
    if (/\D/.test(email)) return mostrarErro('No CPF, digite somente números (sem pontos ou traço).', inputEmail);
    if (email.length !== 11) return mostrarErro('O CPF deve ter 11 números.', inputEmail);
  }
  if (!senha) return mostrarErro('Digite sua senha.', inputSenha);
  if (senha.length < 6) return mostrarErro('A senha precisa ter pelo menos 6 caracteres.', inputSenha);

  try {
    // Pergunta ao back-end se e-mail e senha estão certos
    const dados = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login: email, senha })
    });

    localStorage.removeItem('agretex.perfil.cache');   // evita mostrar o nome de quem usou antes

    // "Lembrar de mim": guarda o login ao fechar o navegador; senão, só até fechar a aba
    const guarda = checkLembrar.checked ? localStorage : sessionStorage;
    guarda.setItem('token', dados.token);
    guarda.setItem('logado', 'true');
    guarda.setItem('perfil', dados.perfil);

    if (checkLembrar.checked) localStorage.setItem('emailLembrado', email);
    else localStorage.removeItem('emailLembrado');

    window.location.href = '../tela_inicial/tela_inicial.html';
  } catch (erro) {
    mostrarErro(erro.message, inputSenha);
  }
});
