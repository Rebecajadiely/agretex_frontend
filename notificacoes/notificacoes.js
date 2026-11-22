// ------------------------------------------------------------
// Tela de Notificações · Agretex
// Os dados vêm do back-end: GET /api/notificacoes e
// PUT /api/notificacoes/{id}/lida.
// Excluir:        DELETE /api/notificacoes/{id}  (apaga de verdade no back)
// Limpar lidas:   um DELETE para cada notificação já lida
// ------------------------------------------------------------

const GRUPOS = ['Hoje', 'Ontem', 'Anteriores'];

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let notificacoes = [];   // tudo que veio do back
let filtroAtual = 'todas';

// Converte o formato do back para o formato usado nesta tela
function deNotificacao(n) {
  const data = new Date(String(n.criadaEm).slice(0, 23));   // vem como "2026-11-15T17:31:44.113..."
  const hoje = new Date();
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
  const mesmoDia = (x, y) => x.toDateString() === y.toDateString();
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  let grupo = 'Anteriores', quando;
  if (mesmoDia(data, hoje)) { grupo = 'Hoje'; quando = `Hoje, ${hora}`; }
  else if (mesmoDia(data, ontem)) { grupo = 'Ontem'; quando = `Ontem, ${hora}`; }
  else quando = data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) + `, ${hora}`;

  return {
    id: n.id,
    tipo: 'estoque',                  // por enquanto o back só gera alertas de estoque
    icone: 'triangle-alert',
    critico: true,
    lida: !!n.lida,
    grupo,
    titulo: n.titulo,
    texto: n.mensagem,
    hora: quando,
    data,
    link: '../estoque/estoque.html',
    linkTexto: 'Ver estoque'
  };
}

async function carregar() {
  const lista = await api('/notificacoes');
  notificacoes = lista.map(deNotificacao).sort((a, b) => b.data - a.data);   // mais novas primeiro
}

// Mostra uma mensagem de erro no subtítulo da página
function erroNaTela(erro) {
  renderResumo();
  $('subtitulo').textContent = erro.message;
}

function passaNoFiltro(n) {
  if (filtroAtual === 'todas') return true;
  if (filtroAtual === 'nao-lidas') return !n.lida;
  return n.tipo === filtroAtual;
}

function htmlItem(n) {
  const link = n.link
    ? `<a href="${esc(n.link)}" class="notif-link">${esc(n.linkTexto)} <i data-lucide="arrow-right"></i></a>`
    : '';
  const marcar = n.lida ? '' : `
        <button class="icone-botao" data-acao="alternar" data-id="${n.id}" aria-label="Marcar como lida" title="Marcar como lida">
          <i data-lucide="check"></i>
        </button>`;

  return `
    <li class="notif ${n.lida ? '' : 'nao-lida'}">
      <div class="item-icone ${n.critico ? 'critico' : ''}"><i data-lucide="${esc(n.icone)}"></i></div>
      <div class="item-texto">
        <strong>${esc(n.titulo)}</strong>
        <p>${esc(n.texto)}</p>
        ${link}
      </div>
      <time>${esc(n.hora)}</time>
      <div class="notif-acoes">
        ${marcar}
        <button class="icone-botao" data-acao="excluir" data-id="${n.id}" aria-label="Excluir notificação" title="Excluir">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    </li>`;
}

function htmlVazio() {
  const semNenhuma = notificacoes.length === 0;
  return `
    <div class="vazio">
      <div class="item-icone"><i data-lucide="bell-off"></i></div>
      <strong>${semNenhuma ? 'Nenhuma notificação por aqui' : 'Nada neste filtro'}</strong>
      <p>${semNenhuma ? 'Quando algo acontecer no seu negócio, você verá aqui.' : 'Tente escolher outro filtro.'}</p>
    </div>`;
}

function renderLista() {
  const visiveis = notificacoes.filter(passaNoFiltro);
  let html = '';

  GRUPOS.forEach(grupo => {
    const itens = visiveis.filter(n => n.grupo === grupo);
    if (!itens.length) return;
    html += `<p class="grupo-titulo">${grupo.toUpperCase()}</p><ul class="notifs">${itens.map(htmlItem).join('')}</ul>`;
  });

  $('lista-notificacoes').innerHTML = html || htmlVazio();
}

