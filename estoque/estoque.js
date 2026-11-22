// Os dados vêm do back-end: GET /api/insumos e GET /api/estoque/movimentacoes
let itens = [];
let movimentos = [];

// Converte o formato do back para o formato usado nesta tela
const deInsumo = i => ({
    id: i.id,
    nome: i.nome,
    cat: i.categoria,
    qtd: Number(i.quantidadeAtual),
    min: Number(i.estoqueMinimo),
    uni: i.unidade,
    val: Number(i.custoUnitario),
    status: i.status                 // NORMAL, CRITICO ou ESGOTADO (calculado pelo back)
});
const deMovimentacao = m => ({
    itemId: m.insumoId,
    tipo: m.tipo === 'ENTRADA' ? 'entrada' : 'saida',
    qtd: Number(m.quantidade),
    obs: m.observacao || '',
    data: m.data
});

async function carregarDados() {
    const [insumos, movs] = await Promise.all([
        api('/insumos'),
        api('/estoque/movimentacoes')
    ]);
    itens = insumos.filter(i => i.ativo !== false).map(deInsumo);
    movimentos = movs.map(deMovimentacao);
}

// Atalhos
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Metros aparecem com uma casa decimal (42,5 / 6,0); as outras unidades, inteiras
const fmtQtd = i => i.qtd.toLocaleString('pt-BR', {
    minimumFractionDigits: i.uni === 'metros' ? 1 : 0,
    maximumFractionDigits: 2
});
const fmtNum = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

// Situação: vem do back (status do insumo)
//   NORMAL   -> Disponível
//   CRITICO  -> Crítico (quantidade igual ou abaixo do mínimo)
//   ESGOTADO -> Esgotado (quantidade zero)
const NIVEIS = {
    disponivel: 'Disponível',
    critico: 'Crítico',
    esgotado: 'Esgotado'
};
function nivel(i) {
    if (i.status === 'ESGOTADO') return 'esgotado';
    if (i.status === 'CRITICO') return 'critico';
    return 'disponivel';
}

// Cards de resumo
function atualizarResumo() {
    const total = itens.length;
    const saudaveis = itens.filter(i => nivel(i) === 'disponivel').length;
    const criticos = itens.filter(i => nivel(i) === 'critico').length;
    const esgotados = itens.filter(i => nivel(i) === 'esgotado').length;
    const percentual = total ? (saudaveis / total) * 100 : 0;

    $('resumo-total').textContent = total;
    $('resumo-saudavel').textContent = saudaveis;
    $('resumo-percentual').textContent = `${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% dos itens`;
    $('resumo-atencao').textContent = total - saudaveis;
    const partes = [];
    if (criticos) partes.push(criticos === 1 ? '1 crítico' : `${criticos} críticos`);
    if (esgotados) partes.push(esgotados === 1 ? '1 esgotado' : `${esgotados} esgotados`);
    $('resumo-critico').textContent = partes.length ? partes.join(' · ') : 'nenhum item crítico';
}

// Tabela com busca e filtro
function desenharTabela() {
    const busca = norm($('busca').value.trim());
    const status = $('filtro-status').value;

    const lista = itens.filter(i =>
        (!status || nivel(i) === status) &&
        (!busca || norm(i.nome + ' ' + i.cat).includes(busca))
    );

    $('contagem').textContent = lista.length === 1 ? '1 material' : `${lista.length} materiais`;

    $('linhas').innerHTML = lista.length ? lista.map(i => {
        const n = nivel(i);
        return `
        <tr>
            <td class="item">${esc(i.nome)}</td>
            <td class="cat">${esc(i.cat)}</td>
            <td class="qtd ${n}">${fmtQtd(i)}</td>
            <td class="uni">${esc(i.uni)}</td>
            <td class="preco">${brl(i.val)}</td>
            <td class="valor-estoque">${brl(i.qtd * i.val)}</td>
            <td><span class="status-chip ${n}">${NIVEIS[n]}</span></td>
            <td>
                <div class="acoes-linha">
                    <button type="button" class="acao-icone" data-detalhes="${i.id}" title="Ver detalhes" aria-label="Ver detalhes de ${esc(i.nome)}"><i data-lucide="info"></i></button>
                    <button type="button" class="acao-icone" data-editar="${i.id}" title="Editar" aria-label="Editar ${esc(i.nome)}"><i data-lucide="pencil"></i></button>
                    <button type="button" class="acao-icone perigo" data-excluir="${i.id}" title="Excluir" aria-label="Excluir ${esc(i.nome)}"><i data-lucide="trash-2"></i></button>
                </div>
            </td>
        </tr>`;
    }).join('') : '<tr><td colspan="8" class="vazio">Nenhum material encontrado.</td></tr>';

    lucide.createIcons(); // transforma os ícones novos da tabela em SVG
}

