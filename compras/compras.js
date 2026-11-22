let CATS = ['Tecidos','Aviamentos','Linhas','Embalagens','Outros'];
let UNIDADES = ['metros','unidades','cones','rolos','kg'];
const brl = v => v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const $ = id => document.getElementById(id);

// Os itens vêm do back-end: GET/POST/PUT/DELETE em /api/compras
// O GET devolve { itens, resultados, totalDosResultados, itensNaLista, totalEstimado }
// e já aplica a busca (?busca=) e o filtro (?categoria=) no servidor.
let items = [];
let resumo = { resultados: 0, totalDosResultados: 0, itensNaLista: 0, totalEstimado: 0 };
let editId = null, delId = null;
let seqCarga = 0;   // evita que uma resposta antiga sobrescreva a mais nova

// Converte o formato do back para o formato usado nesta tela
const deItem = i => ({
  id: i.id,
  nome: i.nome,
  obs: i.observacao || '',
  cat: i.categoria,
  qtd: Number(i.quantidade),
  uni: i.unidade,
  val: Number(i.valorUnitario)
});

async function carregar() {
  const minha = ++seqCarga;
  const params = new URLSearchParams();
  const busca = $('q').value.trim(), categoria = $('cat').value;
  if (busca) params.set('busca', busca);
  if (categoria && categoria !== 'Todas') params.set('categoria', categoria);
  const qs = params.toString();

  const resposta = await api('/compras' + (qs ? '?' + qs : ''));
  if (minha !== seqCarga) return false;   // o usuário já mudou a busca
  items = resposta.itens.map(deItem);
  resumo = {
    resultados: Number(resposta.resultados),
    totalDosResultados: Number(resposta.totalDosResultados),
    itensNaLista: Number(resposta.itensNaLista),
    totalEstimado: Number(resposta.totalEstimado)
  };
  return true;
}

// Categorias e unidades já usadas: GET /api/compras/opcoes (se ainda não existir, ficam as padrão)
async function carregarOpcoes() {
  try {
    const o = await api('/compras/opcoes');
    if (o.categorias && o.categorias.length) CATS = [...new Set([...CATS, ...o.categorias])];
    if (o.unidades && o.unidades.length) UNIDADES = [...new Set([...UNIDADES, ...o.unidades])];
  } catch {}
  montarSelects();
}

const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// selects
function montarSelects(){
  const filtro = $('cat').value, catForm = $('fCat').value, uniForm = $('fUni').value;
  $('cat').innerHTML = '<option value="">Todas</option>' + CATS.map(c=>`<option>${esc(c)}</option>`).join('');
  $('fCat').innerHTML = CATS.map(c=>`<option>${esc(c)}</option>`).join('');
  $('fUni').innerHTML = UNIDADES.map(u=>`<option>${esc(u)}</option>`).join('');
  $('cat').value = filtro; if (catForm) $('fCat').value = catForm; if (uniForm) $('fUni').value = uniForm;
}
montarSelects();

function render(){
  const list = items;   // a busca e o filtro já foram feitos pelo back
  $('rows').innerHTML = list.map(i => `
    <tr>
      <td class="item"><b>${esc(i.nome)}</b>${i.obs?`<small>${esc(i.obs)}</small>`:''}</td>
      <td><span class="chip">${esc(i.cat)}</span></td>
      <td class="num">${i.qtd}</td>
      <td class="mut">${esc(i.uni)}</td>
      <td class="mut">${brl(i.val)}</td>
      <td class="num">${brl(i.qtd*i.val)}</td>
      <td><div class="actions">
        <button data-edit="${i.id}" aria-label="Editar ${esc(i.nome)}"><i data-lucide="pencil" class="i"></i></button>
        <button class="del" data-del="${i.id}" aria-label="Excluir ${esc(i.nome)}"><i data-lucide="trash-2" class="i"></i></button>
      </div></td>
    </tr>`).join('');
  $('empty').hidden = list.length > 0;
  // Rodapé e contador seguem a busca/filtro; os cards de cima contam a lista toda
  $('results').textContent = `${resumo.resultados} ${resumo.resultados===1?'resultado':'resultados'}`;
  $('totalFoot').textContent = brl(resumo.totalDosResultados);
  $('footLabel').textContent = `Total estimado para ${resumo.resultados} ${resumo.resultados===1?'item':'itens'}`;
  $('totalTop').textContent = brl(resumo.totalEstimado);
  $('countTop').textContent = resumo.itensNaLista;
  lucide.createIcons(); // transforma os ícones novos da tabela em SVG
}

