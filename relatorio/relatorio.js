// ------------------------------------------------------------
// Tela de Relatório mensal · Agretex
// Os números vêm do back-end: GET /api/relatorios/mensal?ano=AAAA&mes=M
//   gastos       -> soma das ENTRADAS de estoque do mês
//   ganhos          -> soma, dos lotes de produção FINALIZADOS no mês,
//                      de (peças do lote × precoVenda do produto)
//                      (o lote só conta depois de PUT /api/lotes/{id}/finalizar)
//   saldo           -> ganhos - gastos (pode ficar negativo)
//   pecasProduzidas -> total de peças dos lotes finalizados no mês
// O back só calcula um mês por chamada; para o gráfico dos últimos 6 meses
// a tela faz 6 chamadas (uma por mês).
// ------------------------------------------------------------

const $ = id => document.getElementById(id);
const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const hoje = new Date();
let ano = hoje.getFullYear();
let mes = hoje.getMonth() + 1;
let ultimaBusca = 0;   // evita que uma resposta antiga sobrescreva a mais nova

// ---------- Seletores de mês e ano ----------
function montarSeletores() {
  $('sel-mes').innerHTML = MESES.map((nome, i) => `<option value="${i + 1}">${nome[0].toUpperCase() + nome.slice(1)}</option>`).join('');

  const primeiro = Math.min(hoje.getFullYear() - 5, ano);
  const ultimo = Math.max(hoje.getFullYear() + 1, ano);
  let anos = '';
  for (let a = ultimo; a >= primeiro; a--) anos += `<option value="${a}">${a}</option>`;
  $('sel-ano').innerHTML = anos;

  $('sel-mes').value = mes;
  $('sel-ano').value = ano;
}

function irPara(novoAno, novoMes) {
  const d = new Date(novoAno, novoMes - 1, 1);   // o Date acerta a virada de ano sozinho
  ano = d.getFullYear();
  mes = d.getMonth() + 1;
  montarSeletores();
  carregar();
}

$('mes-anterior').addEventListener('click', () => irPara(ano, mes - 1));
$('mes-seguinte').addEventListener('click', () => irPara(ano, mes + 1));
$('sel-mes').addEventListener('change', () => irPara(ano, Number($('sel-mes').value)));
$('sel-ano').addEventListener('change', () => irPara(Number($('sel-ano').value), mes));

// ---------- Busca no back ----------
async function buscar(a, m) {
  const r = await api(`/relatorios/mensal?ano=${a}&mes=${m}`);
  return { gastos: Number(r.gastos), ganhos: Number(r.ganhos), saldo: Number(r.saldo), pecas: Number(r.pecasProduzidas) || 0 };
}

// O mês escolhido e os 5 anteriores, do mais antigo para o mais novo
function ultimosSeisMeses() {
  const lista = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(ano, mes - 1 - i, 1);
    lista.push({ ano: d.getFullYear(), mes: d.getMonth() + 1 });
  }
  return lista;
}

async function carregar() {
  const minhaBusca = ++ultimaBusca;
  $('erro').hidden = true;
  atualizarMovimentos(minhaBusca);   // a tabela carrega sozinha: se falhar, os cartões continuam
  $('titulo-mes').textContent = `${MESES[mes - 1][0].toUpperCase() + MESES[mes - 1].slice(1)} de ${ano}`;

  const periodos = ultimosSeisMeses();
  const resultados = await Promise.allSettled(periodos.map(p => buscar(p.ano, p.mes)));
  if (minhaBusca !== ultimaBusca) return;   // o usuário já trocou de mês

  const atual = resultados[5];
  if (atual.status === 'rejected') {
    $('erro').textContent = atual.reason && atual.reason.message ? atual.reason.message : 'Não foi possível carregar o relatório.';
    $('erro').hidden = false;
    mostrarMes({ gastos: 0, ganhos: 0, saldo: 0, pecas: 0 });
    desenharHistorico(periodos, resultados);
    return;
  }
  mostrarMes(atual.value);
  desenharHistorico(periodos, resultados);
}

// ---------- Cartões e barras do mês ----------
function mostrarMes(r) {
  $('v-gastos').textContent = brl(r.gastos);
  $('v-ganhos').textContent = brl(r.ganhos);
  $('v-saldo').textContent = brl(r.saldo);
  $('v-pedidos').textContent = r.pecas === 1 ? '1 peça produzida' : `${r.pecas.toLocaleString('pt-BR')} peças produzidas`;

  const card = $('card-saldo');
  card.classList.toggle('positivo', r.saldo > 0);
  card.classList.toggle('negativo', r.saldo < 0);
  $('v-situacao').textContent = r.saldo > 0 ? 'Sobrou dinheiro no mês' : r.saldo < 0 ? 'Gastou mais do que ganhou' : 'Ganhos menos gastos';

  const maior = Math.max(r.gastos, r.ganhos);
  $('barra-gastos').style.width = maior ? (r.gastos / maior) * 100 + '%' : '0';
  $('barra-ganhos').style.width = maior ? (r.ganhos / maior) * 100 + '%' : '0';
  $('barra-gastos-valor').textContent = brl(r.gastos);
  $('barra-ganhos-valor').textContent = brl(r.ganhos);
}

