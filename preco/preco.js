const VALOR_HORA = 12; // valor da hora de trabalho (R$) — altere aqui
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => parseFloat(String(v).replace(',', '.'));

let calculado = false;


// Materiais: vêm da lista de compras do back (se não conseguir, usa nomes de exemplo)
let materiais = [];
let secundarioAtivo = false;

async function carregarMateriais() {
  materiais = ['Linho Misto Cru', 'Zíper Invisível 40cm', 'Elástico Chato 20mm', 'Linha Poliéster Areia']
    .map(nome => ({ nome, val: null, uni: 'un' }));
  try {
    const resposta = await api('/compras');
    if (resposta && resposta.itens.length) {
      materiais = resposta.itens.map(i => ({ nome: i.nome, val: Number(i.valorUnitario), uni: i.unidade }));
    }
  } catch {}

  [$('material'), $('materialSec')].forEach(lista => {
    lista.innerHTML = '';
    materiais.forEach((m, i) => lista.add(new Option(m.nome, i)));   // Option já protege o texto
  });

  // sem pelo menos 2 materiais não existe "secundário"
  const poucos = materiais.length < 2;
  $('addSecundario').disabled = poucos;
  $('avisoMaterial').hidden = !poucos;

  atualizarUnidade();
}

const materialAtual = () => materiais[$('material').selectedIndex];
const materialSecundario = () => materiais[$('materialSec').selectedIndex];
const mesmoMaterial = (a, b) => !!a && !!b && a.nome.trim().toLowerCase() === b.nome.trim().toLowerCase();

function atualizarUnidade() {
  const m = materialAtual();
  $('unidadeMaterial').textContent = (m && m.uni) || 'un';
  const s = materialSecundario();
  $('unidadeSec').textContent = (s && s.uni) || 'un';
}

// O mesmo material não pode ser usado duas vezes: o que está escolhido num campo
// fica desativado na lista do outro.
function atualizarOpcoes() {
  const principal = $('material');
  const secundario = $('materialSec');

  // 1) no secundário, desativa o material que já é o principal
  [...secundario.options].forEach((op, i) => { op.disabled = mesmoMaterial(materiais[i], materialAtual()); });

  // 2) se o secundário ficou igual ao principal, passa para o primeiro material livre
  if (secundario.options[secundario.selectedIndex].disabled) {
    const livre = [...secundario.options].findIndex(op => !op.disabled);
    if (livre >= 0) secundario.selectedIndex = livre;
  }

  // 3) no principal, desativa o material que já é o secundário (só quando o secundário está em uso)
  [...principal.options].forEach((op, i) => { op.disabled = secundarioAtivo && mesmoMaterial(materiais[i], materialSecundario()); });

  atualizarUnidade();
}

function abrirSecundario() {
  secundarioAtivo = true;
  atualizarOpcoes();
  $('blocoSecundario').hidden = false;
  $('addSecundario').hidden = true;
  $('materialSec').focus();
  preencherCusto();
}

function removerSecundario() {
  secundarioAtivo = false;
  $('blocoSecundario').hidden = true;
  $('addSecundario').hidden = false;
  $('qtdSecundario').value = '';
  atualizarOpcoes();
  preencherCusto();
  $('addSecundario').focus();
}

// Custo de um material = valor unitário × quantidade (vazio se faltar dado)
function custoDe(m, qtd) {
  if (!m || m.val === null || isNaN(qtd) || qtd <= 0) return null;
  return m.val * qtd;
}

// Materiais + quantidades preenchem o custo (você ainda pode digitar outro valor)
function preencherCusto() {
  atualizarUnidade();
  const principal = custoDe(materialAtual(), num($('qtdMaterial').value));
  const secundario = secundarioAtivo ? custoDe(materialSecundario(), num($('qtdSecundario').value)) : null;
  if (principal === null && secundario === null) return;
  $('custo').value = (Math.round(((principal || 0) + (secundario || 0)) * 100) / 100).toFixed(2);
  if (calculado) calcular();
}