function toast(msg){
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(()=>t.classList.remove('show'), 2200);
}

function openForm(item){
  editId = item ? item.id : null;
  $('dlgTitle').textContent = item ? 'Editar item' : 'Adicionar item';
  $('fNome').value = item?.nome ?? ''; $('fObs').value = item?.obs ?? '';
  $('fCat').value = item?.cat ?? CATS[0]; $('fUni').value = item?.uni ?? UNIDADES[0];
  $('fQtd').value = item?.qtd ?? ''; $('fVal').value = item?.val ?? '';
  $('err').textContent = '';
  $('dlg').showModal(); $('fNome').focus();
}

$('btnAdd').onclick = () => openForm();
$('btnCancel').onclick = () => $('dlg').close();

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const nome = $('fNome').value.trim(), qtd = parseFloat($('fQtd').value), val = parseFloat($('fVal').value);
  if (!nome) return $('err').textContent = 'Informe o nome do item.';
  if (!(qtd > 0)) return $('err').textContent = 'A quantidade deve ser maior que zero.';
  if (isNaN(val) || val < 0) return $('err').textContent = 'Informe um valor unitário válido.';

  // Nomes dos campos como o back espera
  const dados = {
    nome,
    categoria: $('fCat').value,
    quantidade: qtd,
    unidade: $('fUni').value,
    valorUnitario: val,
    observacao: $('fObs').value.trim()
  };

  try {
    if (editId) await api('/compras/' + editId, { method: 'PUT', body: JSON.stringify(dados) });
    else await api('/compras', { method: 'POST', body: JSON.stringify(dados) });

    const mensagem = editId ? 'Item atualizado' : 'Item adicionado';
    await carregar();
    render();
    carregarOpcoes();   // uma categoria/unidade nova já aparece nos filtros
    $('dlg').close();
    toast(mensagem);
  } catch (erro) {
    $('err').textContent = erro.message;
  }
});

$('rows').addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
  if (ed) openForm(items.find(i => i.id == ed.dataset.edit));
  if (dl) {
    delId = +dl.dataset.del;
    $('delText').textContent = `Deseja excluir "${items.find(i=>i.id===delId).nome}" da lista de compras?`;
    $('dlgDel').showModal();
  }
});
$('delCancel').onclick = () => $('dlgDel').close();
$('btnX').onclick = () => $('dlg').close();
$('delX').onclick = () => $('dlgDel').close();
$('delOk').onclick = async () => {
  try {
    await api('/compras/' + delId, { method: 'DELETE' });
    await carregar();
    render();
    $('dlgDel').close();
    toast('Item excluído');
  } catch (erro) {
    $('dlgDel').close();
    toast(erro.message);
  }
};

// fechar ao clicar fora
[$('dlg'),$('dlgDel')].forEach(d => d.addEventListener('click', e => { if (e.target===d) d.close(); }));

function mostrarErroLista(erro){
  $('rows').innerHTML = `<tr><td colspan="7" class="mut">${esc(erro.message)}</td></tr>`;
}
function recarregar(){
  carregar().then(ok => { if (ok !== false) render(); }).catch(mostrarErroLista);
}
let atrasoBusca;
$('q').addEventListener('input', () => { clearTimeout(atrasoBusca); atrasoBusca = setTimeout(recarregar, 250); });
$('cat').addEventListener('change', recarregar);

carregarOpcoes().finally(recarregar);
