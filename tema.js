// Modo escuro do Agretex.
// Carregue no <head>, ANTES do CSS das telas, para a tela já abrir no tema certo (sem piscar).
//   - a escolha fica neste navegador, na chave "agretex.tema" ("escuro" ou "claro")
//   - o tema vale para todas as telas: elas só trocam o atributo data-tema do <html>
//   - qualquer botão com o atributo data-alternar-tema vira a chave liga/desliga
//   - quem quiser reagir à troca escuta o evento "agretex:tema" (detail = 'escuro' ou 'claro')
(function () {
  const CHAVE = 'agretex.tema';
  const raiz = document.documentElement;

  function lerSalvo() {
    try { return localStorage.getItem(CHAVE) === 'escuro' ? 'escuro' : 'claro'; }
    catch { return 'claro'; }   // navegador sem localStorage: fica no claro
  }

  function atual() {
    return raiz.getAttribute('data-tema') === 'escuro' ? 'escuro' : 'claro';
  }

  function atualizarChaves() {
    document.querySelectorAll('[data-alternar-tema]').forEach(chave => {
      chave.setAttribute('aria-checked', String(atual() === 'escuro'));
    });
  }

  function aplicar(tema) {
    if (tema === 'escuro') raiz.setAttribute('data-tema', 'escuro');
    else raiz.removeAttribute('data-tema');
    atualizarChaves();
  }

  function definir(tema) {
    tema = tema === 'escuro' ? 'escuro' : 'claro';
    try { localStorage.setItem(CHAVE, tema); } catch {}
    aplicar(tema);
    document.dispatchEvent(new CustomEvent('agretex:tema', { detail: tema }));
  }

  window.agretexTema = { atual, definir, alternar: () => definir(atual() === 'escuro' ? 'claro' : 'escuro') };

  // 1) aplica já, antes da página aparecer
  aplicar(lerSalvo());

  // 2) liga as chaves da página
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-alternar-tema]').forEach(chave => {
      chave.addEventListener('click', () => window.agretexTema.alternar());
    });
    atualizarChaves();
  });

  // 3) outra aba mudou o tema: acompanha
  window.addEventListener('storage', e => { if (e.key === CHAVE) aplicar(lerSalvo()); });
})();
