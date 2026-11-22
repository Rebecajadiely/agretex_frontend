// Comportamentos compartilhados por todas as telas do sistema:
//   1) botão do menu (celular) e gaveta lateral
//   2) cabeçalho clicável (sino -> Notificações, usuário -> Perfil)
//   3) "Dica do dia": uma dica diferente para cada item do menu
//   4) ícones (Lucide)
(function () {
  const pagina = location.pathname.split('/').filter(Boolean).slice(-2, -1)[0] || '';

  // ---------- 1) Menu no celular ----------
  const menu = document.querySelector('aside');
  const topo = document.querySelector('.topo');

  if (menu && topo) {
    menu.id = menu.id || 'menu-lateral';

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'menu-botao';
    botao.setAttribute('aria-label', 'Abrir menu');
    botao.setAttribute('aria-controls', menu.id);
    botao.setAttribute('aria-expanded', 'false');
    botao.innerHTML = '<i data-lucide="menu"></i>';
    topo.insertBefore(botao, topo.firstChild);

    const fundo = document.createElement('div');
    fundo.className = 'menu-fundo';
    document.body.appendChild(fundo);

    const definir = aberto => {
      document.body.classList.toggle('menu-aberto', aberto);
      botao.setAttribute('aria-expanded', String(aberto));
      botao.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
    };

    botao.addEventListener('click', () => definir(!document.body.classList.contains('menu-aberto')));
    fundo.addEventListener('click', () => definir(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') definir(false); });
    window.matchMedia('(min-width: 701px)').addEventListener('change', e => { if (e.matches) definir(false); });
  }

  // ---------- 2) Cabeçalho clicável ----------
  document.querySelectorAll('.topo .perfil').forEach(perfil => {
    // sino -> Notificações (na tela de Perfil ele já é um link)
    const sino = perfil.querySelector('button.notificacao');
    if (sino) sino.addEventListener('click', () => { location.href = '../notificacoes/notificacoes.html'; });

    // avatar + nome + seta viram um link para o Perfil
    const partes = [...perfil.children].filter(el =>
      el.classList.contains('avatar') || el.classList.contains('dados-usuario') ||
      (el.matches('i, svg') && !el.closest('.notificacao')));
    if (!partes.length) return;

    const link = document.createElement('a');
    link.className = 'perfil-link';
    link.href = '../perfil/perfil.html';
    link.setAttribute('aria-label', 'Abrir meu perfil');
    if (pagina === 'perfil') link.setAttribute('aria-current', 'page');
    perfil.insertBefore(link, partes[0]);
    partes.forEach(el => link.appendChild(el));
  });

  // ---------- 3) Dica do dia ----------
  // O back devolve 5 dicas (GET /api/notificacoes/dicas), na ordem do menu:
  // Início, Estoque, Compras, Preços e Dá para produzir.
  // Cada tela mostra a dica do seu item do menu; as demais (Relatório, Notificações, Perfil)
  // alternam pelo dia do ano.
  const ORDEM = ['tela_inicial', 'estoque', 'compras', 'preco', 'viabilidade'];

  async function mostrarDica() {
    const caixa = document.querySelector('aside .dica');
    if (!caixa || typeof api !== 'function') return;
    try {
      const dicas = await api('/notificacoes/dicas');
      if (!dicas) return;                                     // 401: o api.js já levou para o login
      if (!dicas.length) { caixa.style.display = 'none'; return; }   // usuário desligou as dicas
      const i = ORDEM.indexOf(pagina);
      const diaDoAno = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
      const texto = dicas[(i >= 0 ? i : diaDoAno) % dicas.length];
      const p = caixa.querySelector('p');
      if (p && typeof texto === 'string') p.textContent = texto;
    } catch { /* sem resposta do back: fica o texto que já está na tela */ }
  }

  // ---------- 4) Ícones ----------
  lucide.createIcons();

  // O script.js é carregado antes do api.js: espera a página inteira para chamar o back
  window.addEventListener('load', mostrarDica);
})();
