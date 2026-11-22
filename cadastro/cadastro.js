// Tela de cadastro · Agretex
// Segue as regras do back (POST /api/auth/cadastro):
//   nome  : obrigatório, até 120 caracteres
//   cpf   : opcional, mas se vier precisa ser válido (aqui: somente números)
//   email : opcional, mas se vier precisa ter formato válido
//   senha : obrigatória, de 6 a 72 caracteres
//   é preciso informar o CPF ou o e-mail (pelo menos um)

// Se já estiver logado, vai direto para a tela inicial
if (localStorage.getItem('token') || sessionStorage.getItem('token')) {
  window.location.replace('../tela_inicial/tela_inicial.html');
}

// ===== Elementos =====
const form = document.getElementById('form-cadastro');
const inputNome = document.getElementById('nome');
const inputCpf = document.getElementById('cpf');
const inputEmail = document.getElementById('email');
const inputSenha = document.getElementById('senha');
const inputConfirma = document.getElementById('confirma');
const dicaCpf = document.getElementById('dica-cpf');
const botaoCadastro = document.getElementById('botao-cadastro');

const DICA_CPF = 'Digite apenas os 11 números, sem pontos ou traço.';

// ===== Mostrar / ocultar senha =====
function ligarOlho(idBotao, input) {
  const botao = document.getElementById(idBotao);
  botao.addEventListener('click', () => {
    const visivel = input.type === 'text';
    input.type = visivel ? 'password' : 'text';
    botao.setAttribute('aria-label', visivel ? 'Mostrar senha' : 'Ocultar senha');
  });
}
ligarOlho('mostrar-senha', inputSenha);
ligarOlho('mostrar-confirma', inputConfirma);

// ===== CPF: só números =====
// Qualquer ponto, traço, letra ou símbolo digitado (ou colado) é removido na hora.
inputCpf.addEventListener('input', () => {
  const original = inputCpf.value;
  const somenteNumeros = original.replace(/\D/g, '').slice(0, 11);

  if (somenteNumeros !== original) inputCpf.value = somenteNumeros;

  const tinhaEspecial = /\D/.test(original);
  dicaCpf.textContent = tinhaEspecial
    ? 'Use somente números: pontos, traço, letras e símbolos não são aceitos.'
    : DICA_CPF;
  dicaCpf.classList.toggle('erro', tinhaEspecial);
  limparMensagem();
});

// Mesma conta de validação do back (dígitos verificadores)
function cpfValido(n) {
  if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false;
  const digito = tamanho => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(n[i]) * (tamanho + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(n[9]) && digito(10) === Number(n[10]);
}

// ===== Mensagens =====
function mostrarMensagem(texto, campo, cor = '#b3261e') {
  let aviso = document.getElementById('aviso-erro');
  if (!aviso) {
    aviso = document.createElement('p');
    aviso.id = 'aviso-erro';
    aviso.setAttribute('role', 'alert');
    botaoCadastro.insertAdjacentElement('afterend', aviso);
  }
  aviso.style.cssText = `color:${cor};font-size:14px;margin-top:16px;`;
  aviso.textContent = texto;
  if (campo) campo.focus();
  return false;
}
const mostrarErro = (texto, campo) => mostrarMensagem(texto, campo);

function limparMensagem() {
  const aviso = document.getElementById('aviso-erro');
  if (aviso) aviso.remove();
}
[inputNome, inputEmail, inputSenha, inputConfirma].forEach(i => i.addEventListener('input', limparMensagem));

// ===== Enviar formulário =====
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  limparMensagem();

  const nome = inputNome.value.trim();
  const cpf = inputCpf.value;               // já está só com números
  const email = inputEmail.value.trim();
  const senha = inputSenha.value;
  const confirma = inputConfirma.value;

  if (!nome) return mostrarErro('Digite seu nome completo.', inputNome);
  if (!cpf && !email) return mostrarErro('Informe o CPF ou o e-mail.', cpf ? inputEmail : inputCpf);
  if (cpf && !cpfValido(cpf)) {
    return mostrarErro(cpf.length < 11 ? 'O CPF deve ter 11 números.' : 'CPF inválido.', inputCpf);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return mostrarErro('Digite um e-mail válido.', inputEmail);
  if (!senha) return mostrarErro('Crie uma senha.', inputSenha);
  if (senha.length < 6 || senha.length > 72) return mostrarErro('A senha deve ter entre 6 e 72 caracteres.', inputSenha);
  if (senha !== confirma) return mostrarErro('As senhas não são iguais.', inputConfirma);

  botaoCadastro.disabled = true;
  try {
    // Campo que ficou vazio vai como null (o back aceita CPF ou e-mail sozinho)
    const dados = await api('/auth/cadastro', {
      method: 'POST',
      body: JSON.stringify({ nome, cpf: cpf || null, email: email || null, senha })
    });

    // O back já devolve o login pronto: entra direto
    localStorage.removeItem('agretex.perfil.cache');
    sessionStorage.setItem('token', dados.token);
    sessionStorage.setItem('logado', 'true');
    sessionStorage.setItem('perfil', dados.perfil);

    mostrarMensagem('Conta criada! Entrando...', null, '#2e7d32');
    setTimeout(() => { window.location.href = '../tela_inicial/tela_inicial.html'; }, 900);
  } catch (erro) {
    botaoCadastro.disabled = false;
    mostrarErro(erro.message, null);
  }
});
