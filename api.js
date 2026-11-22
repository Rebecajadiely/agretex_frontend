// Endereço do back-end (porta 8081, a mesma do application.yml)
const API = 'http://localhost:8081/api';

// Todas as rotas exigem "Authorization: Bearer <token>", menos estas duas.
// Nelas o token nem é enviado, para um token velho não atrapalhar o login.
const ROTAS_PUBLICAS = ['/auth/login', '/auth/cadastro'];

const pegarToken = () => localStorage.getItem('token') || sessionStorage.getItem('token');

function limparLogin() {
  ['token', 'logado', 'perfil', 'agretex.perfil.cache'].forEach(k => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

// Faz a chamada ao back já mandando o token de login
async function api(caminho, opcoes = {}) {
  const publica = ROTAS_PUBLICAS.some(r => caminho === r || caminho.startsWith(r + '?'));
  const token = publica ? null : pegarToken();
  let resp;
  try {
    resp = await fetch(API + caminho, {
      ...opcoes,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...opcoes.headers
      }
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. O back está rodando?');
  }

  // 401: sem token, token inválido ou vencido -> volta para o login
  // (no login/cadastro o 401 é só "dados errados" e a mensagem é mostrada na tela)
  if (resp.status === 401 && !publica) {
    limparLogin();
    window.location.href = '../login/login.html';
    return;
  }

  if (!resp.ok) {
    // O back responde { timestamp, status, erro, mensagem }
    const corpo = await resp.json().catch(() => ({}));
    let mensagem = corpo.mensagem;
    if (!mensagem && resp.status === 403) mensagem = 'Você não tem permissão para acessar este recurso.';
    const erro = new Error(mensagem || 'Erro ' + resp.status);
    erro.status = resp.status;   // as telas podem tratar 403, 404 etc.
    throw erro;
  }
  return resp.status === 204 ? null : resp.json();
}
