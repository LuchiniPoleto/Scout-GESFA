/* Contatos institucionais da chefia — vindos do banco e gerenciados só pelo Admin */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, RAMOS, abrirModal, fecharModal } = S;

  let contatos = [];

  async function carregar() {
    contatos = await ok(sb.from('contatos_chefia').select('*').order('ordem').order('nome'));
    renderizar();
  }

  function limparTelefone(tel) {
    const nums = String(tel || '').replace(/\D/g, '');
    if (!nums) return null;
    return nums.startsWith('55') ? nums : '55' + nums;
  }

  function abrirForm(item) {
    const form = h('form', {},
      h('label', { class: 'field' }, h('span', {}, 'Nome *'), h('input', { name: 'nome', required: true, value: item?.nome || '' })),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Função / Cargo *'), h('input', { name: 'funcao', required: true, placeholder: 'Ex.: Chefe de Escoteiros', value: item?.funcao || '' })),
        h('label', { class: 'field' },
          h('span', {}, 'Seção'),
          h('select', { name: 'ramo' },
            [['', 'Geral / Diretoria'], ...Object.entries(RAMOS)].map(([k, v]) => h('option', { value: k, selected: (item?.ramo || '') === k }, v))
          )
        )
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'E-mail institucional'), h('input', { type: 'email', name: 'email', value: item?.email || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Telefone / WhatsApp'), h('input', { name: 'telefone', placeholder: '(11) 99999-9999', value: item?.telefone || '' }))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Ordem de exibição'), h('input', { type: 'number', name: 'ordem', value: item?.ordem ?? 100 })),
        h('label', { class: 'chk', style: 'align-self:end;' }, h('input', { type: 'checkbox', name: 'ativo', checked: item ? item.ativo : true }), 'Visível para o grupo')
      ),
      h('div', { class: 'row mt-2' },
        h('button', { type: 'submit' }, 'Salvar'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar')
      )
    );

    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      const payload = {
        nome: f.nome.value.trim(),
        funcao: f.funcao.value.trim(),
        ramo: f.ramo.value || null,
        email: f.email.value.trim() || null,
        telefone: f.telefone.value.trim() || null,
        ordem: parseInt(f.ordem.value, 10) || 100,
        ativo: f.ativo.checked
      };
      if (item?.id) await ok(sb.from('contatos_chefia').update(payload).eq('id', item.id));
      else await ok(sb.from('contatos_chefia').insert(payload));
      fecharModal();
      toast('Contato salvo!', 'ok');
      await carregar();
    });

    abrirModal(item ? 'Editar contato da chefia' : 'Novo contato da chefia', form);
  }

  function renderizar() {
    const main = S.$('#app');
    const admin = S.isAdmin();

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Contatos institucionais'),
          h('h1', {}, 'Chefias e diretoria'),
          h('p', { class: 'sub' }, 'Lista oficial controlada exclusivamente pelo administrador do grupo.')
        ),
        admin ? h('div', { class: 'page-actions' },
          h('button', { type: 'button', onclick: () => abrirForm(null) }, '+ Adicionar contato')
        ) : null
      ),
      h('section', { class: 'card' },
        contatos.length
          ? h('div', { class: 'table-wrap' },
              h('table', {},
                h('thead', {}, h('tr', {},
                  h('th', {}, 'Nome'),
                  h('th', {}, 'Função'),
                  h('th', {}, 'Seção'),
                  h('th', {}, 'Contato'),
                  admin ? h('th', {}, 'Ações') : null
                )),
                h('tbody', {}, contatos.map(c => {
                  const zap = limparTelefone(c.telefone);
                  return h('tr', {},
                    h('td', {}, h('strong', {}, c.nome), !c.ativo ? h('span', { class: 'badge badge-inativo', style: 'margin-left:6px;' }, 'Oculto') : null),
                    h('td', {}, c.funcao),
                    h('td', {}, c.ramo ? h('span', { class: 'badge badge-nodot badge-' + c.ramo }, RAMOS[c.ramo]) : 'Geral'),
                    h('td', {},
                      h('div', { class: 'row' },
                        zap ? h('a', { class: 'btn btn-whatsapp btn-sm', href: 'https://wa.me/' + zap, target: '_blank', rel: 'noopener noreferrer' }, c.telefone) : null,
                        c.email ? h('a', { class: 'btn btn-outline btn-sm', href: 'mailto:' + c.email }, 'E-mail') : null
                      )
                    ),
                    admin ? h('td', {},
                      h('div', { class: 'row' },
                        h('button', { type: 'button', class: 'btn btn-outline btn-sm', onclick: () => abrirForm(c) }, 'Editar'),
                        h('button', {
                          type: 'button',
                          class: 'btn btn-danger btn-sm',
                          onclick: run(async () => {
                            if (!confirm('Remover este contato?')) return;
                            await ok(sb.from('contatos_chefia').delete().eq('id', c.id));
                            toast('Contato removido', 'ok');
                            await carregar();
                          })
                        }, 'Excluir')
                      )
                    ) : null
                  );
                }))
              )
            )
          : h('div', { class: 'empty-state' },
              h('span', { class: 'ico' }, '📞'),
              admin
                ? 'Nenhum contato cadastrado ainda. Clique em "+ Adicionar contato" para publicar os contatos institucionais.'
                : 'Os contatos institucionais ainda estão sendo cadastrados pela administração.'
            )
      )
    );
  }

  S.register(carregar);
})();