function atualizarTela() {
    atualizarResumo();
    desenharTabela();
}

$('busca').addEventListener('input', desenharTabela);
$('filtro-status').addEventListener('change', desenharTabela);

// ---------- Janelas ----------
const modalMov = $('modal-movimentacao');
const modalDet = $('modal-detalhes');
const modalMat = $('modal-material');
const modalExc = $('modal-excluir');
const form = $('form-movimentacao');
let ultimoFoco = null;
let detalheAtual = null;

function abrir(modal) {
    ultimoFoco = document.activeElement;
    if (modal._reset) modal._reset();   // o card sempre abre no centro
    modal.hidden = false;
}
function fechar(modal) {
    modal.hidden = true;
    if (ultimoFoco && document.contains(ultimoFoco)) ultimoFoco.focus();
}
function fecharTudo() {
    modalMov.hidden = true;
    modalDet.hidden = true;
    modalMat.hidden = true;
    modalExc.hidden = true;
}

// Botões "X" e "Cancelar"/"Fechar", clique fora e tecla Esc
document.querySelectorAll('[data-fechar]').forEach(b =>
    b.addEventListener('click', () => fechar(b.closest('.modal-fundo'))));
// (nenhum card fecha ao clicar fora: só no X, em Cancelar/Fechar ou na tecla Esc)
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!modalMov.hidden) fechar(modalMov);
    else if (!modalMat.hidden) fechar(modalMat);
    else if (!modalExc.hidden) fechar(modalExc);
});

// ---------- Registrar movimentação ----------
const itemSelecionado = () => itens.find(i => i.id === Number($('mov-material').value));
const tipoAtual = () => form.elements.tipo.value;

function mostrarErro(texto) {
    $('mov-erro').textContent = texto;
    $('mov-erro').hidden = !texto;
}

function atualizarFormulario() {
    const item = itemSelecionado();
    $('mov-disponivel').textContent = item ? `Em estoque: ${fmtQtd(item)} ${item.uni}` : '';
    $('mov-confirmar').textContent = tipoAtual() === 'entrada' ? 'Confirmar entrada' : 'Confirmar saída';
}

function abrirMovimentacao(idItem) {
    $('mov-material').innerHTML = itens.map(i => `<option value="${i.id}">${esc(i.nome)}</option>`).join('');
    form.reset();
    if (idItem) $('mov-material').value = idItem;
    mostrarErro('');
    atualizarFormulario();
    abrir(modalMov);
    $('mov-quantidade').focus();
}

$('abrir-movimentacao').addEventListener('click', () => abrirMovimentacao());
$('mov-material').addEventListener('change', () => { mostrarErro(''); atualizarFormulario(); });
form.addEventListener('change', e => { if (e.target.name === 'tipo') { mostrarErro(''); atualizarFormulario(); } });

// Aviso rápido depois de confirmar
let temporizador;
function avisar(texto) {
    const aviso = $('aviso');
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { aviso.hidden = true; }, 3500);
}

