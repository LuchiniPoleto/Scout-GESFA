/* Financeiro — mensal e anual UEB, lote por ramo, filtros por ano, baixa parcial/total, CSV e PDF */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, brl, hoje, statusPag, statusBadge, PAG_ROT, TIPO_PAG, RAMOS, baixarCsv, imprimirPdf, abrirModal, fecharModal } = S;

  let pags = [];
  let jovens = [];
  let baixas = [];
  let filtroAno = String(new Date().getFullYear());
  let filtroTipo = '';
  let filtroSt = '';
  let filtroRamo = '';
  let filtroBusca = '';

  async function carregar() {
    const [p, j, b] = await Promise.all([
      ok(sb.from('pagamentos').select('*, jovens(nome, ramo)').order('vencimento', { ascending: false })),
      ok(sb.from('jovens').select('id, nome, ramo, situacao').order('nome')),
      ok(sb.from('pagamentos_baixas').select('*'))
    ]);
    pags = p; jovens = j; baixas = b;
    renderizar();
  }

  function somaBaixas(pagId) {
    return baixas.filter(b => b.pagamento_id === pagId).reduce((s, b) => s + Number(b.valor_pago), 0);
  }

  function abrirModalBaixa(p) {
    const jaPago = somaBaixas(p.id);
    const restante = Math.max(0, Number(p.valor) - jaPago);
    const listaBaixas = baixas.filter(b => b.pagamento_id === p.id);

    const form = h('form', {},
      h('p', {}, h('strong', {}, p.jovens?.nome || ''), ' — ', p.descricao),
      h('p', { class: 'muted' }, `Total: ${brl(p.valor)} · Já baixado: ${brl(jaPago)} · Restante: ${brl(restante)}`),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Valor pago (R$) *'), h('input', { type: 'number', step: '0.01', min: '0.01', name: 'valor', value: (restante || p.valor).toFixed(2), required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Data *'), h('input', { type: 'date', name: 'data', value: hoje(), required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Forma'), h('select', { name: 'forma' },
          ['PIX', 'Dinheiro', 'Transferência', 'Cartão', 'Outro'].map(f => h('option', { value: f }, f))))
      ),
      h('label', { class: 'field' }, h('span', {}, 'Observação'), h('input', { name: 'obs', placeholder: 'Opcional' })),
      h('div', { class: 'row mt-1' },
        h('button', { type: 'submit' }, 'Registrar pagamento'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Fechar')
      ),
      listaBaixas.length ? h('div', { class: 'mt-3' },
        h('h4', {}, 'Pagamentos registrados'),
        listaBaixas.map(b => h('div', { class: 'list-item' },
          h('span', {}, `${dt(b.data_pagamento)} · ${brl(b.valor_pago)} · ${b.forma_pagamento || ''}`),
          h('button', {
            type: 'button', class: 'btn btn-danger btn-sm',
            onclick: run(async () => {
              await ok(sb.from('pagamentos_baixas').delete().eq('id', b.id));
              fecharModal();
              toast('Baixa removida', 'ok');
              await carregar();
            })
          }, 'Estornar')
        ))
      ) : null
    );

    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      await ok(sb.from('pagamentos_baixas').insert({
        pagamento_id: p.id,
        valor_pago: parseFloat(f.valor.value),
        data_pagamento: f.data.value,
        forma_pagamento: f.forma.value,
        observacao: f.obs.value.trim() || null
      }));
      fecharModal();
      toast('Pagamento registrado!', 'ok');
      await carregar();
    });

    abrirModal('Registrar pagamento', form);
  }

  function abrirModalNovo() {
    const ativos = jovens.filter(j => j.situacao !== 'inativo');
    const form = h('form', {},
      h('label', { class: 'field' },
        h('span', {}, 'Aplicar a *'),
        h('select', { name: 'alvo' },
          h('option', { value: 'todos' }, `★ Todos os jovens ativos (${ativos.length})`),
          Object.entries(RAMOS).map(([k, v]) => h('option', { value: 'ramo:' + k }, `Ramo ${v} (ativos)`)),
          ativos.map(j => h('option', { value: j.id }, j.nome + (j.ramo ? ' · ' + RAMOS[j.ramo] : '')))
        )
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Categoria *'), h('select', { name: 'tipo' }, Object.entries(TIPO_PAG).map(([k, v]) => h('option', { value: k }, v)))),
        h('label', { class: 'field' }, h('span', {}, 'Ano ref. *'), h('input', { type: 'number', name: 'ano', value: new Date().getFullYear(), min: 2020, max: 2100, required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Mês (opcional)'), h('input', { type: 'number', name: 'mes', min: 1, max: 12, placeholder: '1–12' }))
      ),
      h('label', { class: 'field' }, h('span', {}, 'Descrição *'), h('input', { name: 'descricao', required: true, placeholder: 'Ex.: Mensalidade Janeiro / Taxa Anual UEB 2027' })),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Valor (R$) *'), h('input', { type: 'number', step: '0.01', min: '0', name: 'valor', required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Vencimento *'), h('input', { type: 'date', name: 'vencimento', required: true, value: hoje() }))
      ),
      h('div', { class: 'row mt-2' },
        h('button', { type: 'submit' }, 'Criar lançamento(s)'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar')
      )
    );

    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      let alvos = [];
      if (f.alvo.value === 'todos') alvos = ativos;
      else if (f.alvo.value.startsWith('ramo:')) alvos = ativos.filter(j => j.ramo === f.alvo.value.slice(5));
      else alvos = [{ id: f.alvo.value }];

      if (!alvos.length) { toast('Nenhum jovem ativo neste grupo.', 'erro'); return; }
      const rows = alvos.map(j => ({
        jovem_id: j.id,
        tipo: f.tipo.value,
        ano_referencia: parseInt(f.ano.value, 10),
        mes_referencia: f.mes.value ? parseInt(f.mes.value, 10) : null,
        descricao: f.descricao.value.trim(),
        valor: parseFloat(f.valor.value),
        vencimento: f.vencimento.value
      }));
      await ok(sb.from('pagamentos').insert(rows));
      fecharModal();
      toast(`${rows.length} lançamento(s) criado(s)!`, 'ok');
      await carregar();
    });

    abrirModal('Novo lançamento financeiro', form);
  }

  function renderizar() {
    const main = S.$('#app');
    const manage = S.isFinanceiro();
    const anos = [...new Set([String(new Date().getFullYear()), ...pags.map(p => String(p.ano_referencia || (p.vencimento || '').slice(0, 4))).filter(Boolean)])].sort().reverse();

    const tabelaBox = h('section', { class: 'card table-wrap' });
    const kpiPago = h('strong', {});
    const kpiAberto = h('strong', {});
    const kpiAtraso = h('strong', {});
    let ultimosFiltrados = [];

    function desenharTabela() {
      ultimosFiltrados = pags.filter(p => {
        const anoPag = String(p.ano_referencia || (p.vencimento || '').slice(0, 4));
        if (filtroAno && anoPag !== filtroAno) return false;
        if (filtroTipo && p.tipo !== filtroTipo) return false;
        if (filtroSt && statusPag(p) !== filtroSt) return false;
        if (filtroRamo && p.jovens?.ramo !== filtroRamo) return false;
        if (filtroBusca && !(p.jovens?.nome || '').toLowerCase().includes(filtroBusca.toLowerCase()) && !p.descricao.toLowerCase().includes(filtroBusca.toLowerCase())) return false;
        return true;
      });
      const soma = st => ultimosFiltrados.filter(p => statusPag(p) === st).reduce((a, b) => a + Number(b.valor), 0);
      kpiPago.textContent = brl(soma('pago'));
      kpiAberto.textContent = brl(soma('aberto'));
      kpiAtraso.textContent = brl(soma('atrasado'));

      if (!ultimosFiltrados.length) {
        tabelaBox.replaceChildren(h('div', { class: 'empty-state' }, h('span', { class: 'ico' }, '💰'), 'Nenhum lançamento para os filtros selecionados.'));
        return;
      }
      tabelaBox.replaceChildren(h('table', {},
        h('thead', {}, h('tr', {},
          h('th', {}, 'Jovem'),
          h('th', {}, 'Tipo / Descrição'),
          h('th', {}, 'Vencimento'),
          h('th', {}, 'Valor'),
          h('th', {}, 'Situação'),
          manage ? h('th', { class: 'no-print' }, 'Ações') : null
        )),
        h('tbody', {}, ultimosFiltrados.map(p => {
          const st = statusPag(p);
          const parcial = somaBaixas(p.id);
          return h('tr', {},
            h('td', {}, h('strong', {}, p.jovens?.nome || '—'), p.jovens?.ramo ? h('div', { class: 'muted', style: 'font-size:.74rem;' }, RAMOS[p.jovens.ramo]) : null),
            h('td', {}, p.descricao, h('div', { class: 'muted', style: 'font-size:.74rem;' }, (TIPO_PAG[p.tipo] || p.tipo) + (p.ano_referencia ? ' · ' + p.ano_referencia : ''))),
            h('td', {}, dt(p.vencimento)),
            h('td', {}, brl(p.valor), parcial > 0 && !p.pago_em ? h('div', { class: 'muted', style: 'font-size:.74rem;' }, 'Baixado: ' + brl(parcial)) : null),
            h('td', {}, statusBadge(st, PAG_ROT[st] + (p.pago_em ? ' (' + dt(p.pago_em) + ')' : ''))),
            manage ? h('td', { class: 'no-print' },
              h('div', { class: 'row' },
                h('button', { type: 'button', class: 'btn btn-sm', onclick: () => abrirModalBaixa(p) }, p.pago_em ? 'Ver baixas' : 'Baixar'),
                h('button', {
                  type: 'button', class: 'btn btn-danger btn-sm',
                  onclick: run(async () => {
                    if (!confirm('Excluir este lançamento?')) return;
                    await ok(sb.from('pagamentos').delete().eq('id', p.id));
                    toast('Lançamento excluído', 'ok');
                    await carregar();
                  })
                }, 'Excluir')
              )
            ) : null
          );
        }))
      ));
    }

    desenharTabela();

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Tesouraria'),
          h('h1', {}, 'Módulo financeiro'),
          h('p', { class: 'sub' }, manage ? 'Contribuições mensais e anuais UEB com suporte a baixa parcial.' : 'Modo consulta (Diretoria).')
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => imprimirPdf('Financeiro-GESFA-' + (filtroAno || 'todos')) }, '🖨️ PDF'),
          h('button', {
            type: 'button', class: 'btn-outline btn-sm',
            onclick: () => baixarCsv('financeiro-gesfa-' + hoje() + '.csv', [
              ['Jovem', 'Ramo', 'Tipo', 'Ano', 'Descrição', 'Vencimento', 'Valor', 'Baixado', 'Situação', 'Pago em'],
              ...ultimosFiltrados.map(p => [
                p.jovens?.nome || '', RAMOS[p.jovens?.ramo] || '', TIPO_PAG[p.tipo] || p.tipo,
                p.ano_referencia || '', p.descricao, p.vencimento,
                String(p.valor).replace('.', ','), String(somaBaixas(p.id)).replace('.', ','),
                PAG_ROT[statusPag(p)], p.pago_em || ''
              ])
            ])
          }, '⬇ Excel/CSV'),
          manage ? h('button', { type: 'button', onclick: abrirModalNovo }, '+ Novo lançamento') : null
        )
      ),
      h('div', { class: 'grid-3', style: 'margin-bottom:16px;' },
        h('div', { class: 'kpi ok' }, h('small', {}, 'Pago / Regular'), kpiPago),
        h('div', { class: 'kpi warn' }, h('small', {}, 'Em aberto'), kpiAberto),
        h('div', { class: 'kpi bad' }, h('small', {}, 'Em atraso'), kpiAtraso)
      ),
      h('div', { class: 'filters' },
        h('select', { onchange: e => { filtroAno = e.target.value; desenharTabela(); } },
          h('option', { value: '' }, 'Todos os anos'),
          anos.map(a => h('option', { value: a, selected: filtroAno === a }, a))),
        h('select', { onchange: e => { filtroTipo = e.target.value; desenharTabela(); } },
          h('option', { value: '' }, 'Todos os tipos'),
          Object.entries(TIPO_PAG).map(([k, v]) => h('option', { value: k, selected: filtroTipo === k }, v))),
        h('select', { onchange: e => { filtroSt = e.target.value; desenharTabela(); } },
          h('option', { value: '' }, 'Todas situações'),
          Object.entries(PAG_ROT).map(([k, v]) => h('option', { value: k, selected: filtroSt === k }, v))),
        h('select', { onchange: e => { filtroRamo = e.target.value; desenharTabela(); } },
          h('option', { value: '' }, 'Todos os ramos'),
          Object.entries(RAMOS).map(([k, v]) => h('option', { value: k, selected: filtroRamo === k }, v))),
        h('input', { type: 'search', placeholder: 'Buscar jovem ou descrição…', value: filtroBusca, oninput: e => { filtroBusca = e.target.value; desenharTabela(); } })
      ),
      tabelaBox
    );
  }

  S.register(carregar);
})();
