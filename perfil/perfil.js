// ------------------------------------------------------------
// Tela de Perfil · Agretex
// Os dados vêm do back-end: GET/PUT /api/perfil e PUT /api/perfil/preferencias.
// A FOTO continua só neste navegador (o back não tem campo para ela),
// guardada por usuário na chave "agretex.foto.<id>".
// ------------------------------------------------------------

const CACHE = 'agretex.perfil.cache';   // nome/ocupação usados no cabeçalho das telas

const $ = id => document.getElementById(id);

let perfil = {
  id: null, nome: '', email: '', ocupacao: '', confeccao: '', foto: '',
  prefs: { estoque: true, email: true, dicas: false }
};

// Converte a resposta do back para o formato usado nesta tela
function deResposta(r) {
  const pref = r.preferencias || {};
  return {
    id: r.id,
    nome: r.nome || '',
    email: r.email || '',
    ocupacao: r.ocupacao || '',
    confeccao: r.nomeConfeccao || '',
    foto: localStorage.getItem('agretex.foto.' + r.id) || '',
    prefs: { estoque: !!pref.alertasEstoque, email: !!pref.resumoEmail, dicas: !!pref.dicas }
  };
}

// Guarda nome e ocupação para o cabeçalho das outras telas
function guardarCache() {
  try {
    localStorage.setItem(CACHE, JSON.stringify({ id: perfil.id, nome: perfil.nome, ocupacao: perfil.ocupacao }));
  } catch {}
}

async function carregar() {
  perfil = deResposta(await api('/perfil'));
  guardarCache();
}

// "Maria Silva" -> "MS"
function iniciais(nome) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}

// --- Mostrar os dados na tela --------------------------------

function aplicarPerfil() {
  // nome e ocupação (cabeçalho e cartão)
  document.querySelector('[data-perfil="ocupacao"]').textContent = perfil.ocupacao;
  document.querySelectorAll('[data-perfil="nome"]').forEach(el => { el.textContent = perfil.nome; });
  $('subtitulo').textContent = [perfil.ocupacao, perfil.confeccao].filter(Boolean).join(' · ');

  // avatares (cabeçalho e cartão): foto ou iniciais
  document.querySelectorAll('[data-avatar]').forEach(el => {
    if (perfil.foto) {
      el.style.backgroundImage = `url(${perfil.foto})`;
      el.classList.add('com-foto');
      el.textContent = '';
    } else {
      el.style.backgroundImage = '';
      el.classList.remove('com-foto');
      el.textContent = iniciais(perfil.nome);
    }
  });

  // campos do formulário (o e-mail só é exibido: o back não permite alterar)
  $('nome').value = perfil.nome;
  $('email').value = perfil.email;
  $('email').readOnly = true;
  $('email').title = 'O e-mail não pode ser alterado';
  $('ocupacao').value = perfil.ocupacao;
  $('confeccao').value = perfil.confeccao;

  // chaves liga/desliga
  document.querySelectorAll('.chave[data-pref]').forEach(c => {
    c.setAttribute('aria-checked', String(!!perfil.prefs[c.dataset.pref]));
  });
}

// Selo do menu = notificações não lidas (vem do back)
async function atualizarBadge() {
  const lista = await api('/notificacoes?naoLidas=true');
  const badge = $('badge-menu');
  badge.textContent = lista.length;
  badge.hidden = lista.length === 0;
}

// --- Aviso de confirmação ------------------------------------

let tempoAviso;
function aviso(msg) {
  const el = $('aviso');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => el.classList.remove('show'), 2400);
}

// --- Salvar dados pessoais -----------------------------------

function erro(msg, campo) {
  $('err').textContent = msg;
  document.querySelectorAll('#formPerfil input').forEach(i => i.classList.remove('invalido'));
  if (campo) { campo.classList.add('invalido'); campo.focus(); }
  return false;
}

$('formPerfil').addEventListener('submit', async e => {
  e.preventDefault();

  const nome = $('nome').value.trim();
  const ocupacao = $('ocupacao').value.trim();
  const confeccao = $('confeccao').value.trim();

  if (!nome) return erro('Informe seu nome completo.', $('nome'));
  if (!ocupacao) return erro('Informe sua ocupação.', $('ocupacao'));
  erro('');

  try {
    const r = await api('/perfil', {
      method: 'PUT',
      body: JSON.stringify({ nome, ocupacao, nomeConfeccao: confeccao })
    });
    perfil = { ...deResposta(r), foto: perfil.foto };   // a foto não passa pelo back
    guardarCache();
    aplicarPerfil();
    aviso('Alterações salvas!');
  } catch (e2) {
    erro(e2.message);
  }
});

// --- Alterar foto --------------------------------------------

$('btnFoto').addEventListener('click', () => $('arquivoFoto').click());

$('arquivoFoto').addEventListener('change', e => {
  const arquivo = e.target.files[0];
  e.target.value = '';
  if (!arquivo) return;
  if (!arquivo.type.startsWith('image/')) return aviso('Escolha um arquivo de imagem.');

  const leitor = new FileReader();
  leitor.onload = () => {
    const img = new Image();
    img.onload = () => {
      // recorta no centro e reduz para 240x240 (economiza espaço no navegador)
      const lado = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 240;
      canvas.getContext('2d').drawImage(
        img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 240, 240
      );
      perfil.foto = canvas.toDataURL('image/jpeg', 0.85);
      try { localStorage.setItem('agretex.foto.' + perfil.id, perfil.foto); } catch {}
      aplicarPerfil();
      aviso('Foto atualizada!');
    };
    img.onerror = () => aviso('Não foi possível abrir essa imagem.');
    img.src = leitor.result;
  };
  leitor.readAsDataURL(arquivo);
});

// --- Preferências de notificação -----------------------------
// Cada chave vira um campo de PUT /api/perfil/preferencias
const CAMPO_PREF = { estoque: 'alertasEstoque', email: 'resumoEmail', dicas: 'dicas' };

document.querySelectorAll('.chave[data-pref]').forEach(chave => {
  chave.addEventListener('click', async () => {
    const ligado = chave.getAttribute('aria-checked') !== 'true';
    try {
      await api('/perfil/preferencias', {
        method: 'PUT',
        body: JSON.stringify({ [CAMPO_PREF[chave.dataset.pref]]: ligado })
      });
      chave.setAttribute('aria-checked', String(ligado));
      perfil.prefs[chave.dataset.pref] = ligado;
      aviso('Preferência salva.');
    } catch (erro2) {
      aviso(erro2.message);
    }
  });
});

// --- Modo escuro ---------------------------------------------
// A chave em si é ligada pelo ../tema.js (a escolha fica só neste navegador);
// aqui só mostramos o aviso quando a pessoa troca.
document.addEventListener('agretex:tema', e => {
  aviso(e.detail === 'escuro' ? 'Modo escuro ativado.' : 'Modo escuro desativado.');
});

// --- Links que ainda não têm tela ----------------------------

document.querySelectorAll('[data-em-breve]').forEach(link => {
  link.addEventListener('click', e => { e.preventDefault(); aviso('Esta área estará disponível em breve.'); });
});

// --- Sair da conta (apaga o login, como o botão Sair do menu) -

$('btnSairConta').addEventListener('click', limparLogin);

// --- Início --------------------------------------------------

carregar()
  .then(aplicarPerfil)
  .catch(e => aviso(e.message));
atualizarBadge().catch(() => { $('badge-menu').hidden = true; });