// ---------- Últimos 6 meses ----------
function desenharHistorico(periodos, resultados) {
  const valores = resultados.map(r => (r.status === 'fulfilled' ? r.value : null));
  const maior = Math.max(1, ...valores.map(v => (v ? Math.max(v.gastos, v.ganhos) : 0)));
  const altura = v => (v > 0 ? Math.max(3, (v / maior) * 100) : 0);

  $('colunas').innerHTML = periodos.map((p, i) => {
    const v = valores[i];
    const saldo = v ? brl(v.saldo) : '—';
    const titulo = v
      ? `${MESES[p.mes - 1]} de ${p.ano}: gastos ${brl(v.gastos)}, ganhos ${brl(v.ganhos)}, saldo ${brl(v.saldo)}`
      : `${MESES[p.mes - 1]} de ${p.ano}: sem dados`;
    return `
      <button type="button" class="coluna${i === 5 ? ' atual' : ''}" data-ano="${p.ano}" data-mes="${p.mes}" title="${titulo}" aria-label="${titulo}">
        <div class="coluna-barras">
          <i class="gasto" style="height:${v ? altura(v.gastos) : 0}%"></i>
          <i class="ganho" style="height:${v ? altura(v.ganhos) : 0}%"></i>
        </div>
        <span class="coluna-mes">${MESES_CURTOS[p.mes - 1]}/${String(p.ano).slice(2)}</span>
        <span class="coluna-saldo${v && v.saldo < 0 ? ' negativo' : ''}">${saldo}</span>
      </button>`;
  }).join('');
}

$('colunas').addEventListener('click', e => {
  const coluna = e.target.closest('[data-ano]');
  if (coluna) irPara(Number(coluna.dataset.ano), Number(coluna.dataset.mes));
});

// ---------- Histórico de entradas e saídas ----------
// GET /api/estoque/movimentacoes devolve todas as movimentações;
// o filtro por mês é feito aqui na tela. Os nomes vêm de GET /api/insumos.
let movimentosDoMes = [];

async function atualizarMovimentos(minhaBusca) {
  $('mov-linhas').innerHTML = '<tr><td colspan="6" class="vazio">Carregando…</td></tr>';
  try {
    const [movs, insumos] = await Promise.all([api('/estoque/movimentacoes'), api('/insumos')]);
    if (minhaBusca !== ultimaBusca) return;   // o usuário já trocou de mês

    const nomes = Object.fromEntries((insumos || []).map(i => [i.id, i]));
    movimentosDoMes = (movs || [])
      .map(m => ({ ...m, quando: new Date(String(m.data).slice(0, 23)), insumo: nomes[m.insumoId] }))
      .filter(m => m.quando.getFullYear() === ano && m.quando.getMonth() + 1 === mes)
      .sort((a, b) => b.quando - a.quando);   // mais novas primeiro
    desenharMovimentos();
  } catch (e) {
    if (minhaBusca !== ultimaBusca) return;
    movimentosDoMes = [];
    $('mov-sub').textContent = 'Não foi possível carregar as movimentações.';
    $('mov-linhas').innerHTML = `<tr><td colspan="6" class="vazio">${esc(e.message)}</td></tr>`;
  }
}

function desenharMovimentos() {
  const tipo = $('filtro-tipo').value;
  const lista = movimentosDoMes.filter(m => !tipo || m.tipo === tipo);
  const entradas = movimentosDoMes.filter(m => m.tipo === 'ENTRADA').length;
  const saidas = movimentosDoMes.length - entradas;
  const nomeMes = MESES[mes - 1];

  $('mov-sub').textContent = movimentosDoMes.length
    ? `${nomeMes[0].toUpperCase() + nomeMes.slice(1)} de ${ano}: ${entradas === 1 ? '1 entrada' : entradas + ' entradas'} e ${saidas === 1 ? '1 saída' : saidas + ' saídas'}.`
    : 'Movimentações do estoque no mês escolhido.';

  if (!lista.length) {
    $('mov-linhas').innerHTML = `<tr><td colspan="6" class="vazio">${
      movimentosDoMes.length ? 'Nenhuma movimentação deste tipo no mês.' : 'Nenhuma movimentação registrada neste mês.'}</td></tr>`;
    return;
  }

  $('mov-linhas').innerHTML = lista.map(m => {
    const entrada = m.tipo === 'ENTRADA';
    const data = m.quando.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const qtd = Number(m.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const unidade = m.insumo && m.insumo.unidade ? ' ' + m.insumo.unidade : '';
    const valor = Number(m.valorTotal) > 0 ? brl(m.valorTotal) : '—';
    return `
      <tr>
        <td class="data">${esc(data)}</td>
        <td><span class="chip-mov ${entrada ? 'entrada' : 'saida'}">${entrada ? 'Entrada' : 'Saída'}</span></td>
        <td class="material">${esc(m.insumo ? m.insumo.nome : 'Material removido')}</td>
        <td class="qtd">${entrada ? '+' : '−'} ${esc(qtd + unidade)}</td>
        <td class="valor">${valor}</td>
        <td class="obs">${m.observacao ? esc(m.observacao) : '—'}</td>
      </tr>`;
  }).join('');
}

$('filtro-tipo').addEventListener('change', desenharMovimentos);

// ---------- Início ----------
montarSeletores();
carregar();
