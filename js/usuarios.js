/* Administração de usuários — aprovar, papéis/ramo, financeiro, ativo/inativo/reativado + trilha de auditoria */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dtHora, RAMOS, PAPEL, SIT_MEMBRO, statusBadge } = S;

  let aba = 'usuarios';
  let filtro = '';

  async function renderizar() {
    const main = S.$('#app');
    const [profs, logs] = await Promise.all([
      ok(sb.from('profiles').select('*').order('criado_em', { ascending: false })),
      aba === 'auditoria'
        ? ok(sb.from('audit_logs').select('*, profiles:user_id(nome, email)').order('criado_em', { ascending: false }).limit(80))
        : Promise.resolve([])
    ]);

    profs.sort((a, b) => (b.papel === 'pendente') - (a.papel === 'pendente'));
    const pendentes = profs.filter(p => p.papel === 'pendente').length;

    const tabs = h('div', { class: 'tabs' },
      h('button', { type: 'button', class: 'tab' + (aba === 'usuarios' ? ' active' : ''), onclick: () => { aba = 'usuarios'; renderizar(); } }, `Usuários (${profs.length}${pendentes ? ' · ' + pendentes + ' pend.' : ''})`),
      h('button', { type: 'button', class: 'tab' + (aba === 'auditoria' ? ' active' : ''), onclick: () => { aba = 'auditoria'; renderizar(); } }, '📜 Trilha de auditoria')
    );

    let corpo;
    if (aba === 'usuarios') {
      const listaBox = h('div', {});
      function desenharLista() {
        const filtrados = profs.filter(p =>
          !filtro || (p.nome || '').toLowerCase().includes(filtro.toLowerCase()) || p.email.toLowerCase().includes(filtro.toLowerCase())
        );
        listaBox.replaceChildren(...filtrados.map(p => {
          const selPapel = h('select', {}, Object.entries(PAPEL).map(([k, v]) => h('option', { value: k, selected: p.papel === k }, v)));
          const selRamo = h('select', {}, [['', 'Todos os ramos'], ...Object.entries(RAMOS)].map(([k, v]) => h('option', { value: k, selected: (p.ramo_chefe || '') === k }, v)));
          const selSit = h('select', {}, Object.entries(SIT_MEMBRO).map(([k, v]) => h('option', { value: k, selected: p.situacao === k }, v)));
          const chkFin = h('input', { type: 'checkbox', checked: !!p.is_financeiro });
          const inMotivo = h('input', { placeholder: 'Motivo (opcional)', value: p.motivo_situacao || '' });

          const atualizaRamo = () => { selRamo.disabled = selPapel.value !== 'chefe'; };
          selPapel.onchange = atualizaRamo;
          atualizaRamo();

          return h('section', { class: 'card' },
            h('div', { class: 'row between' },
              h('div', {},
                h('strong', { class: 'row' },
                  p.nome || '(sem nome)',
                  p.is_admin ? h('span', { class: 'badge badge-gold badge-nodot' }, 'Admin') : null,
                  p.papel === 'pendente' ? h('span', { class: 'badge badge-pendente' }, 'Pendente') : statusBadge(p.situacao)
                ),
                h('small', { class: 'muted' }, p.email + ' · cadastro em ' + dtHora(p.criado_em))
              )
            ),
            h('div', { class: 'form-row mt-2' },
              h('label', { class: 'field' }, h('span', {}, 'Papel'), selPapel),
              h('label', { class: 'field' }, h('span', {}, 'Ramo do chefe'), selRamo),
              h('label', { class: 'field' }, h('span', {}, 'Situação'), selSit),
              h('label', { class: 'field' }, h('span', {}, 'Motivo'), inMotivo)
            ),
            h('div', { class: 'row between' },
              h('label', { class: 'chk' }, chkFin, 'Acesso ao financeiro'),
              h('button', {
                type: 'button',
                onclick: run(async () => {
                  await ok(sb.rpc('admin_atualizar_usuario', {
                    p_user_id: p.id,
                    p_papel: selPapel.value,
                    p_ramo_chefe: selPapel.value === 'chefe' ? (selRamo.value || null) : null,
                    p_is_financeiro: chkFin.checked,
                    p_situacao: selSit.value,
                    p_motivo: inMotivo.value.trim() || null
                  }));
                  toast('Usuário atualizado!', 'ok');
                  await renderizar();
                })
              }, 'Salvar alterações')
            )
          );
        }));
      }
      desenharLista();

      corpo = h('div', {},
        h('div', { class: 'filters' },
          h('input', { type: 'search', placeholder: 'Buscar por nome ou e-mail…', value: filtro, oninput: e => { filtro = e.target.value; desenharLista(); } })
        ),
        listaBox
      );
    } else {
      corpo = h('section', { class: 'card table-wrap' },
        logs.length
          ? h('table', {},
              h('thead', {}, h('tr', {}, h('th', {}, 'Quando'), h('th', {}, 'Quem'), h('th', {}, 'Ação'), h('th', {}, 'Tabela'), h('th', {}, 'Campos'))),
              h('tbody', {}, logs.map(l => h('tr', {},
                h('td', {}, dtHora(l.criado_em)),
                h('td', {}, l.profiles?.nome || l.profiles?.email || 'Sistema'),
                h('td', {}, h('span', { class: 'badge badge-info badge-nodot' }, l.acao)),
                h('td', {}, l.tabela),
                h('td', {}, (l.campos_alterados || []).join(', ') || '—')
              )))
            )
          : h('div', { class: 'empty-state' }, 'Nenhum evento registrado ainda.')
      );
    }

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Administração'),
          h('h1', {}, 'Usuários e auditoria'),
          h('p', { class: 'sub' }, 'Aprove novos cadastros, atribua cargos acumuláveis e controle quem está ativo.')
        )
      ),
      tabs,
      corpo
    );
  }

  S.register(renderizar);
})();
