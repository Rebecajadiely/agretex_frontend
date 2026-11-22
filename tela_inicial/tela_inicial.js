// ------------------------------------------------------------
// Tela inicial · Agretex
// Os números vêm do back-end:
//   (o nome e a saudação vêm do perfil-usuario.js, em /api/perfil)
//   /api/insumos                 -> cartão e resumo do estoque
//   /api/estoque/movimentacoes   -> atividade recente
//   /api/compras                 -> quantos itens na lista de compras
//   (a dica do dia vem do script.js, em /api/notificacoes/dicas)
// Cada parte carrega sozinha: se uma falhar, as outras continuam.
// ------------------------------------------------------------

const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// "Hoje, 09:42" / "Ontem, 16:10" / "16 de junho, 08:00"
function quando(valor) {
  const data = new Date(String(valor).slice(0, 23));
  const hoje = new Date();
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (data.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`;
  if (data.toDateString() === ontem.toDateString()) return `Ontem, ${hora}`;
  return data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) + `, ${hora}`;
}

// Data de hoje e hora da atualização
$('#data-hoje').textContent = new Date()
  .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  .toUpperCase();
$('.boas-vindas .status small').textContent =
  'Última atualização às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

// ---------- Estoque: cartão, resumo e atividade recente ----------
async function mostrarEstoque() {
  const [insumos, movs] = await Promise.all([api('/insumos'), api('/estoque/movimentacoes')]);

  const itens = insumos.filter(i => i.ativo !== false).map(i => ({
    id: i.id, nome: i.nome, uni: i.unidade,
    qtd: Number(i.quantidadeAtual), min: Number(i.estoqueMinimo), status: i.status
  }));

  const total = itens.length;
  const saudaveis = itens.filter(i => i.status === 'NORMAL').length;   // mesma regra da tela de Estoque (status do back)
  const atencao = total - saudaveis;
  const percentual = total ? (saudaveis / total) * 100 : 0;

  // Cartão "Consultar estoque"
  $('a.card[href*="estoque"] .card-rodape span').textContent = plural(total, 'item', 'itens');

  // Painel "Resumo do estoque"
  $('.resumo .total strong').textContent = total;
  $('.resumo .saude strong').textContent = plural(saudaveis, 'item', 'itens');
  $('.resumo .barra div').style.width = percentual + '%';
  $('.resumo .alerta strong').textContent = atencao === 0
    ? 'Nenhum item precisa de atenção'
    : `${atencao} ${atencao === 1 ? 'item precisa' : 'itens precisam'} de atenção`;
  $('.resumo .alerta small').textContent = atencao === 0
    ? 'Todos os itens estão dentro do mínimo.'
    : 'Estoque no mínimo definido ou abaixo dele.';

  // Selo "Tudo em dia"
  const selo = $('.boas-vindas .status strong');
  const texto = [...selo.childNodes].reverse().find(n => n.nodeType === 3);
  if (texto) texto.textContent = atencao === 0 ? ' Tudo em dia' : ` ${atencao} ${atencao === 1 ? 'item pede' : 'itens pedem'} atenção`;

  // Atividade recente: as 3 últimas movimentações
  const nomes = Object.fromEntries(itens.map(i => [i.id, i]));
  const recentes = movs
    .map(m => ({ ...m, quando: new Date(String(m.data).slice(0, 23)) }))
    .sort((a, b) => b.quando - a.quando)
    .slice(0, 3);

  $('.atividade .lista').innerHTML = recentes.length ? recentes.map(m => {
    const insumo = nomes[m.insumoId];
    const entrada = m.tipo === 'ENTRADA';
    const qtd = Number(m.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    return `
      <li>
        <div class="item-icone"><i data-lucide="${entrada ? 'download' : 'upload'}"></i></div>
        <div class="item-texto">
          <strong>${entrada ? 'Entrada' : 'Saída'} de ${esc(insumo ? insumo.nome : 'material')}</strong>
          <small>${entrada ? '+' : '−'} ${qtd} ${esc(insumo ? insumo.uni : '')} · Estoque</small>
        </div>
        <time>${quando(m.data)}</time>
      </li>`;
  }).join('') : '<li><div class="item-texto"><small>Nenhuma movimentação registrada ainda.</small></div></li>';

  lucide.createIcons();   // transforma os ícones novos em SVG
}

// ---------- Compras: itens na lista ----------
async function mostrarCompras() {
  const lista = await api('/compras');
  $('a.card[href*="compras"] .card-rodape span').textContent = plural(lista.itensNaLista, 'item na lista', 'itens na lista');
}

// Cada parte tem um texto neutro caso o back não responda
function semDados(erro, aplicar) { console.warn(erro.message); aplicar(); }

mostrarEstoque().catch(e => semDados(e, () => {
  $('a.card[href*="estoque"] .card-rodape span').textContent = 'Ver estoque';
  $('.atividade .lista').innerHTML = `<li><div class="item-texto"><small>${esc(e.message)}</small></div></li>`;
}));
mostrarCompras().catch(e => semDados(e, () => {
  $('a.card[href*="compras"] .card-rodape span').textContent = 'Ver lista';
}));
