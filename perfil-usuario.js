// Mostra nome, ocupação, avatar, a saudação "Olá, ...!" e o selo de notificações do menu
// em todas as telas.
// Os dados vêm do back (GET /api/perfil). O último perfil fica guardado em "agretex.perfil.cache"
// para o nome aparecer logo, sem piscar o texto fixo do HTML. A foto fica só neste navegador.
(function () {
  const CACHE = 'agretex.perfil.cache';

  function aplicar(p) {
    const partes = p.nome.trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return;
    const iniciais = (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
    const foto = localStorage.getItem('agretex.foto.' + p.id);

    document.querySelectorAll('.perfil .avatar').forEach(el => {
      if (foto) {
        el.textContent = '';
        el.style.backgroundImage = `url(${foto})`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
      } else {
        el.style.backgroundImage = '';
        el.textContent = iniciais;
      }
    });

    const nome = document.querySelector('.perfil .dados-usuario strong');
    const ocupacao = document.querySelector('.perfil .dados-usuario span');
    if (nome) nome.textContent = p.nome;
    if (ocupacao) ocupacao.textContent = p.ocupacao || '';

    // Saudação da tela inicial
    const saudacao = document.querySelector('.boas-vindas h1');
    if (saudacao && saudacao.textContent.trim().startsWith('Olá')) {
      saudacao.textContent = `Olá, ${partes[0]}!`;
    }
  }

  // 1) mostra já o último perfil conhecido
  try {
    const guardado = JSON.parse(localStorage.getItem(CACHE));
    if (guardado && guardado.nome) aplicar(guardado);
  } catch {}

  // Selo de notificações do menu: quantas não lidas existem no back.
  // (Notificações e Perfil têm id="badge-menu" e cuidam do próprio selo.)
  async function atualizarSelo() {
    const selos = document.querySelectorAll('.menu .badge:not([id])');
    if (!selos.length || typeof api !== 'function') return;
    try {
      const naoLidas = await api('/notificacoes?naoLidas=true');
      selos.forEach(selo => {
        selo.textContent = naoLidas.length;
        selo.hidden = naoLidas.length === 0;
      });
    } catch {
      selos.forEach(selo => { selo.hidden = true; });   // sem resposta do back: não mostra número errado
    }
  }
  window.atualizarSeloNotificacoes = atualizarSelo;   // as telas chamam depois de uma ação que gera alerta

  // 2) busca o perfil atual no back (o api.js é carregado depois deste arquivo)
  document.addEventListener('DOMContentLoaded', async () => {
    if (typeof api !== 'function') return;
    try {
      const r = await api('/perfil');
      const atual = { id: r.id, nome: r.nome, ocupacao: r.ocupacao };
      localStorage.setItem(CACHE, JSON.stringify(atual));
      aplicar(atual);
    } catch {}
    atualizarSelo();
  });
})();