form.addEventListener('submit', async e => {
    e.preventDefault();

    const item = itemSelecionado();
    const tipo = tipoAtual();
    const quantidade = parseFloat($('mov-quantidade').value.replace(',', '.'));

    if (!item) return mostrarErro('Escolha um material.');
    if (isNaN(quantidade) || quantidade <= 0) return mostrarErro('Informe uma quantidade maior que zero.');
    if (tipo === 'saida' && quantidade > item.qtd) {
        return mostrarErro(`Saída maior que o estoque disponível (${fmtQtd(item)} ${item.uni}).`);
    }

    const botao = $('mov-confirmar');
    botao.disabled = true;
    try {
        // O back-end atualiza a quantidade do insumo e guarda a movimentação
        await api('/estoque/movimentacoes', {
            method: 'POST',
            body: JSON.stringify({
                insumoId: item.id,
                tipo: tipo === 'entrada' ? 'ENTRADA' : 'SAIDA',
                quantidade,
                // Entradas guardam o valor gasto (usado no relatório mensal)
                valorTotal: tipo === 'entrada' ? Math.round(quantidade * item.val * 100) / 100 : 0,
                observacao: $('mov-obs').value.trim()
            })
        });

        await carregarDados();   // busca os números já atualizados
        atualizarTela();
        fechar(modalMov);
        if (window.atualizarSeloNotificacoes) window.atualizarSeloNotificacoes();   // a movimentação pode ter criado um alerta

        avisar(`${tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${fmtNum(quantidade)} ${item.uni} registrada em ${item.nome}.`);
    } catch (erro) {
        mostrarErro(erro.message);
    } finally {
        botao.disabled = false;
    }
});

// ---------- Novo material / Editar material ----------
// Cadastrar:  POST /api/insumos
// Editar:     PUT  /api/insumos/{id}   (o back troca o material inteiro, por isso mandamos todos os campos)
// Excluir:    DELETE /api/insumos/{id}
// A quantidade só muda por entrada ou saída (assim o histórico sempre bate com o estoque):
// ao editar, o campo de quantidade fica só para leitura.
// A quantidade inicial de um material novo entra direto no estoque e não aparece no histórico.
const formMat = $('form-material');
const CATEGORIAS_PADRAO = ['Tecidos', 'Aviamentos', 'Linhas', 'Embalagens', 'Outros'];
let materialEmEdicao = null;      // null = cadastrando um material novo
let materialParaExcluir = null;

function erroMaterial(texto) {
    $('mat-erro').textContent = texto;
    $('mat-erro').hidden = !texto;
}

// Aceita "1,5" ou "1.5"; campo vazio vale 0; devolve NaN se não for número
function numeroOuZero(texto) {
    const limpo = texto.trim().replace(',', '.');
    return limpo === '' ? 0 : Number(limpo);
}

// Número para o campo de texto, com vírgula (ex.: 24.9 -> "24,90")
const paraCampo = (n, casas) => (casas === undefined ? String(n) : n.toFixed(casas)).replace('.', ',');

// Traduz erros do back para uma frase clara
function textoDoErro(erro) {
    return /^Erro 404/.test(erro.message)
        ? 'Esse material não existe mais (o back pode ter sido reiniciado). Recarregue a página.'
        : erro.message;
}

function preencherCategorias() {
    // sugestões de categoria: as padrão + as que já existem no estoque
    const categorias = [...new Set([...CATEGORIAS_PADRAO, ...itens.map(i => i.cat).filter(Boolean)])];
    $('mat-categorias').innerHTML = categorias.map(c => `<option value="${esc(c)}"></option>`).join('');
}

// Ajusta a janela para "novo" ou para "editar"
function prepararJanelaMaterial(editando) {
    formMat.reset();
    erroMaterial('');
    preencherCategorias();
    $('mat-titulo').textContent = editando ? 'Editar material' : 'Novo material';
    $('mat-confirmar').textContent = editando ? 'Salvar alterações' : 'Cadastrar material';
    $('mat-rotulo-qtd').textContent = editando ? 'Quantidade atual' : 'Quantidade inicial';
    $('mat-dica-qtd').hidden = !editando;
    $('mat-quantidade').readOnly = editando;
    $('mat-quantidade').title = editando ? 'Para mudar a quantidade, registre uma entrada ou saída.' : '';
}

function abrirMaterial() {
    materialEmEdicao = null;
    prepararJanelaMaterial(false);
    abrir(modalMat);
    $('mat-nome').focus();
}