function renderResumo() {
  const total = notificacoes.length;
  const naoLidas = notificacoes.filter(n => !n.lida).length;
  const lidas = total - naoLidas;
  const criticas = notificacoes.filter(n => n.critico && !n.lida).length;

  // contadores (filtros e categorias)
  const contas = {
    'todas': total,
    'nao-lidas': naoLidas,
    'estoque': notificacoes.filter(n => n.tipo === 'estoque').length,
    'compras': notificacoes.filter(n => n.tipo === 'compras').length,
    'precos': notificacoes.filter(n => n.tipo === 'precos').length
  };
  document.querySelectorAll('[data-conta]').forEach(el => { el.textContent = contas[el.dataset.conta]; });

  // painel de resumo
  $('resumo-nao-lidas').textContent = naoLidas;
  $('resumo-lidas').textContent = `${lidas} de ${total}`;
  $('resumo-barra').style.width = (total ? (lidas / total) * 100 : 0) + '%';

  $('resumo-alerta').hidden = criticas === 0;
  $('alerta-titulo').textContent = criticas === 1 ? '1 alerta precisa de atenção' : `${criticas} alertas precisam de atenção`;

  $('subtitulo').textContent = naoLidas
    ? `Você tem ${naoLidas} ${naoLidas === 1 ? 'notificação não lida' : 'notificações não lidas'}.`
    : 'Tudo em dia! Nenhuma notificação nova.';

  // botões
  $('marcar-todas').disabled = naoLidas === 0;
  $('limpar-lidas').disabled = lidas === 0;

  // badge do menu e bolinha do sino
  const badge = $('badge-menu');
  badge.textContent = naoLidas;
  badge.hidden = naoLidas === 0;
  $('sino').classList.toggle('sem-novas', naoLidas === 0);
}

function render() {
  renderLista();
  renderResumo();
  lucide.createIcons();
}

// --- Eventos -------------------------------------------------

// Filtros
$('filtros').addEventListener('click', e => {
  const botao = e.target.closest('.filtro');
  if (!botao) return;
  filtroAtual = botao.dataset.filtro;
  document.querySelectorAll('.filtro').forEach(b => {
    const ativo = b === botao;
    b.classList.toggle('ativo', ativo);
    b.setAttribute('aria-selected', ativo);
  });
  render();
});

// Ações em cada notificação (marcar lida / excluir)
$('lista-notificacoes').addEventListener('click', async e => {
  const botao = e.target.closest('[data-acao]');
  if (!botao) return;
  const id = Number(botao.dataset.id);
  const n = notificacoes.find(x => x.id === id);
  if (!n) return;

  if (botao.dataset.acao === 'alternar') {
    try {
      await api(`/notificacoes/${id}/lida`, { method: 'PUT' });
      n.lida = true;
      render();
    } catch (erro) { erroNaTela(erro); }
  } else if (botao.dataset.acao === 'excluir') {
    try {
      await api(`/notificacoes/${id}`, { method: 'DELETE' });
      notificacoes = notificacoes.filter(x => x.id !== id);
      render();
    } catch (erro) { erroNaTela(erro); }
  }
});

// Marcar todas como lidas (uma chamada ao back para cada não lida)
$('marcar-todas').addEventListener('click', async () => {
  const pendentes = notificacoes.filter(n => !n.lida);
  try {
    await Promise.all(pendentes.map(n => api(`/notificacoes/${n.id}/lida`, { method: 'PUT' })));
    pendentes.forEach(n => { n.lida = true; });
    render();
  } catch (erro) { erroNaTela(erro); }
});

// Limpar notificações já lidas (apaga cada uma no back)
$('limpar-lidas').addEventListener('click', async () => {
  const lidas = notificacoes.filter(n => n.lida);
  if (!lidas.length) return;
  // allSettled: se uma falhar, as que foram apagadas somem da tela mesmo assim
  const resultados = await Promise.allSettled(lidas.map(n => api(`/notificacoes/${n.id}`, { method: 'DELETE' })));
  const apagadas = new Set(lidas.filter((n, i) => resultados[i].status === 'fulfilled').map(n => n.id));
  notificacoes = notificacoes.filter(n => !apagadas.has(n.id));
  render();
  const falha = resultados.find(r => r.status === 'rejected');
  if (falha) erroNaTela(falha.reason);
});

// Início da tela
carregar()
  .then(render)
  .catch(erro => {
    $('lista-notificacoes').innerHTML = `
      <div class="vazio">
        <div class="item-icone"><i data-lucide="bell-off"></i></div>
        <strong>Não foi possível carregar as notificações</strong>
        <p>${esc(erro.message)}</p>
      </div>`;
    lucide.createIcons();
  });