// Margem inicial: a margem de lucro padrão guardada no back (/api/configuracoes)
async function carregarMargem() {
  try {
    const config = await api('/configuracoes');
    const margem = Math.round(Number(config.margemLucroPercentual));
    const slider = $('margem');
    if (!isNaN(margem)) slider.value = Math.min(Math.max(margem, Number(slider.min)), Number(slider.max));
  } catch {}   // sem permissão ou back fora do ar: fica o valor do HTML
}


function atualizarSlider() {
  const s = $('margem');
  const pct = ((s.value - s.min) / (s.max - s.min)) * 100;
  s.style.setProperty('--pct', pct + '%');
  $('margemVal').textContent = s.value + '%';
}

function calcular() {
  const modelo = $('modelo').value.trim();
  const custo = num($('custo').value);
  const horas = num($('horas').value);
  const margem = num($('margem').value);

  if (!modelo) return erro('Informe o modelo da peça.');
  if (isNaN(custo) || custo < 0) return erro('Informe um custo de materiais válido.');
  if (isNaN(horas) || horas < 0) return erro('Informe as horas de trabalho.');
  erro('');

  const maoDeObra = horas * VALOR_HORA;
  const custoTotal = custo + maoDeObra;
  const preco = custoTotal * (1 + margem / 100);
  const lucro = preco - custoTotal;

  $('preco').textContent = brl(preco);
  $('paraModelo').textContent = 'para ' + modelo;
  $('lucro').textContent = brl(lucro);
  $('margemAp').textContent = margem + '%';
  $('cMat').textContent = brl(custo);
  $('lblMao').textContent = `Mão de obra (${horas}h × ${brl(VALOR_HORA)})`;
  $('lblMat').textContent = secundarioAtivo ? 'Materiais (principal + secundário)' : 'Materiais';
  $('cMao').textContent = brl(maoDeObra);
  $('cTotal').textContent = brl(custoTotal);

  const p = $('preco');
  p.classList.add('pulse');
  setTimeout(() => p.classList.remove('pulse'), 250);

  calculado = true;
}

function erro(msg) {
  $('err').textContent = msg;
  return false;
}

/* Eventos */
$('form').addEventListener('submit', e => { e.preventDefault(); calcular(); });

$('material').addEventListener('change', () => { atualizarOpcoes(); preencherCusto(); });
$('qtdMaterial').addEventListener('input', preencherCusto);
$('materialSec').addEventListener('change', () => { atualizarOpcoes(); preencherCusto(); });
$('qtdSecundario').addEventListener('input', preencherCusto);
$('addSecundario').addEventListener('click', abrirSecundario);
$('removerSecundario').addEventListener('click', removerSecundario);

$('margem').addEventListener('input', () => {
  atualizarSlider();
  if (calculado) calcular(); 
});

// Texto da janela "Como calculamos?" com o valor da hora e o exemplo calculados aqui
(function textoDaAjuda() {
  const exMat = 82, exHoras = 5, exMargem = 35;
  const exCusto = exMat + exHoras * VALOR_HORA;
  $('dlgHora').textContent = brl(VALOR_HORA);
  $('dlgExemplo').textContent =
    `Exemplo: materiais de ${brl(exMat)} + ${exHoras} horas × ${brl(VALOR_HORA)} = custo de ${brl(exCusto)}; ` +
    `com margem de ${exMargem}% resulta em ${brl(exCusto * (1 + exMargem / 100))}.`;
})();

$('btnHelp').onclick = () => $('dlg').showModal();
$('dlgClose').onclick = () => $('dlg').close();
$('dlgX').onclick = () => $('dlg').close();
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });

/* Início */
carregarMateriais();
carregarMargem().finally(() => {
  atualizarSlider();
  calcular();
});