function abrirEdicao(id) {
    const item = itens.find(i => i.id === id);
    if (!item) return;
    materialEmEdicao = item;
    prepararJanelaMaterial(true);
    $('mat-nome').value = item.nome;
    $('mat-categoria').value = item.cat;
    $('mat-unidade').value = item.uni;
    $('mat-quantidade').value = paraCampo(item.qtd);
    $('mat-minimo').value = paraCampo(item.min);
    $('mat-custo').value = paraCampo(item.val, 2);
    abrir(modalMat);
    $('mat-nome').focus();
}

$('abrir-material').addEventListener('click', abrirMaterial);

formMat.addEventListener('submit', async e => {
    e.preventDefault();

    const nome = $('mat-nome').value.trim();
    const categoria = $('mat-categoria').value.trim();
    const unidade = $('mat-unidade').value.trim();
    const quantidade = numeroOuZero($('mat-quantidade').value);
    const minimo = numeroOuZero($('mat-minimo').value);
    const custo = numeroOuZero($('mat-custo').value);
    const idAtual = materialEmEdicao ? materialEmEdicao.id : null;

    if (!nome) return erroMaterial('Informe o nome do material.');
    if (itens.some(i => i.id !== idAtual && i.nome.toLowerCase() === nome.toLowerCase())) {
        return erroMaterial('Já existe um material com esse nome.');
    }
    if (!categoria) return erroMaterial('Informe a categoria.');
    if (!unidade) return erroMaterial('Informe a unidade (metros, cones, unidades...).');
    if ([quantidade, minimo, custo].some(n => isNaN(n) || n < 0)) {
        return erroMaterial('Quantidade, mínimo e custo devem ser números iguais ou maiores que zero.');
    }

    const dados = {
        nome,
        categoria,
        unidade,
        // ao editar, a quantidade continua a que está no estoque
        quantidadeAtual: materialEmEdicao ? materialEmEdicao.qtd : quantidade,
        estoqueMinimo: minimo,
        custoUnitario: custo,
        ativo: true
    };

    const botao = $('mat-confirmar');
    botao.disabled = true;
    try {
        if (materialEmEdicao) {
            await api('/insumos/' + materialEmEdicao.id, { method: 'PUT', body: JSON.stringify(dados) });
        } else {
            await api('/insumos', { method: 'POST', body: JSON.stringify(dados) });
        }

        const mensagem = materialEmEdicao ? `Material "${nome}" atualizado.` : `Material "${nome}" cadastrado.`;
        await carregarDados();
        atualizarTela();
        fechar(modalMat);
        avisar(mensagem);
    } catch (erro) {
        erroMaterial(textoDoErro(erro));
    } finally {
        botao.disabled = false;
    }
});

// ---------- Excluir material ----------
function abrirExclusao(id) {
    const item = itens.find(i => i.id === id);
    if (!item) return;
    materialParaExcluir = item;
    $('exc-texto').textContent =
        `Tem certeza que deseja excluir "${item.nome}"? Essa ação não pode ser desfeita. ` +
        'As movimentações antigas continuam guardadas, mas ficam sem o nome do material.';
    $('exc-erro').hidden = true;
    abrir(modalExc);
}

$('exc-confirmar').addEventListener('click', async () => {
    if (!materialParaExcluir) return;
    const nome = materialParaExcluir.nome;
    const botao = $('exc-confirmar');
    botao.disabled = true;
    try {
        await api('/insumos/' + materialParaExcluir.id, { method: 'DELETE' });
        materialParaExcluir = null;
        await carregarDados();
        atualizarTela();
        fechar(modalExc);
        avisar(`Material "${nome}" excluído.`);
    } catch (erro) {
        $('exc-erro').textContent = textoDoErro(erro);
        $('exc-erro').hidden = false;
    } finally {
        botao.disabled = false;
    }
});

