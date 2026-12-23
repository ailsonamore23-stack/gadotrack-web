/* ==========================================================================
   GadoTrack Web — Business Logic & Reactive State
   100% ported from Aplicativo-Controle (CattleEntities, CattleRepository, CattleViewModel)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'gadotrack_state_v2';
  const THEME_KEY = 'gadotrack_theme';

  const CATEGORIAS = [
    { key: 'VACA', rotulo: 'Vaca', descricao: 'Matrizes em produção' },
    { key: 'NOVILHA', rotulo: 'Novilha', descricao: 'Fêmeas jovens de reposição' },
    { key: 'BEZERRO', rotulo: 'Bezerro', descricao: 'Machos até 12 meses' },
    { key: 'BEZERRA', rotulo: 'Bezerra', descricao: 'Fêmeas até 12 meses' },
    { key: 'TOURO', rotulo: 'Touro', descricao: 'Reprodutores do rebanho' },
    { key: 'GARROTE', rotulo: 'Garrote', descricao: 'Machos jovens em recria/engorda' },
  ];

  const TIPOS_MOVIMENTACAO = [
    { key: 'NASCIMENTO', rotulo: 'Nascimento', ehEntrada: true, exigeFinanceiro: false, simbolo: '+', visivelForm: true, badgeClass: 'birth' },
    { key: 'MORTE', rotulo: 'Morte', ehEntrada: false, exigeFinanceiro: false, simbolo: '-', visivelForm: true, badgeClass: 'death' },
    { key: 'COMPRA', rotulo: 'Compra', ehEntrada: true, exigeFinanceiro: true, simbolo: '+', visivelForm: true, badgeClass: 'buy' },
    { key: 'VENDA', rotulo: 'Venda', ehEntrada: false, exigeFinanceiro: true, simbolo: '-', visivelForm: true, badgeClass: 'sell' },
    { key: 'EVOLUCAO_SAIDA', rotulo: 'Evolução (Saída)', ehEntrada: false, exigeFinanceiro: false, simbolo: '↓', visivelForm: false, badgeClass: 'evol' },
    { key: 'EVOLUCAO_ENTRADA', rotulo: 'Evolução (Entrada)', ehEntrada: true, exigeFinanceiro: false, simbolo: '↑', visivelForm: false, badgeClass: 'birth' },
    { key: 'TRANSFERENCIA_SAIDA', rotulo: 'Repasse (Saída)', ehEntrada: false, exigeFinanceiro: false, simbolo: '→', visivelForm: false, badgeClass: 'evol' },
    { key: 'TRANSFERENCIA_ENTRADA', rotulo: 'Repasse (Entrada)', ehEntrada: true, exigeFinanceiro: false, simbolo: '←', visivelForm: false, badgeClass: 'buy' },
  ];

  const EVOLUCAO_ATALHOS = [
    ['Bezerra', 'Novilha'],
    ['Novilha', 'Vaca'],
    ['Bezerro', 'Garrote'],
    ['Garrote', 'Touro'],
  ];

  const currencyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function findTipo(rotulo) {
    return TIPOS_MOVIMENTACAO.find(t => t.rotulo.toLowerCase() === String(rotulo || '').trim().toLowerCase()) || TIPOS_MOVIMENTACAO[0];
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ================= Seed Default State (identical to CattleRepository.kt) ================= */
  function createDefaultData() {
    const proprietarios = [
      { id: 'dono_1', nome: 'Dono 1', ordem: 1 },
      { id: 'dono_2', nome: 'Dono 2', ordem: 2 },
      { id: 'dono_3', nome: 'Dono 3', ordem: 3 },
    ];

    const iniciais = {
      dono_1: { Vaca: 20, Novilha: 10, Bezerro: 8, Bezerra: 7, Touro: 2, Garrote: 6 },
      dono_2: { Vaca: 15, Novilha: 7, Bezerro: 6, Bezerra: 5, Touro: 1, Garrote: 5 },
      dono_3: { Vaca: 10, Novilha: 5, Bezerro: 4, Bezerra: 4, Touro: 1, Garrote: 4 },
    };

    const estoqueInicialPorChave = {};
    proprietarios.forEach(d => {
      CATEGORIAS.forEach(c => {
        estoqueInicialPorChave[`${d.id}_${c.rotulo}`] = iniciais[d.id]?.[c.rotulo] ?? 0;
      });
    });

    const historico = [
      {
        id: 1,
        data: '2026-10-25',
        proprietarioId: 'dono_1',
        categoria: 'Bezerro',
        tipoMovimentacao: 'Nascimento',
        quantidade: 3,
        precoUnitario: null,
        valorTotal: null,
        observacoes: 'Partos normais no Pasto Maternidade',
        criadoEmTimestamp: 1761350400001,
      },
      {
        id: 2,
        data: '2026-10-26',
        proprietarioId: 'dono_2',
        categoria: 'Novilha',
        tipoMovimentacao: 'Compra',
        quantidade: 5,
        precoUnitario: 2850.0,
        valorTotal: 14250.0,
        observacoes: 'Aquisição Faz. Santa Luzia',
        criadoEmTimestamp: 1761436800002,
      },
      {
        id: 3,
        data: '2026-10-27',
        proprietarioId: 'dono_3',
        categoria: 'Garrote',
        tipoMovimentacao: 'Venda',
        quantidade: 4,
        precoUnitario: 3400.0,
        valorTotal: 13600.0,
        observacoes: 'Venda lote recria',
        criadoEmTimestamp: 1761523200003,
      },
    ];

    return {
      proprietarios,
      estoqueInicialPorChave,
      historico,
      nextId: 4,
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultData();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.proprietarios) || !Array.isArray(parsed.historico)) {
        return createDefaultData();
      }
      return parsed;
    } catch {
      return createDefaultData();
    }
  }

  function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  /* ================= Application State ================= */
  let db = loadData();

  const ui = {
    tab: 'painel',
    ownerFilterGlobalId: null, // null = Todos (Fazenda)
    form: {
      data: getTodayISO(),
      proprietarioId: db.proprietarios[0]?.id || 'dono_1',
      categoria: 'Vaca',
      tipoMovimentacao: 'Nascimento',
      quantidade: 1,
      precoUnitarioTexto: '',
      observacoes: '',
    },
    historyFilterCat: null,
    historyFilterType: null,
    historySearch: '',
    // Modal states
    evo: {
      proprietarioId: db.proprietarios[0]?.id || 'dono_1',
      origem: 'Bezerra',
      destino: 'Novilha',
      quantidade: 1,
      observacoes: '',
    },
    transfer: {
      origemId: db.proprietarios[0]?.id || 'dono_1',
      destinoId: db.proprietarios[1]?.id || db.proprietarios[0]?.id || 'dono_2',
      categoria: 'Vaca',
      quantidade: 1,
      observacoes: '',
    },
    initStockModal: {
      categoria: 'Vaca',
      proprietarioId: db.proprietarios[0]?.id || 'dono_1',
    },
  };

  /* ================= Calculations (mirrors CattleRepository + CattleViewModel) ================= */
  function computePainelCompleto() {
    const linhas = [];
    db.proprietarios.forEach(dono => {
      CATEGORIAS.forEach((cat, idx) => {
        const chave = `${dono.id}_${cat.rotulo}`;
        const estoqueInicial = Number(db.estoqueInicialPorChave[chave] ?? 0);
        const movs = db.historico.filter(
          h => h.proprietarioId === dono.id && h.categoria.toLowerCase() === cat.rotulo.toLowerCase()
        );

        const sumType = rotulo =>
          movs
            .filter(m => m.tipoMovimentacao.toLowerCase() === rotulo.toLowerCase())
            .reduce((acc, m) => acc + Number(m.quantidade || 0), 0);

        const nascimentos = sumType('Nascimento');
        const compras = sumType('Compra');
        const mortes = sumType('Morte');
        const vendas = sumType('Venda');
        const evolucaoEntrada = sumType('Evolução (Entrada)');
        const evolucaoSaida = sumType('Evolução (Saída)');
        const transferenciaEntrada = sumType('Repasse (Entrada)');
        const transferenciaSaida = sumType('Repasse (Saída)');

        const saldoEvolucao = (evolucaoEntrada - evolucaoSaida) + (transferenciaEntrada - transferenciaSaida);
        const estoqueAtual =
          estoqueInicial +
          nascimentos +
          compras -
          mortes -
          vendas +
          evolucaoEntrada -
          evolucaoSaida +
          transferenciaEntrada -
          transferenciaSaida;

        linhas.push({
          chave,
          proprietarioId: dono.id,
          categoria: cat.rotulo,
          ordemExibicao: idx + 1,
          estoqueInicial,
          nascimentos,
          compras,
          mortes,
          vendas,
          evolucaoEntrada,
          evolucaoSaida,
          transferenciaEntrada,
          transferenciaSaida,
          saldoEvolucao,
          estoqueAtual,
        });
      });
    });
    return linhas;
  }

  function computeDerivedState() {
    const painelCompleto = computePainelCompleto();
    const mapaNomes = Object.fromEntries(db.proprietarios.map(p => [p.id, p.nome]));
    const scopeId = ui.ownerFilterGlobalId;
    const nomeVisaoAtual = scopeId === null ? 'Todos (Fazenda)' : (mapaNomes[scopeId] || 'Proprietário');

    let painelCategorias;
    if (scopeId !== null) {
      painelCategorias = painelCompleto
        .filter(p => p.proprietarioId === scopeId)
        .sort((a, b) => a.ordemExibicao - b.ordemExibicao);
    } else {
      painelCategorias = CATEGORIAS.map((cat, idx) => {
        const rows = painelCompleto.filter(p => p.categoria === cat.rotulo);
        const sum = field => rows.reduce((a, r) => a + r[field], 0);
        const evolEntrada = sum('evolucaoEntrada');
        const evolSaida = sum('evolucaoSaida');
        const trEntrada = sum('transferenciaEntrada');
        const trSaida = sum('transferenciaSaida');
        return {
          chave: `todos_${cat.rotulo}`,
          proprietarioId: 'todos',
          categoria: cat.rotulo,
          ordemExibicao: idx + 1,
          estoqueInicial: sum('estoqueInicial'),
          nascimentos: sum('nascimentos'),
          compras: sum('compras'),
          mortes: sum('mortes'),
          vendas: sum('vendas'),
          evolucaoEntrada: evolEntrada,
          evolucaoSaida: evolSaida,
          transferenciaEntrada: trEntrada,
          transferenciaSaida: trSaida,
          saldoEvolucao: (evolEntrada - evolSaida) + (trEntrada - trSaida),
          estoqueAtual: sum('estoqueAtual'),
        };
      });
    }

    const totalRebanhoFazenda = painelCompleto.reduce((a, r) => a + r.estoqueAtual, 0);
    const totalRebanho = painelCategorias.reduce((a, r) => a + r.estoqueAtual, 0);
    const totalNascimentos = painelCategorias.reduce((a, r) => a + r.nascimentos, 0);
    const totalCompras = painelCategorias.reduce((a, r) => a + r.compras, 0);
    const totalMortes = painelCategorias.reduce((a, r) => a + r.mortes, 0);
    const totalVendas = painelCategorias.reduce((a, r) => a + r.vendas, 0);

    const resumoPorProprietario = db.proprietarios.map(dono => {
      const linhasDono = painelCompleto.filter(p => p.proprietarioId === dono.id);
      const totalCabecas = linhasDono.reduce((a, r) => a + r.estoqueAtual, 0);
      const percentual = totalRebanhoFazenda > 0 ? (totalCabecas / totalRebanhoFazenda) * 100 : 0;
      const porCategoria = Object.fromEntries(linhasDono.map(l => [l.categoria, l.estoqueAtual]));
      return { proprietario: dono, totalCabecas, percentual, porCategoria };
    });

    const historicoOrdenado = [...db.historico].sort((a, b) => {
      if (b.data !== a.data) return b.data.localeCompare(a.data);
      return (b.criadoEmTimestamp || 0) - (a.criadoEmTimestamp || 0);
    });

    const historicoEscopo = scopeId === null
      ? historicoOrdenado
      : historicoOrdenado.filter(h => h.proprietarioId === scopeId);

    const totalReceitaVendas = historicoEscopo
      .filter(h => h.tipoMovimentacao.toLowerCase() === 'venda')
      .reduce((a, h) => a + Number(h.valorTotal || 0), 0);

    const totalInvestidoCompras = historicoEscopo
      .filter(h => h.tipoMovimentacao.toLowerCase() === 'compra')
      .reduce((a, h) => a + Number(h.valorTotal || 0), 0);

    const query = ui.historySearch.trim().toLowerCase();
    const historicoFiltrado = historicoEscopo.filter(item => {
      const passCat = !ui.historyFilterCat || item.categoria.toLowerCase() === ui.historyFilterCat.toLowerCase();
      const passType = !ui.historyFilterType || item.tipoMovimentacao.toLowerCase() === ui.historyFilterType.toLowerCase();
      const passSearch = !query ||
        item.observacoes.toLowerCase().includes(query) ||
        item.data.toLowerCase().includes(query) ||
        item.categoria.toLowerCase().includes(query) ||
        (mapaNomes[item.proprietarioId] || '').toLowerCase().includes(query);
      return passCat && passType && passSearch;
    });

    const getSaldo = (propId, catRotulo) => {
      const row = painelCompleto.find(p => p.proprietarioId === propId && p.categoria === catRotulo);
      return row ? row.estoqueAtual : 0;
    };

    return {
      painelCompleto,
      painelCategorias,
      mapaNomes,
      nomeVisaoAtual,
      totalRebanhoFazenda,
      totalRebanho,
      totalNascimentos,
      totalCompras,
      totalMortes,
      totalVendas,
      resumoPorProprietario,
      historicoEscopo,
      historicoFiltrado,
      totalReceitaVendas,
      totalInvestidoCompras,
      getSaldo,
    };
  }

  /* ================= Toast Notifications ================= */
  function showToast(message, isSuccess = true) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${isSuccess ? 'success' : 'error'}`;
    el.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" aria-label="Fechar">✕</button>`;
    const remove = () => el.remove();
    el.querySelector('button').addEventListener('click', remove);
    container.appendChild(el);
    setTimeout(remove, 4500);
  }

  /* ================= Business Operations ================= */
  function registrarMovimentacao() {
    const derived = computeDerivedState();
    const f = ui.form;
    const qtd = parseInt(f.quantidade, 10) || 0;
    if (qtd <= 0) {
      showToast('Informe uma quantidade válida maior que zero.', false);
      return;
    }

    const tipo = findTipo(f.tipoMovimentacao);
    const nomeDono = derived.mapaNomes[f.proprietarioId] || 'Proprietário';
    const saldoDisp = derived.getSaldo(f.proprietarioId, f.categoria);

    if (!tipo.ehEntrada && qtd > saldoDisp) {
      showToast(`Saldo insuficiente de ${f.categoria} para ${nomeDono}. Disponível: ${saldoDisp} cabeça(s).`, false);
      return;
    }

    let precoValido = null;
    let valorTotal = null;
    if (tipo.exigeFinanceiro) {
      const preco = parseFloat(String(f.precoUnitarioTexto).replace(',', '.')) || 0;
      if (preco <= 0) {
        showToast(`Para ${tipo.rotulo}, informe o Preço Unitário (R$).`, false);
        return;
      }
      precoValido = preco;
      valorTotal = qtd * preco;
    }

    db.historico.push({
      id: db.nextId++,
      data: f.data || getTodayISO(),
      proprietarioId: f.proprietarioId,
      categoria: f.categoria,
      tipoMovimentacao: tipo.rotulo,
      quantidade: qtd,
      precoUnitario: precoValido,
      valorTotal,
      observacoes: f.observacoes.trim(),
      criadoEmTimestamp: Date.now(),
    });

    saveData();
    ui.form.quantidade = 1;
    ui.form.precoUnitarioTexto = '';
    ui.form.observacoes = '';
    showToast(`${tipo.rotulo} de ${qtd} ${f.categoria}(s) (${nomeDono}) registrado!`, true);
    render();
  }

  function registrarEvolucao() {
    const derived = computeDerivedState();
    const e = ui.evo;
    const qtd = parseInt(e.quantidade, 10) || 0;
    if (qtd <= 0) {
      showToast('Informe uma quantidade válida maior que zero para a evolução.', false);
      return;
    }
    if (e.origem === e.destino) {
      showToast('A categoria de destino deve ser diferente da categoria de origem.', false);
      return;
    }
    const nomeDono = derived.mapaNomes[e.proprietarioId] || 'Proprietário';
    const saldoOrigem = derived.getSaldo(e.proprietarioId, e.origem);
    if (qtd > saldoOrigem) {
      showToast(`Saldo insuficiente de ${e.origem} para ${nomeDono} evoluir. Disponível: ${saldoOrigem} cab.`, false);
      return;
    }

    const dataReg = ui.form.data || getTodayISO();
    const obsExtra = e.observacoes.trim() ? ` • ${e.observacoes.trim()}` : '';
    const now = Date.now();

    db.historico.push({
      id: db.nextId++,
      data: dataReg,
      proprietarioId: e.proprietarioId,
      categoria: e.origem,
      tipoMovimentacao: 'Evolução (Saída)',
      quantidade: qtd,
      precoUnitario: null,
      valorTotal: null,
      observacoes: `Evoluiu para ${e.destino}${obsExtra}`,
      criadoEmTimestamp: now,
    });

    db.historico.push({
      id: db.nextId++,
      data: dataReg,
      proprietarioId: e.proprietarioId,
      categoria: e.destino,
      tipoMovimentacao: 'Evolução (Entrada)',
      quantidade: qtd,
      precoUnitario: null,
      valorTotal: null,
      observacoes: `Evoluiu de ${e.origem}${obsExtra}`,
      criadoEmTimestamp: now + 1,
    });

    saveData();
    closeModal('modal-evolution');
    showToast(`Evolução (${nomeDono}): ${qtd} ${e.origem}(s) → ${e.destino}(s)!`, true);
    render();
  }

  function registrarTransferencia() {
    const derived = computeDerivedState();
    const t = ui.transfer;
    const qtd = parseInt(t.quantidade, 10) || 0;
    if (qtd <= 0) {
      showToast('Informe uma quantidade válida maior que zero para transferir.', false);
      return;
    }
    if (t.origemId === t.destinoId) {
      showToast('Selecione um proprietário de destino diferente do proprietário de origem.', false);
      return;
    }
    const nomeOrigem = derived.mapaNomes[t.origemId] || 'Origem';
    const nomeDestino = derived.mapaNomes[t.destinoId] || 'Destino';
    const saldoOrigem = derived.getSaldo(t.origemId, t.categoria);
    if (qtd > saldoOrigem) {
      showToast(`Saldo insuficiente de ${t.categoria} para ${nomeOrigem} transferir. Disponível: ${saldoOrigem} cab.`, false);
      return;
    }

    const dataReg = ui.form.data || getTodayISO();
    const obsExtra = t.observacoes.trim() ? ` • ${t.observacoes.trim()}` : '';
    const now = Date.now();

    db.historico.push({
      id: db.nextId++,
      data: dataReg,
      proprietarioId: t.origemId,
      categoria: t.categoria,
      tipoMovimentacao: 'Repasse (Saída)',
      quantidade: qtd,
      precoUnitario: null,
      valorTotal: null,
      observacoes: `Repasse para ${nomeDestino}${obsExtra}`,
      criadoEmTimestamp: now,
    });

    db.historico.push({
      id: db.nextId++,
      data: dataReg,
      proprietarioId: t.destinoId,
      categoria: t.categoria,
      tipoMovimentacao: 'Repasse (Entrada)',
      quantidade: qtd,
      precoUnitario: null,
      valorTotal: null,
      observacoes: `Recebido de ${nomeOrigem}${obsExtra}`,
      criadoEmTimestamp: now + 1,
    });

    saveData();
    closeModal('modal-transfer');
    showToast(`Transferência registrada: ${qtd} ${t.categoria}(s) de ${nomeOrigem} para ${nomeDestino}!`, true);
    render();
  }

  function adicionarProprietario(nomeInformado) {
    const limpo = nomeInformado.trim();
    if (!limpo) {
      showToast('Informe o nome do novo proprietário.', false);
      return false;
    }
    if (db.proprietarios.some(p => p.nome.toLowerCase() === limpo.toLowerCase())) {
      showToast(`Já existe um proprietário cadastrado com o nome "${limpo}".`, false);
      return false;
    }
    const novaOrdem = db.proprietarios.reduce((m, p) => Math.max(m, p.ordem), 0) + 1;
    const novoId = `dono_${Date.now()}`;
    db.proprietarios.push({ id: novoId, nome: limpo, ordem: novaOrdem });
    CATEGORIAS.forEach(c => {
      db.estoqueInicialPorChave[`${novoId}_${c.rotulo}`] = 0;
    });
    saveData();
    showToast(`Proprietário "${limpo}" adicionado com sucesso!`, true);
    render();
    renderOwnersModal();
    return true;
  }

  function excluirMovimentacao(id) {
    db.historico = db.historico.filter(h => h.id !== id);
    saveData();
    showToast('Lançamento removido e estoque recalculado!', true);
    render();
  }

  /* ================= Backup JSON (Compatible with Android GadoTrack v1 & v2) ================= */
  function buildBackupJson() {
    const derived = computeDerivedState();
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const geradoEm = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const payload = {
      app: 'GadoTrack',
      versaoBackup: 2,
      geradoEm,
      totalRebanhoAtivo: derived.totalRebanhoFazenda,
      proprietarios: db.proprietarios.map(d => ({
        id: d.id,
        nome: d.nome,
        ordem: d.ordem,
      })),
      categoriasPainel: derived.painelCompleto.map(item => ({
        chave: item.chave,
        proprietarioId: item.proprietarioId,
        categoria: item.categoria,
        ordemExibicao: item.ordemExibicao,
        estoqueInicial: item.estoqueInicial,
        nascimentos: item.nascimentos,
        compras: item.compras,
        mortes: item.mortes,
        vendas: item.vendas,
        evolucaoEntrada: item.evolucaoEntrada,
        evolucaoSaida: item.evolucaoSaida,
        transferenciaEntrada: item.transferenciaEntrada,
        transferenciaSaida: item.transferenciaSaida,
        estoqueAtual: item.estoqueAtual,
      })),
      historicoMovimentacoes: [...db.historico]
        .sort((a, b) => (a.criadoEmTimestamp || 0) - (b.criadoEmTimestamp || 0))
        .map(mov => ({
          id: mov.id,
          data: mov.data,
          proprietarioId: mov.proprietarioId,
          categoria: mov.categoria,
          tipoMovimentacao: mov.tipoMovimentacao,
          quantidade: mov.quantidade,
          precoUnitario: mov.precoUnitario ?? null,
          valorTotal: mov.valorTotal ?? null,
          observacoes: mov.observacoes || '',
          criadoEmTimestamp: mov.criadoEmTimestamp || Date.now(),
        })),
    };
    return JSON.stringify(payload, null, 2);
  }

  function restoreBackupJson(content) {
    try {
      const root = JSON.parse(content.trim());
      if (!Array.isArray(root.categoriasPainel) || !Array.isArray(root.historicoMovimentacoes)) {
        showToast('Arquivo inválido: estrutura de backup do GadoTrack não encontrada.', false);
        return;
      }

      let donos = [];
      if (Array.isArray(root.proprietarios) && root.proprietarios.length > 0) {
        donos = root.proprietarios.map((o, i) => ({
          id: String(o.id || `dono_${i + 1}`),
          nome: String(o.nome || `Dono ${i + 1}`),
          ordem: Number(o.ordem || i + 1),
        }));
      } else {
        donos = [
          { id: 'dono_1', nome: 'Dono 1', ordem: 1 },
          { id: 'dono_2', nome: 'Dono 2', ordem: 2 },
          { id: 'dono_3', nome: 'Dono 3', ordem: 3 },
        ];
      }

      const estoqueInicialPorChave = {};
      donos.forEach(d => {
        CATEGORIAS.forEach(c => {
          estoqueInicialPorChave[`${d.id}_${c.rotulo}`] = 0;
        });
      });

      root.categoriasPainel.forEach(obj => {
        const propId = String(obj.proprietarioId || 'dono_1').trim() || 'dono_1';
        const cat = String(obj.categoria || '').trim();
        const estInic = Math.max(0, parseInt(obj.estoqueInicial, 10) || 0);
        if (cat) {
          estoqueInicialPorChave[`${propId}_${cat}`] = estInic;
        }
      });

      let maxId = 0;
      const historico = [];
      root.historicoMovimentacoes.forEach((obj, idx) => {
        const qtd = parseInt(obj.quantidade, 10) || 0;
        if (qtd <= 0) return;
        const id = Number(obj.id) || idx + 1;
        if (id > maxId) maxId = id;
        historico.push({
          id,
          data: String(obj.data || getTodayISO()),
          proprietarioId: String(obj.proprietarioId || 'dono_1').trim() || 'dono_1',
          categoria: String(obj.categoria || 'Vaca'),
          tipoMovimentacao: String(obj.tipoMovimentacao || 'Nascimento'),
          quantidade: qtd,
          precoUnitario: obj.precoUnitario != null ? Number(obj.precoUnitario) : null,
          valorTotal: obj.valorTotal != null ? Number(obj.valorTotal) : null,
          observacoes: String(obj.observacoes || ''),
          criadoEmTimestamp: Number(obj.criadoEmTimestamp) || Date.now() + idx,
        });
      });

      db = {
        proprietarios: donos,
        estoqueInicialPorChave,
        historico,
        nextId: maxId + 1,
      };
      ui.ownerFilterGlobalId = null;
      ui.form.proprietarioId = donos[0].id;
      saveData();
      closeModal('modal-backup');
      showToast(`Backup restaurado com sucesso! (${donos.length} proprietários e ${historico.length} movimentações).`, true);
      render();
    } catch {
      showToast('Falha ao ler arquivo de backup (.json): verifique se o arquivo está íntegro.', false);
    }
  }

  /* ================= CSV Exports ================= */
  function buildCsvPainel() {
    const d = computeDerivedState();
    const lines = ['Visao,Categoria,Estoque Inicial,Nascimentos (+),Compras (+),Mortes (-),Vendas (-),Evol/Repasse (+/-),Estoque Atual'];
    d.painelCategorias.forEach(p => {
      const ev = p.saldoEvolucao > 0 ? `+${p.saldoEvolucao}` : `${p.saldoEvolucao}`;
      lines.push(`${d.nomeVisaoAtual},${p.categoria},${p.estoqueInicial},${p.nascimentos},${p.compras},${p.mortes},${p.vendas},${ev},${p.estoqueAtual}`);
    });
    return lines.join('\n');
  }

  function buildCsvHistory() {
    const d = computeDerivedState();
    const lines = ['Data,Proprietario,Categoria,Tipo de Movimentação,Quantidade,Preço Unitário,Valor Total,Observações'];
    d.historicoFiltrado.forEach(h => {
      const donoNome = d.mapaNomes[h.proprietarioId] || h.proprietarioId;
      const preco = h.precoUnitario != null ? h.precoUnitario : '';
      const total = h.valorTotal != null ? h.valorTotal : '';
      const obs = String(h.observacoes || '').replace(/,/g, ';');
      lines.push(`${h.data},${donoNome},${h.categoria},${h.tipoMovimentacao},${h.quantidade},${preco},${total},${obs}`);
    });
    return lines.join('\n');
  }

  function copyToClipboard(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`${label} copiado para a área de transferência!`, true),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(`${label} copiado para a área de transferência!`, true);
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ================= Rendering ================= */
  function render() {
    const d = computeDerivedState();

    // Ensure selected owner in form exists
    if (!db.proprietarios.some(p => p.id === ui.form.proprietarioId)) {
      ui.form.proprietarioId = db.proprietarios[0]?.id || 'dono_1';
    }

    // Tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === ui.tab);
    });
    document.getElementById('view-painel').classList.toggle('active', ui.tab === 'painel');
    document.getElementById('view-historico').classList.toggle('active', ui.tab === 'historico');
    document.getElementById('nav-history-count').textContent = String(d.historicoEscopo.length);

    // 1. Global Owner Bar
    document.getElementById('owner-count-title').textContent = `Proprietários (${db.proprietarios.length})`;
    const globalChips = document.getElementById('global-owner-chips');
    globalChips.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `chip ${ui.ownerFilterGlobalId === null ? 'selected' : ''}`;
    allBtn.textContent = 'Todos (Fazenda)';
    allBtn.addEventListener('click', () => {
      ui.ownerFilterGlobalId = null;
      render();
    });
    globalChips.appendChild(allBtn);

    db.proprietarios.forEach(dono => {
      const sel = ui.ownerFilterGlobalId === dono.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${sel ? 'selected' : ''}`;
      btn.innerHTML = `<span>👤 ${escapeHtml(dono.nome)}</span>`;
      btn.addEventListener('click', () => {
        ui.ownerFilterGlobalId = sel ? null : dono.id;
        if (ui.ownerFilterGlobalId) ui.form.proprietarioId = ui.ownerFilterGlobalId;
        render();
      });
      globalChips.appendChild(btn);
    });

    const addOwnerChip = document.createElement('button');
    addOwnerChip.type = 'button';
    addOwnerChip.className = 'chip chip-dashed';
    addOwnerChip.textContent = '+ Novo Dono';
    addOwnerChip.addEventListener('click', openOwnersModal);
    globalChips.appendChild(addOwnerChip);

    // 2. Hero Card
    document.getElementById('hero-scope-badge').textContent = `VISÃO: ${d.nomeVisaoAtual.toUpperCase()}`;
    document.getElementById('hero-meta-info').textContent =
      ui.ownerFilterGlobalId !== null
        ? `Fazenda Total: ${d.totalRebanhoFazenda} cab.`
        : `${db.proprietarios.length} Proprietários • 6 Categorias`;
    document.getElementById('hero-label').textContent =
      ui.ownerFilterGlobalId === null ? 'Rebanho Total da Fazenda' : `Saldo de ${d.nomeVisaoAtual}`;
    document.getElementById('hero-total-herd').textContent = String(d.totalRebanho);
    document.getElementById('hero-stat-in').textContent = `Nasc: +${d.totalNascimentos}  |  Comp: +${d.totalCompras}`;
    document.getElementById('hero-stat-out').textContent = `Mort: -${d.totalMortes}  |  Vend: -${d.totalVendas}`;
    document.getElementById('hero-total-compras').textContent = currencyFmt.format(d.totalInvestidoCompras);
    document.getElementById('hero-total-vendas').textContent = currencyFmt.format(d.totalReceitaVendas);

    // 3. Categories Grid
    document.getElementById('categories-section-title').textContent = `Estoque por Categoria • ${d.nomeVisaoAtual}`;
    const catGrid = document.getElementById('categories-grid');
    catGrid.innerHTML = '';

    d.painelCategorias.forEach(item => {
      const catMeta = CATEGORIAS.find(c => c.rotulo === item.categoria);
      const selected = ui.form.categoria === item.categoria;
      const evolStr = item.saldoEvolucao > 0 ? `+${item.saldoEvolucao}` : `${item.saldoEvolucao}`;
      const breakdown = item.saldoEvolucao !== 0
        ? `Inic:${item.estoqueInicial} | +${item.nascimentos + item.compras} | -${item.mortes + item.vendas} | Ev:${evolStr}`
        : `Inic: ${item.estoqueInicial} | +${item.nascimentos + item.compras} | -${item.mortes + item.vendas}`;

      const card = document.createElement('div');
      card.className = `cat-card ${selected ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="cat-card-top">
          <div>
            <div class="cat-name">${escapeHtml(item.categoria)}</div>
            <div class="cat-desc">${escapeHtml(catMeta?.descricao || '')}</div>
          </div>
          <button type="button" class="icon-btn edit-init-btn" title="Ajustar estoque inicial de ${escapeHtml(item.categoria)}" aria-label="Editar estoque inicial">✎</button>
        </div>
        <div class="cat-count-row">
          <span class="cat-count">${item.estoqueAtual}</span>
          <span class="cat-unit">cab.</span>
        </div>
        <div class="cat-breakdown">${breakdown}</div>
      `;

      card.addEventListener('click', () => {
        ui.form.categoria = item.categoria;
        render();
      });
      card.querySelector('.edit-init-btn').addEventListener('click', ev => {
        ev.stopPropagation();
        openInitialStockModal(item.categoria);
      });
      catGrid.appendChild(card);
    });

    // 4. Owners Comparative Summary
    document.getElementById('owners-summary-title').textContent = `Resumo por Proprietário (${db.proprietarios.length} Donos)`;
    const ownersList = document.getElementById('owners-summary-list');
    ownersList.innerHTML = '';

    d.resumoPorProprietario.forEach(item => {
      const sel = ui.ownerFilterGlobalId === item.proprietario.id;
      const pctStr = `${item.percentual.toFixed(1).replace('.', ',')}%`;
      const catsStr = CATEGORIAS.map(c => `${c.rotulo.slice(0, 3)}: ${item.porCategoria[c.rotulo] ?? 0}`).join(' • ');

      const row = document.createElement('div');
      row.className = `owner-summary-row ${sel ? 'selected' : ''}`;
      row.innerHTML = `
        <div class="owner-summary-top">
          <div class="owner-summary-name">👤 ${escapeHtml(item.proprietario.nome)}</div>
          <div class="owner-summary-metrics">
            <span class="owner-summary-total">${item.totalCabecas} cab.</span>
            <span class="owner-summary-pct">(${pctStr})</span>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.min(100, Math.max(0, item.percentual)).toFixed(1)}%"></div>
        </div>
        <div class="owner-summary-cats">${escapeHtml(catsStr)}</div>
      `;
      row.addEventListener('click', () => {
        ui.ownerFilterGlobalId = sel ? null : item.proprietario.id;
        if (ui.ownerFilterGlobalId) ui.form.proprietarioId = ui.ownerFilterGlobalId;
        render();
      });
      ownersList.appendChild(row);
    });

    // 5. Consolidated Painel Table
    document.getElementById('painel-table-title').textContent = `Aba "Painel" • ${d.nomeVisaoAtual}`;
    const tbody = document.getElementById('painel-table-body');
    const tfoot = document.getElementById('painel-table-foot');
    tbody.innerHTML = '';

    let totInit = 0, totNasc = 0, totComp = 0, totMort = 0, totVend = 0, totEvol = 0, totAtual = 0;

    d.painelCategorias.forEach(row => {
      totInit += row.estoqueInicial;
      totNasc += row.nascimentos;
      totComp += row.compras;
      totMort += row.mortes;
      totVend += row.vendas;
      totEvol += row.saldoEvolucao;
      totAtual += row.estoqueAtual;

      const evolText = row.saldoEvolucao > 0 ? `+${row.saldoEvolucao}` : `${row.saldoEvolucao}`;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="align-left cat-col">${escapeHtml(row.categoria)}</td>
        <td>${row.estoqueInicial}</td>
        <td class="col-birth">+${row.nascimentos}</td>
        <td class="col-buy">+${row.compras}</td>
        <td class="col-death">-${row.mortes}</td>
        <td class="col-sell">-${row.vendas}</td>
        <td class="${row.saldoEvolucao !== 0 ? 'col-evol' : ''}">${evolText}</td>
        <td class="col-current">${row.estoqueAtual}</td>
      `;
      tr.addEventListener('click', () => openInitialStockModal(row.categoria));
      tbody.appendChild(tr);
    });

    const totEvolStr = totEvol > 0 ? `+${totEvol}` : `${totEvol}`;
    tfoot.innerHTML = `
      <tr>
        <td class="align-left">TOTAL</td>
        <td>${totInit}</td>
        <td class="col-birth">+${totNasc}</td>
        <td class="col-buy">+${totComp}</td>
        <td class="col-death">-${totMort}</td>
        <td class="col-sell">-${totVend}</td>
        <td class="${totEvol !== 0 ? 'col-evol' : ''}">${totEvolStr}</td>
        <td class="col-current">${totAtual}</td>
      </tr>
    `;

    // 6. Quick Launch Form
    renderForm(d);

    // 7. History View
    renderHistory(d);
  }

  function renderForm(d) {
    const f = ui.form;
    const nomeDono = d.mapaNomes[f.proprietarioId] || 'Proprietário';
    const saldoDonoCat = d.getSaldo(f.proprietarioId, f.categoria);
    const tipo = findTipo(f.tipoMovimentacao);

    // Owner chips
    const ownerChips = document.getElementById('form-owner-chips');
    ownerChips.innerHTML = '';
    db.proprietarios.forEach(dono => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${f.proprietarioId === dono.id ? 'selected' : ''}`;
      btn.textContent = dono.nome;
      btn.addEventListener('click', () => {
        ui.form.proprietarioId = dono.id;
        render();
      });
      ownerChips.appendChild(btn);
    });

    // Date
    const dateInput = document.getElementById('form-date');
    if (dateInput.value !== f.data) dateInput.value = f.data;

    // Balance badge
    document.getElementById('form-balance-badge').textContent = `Saldo (${nomeDono}): ${saldoDonoCat} cab.`;

    // Category chips
    const catChips = document.getElementById('form-category-chips');
    catChips.innerHTML = '';
    CATEGORIAS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${f.categoria === c.rotulo ? 'selected' : ''}`;
      btn.textContent = c.rotulo;
      btn.addEventListener('click', () => {
        ui.form.categoria = c.rotulo;
        render();
      });
      catChips.appendChild(btn);
    });

    // Movement type chips
    const typeChips = document.getElementById('form-type-chips');
    typeChips.innerHTML = '';
    TIPOS_MOVIMENTACAO.filter(t => t.visivelForm).forEach(t => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = f.tipoMovimentacao === t.rotulo;
      btn.className = `type-chip type-${t.rotulo.toLowerCase()} ${selected ? 'selected' : ''}`;
      btn.textContent = `${t.rotulo} (${t.simbolo})`;
      btn.addEventListener('click', () => {
        ui.form.tipoMovimentacao = t.rotulo;
        if (!t.exigeFinanceiro) ui.form.precoUnitarioTexto = '';
        render();
      });
      typeChips.appendChild(btn);
    });

    // Quantity
    const qtyInput = document.getElementById('form-quantity');
    if (document.activeElement !== qtyInput) qtyInput.value = String(f.quantidade);

    // Financial dynamic section
    const finSection = document.getElementById('financial-section');
    finSection.classList.toggle('hidden', !tipo.exigeFinanceiro);
    if (tipo.exigeFinanceiro) {
      document.getElementById('financial-title').textContent = `Transação Financeira (${tipo.rotulo})`;
      const priceInput = document.getElementById('form-unit-price');
      if (document.activeElement !== priceInput) priceInput.value = f.precoUnitarioTexto;
      updateFinancialPreview();
    }

    // Notes
    const notesInput = document.getElementById('form-notes');
    if (document.activeElement !== notesInput) notesInput.value = f.observacoes;

    // Submit label
    document.getElementById('btn-submit-label').textContent = `Registrar ${tipo.rotulo} (${nomeDono})`;
  }

  function updateFinancialPreview() {
    const qtd = parseInt(ui.form.quantidade, 10) || 0;
    const preco = parseFloat(String(ui.form.precoUnitarioTexto).replace(',', '.')) || 0;
    const total = qtd * preco;
    document.getElementById('form-total-calc').textContent = `${qtd} × ${currencyFmt.format(preco)}`;
    document.getElementById('form-total-value').textContent = currencyFmt.format(total);
  }

  function renderHistory(d) {
    document.getElementById('history-title').textContent = `Aba "Histórico" • ${d.nomeVisaoAtual}`;
    document.getElementById('history-subtitle').textContent = `${d.historicoFiltrado.length} registro(s) • Data, Dono, Categoria, Tipo, Qtd e Valores`;

    document.getElementById('kpi-buy-label').textContent = `Compras (${d.nomeVisaoAtual})`;
    document.getElementById('kpi-buy-value').textContent = currencyFmt.format(d.totalInvestidoCompras);
    document.getElementById('kpi-sell-label').textContent = `Vendas (${d.nomeVisaoAtual})`;
    document.getElementById('kpi-sell-value').textContent = currencyFmt.format(d.totalReceitaVendas);
    const net = d.totalReceitaVendas - d.totalInvestidoCompras;
    const netEl = document.getElementById('kpi-net-value');
    netEl.textContent = currencyFmt.format(net);
    netEl.style.color = net >= 0 ? 'var(--birth-fg)' : 'var(--death-fg)';

    // Category filter chips
    const hCatWrap = document.getElementById('history-category-chips');
    hCatWrap.innerHTML = '';
    const allCatBtn = document.createElement('button');
    allCatBtn.type = 'button';
    allCatBtn.className = `chip ${ui.historyFilterCat === null ? 'selected' : ''}`;
    allCatBtn.textContent = 'Todas';
    allCatBtn.addEventListener('click', () => { ui.historyFilterCat = null; render(); });
    hCatWrap.appendChild(allCatBtn);

    CATEGORIAS.forEach(c => {
      const sel = ui.historyFilterCat === c.rotulo;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${sel ? 'selected' : ''}`;
      btn.textContent = c.rotulo;
      btn.addEventListener('click', () => { ui.historyFilterCat = sel ? null : c.rotulo; render(); });
      hCatWrap.appendChild(btn);
    });

    // Type filter chips
    const hTypeWrap = document.getElementById('history-type-chips');
    hTypeWrap.innerHTML = '';
    const allTypeBtn = document.createElement('button');
    allTypeBtn.type = 'button';
    allTypeBtn.className = `chip ${ui.historyFilterType === null ? 'selected' : ''}`;
    allTypeBtn.textContent = 'Todos';
    allTypeBtn.addEventListener('click', () => { ui.historyFilterType = null; render(); });
    hTypeWrap.appendChild(allTypeBtn);

    TIPOS_MOVIMENTACAO.forEach(t => {
      const sel = ui.historyFilterType === t.rotulo;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${sel ? 'selected' : ''}`;
      btn.textContent = t.rotulo;
      btn.addEventListener('click', () => { ui.historyFilterType = sel ? null : t.rotulo; render(); });
      hTypeWrap.appendChild(btn);
    });

    // History items
    const list = document.getElementById('history-list');
    list.innerHTML = '';

    if (d.historicoFiltrado.length === 0) {
      list.innerHTML = `
        <div class="card empty-state">
          <h3>Nenhuma movimentação encontrada</h3>
          <p>Registre entradas ou saídas no Formulário de Lançamento Rápido ou limpe os filtros acima.</p>
        </div>
      `;
      return;
    }

    d.historicoFiltrado.forEach(item => {
      const tipo = findTipo(item.tipoMovimentacao);
      const nomeDono = d.mapaNomes[item.proprietarioId] || item.proprietarioId;
      const card = document.createElement('article');
      card.className = 'history-item';

      const financeHtml = tipo.exigeFinanceiro && item.precoUnitario != null && item.valorTotal != null
        ? `
          <div class="history-finance-row">
            <span>Preço Unit.: ${currencyFmt.format(item.precoUnitario)}</span>
            <strong>Valor Total: ${currencyFmt.format(item.valorTotal)}</strong>
          </div>
        `
        : '';

      const notesHtml = item.observacoes
        ? `<p class="history-notes">Obs: ${escapeHtml(item.observacoes)}</p>`
        : '';

      card.innerHTML = `
        <div class="history-item-top">
          <div class="history-item-left">
            <span class="mov-badge ${tipo.badgeClass}">${escapeHtml(item.tipoMovimentacao)} (${tipo.simbolo}${item.quantidade})</span>
            <strong>${escapeHtml(item.categoria)}</strong>
            <span class="owner-pill">👤 ${escapeHtml(nomeDono)}</span>
          </div>
          <div class="history-item-right">
            <span class="history-date mono">${escapeHtml(item.data)}</span>
            <button type="button" class="icon-btn danger delete-mov-btn" title="Excluir movimentação" aria-label="Excluir movimentação">🗑</button>
          </div>
        </div>
        ${financeHtml}
        ${notesHtml}
      `;

      card.querySelector('.delete-mov-btn').addEventListener('click', () => excluirMovimentacao(item.id));
      list.appendChild(card);
    });
  }

  /* ================= Modal Helpers ================= */
  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
  }

  /* --- Modal 1: Evolution --- */
  function openEvolutionModal() {
    ui.evo.proprietarioId = ui.ownerFilterGlobalId || ui.form.proprietarioId || db.proprietarios[0]?.id;
    ui.evo.quantidade = 1;
    ui.evo.observacoes = '';
    document.getElementById('evo-qty').value = '1';
    document.getElementById('evo-notes').value = '';
    renderEvolutionModal();
    openModal('modal-evolution');
  }

  function renderEvolutionModal() {
    const d = computeDerivedState();
    const e = ui.evo;

    const ownerWrap = document.getElementById('evo-owner-chips');
    ownerWrap.innerHTML = '';
    db.proprietarios.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${e.proprietarioId === p.id ? 'selected' : ''}`;
      btn.textContent = p.nome;
      btn.addEventListener('click', () => { e.proprietarioId = p.id; renderEvolutionModal(); });
      ownerWrap.appendChild(btn);
    });

    const scWrap = document.getElementById('evo-shortcuts');
    scWrap.innerHTML = '';
    EVOLUCAO_ATALHOS.forEach(([orig, dest]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = `${orig} → ${dest}`;
      btn.addEventListener('click', () => {
        e.origem = orig;
        e.destino = dest;
        renderEvolutionModal();
      });
      scWrap.appendChild(btn);
    });

    const saldoOrig = d.getSaldo(e.proprietarioId, e.origem);
    const saldoDest = d.getSaldo(e.proprietarioId, e.destino);
    document.getElementById('evo-origin-label').textContent = `1. Sai de (Origem • Saldo disponível: ${saldoOrig} cab.):`;
    document.getElementById('evo-dest-label').textContent = `2. Passa a ser (Destino • Saldo atual: ${saldoDest} cab.):`;

    const origWrap = document.getElementById('evo-origin-chips');
    origWrap.innerHTML = '';
    CATEGORIAS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${e.origem === c.rotulo ? 'selected' : ''}`;
      btn.textContent = c.rotulo;
      btn.addEventListener('click', () => {
        e.origem = c.rotulo;
        if (e.destino === c.rotulo) {
          e.destino = CATEGORIAS.find(x => x.rotulo !== c.rotulo).rotulo;
        }
        renderEvolutionModal();
      });
      origWrap.appendChild(btn);
    });

    const destWrap = document.getElementById('evo-dest-chips');
    destWrap.innerHTML = '';
    CATEGORIAS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${e.destino === c.rotulo ? 'selected' : ''}`;
      btn.disabled = c.rotulo === e.origem;
      btn.textContent = c.rotulo;
      btn.addEventListener('click', () => { e.destino = c.rotulo; renderEvolutionModal(); });
      destWrap.appendChild(btn);
    });

    const qtd = parseInt(e.quantidade, 10) || 0;
    document.getElementById('evo-preview').innerHTML = `
      <div>
        <div class="preview-side-label">${escapeHtml(e.origem)}</div>
        <div class="preview-side-val preview-out">${saldoOrig} → ${saldoOrig - qtd}</div>
      </div>
      <div class="preview-arrow">→</div>
      <div>
        <div class="preview-side-label">${escapeHtml(e.destino)}</div>
        <div class="preview-side-val preview-in">${saldoDest} → ${saldoDest + qtd}</div>
      </div>
    `;
  }

  /* --- Modal 2: Transfer between Owners --- */
  function openTransferModal() {
    if (db.proprietarios.length < 2) {
      showToast('Cadastre pelo menos 2 proprietários para realizar um repasse.', false);
      return;
    }
    ui.transfer.origemId = ui.ownerFilterGlobalId || db.proprietarios[0].id;
    ui.transfer.destinoId = db.proprietarios.find(p => p.id !== ui.transfer.origemId)?.id || db.proprietarios[0].id;
    ui.transfer.quantidade = 1;
    ui.transfer.observacoes = '';
    document.getElementById('tr-qty').value = '1';
    document.getElementById('tr-notes').value = '';
    renderTransferModal();
    openModal('modal-transfer');
  }

  function renderTransferModal() {
    const d = computeDerivedState();
    const t = ui.transfer;

    const origWrap = document.getElementById('tr-origin-owner-chips');
    origWrap.innerHTML = '';
    db.proprietarios.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${t.origemId === p.id ? 'selected' : ''}`;
      btn.textContent = p.nome;
      btn.addEventListener('click', () => {
        t.origemId = p.id;
        if (t.destinoId === p.id) {
          t.destinoId = db.proprietarios.find(x => x.id !== p.id)?.id || p.id;
        }
        renderTransferModal();
      });
      origWrap.appendChild(btn);
    });

    const destWrap = document.getElementById('tr-dest-owner-chips');
    destWrap.innerHTML = '';
    db.proprietarios.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${t.destinoId === p.id ? 'selected' : ''}`;
      btn.disabled = p.id === t.origemId;
      btn.textContent = p.nome;
      btn.addEventListener('click', () => { t.destinoId = p.id; renderTransferModal(); });
      destWrap.appendChild(btn);
    });

    const nomeOrig = d.mapaNomes[t.origemId] || 'Origem';
    const nomeDest = d.mapaNomes[t.destinoId] || 'Destino';
    const saldoOrig = d.getSaldo(t.origemId, t.categoria);
    const saldoDest = d.getSaldo(t.destinoId, t.categoria);

    document.getElementById('tr-cat-label').textContent = `3. Categoria do Animal (Disponível em ${nomeOrig}: ${saldoOrig} cab.):`;

    const catWrap = document.getElementById('tr-category-chips');
    catWrap.innerHTML = '';
    CATEGORIAS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${t.categoria === c.rotulo ? 'selected' : ''}`;
      btn.textContent = c.rotulo;
      btn.addEventListener('click', () => { t.categoria = c.rotulo; renderTransferModal(); });
      catWrap.appendChild(btn);
    });

    const qtd = parseInt(t.quantidade, 10) || 0;
    document.getElementById('tr-preview').innerHTML = `
      <div>
        <div class="preview-side-label">${escapeHtml(nomeOrig)} (${escapeHtml(t.categoria)})</div>
        <div class="preview-side-val preview-out">${saldoOrig} → ${saldoOrig - qtd}</div>
      </div>
      <div class="preview-arrow">→</div>
      <div>
        <div class="preview-side-label">${escapeHtml(nomeDest)} (${escapeHtml(t.categoria)})</div>
        <div class="preview-side-val preview-in">${saldoDest} → ${saldoDest + qtd}</div>
      </div>
    `;
  }

  /* --- Modal 3: Manage Owners --- */
  function openOwnersModal() {
    document.getElementById('input-new-owner').value = '';
    renderOwnersModal();
    openModal('modal-owners');
  }

  function renderOwnersModal() {
    document.getElementById('existing-owners-label').textContent = `Proprietários Cadastrados (${db.proprietarios.length}):`;
    const list = document.getElementById('owners-edit-list');
    list.innerHTML = '';
    db.proprietarios.forEach((dono, idx) => {
      const row = document.createElement('div');
      row.className = 'owner-edit-item';
      row.innerHTML = `
        <span>Dono ${idx + 1}</span>
        <input type="text" class="input owner-rename-input" data-owner-id="${escapeHtml(dono.id)}" value="${escapeHtml(dono.nome)}" maxlength="28" />
      `;
      list.appendChild(row);
    });
  }

  /* --- Modal 4: Initial Stock --- */
  function openInitialStockModal(categoria) {
    ui.initStockModal.categoria = categoria;
    ui.initStockModal.proprietarioId = ui.ownerFilterGlobalId || db.proprietarios[0]?.id || 'dono_1';
    renderInitialStockModal();
    openModal('modal-initial-stock');
  }

  function renderInitialStockModal() {
    const m = ui.initStockModal;
    document.getElementById('modal-initial-title').textContent = `Estoque Inicial • ${m.categoria}`;
    document.getElementById('modal-initial-desc').textContent =
      `Escolha o proprietário e defina o Estoque Inicial de ${m.categoria}. A soma dos proprietários forma o estoque inicial total da fazenda.`;

    const wrap = document.getElementById('init-owner-chips');
    wrap.innerHTML = '';
    db.proprietarios.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip ${m.proprietarioId === p.id ? 'selected' : ''}`;
      btn.textContent = p.nome;
      btn.addEventListener('click', () => { m.proprietarioId = p.id; renderInitialStockModal(); });
      wrap.appendChild(btn);
    });

    const val = db.estoqueInicialPorChave[`${m.proprietarioId}_${m.categoria}`] ?? 0;
    document.getElementById('init-stock-value').value = String(val);
  }

  /* --- Modal 5: Backup --- */
  function openBackupModal() {
    const d = computeDerivedState();
    document.getElementById('backup-summary-box').innerHTML = `
      <div><strong>RESUMO ATUAL DO BACKUP</strong></div>
      <div>• Proprietários cadastrados: ${db.proprietarios.length}</div>
      <div>• Categorias no Painel: 6 categorias</div>
      <div>• Rebanho Total Ativo: ${d.totalRebanhoFazenda} cabeças</div>
      <div>• Lançamentos no Histórico: ${db.historico.length} registros</div>
    `;
    openModal('modal-backup');
  }

  /* ================= Theme Handling ================= */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const isDark = theme === 'dark';
    document.getElementById('icon-sun').style.display = isDark ? 'block' : 'none';
    document.getElementById('icon-moon').style.display = isDark ? 'none' : 'block';
    document.getElementById('theme-label').textContent = isDark ? 'Claro' : 'Escuro';
  }

  /* ================= Event Listeners ================= */
  function initEvents() {
    // Theme
    applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.tab = btn.dataset.tab;
        render();
      });
    });

    // Form inputs
    document.getElementById('form-date').addEventListener('change', e => {
      ui.form.data = e.target.value;
    });

    document.getElementById('btn-qty-minus').addEventListener('click', () => {
      ui.form.quantidade = Math.max(1, (parseInt(ui.form.quantidade, 10) || 1) - 1);
      document.getElementById('form-quantity').value = String(ui.form.quantidade);
      updateFinancialPreview();
    });

    document.getElementById('btn-qty-plus').addEventListener('click', () => {
      ui.form.quantidade = Math.max(1, (parseInt(ui.form.quantidade, 10) || 0) + 1);
      document.getElementById('form-quantity').value = String(ui.form.quantidade);
      updateFinancialPreview();
    });

    document.getElementById('form-quantity').addEventListener('input', e => {
      ui.form.quantidade = parseInt(e.target.value, 10) || 0;
      updateFinancialPreview();
    });

    document.getElementById('form-unit-price').addEventListener('input', e => {
      ui.form.precoUnitarioTexto = e.target.value.replace(/[^0-9.,]/g, '').slice(0, 12);
      e.target.value = ui.form.precoUnitarioTexto;
      updateFinancialPreview();
    });

    document.getElementById('form-notes').addEventListener('input', e => {
      ui.form.observacoes = e.target.value;
    });

    document.getElementById('quick-launch-form').addEventListener('submit', e => {
      e.preventDefault();
      registrarMovimentacao();
    });

    // History search
    document.getElementById('history-search').addEventListener('input', e => {
      ui.historySearch = e.target.value;
      render();
    });

    // CSV buttons
    document.getElementById('btn-copy-csv-painel').addEventListener('click', () => {
      copyToClipboard(buildCsvPainel(), 'CSV da Aba Painel');
    });
    document.getElementById('btn-download-csv-painel').addEventListener('click', () => {
      downloadFile('\uFEFF' + buildCsvPainel(), `gadotrack_painel_${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
      showToast('Arquivo CSV da Aba Painel baixado!', true);
    });
    document.getElementById('btn-copy-csv-history').addEventListener('click', () => {
      copyToClipboard(buildCsvHistory(), 'CSV da Aba Histórico');
    });
    document.getElementById('btn-download-csv-history').addEventListener('click', () => {
      downloadFile('\uFEFF' + buildCsvHistory(), `gadotrack_historico_${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
      showToast('Arquivo CSV da Aba Histórico baixado!', true);
    });

    // Modal triggers
    document.getElementById('btn-open-evolution').addEventListener('click', openEvolutionModal);
    document.getElementById('btn-shortcut-evolution').addEventListener('click', openEvolutionModal);
    document.getElementById('btn-open-transfer').addEventListener('click', openTransferModal);
    document.getElementById('btn-manage-owners').addEventListener('click', openOwnersModal);
    document.getElementById('btn-open-backup').addEventListener('click', openBackupModal);

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });

    // Evolution modal inputs
    document.getElementById('evo-qty').addEventListener('input', e => {
      ui.evo.quantidade = parseInt(e.target.value, 10) || 0;
      renderEvolutionModal();
    });
    document.getElementById('evo-notes').addEventListener('input', e => {
      ui.evo.observacoes = e.target.value;
    });
    document.getElementById('btn-confirm-evolution').addEventListener('click', registrarEvolucao);

    // Transfer modal inputs
    document.getElementById('tr-qty').addEventListener('input', e => {
      ui.transfer.quantidade = parseInt(e.target.value, 10) || 0;
      renderTransferModal();
    });
    document.getElementById('tr-notes').addEventListener('input', e => {
      ui.transfer.observacoes = e.target.value;
    });
    document.getElementById('btn-confirm-transfer').addEventListener('click', registrarTransferencia);

    // Owners modal actions
    document.getElementById('btn-add-owner').addEventListener('click', () => {
      const input = document.getElementById('input-new-owner');
      if (adicionarProprietario(input.value)) input.value = '';
    });

    document.getElementById('btn-save-owners').addEventListener('click', () => {
      const newOwnerInput = document.getElementById('input-new-owner');
      if (newOwnerInput.value.trim()) {
        adicionarProprietario(newOwnerInput.value);
        newOwnerInput.value = '';
      }
      document.querySelectorAll('.owner-rename-input').forEach(inp => {
        const id = inp.dataset.ownerId;
        const novoNome = inp.value.trim();
        const dono = db.proprietarios.find(p => p.id === id);
        if (dono && novoNome) dono.nome = novoNome;
      });
      saveData();
      closeModal('modal-owners');
      showToast('Nomes dos proprietários atualizados!', true);
      render();
    });

    // Initial Stock modal save
    document.getElementById('btn-save-initial-stock').addEventListener('click', () => {
      const val = Math.max(0, parseInt(document.getElementById('init-stock-value').value, 10) || 0);
      const { proprietarioId, categoria } = ui.initStockModal;
      db.estoqueInicialPorChave[`${proprietarioId}_${categoria}`] = val;
      saveData();
      const nome = db.proprietarios.find(p => p.id === proprietarioId)?.nome || 'Proprietário';
      closeModal('modal-initial-stock');
      showToast(`Estoque inicial de ${categoria} (${nome}) atualizado para ${val}!`, true);
      render();
    });

    // Backup actions
    document.getElementById('btn-download-backup-json').addEventListener('click', () => {
      downloadFile(buildBackupJson(), `gadotrack_backup_${getTodayISO()}.json`, 'application/json;charset=utf-8');
      showToast('Arquivo de backup (.json) baixado com sucesso!', true);
    });
    document.getElementById('btn-copy-backup-json').addEventListener('click', () => {
      copyToClipboard(buildBackupJson(), 'Backup JSON completo');
    });
    document.getElementById('btn-trigger-restore-json').addEventListener('click', () => {
      document.getElementById('input-restore-json').click();
    });
    document.getElementById('input-restore-json').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => restoreBackupJson(String(reader.result || ''));
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });
    document.getElementById('btn-reset-demo-data').addEventListener('click', () => {
      if (!confirm('Restaurar os 3 proprietários e os dados iniciais de exemplo? Os lançamentos atuais serão substituídos.')) return;
      db = createDefaultData();
      ui.ownerFilterGlobalId = null;
      ui.form.proprietarioId = 'dono_1';
      saveData();
      closeModal('modal-backup');
      showToast('Dados iniciais de exemplo restaurados!', true);
      render();
    });
  }

  initEvents();
  render();
})();
