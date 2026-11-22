// Protege a página: sem login, volta para a tela de login
if (!localStorage.getItem('token') && !sessionStorage.getItem('token')) {
  window.location.replace('../login/login.html');
}

function apagarLogin() {
  ['token', 'logado', 'perfil', 'agretex.perfil.cache'].forEach(k => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

// Botão "Sair": pergunta antes; só apaga o login e vai para a tela de login se a pessoa confirmar
document.addEventListener('DOMContentLoaded', () => {
  const sair = document.getElementById('sair');
  if (!sair) return;

  const fundo = document.createElement('div');
  fundo.className = 'confirmar-fundo';
  fundo.hidden = true;
  fundo.innerHTML = `
    <div class="confirmar" role="alertdialog" aria-modal="true" aria-labelledby="sair-titulo" aria-describedby="sair-texto">
      <div>
        <small>CONTA</small>
        <h2 id="sair-titulo">Sair do Agretex?</h2>
      </div>
      <p id="sair-texto">Você vai precisar entrar de novo com seu e-mail ou CPF e sua senha.</p>
      <div class="confirmar-botoes">
        <button type="button" class="confirmar-cancelar">Cancelar</button>
        <button type="button" class="confirmar-ok">Sair</button>
      </div>
    </div>`;
  document.body.appendChild(fundo);

  const cancelar = fundo.querySelector('.confirmar-cancelar');
  const confirmar = fundo.querySelector('.confirmar-ok');
  let focoAnterior = null;

  const abrir = () => {
    focoAnterior = document.activeElement;
    fundo.hidden = false;
    cancelar.focus();   // o foco começa em "Cancelar": Enter sem querer não desloga
  };
  const fechar = () => {
    fundo.hidden = true;
    if (focoAnterior && document.contains(focoAnterior)) focoAnterior.focus();
  };

  sair.addEventListener('click', e => { e.preventDefault(); abrir(); });
  cancelar.addEventListener('click', fechar);
  fundo.addEventListener('click', e => { if (e.target === fundo) fechar(); });
  confirmar.addEventListener('click', () => {
    apagarLogin();
    window.location.href = sair.getAttribute('href');
  });

  document.addEventListener('keydown', e => {
    if (fundo.hidden) return;
    if (e.key === 'Escape') fechar();
    if (e.key === 'Tab') {   // mantém o foco dentro da janela
      const alvo = e.shiftKey ? [confirmar, cancelar] : [cancelar, confirmar];
      if (document.activeElement === alvo[0]) { e.preventDefault(); alvo[1].focus(); }
    }
  });
});
