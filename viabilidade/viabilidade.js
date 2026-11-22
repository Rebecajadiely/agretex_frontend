// "Dá para produzir?" — consulta GET /api/produtos/{id}/viabilidade?quantidade=N
// Os dados vêm do back; nada é calculado aqui.

const $ = id => document.getElementById(id);
const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

function mostrarErro(texto) {
  $('erro').textContent = texto;
  $('erro').hidden = !texto;
}

async function carregarProdutos() {
  const lista = $('produto');
  try {
    const produtos = (await api('/produtos') || []).filter(p => p.ativo !== false);
    lista.innerHTML = '';
    if (!produtos.length) {
      lista.add(new Option('Nenhum produto cadastrado', ''));
      $('consultar').disabled = true;
      return;
    }
    lista.add(new Option('Selecione um produto', ''));
    produtos.forEach(p => lista.add(new Option(p.nome, p.id)));   // Option já escapa o texto
  } catch (e) {
    lista.innerHTML = '';
    lista.add(new Option('Não foi possível carregar', ''));
    mostrarErro(e.message);
  }
}

function celula(linha, texto, classe) {
  const td = document.createElement('td');
  td.textContent = texto;
  if (classe) td.className = classe;
  linha.appendChild(td);
  return td;
}

function mostrarResultado(r) {
  $('res-titulo').textContent = `${r.quantidade} × ${r.produto}`;
  $('res-sub').textContent = r.consegueProduzir
    ? 'O estoque atual cobre toda a produção.'
    : 'O estoque atual não cobre a produção. Veja o que falta abaixo.';

  const v = $('res-veredito');
  v.textContent = r.consegueProduzir ? 'Dá para produzir' : 'Não dá para produzir';
  v.className = 'veredito ' + (r.consegueProduzir ? 'sim' : 'nao');

  const corpo = $('res-corpo');
  corpo.innerHTML = '';
  (r.insumos || []).forEach(i => {
    const un = i.unidade ? ' ' + i.unidade : '';
    const tr = document.createElement('tr');
    celula(tr, i.nome, 'item');
    celula(tr, numero(i.necessario) + un);
    celula(tr, numero(i.emEstoque) + un);
    celula(tr, i.suficiente ? '—' : numero(i.falta) + un, i.suficiente ? '' : 'falta-sim');
    const td = document.createElement('td');
    const chip = document.createElement('span');
    chip.className = 'status-chip ' + (i.suficiente ? 'disponivel' : 'esgotado');
    chip.textContent = i.suficiente ? 'Suficiente' : 'Falta';
    td.appendChild(chip);
    tr.appendChild(td);
    corpo.appendChild(tr);
  });

  if (!(r.insumos || []).length) {
    const tr = document.createElement('tr');
    const td = celula(tr, 'Este produto não tem materiais cadastrados.');
    td.colSpan = 5;
    corpo.appendChild(tr);
  }

  $('res-custo').textContent = brl(r.custoDeProducao);
  $('resultado').hidden = false;
  lucide.createIcons();
}

async function consultar(evento) {
  evento.preventDefault();
  mostrarErro('');
  const id = $('produto').value;
  const qtd = Number($('quantidade').value);
  if (!id) return mostrarErro('Selecione um produto.');
  if (!Number.isInteger(qtd) || qtd <= 0) return mostrarErro('Informe uma quantidade inteira maior que zero.');

  const botao = $('consultar');
  botao.disabled = true;
  try {
    const r = await api(`/produtos/${encodeURIComponent(id)}/viabilidade?quantidade=${qtd}`);
    if (r) mostrarResultado(r);
  } catch (e) {
    $('resultado').hidden = true;
    mostrarErro(e.message);
  } finally {
    botao.disabled = false;
  }
}

// "Nova consulta": limpa o resultado e o formulário e volta o foco para o produto
function novaConsulta() {
  mostrarErro('');
  $('resultado').hidden = true;
  $('res-corpo').innerHTML = '';
  $('produto').value = '';
  $('quantidade').value = 10;
  $('produto').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('form-consulta').addEventListener('submit', consultar);
$('nova-consulta').addEventListener('click', novaConsulta);
carregarProdutos();
