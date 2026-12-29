/* Área do responsável — consentimento LGPD, acesso do jovem, ficha médica, retirada, presenças e pagamentos por ano */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, brl, hoje, statusPag, statusBadge, PAG_ROT, TIPO_PAG, RAMOS, SIT_PRES, baixarCsv, imprimirPdf } = S;

  let filtroAno = String(new Date().getFullYear());

  async function renderizar() {
    const main = S.$('#app');
    const vincs = await ok(
      sb.from('vinculos')
        .select('jovem_id, jovem_acesso, consentimento_em, jovens(id, nome, nascimento, ramo, situacao)')
        .eq('responsavel_id', S.state.user.id)
    );

    if (!vincs.length) {
      main.replaceChildren(
        h('div', { class: 'page-header' }, h('div', {}, h('p', { class: 'eyebrow' }, 'Área da família'), h('h1', {}, 'Meus filhos'))),
        h('section', { class: 'card empty-state' },
          h('span', { class: 'ico' }, '👨‍👩‍👧'),
          'Nenhum jovem está vinculado à sua conta ainda. Peça à chefia ou administração para vincular seu filho.')
      );
      return;
    }

    const ids = vincs.map(v => v.jovem_id);
    const [fichas, pags, pres, retiradas] = await Promise.all([
      ok(sb.from('fichas_medicas').select('*').in('jovem_id', ids)),
      ok(sb.from('pagamentos').select('*').in('jovem_id', ids).order('vencimento', { ascending: true })),
      ok(sb.from('presencas').select('jovem_id, situacao, reunioes(data, titulo)').in('jovem_id', ids)),
      ok(sb.from('autorizacoes_retirada').select('*').in('jovem_id', ids).order('nome'))
    ]);

    const anos = [...new Set([String(new Date().getFullYear()), ...pags.map(p => String(p.ano_referencia || (p.vencimento || '').slice(0, 4))).filter(Boolean)])].sort().reverse();

    const cards = vincs.map(v => {
      const j = v.jovens || {};
      const fm = fichas.find(f => f.jovem_id === v.jovem_id) || {};
      const meusPags = pags.filter(p => p.jovem_id === v.jovem_id && (!filtroAno || String(p.ano_referencia || (p.vencimento || '').slice(0, 4)) === filtroAno));
      const minhasPres = pres.filter(p => p.jovem_id === v.jovem_id).sort((a, b) => (b.reunioes?.data || '').localeCompare(a.reunioes?.data || ''));
      const minhasRet = retiradas.filter(r => r.jovem_id === v.jovem_id);

      const soma = st => meusPags.filter(p => statusPag(p) === st).reduce((s, p) => s + Number(p.valor), 0);
      const prCount = minhasPres.filter(p => p.situacao === 'presente').length;

      const formFicha = h('form', { class: 'mt-2' },
        h('div', { class: 'form-row' },
          h('label', { class: 'field' }, h('span', {}, 'Tipo sanguíneo'), h('input', { name: 'tipo_sanguineo', value: fm.tipo_sanguineo || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Fator RH'), h('input', { name: 'fator_rh', value: fm.fator_rh || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Plano de saúde / SUS'), h('input', { name: 'plano_saude', value: fm.plano_saude || '' }))
        ),
        h('div', { class: 'form-row' },
          h('label', { class: 'field' }, h('span', {}, 'Alergias'), h('input', { name: 'alergias', value: fm.alergias || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Restrições alimentares'), h('input', { name: 'restricoes_alimentares', value: fm.restricoes_alimentares || '' }))
        ),
        h('label', { class: 'field' }, h('span', {}, 'Medicamentos e orientações'), h('textarea', { name: 'medicamentos', rows: 2 }, fm.medicamentos || '')),
        h('div', { class: 'form-row' },
          h('label', { class: 'field' }, h('span', {}, 'Contato de emergência'), h('input', { name: 'contato_emergencia', value: fm.contato_emergencia || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Telefone de emergência'), h('input', { name: 'telefone_emergencia', value: fm.telefone_emergencia || '' }))
        ),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: 'vacinacao_em_dia', checked: !!fm.vacinacao_em_dia }), 'Carteira de vacinação em dia'),
        h('div', { class: 'row mt-1' }, h('button', { type: 'submit', class: 'btn-sm no-print' }, 'Salvar ficha médica'))
      );
      formFicha.onsubmit = run(async e => {
        e.preventDefault();
        const f = formFicha.elements;
        await ok(sb.from('fichas_medicas').upsert({
          jovem_id: v.jovem_id,
          tipo_sanguineo: f.tipo_sanguineo.value.trim() || null,
          fator_rh: f.fator_rh.value.trim() || null,
          plano_saude: f.plano_saude.value.trim() || null,
          alergias: f.alergias.value.trim() || null,
          restricoes_alimentares: f.restricoes_alimentares.value.trim() || null,
          medicamentos: f.medicamentos.value.trim() || null,
          contato_emergencia: f.contato_emergencia.value.trim() || null,
          telefone_emergencia: f.telefone_emergencia.value.trim() || null,
          vacinacao_em_dia: f.vacinacao_em_dia.checked,
          atualizado_por: S.state.user.id,
          atualizado_em: new Date().toISOString()
        }, { onConflict: 'jovem_id' }));
        toast('Ficha médica atualizada!', 'ok');
      });

      return h('section', { class: 'card' },
        h('div', { class: 'card-title' },
          h('div', {},
            h('h2', { class: 'row' }, j.nome || 'Jovem', statusBadge(j.situacao)),
            h('div', { class: 'list-meta' }, (RAMOS[j.ramo] || 'Sem ramo') + ' · Nascimento: ' + dt(j.nascimento))
          ),
          h('button', { type: 'button', class: 'btn btn-outline btn-sm no-print', onclick: () => imprimirPdf('Dados-' + (j.nome || 'jovem')) }, '🖨️ PDF')
        ),
        v.consentimento_em
          ? h('p', { class: 'muted', style: 'font-size:.86rem;' }, '✅ Consentimento LGPD registrado em ' + dt(v.consentimento_em))
          : h('div', { class: 'card card-warn no-print' },
              h('p', {}, 'Para que o grupo trate os dados e a ficha médica do seu filho com segurança (LGPD), registre seu consentimento:'),
              h('button', {
                type: 'button',
                onclick: run(async () => {
                  await ok(sb.rpc('registrar_consentimento', { p_jovem: v.jovem_id }));
                  toast('Consentimento registrado!', 'ok');
                  await renderizar();
                })
              }, 'Concordar e registrar consentimento')
            ),
        h('label', { class: 'chk no-print' },
          h('input', {
            type: 'checkbox',
            checked: !!v.jovem_acesso,
            onchange: run(async e => {
              await ok(sb.rpc('definir_acesso_jovem', { p_jovem: v.jovem_id, p_ativo: e.target.checked }));
              toast(e.target.checked ? 'Acesso do jovem liberado' : 'Acesso do jovem removido', 'ok');
            })
          }),
          'Permitir que o jovem acesse os próprios dados e avisos'
        ),
        h('div', { class: 'divider' }),
        h('div', { class: 'row between' },
          h('h3', { class: 'mb-0' }, '💰 Pagamentos (' + (filtroAno || 'Todos os anos') + ')'),
          meusPags.length ? h('button', {
            type: 'button', class: 'btn btn-outline btn-sm no-print',
            onclick: () => baixarCsv('pagamentos-' + (j.nome || 'jovem').replace(/\s+/g, '-') + '-' + hoje() + '.csv', [
              ['Jovem', 'Tipo', 'Ano', 'Descrição', 'Vencimento', 'Valor', 'Situação', 'Pago em'],
              ...meusPags.map(p => [j.nome, TIPO_PAG[p.tipo] || p.tipo, p.ano_referencia || '', p.descricao, p.vencimento, String(p.valor).replace('.', ','), PAG_ROT[statusPag(p)], p.pago_em || ''])
            ])
          }, '⬇ Exportar planilha') : null
        ),
        h('div', { class: 'grid-3 mt-1', style: 'margin-bottom:10px;' },
          h('div', { class: 'kpi ok' }, h('small', {}, 'Pago / Regular'), h('strong', {}, brl(soma('pago')))),
          h('div', { class: 'kpi warn' }, h('small', {}, 'Em aberto'), h('strong', {}, brl(soma('aberto')))),
          h('div', { class: 'kpi bad' }, h('small', {}, 'Em atraso'), h('strong', {}, brl(soma('atrasado'))))
        ),
        meusPags.length
          ? h('div', { class: 'table-wrap' }, h('table', {},
              h('thead', {}, h('tr', {}, h('th', {}, 'Descrição'), h('th', {}, 'Vencimento'), h('th', {}, 'Valor'), h('th', {}, 'Situação'))),
              h('tbody', {}, meusPags.map(p => {
                const st = statusPag(p);
                return h('tr', {},
                  h('td', {}, p.descricao, h('div', { class: 'muted', style: 'font-size:.74rem;' }, TIPO_PAG[p.tipo] || p.tipo)),
                  h('td', {}, dt(p.vencimento)),
                  h('td', {}, brl(p.valor)),
                  h('td', {}, statusBadge(st, PAG_ROT[st] + (p.pago_em ? ' em ' + dt(p.pago_em) : '')))
                );
              }))
            ))
          : h('p', { class: 'muted' }, 'Sem lançamentos neste período.'),
        h('div', { class: 'divider' }),
        h('h3', {}, `✅ Presenças (${prCount} de ${minhasPres.length})`),
        minhasPres.length
          ? minhasPres.slice(0, 8).map(p => h('div', { class: 'list-item' },
              h('span', {}, dt(p.reunioes?.data) + ' · ' + (p.reunioes?.titulo || 'Reunião')),
              statusBadge(p.situacao, SIT_PRES[p.situacao])
            ))
          : h('p', { class: 'muted' }, 'Sem registros de presença ainda.'),
        h('div', { class: 'divider' }),
        h('h3', {}, '🩺 Ficha médica'),
        formFicha,
        minhasRet.length ? h('div', {},
          h('div', { class: 'divider' }),
          h('h3', {}, '🚗 Pessoas autorizadas a retirar'),
          minhasRet.map(r => h('div', { class: 'list-item' },
            h('strong', {}, r.nome),
            h('span', { class: 'muted' }, [r.parentesco, r.telefone].filter(Boolean).join(' · '))
          ))
        ) : null
      );
    });

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Área da família'),
          h('h1', {}, 'Meus filhos'),
          h('p', { class: 'sub' }, 'Acompanhe pagamentos, presenças, consentimento LGPD e ficha médica.')
        ),
        h('div', { class: 'filters mb-0' },
          h('select', { onchange: e => { filtroAno = e.target.value; renderizar(); } },
            h('option', { value: '' }, 'Todos os anos'),
            anos.map(a => h('option', { value: a, selected: filtroAno === a }, a))
          )
        )
      ),
      cards
    );
  }

  S.register(renderizar);
})();