// ---------- Ver detalhes ----------
function abrirDetalhes(id) {
    const item = itens.find(i => i.id === id);
    if (!item) return;
    detalheAtual = item;
    const n = nivel(item);

    $('det-titulo').textContent = item.nome;
    $('det-lista').innerHTML = `
        <div><dt>Categoria</dt><dd>${esc(item.cat)}</dd></div>
        <div><dt>Status</dt><dd><span class="status-chip ${n}">${NIVEIS[n]}</span></dd></div>
        <div><dt>Quantidade em estoque</dt><dd>${fmtQtd(item)} ${esc(item.uni)}</dd></div>
        <div><dt>Estoque mínimo</dt><dd>${fmtNum(item.min)} ${esc(item.uni)}</dd></div>
        <div><dt>Preço unitário</dt><dd>${brl(item.val)}</dd></div>`;

    const ultimos = movimentos.filter(m => m.itemId === id).slice(-3).reverse();
    $('det-historico').innerHTML = ultimos.length ? ultimos.map(m => {
        const data = new Date(m.data).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        return `
        <li>
            <div>
                <strong>${m.tipo === 'entrada' ? 'Entrada' : 'Saída'} de ${fmtNum(m.qtd)} ${esc(item.uni)}</strong>
                ${m.obs ? `<small>${esc(m.obs)}</small>` : ''}
            </div>
            <time>${data}</time>
        </li>`;
    }).join('') : '<li><small>Nenhuma movimentação registrada ainda.</small></li>';

    abrir(modalDet);
}

$('linhas').addEventListener('click', e => {
    const botao = e.target.closest('[data-detalhes]');
    if (botao) abrirDetalhes(Number(botao.dataset.detalhes));

    const editar = e.target.closest('[data-editar]');
    if (editar) abrirEdicao(Number(editar.dataset.editar));

    const excluir = e.target.closest('[data-excluir]');
    if (excluir) abrirExclusao(Number(excluir.dataset.excluir));
});

// ---------- Cards: só fecham no X e podem ser arrastados ----------
// O fundo dos cards não bloqueia a tela e cada card é arrastado pela faixa do
// topo, com mouse ou com o dedo. Vale para todos os cards desta tela.
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const arrastaveis = [];

function tornarArrastavel(fundo) {
    const cartao = fundo.querySelector('.modal');
    const alca = cartao.querySelector('.modal-topo');
    const pos = { x: 0, y: 0 };
    const mover = () => { cartao.style.transform = `translate(${pos.x}px, ${pos.y}px)`; };
    fundo._reset = () => { pos.x = 0; pos.y = 0; cartao.style.transform = ''; };
    fundo._foraDaTela = () => {
        const c = cartao.getBoundingClientRect();
        return c.left < 0 || c.top < 0 || c.right > window.innerWidth || c.bottom > window.innerHeight;
    };

    alca.addEventListener('pointerdown', e => {
        if (e.target.closest('.fechar')) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const caixa = cartao.getBoundingClientRect();
        const partida = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
        // o card não sai da tela
        const minX = partida.px - caixa.left, maxX = partida.px + (window.innerWidth - caixa.right);
        const minY = partida.py - caixa.top,  maxY = partida.py + (window.innerHeight - caixa.bottom);

        alca.setPointerCapture(e.pointerId);
        alca.classList.add('arrastando');

        const andar = ev => {
            pos.x = limitar(partida.px + ev.clientX - partida.x, minX, maxX);
            pos.y = limitar(partida.py + ev.clientY - partida.y, minY, maxY);
            mover();
        };
        const soltar = () => {
            alca.classList.remove('arrastando');
            alca.removeEventListener('pointermove', andar);
            alca.removeEventListener('pointerup', soltar);
            alca.removeEventListener('pointercancel', soltar);
        };
        alca.addEventListener('pointermove', andar);
        alca.addEventListener('pointerup', soltar);
        alca.addEventListener('pointercancel', soltar);
    });
    arrastaveis.push(fundo);
}
[modalMov, modalDet, modalMat, modalExc].forEach(tornarArrastavel);

// Se a janela diminuir e o card ficar para fora, ele volta para o centro
window.addEventListener('resize', () => {
    arrastaveis.forEach(f => { if (!f.hidden && f._foraDaTela()) f._reset(); });
});

$('det-movimentar').addEventListener('click', () => {
    const id = detalheAtual ? detalheAtual.id : null;
    modalDet.hidden = true;
    abrirMovimentacao(id);
});

carregarDados()
    .then(atualizarTela)
    .catch(erro => {
        $('linhas').innerHTML = `<tr><td colspan="8" class="vazio">${esc(erro.message)}</td></tr>`;
    });
