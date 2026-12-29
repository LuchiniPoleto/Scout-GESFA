/* Meu perfil — dados da conta, bandeira de situação, troca de senha, resumo do jovem e PDF */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, PAPEL, RAMOS, SIT_MEMBRO, statusBadge, imprimirPdf, statusPag, PAG_ROT, brl } = S;

  S.register(async () => {
    const main = S.$('#app');
    const p = S.state.perfil;
    const js = await ok(sb.from('jovens').select('*').eq('user_id', S.state.user.id));
    const meuJovem = js[0] || null;

    let pres = [], pags = [];
    if (meuJovem) {
      [pres, pags] = await Promise.all([
        ok(sb.from('presencas').select('situacao').eq('jovem_id', meuJovem.id)),
        ok(sb.from('pagamentos').select('*').eq('jovem_id', meuJovem.id).order('vencimento', { ascending: false }).limit(24))
      ]);
    }

    const formContato = h('form', { class: 'card no-print' },
      h('h3', {}, 'Atualizar meus dados de contato'),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Nome completo'), h('input', { name: 'nome', value: p.nome || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Telefone / WhatsApp'), h('input', { name: 'telefone', value: p.telefone || '', placeholder: '(11) 99999-9999' }))
      ),
      h('button', { type: 'submit' }, 'Salvar contato')
    );
    formContato.onsubmit = run(async e => {
      e.preventDefault();
      const f = formContato.elements;
      await ok(sb.rpc('atualizar_meu_contato', { p_nome: f.nome.value.trim(), p_telefone: f.telefone.value.trim() }));
      toast('Contato atualizado!', 'ok');
    });

    const formSenha = h('form', { class: 'card no-print' },
      h('h3', {}, 'Alterar senha'),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Nova senha (mín. 8 caracteres)'), h('input', { type: 'password', name: 's1', minlength: 8, required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Confirmar nova senha'), h('input', { type: 'password', name: 's2', minlength: 8, required: true }))
      ),
      h('button', { type: 'submit' }, 'Atualizar senha')
    );
    formSenha.onsubmit = run(async e => {
      e.preventDefault();
      const f = formSenha.elements;
      if (f.s1.value !== f.s2.value) { toast('As senhas não coincidem.', 'erro'); return; }
      await ok(sb.auth.updateUser({ password: f.s1.value }));
      formSenha.reset();
      toast('Senha alterada com sucesso!', 'ok');
    });

    const pr = pres.filter(x => x.situacao === 'presente').length;

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Minha conta'),
          h('h1', { class: 'row' }, p.nome || p.email, statusBadge(p.situacao, SIT_MEMBRO[p.situacao])),
          h('p', { class: 'sub' }, (p.is_admin ? 'Administrador' : (PAPEL[p.papel] || p.papel)) + (p.is_financeiro ? ' · Financeiro' : ''))
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => imprimirPdf('Perfil-' + (p.nome || 'GESFA').replace(/\s+/g, '-')) }, '🖨️ Exportar PDF')
        )
      ),
      h('section', { class: 'card' },
        h('h3', {}, 'Informações cadastradas'),
        h('div', { class: 'grid-2' },
          h('p', {}, h('strong', {}, 'Nome: '), p.nome || '—'),
          h('p', {}, h('strong', {}, 'E-mail: '), p.email),
          h('p', {}, h('strong', {}, 'Telefone: '), p.telefone || '—'),
          h('p', {}, h('strong', {}, 'Papel: '), (p.is_admin ? 'Administrador' : PAPEL[p.papel] || p.papel) + (p.ramo_chefe ? ' (' + RAMOS[p.ramo_chefe] + ')' : '')),
          h('p', {}, h('strong', {}, 'Situação: '), statusBadge(p.situacao)),
          h('p', {}, h('strong', {}, 'Membro desde: '), dt(p.criado_em))
        )
      ),
      meuJovem ? h('section', { class: 'card card-accent' },
        h('h3', {}, '⚜️ Meus dados escoteiros'),
        h('div', { class: 'grid-2' },
          h('p', {}, h('strong', {}, 'Ramo: '), RAMOS[meuJovem.ramo] || '—'),
          h('p', {}, h('strong', {}, 'Nascimento: '), dt(meuJovem.nascimento)),
          h('p', {}, h('strong', {}, 'Registro UEB: '), meuJovem.registro_ueb || '—'),
          h('p', {}, h('strong', {}, 'Frequência: '), pres.length ? `${pr} de ${pres.length} (${Math.round(100 * pr / pres.length)}%)` : 'Sem registros')
        ),
        pags.length ? h('div', { class: 'mt-2' },
          h('h4', {}, 'Últimos lançamentos'),
          h('div', { class: 'table-wrap' }, h('table', {},
            h('thead', {}, h('tr', {}, h('th', {}, 'Descrição'), h('th', {}, 'Vencimento'), h('th', {}, 'Valor'), h('th', {}, 'Situação'))),
            h('tbody', {}, pags.map(pg => {
              const st = statusPag(pg);
              return h('tr', {},
                h('td', {}, pg.descricao),
                h('td', {}, dt(pg.vencimento)),
                h('td', {}, brl(pg.valor)),
                h('td', {}, statusBadge(st, PAG_ROT[st]))
              );
            }))
          ))
        ) : null
      ) : null,
      formContato,
      formSenha
    );
  });
})();
