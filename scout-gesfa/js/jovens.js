/* Jovens — lista filtrável, cadastro em etapas (wizard), ficha médica restrita, vínculos e retirada */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, dtHora, RAMOS, SIT_MEMBRO, statusBadge, setOpcoes, abrirModal, fecharModal, imprimirPdf } = S;

  let jovens = [];
  let filtroBusca = '';
  let filtroRamo = '';
  let filtroSit = 'ativos';

  async function renderLista() {
    const main = S.$('#app');
    jovens = await ok(sb.from('jovens').select('*, cadastrador:criado_por(nome)').order('nome'));

    const listaEl = h('div', {});
    const totalEl = h('small', { class: 'muted' });

    function desenhar() {
      const f = filtroBusca.toLowerCase();
      const itens = jovens.filter(j => {
        if (f && !j.nome.toLowerCase().includes(f) && !(j.nome_social || '').toLowerCase().includes(f)) return false;
        if (filtroRamo && j.ramo !== filtroRamo) return false;
        if (filtroSit === 'ativos' && j.situacao === 'inativo') return false;
        if (filtroSit === 'inativo' && j.situacao !== 'inativo') return false;
        return true;
      });
      totalEl.textContent = `${itens.length} jovem(ns) exibido(s) de ${jovens.length}`;
      if (!itens.length) {
        listaEl.replaceChildren(h('div', { class: 'card empty-state' }, h('span', { class: 'ico' }, '⚜️'), 'Nenhum jovem encontrado.'));
        return;
      }
      listaEl.replaceChildren(...itens.map(j =>
        h('div', {
          class: 'list-item clickable',
          onclick: () => { history.pushState({}, '', '?id=' + encodeURIComponent(j.id)); renderDetalhe(j.id); }
        },
          h('div', { style: 'min-width:0;' },
            h('strong', {}, j.nome + (j.nome_social ? ` (${j.nome_social})` : '')),
            h('div', { class: 'list-meta' },
              j.ramo ? h('span', { class: 'badge badge-nodot badge-' + j.ramo }, RAMOS[j.ramo]) : h('span', {}, 'Sem ramo'),
              statusBadge(j.situacao),
              j.nascimento ? h('span', {}, 'Nasc.: ' + dt(j.nascimento)) : null,
              j.cadastrador?.nome ? h('span', {}, '· Cad. por ' + j.cadastrador.nome) : null
            )
          ),
          h('span', { class: 'muted' }, '›')
        )
      ));
    }

    const buscaIn = h('input', { type: 'search', placeholder: 'Buscar por nome…', value: filtroBusca, oninput: e => { filtroBusca = e.target.value; desenhar(); } });
    const ramoSel = h('select', { onchange: e => { filtroRamo = e.target.value; desenhar(); } },
      [['', 'Todos os ramos'], ...Object.entries(RAMOS)].map(([k, v]) => h('option', { value: k, selected: filtroRamo === k }, v)));
    const sitSel = h('select', { onchange: e => { filtroSit = e.target.value; desenhar(); } },
      h('option', { value: 'ativos', selected: filtroSit === 'ativos' }, 'Ativos e reativados'),
      h('option', { value: 'inativo', selected: filtroSit === 'inativo' }, 'Somente inativos'),
      h('option', { value: 'todos', selected: filtroSit === 'todos' }, 'Todos'));

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Gestão de membros'),
          h('h1', {}, 'Jovens cadastrados'),
          totalEl
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => {
            S.baixarCsv('jovens-gesfa-' + S.hoje() + '.csv', [
              ['Nome', 'Nome social', 'Ramo', 'Situação', 'Nascimento', 'Registro UEB', 'Cadastrado por'],
              ...jovens.map(j => [j.nome, j.nome_social || '', RAMOS[j.ramo] || '', SIT_MEMBRO[j.situacao] || '', j.nascimento || '', j.registro_ueb || '', j.cadastrador?.nome || ''])
            ]);
          } }, '⬇ CSV'),
          h('button', { type: 'button', onclick: abrirWizardNovoJovem }, '+ Cadastrar jovem')
        )
      ),
      h('div', { class: 'filters' }, buscaIn, ramoSel, sitSel),
      listaEl
    );
    desenhar();
  }

  function abrirWizardNovoJovem() {
    const ramoChefe = S.state.perfil.ramo_chefe;
    const ramosOp = (S.isAdmin() || S.isDiretoria() || !ramoChefe)
      ? [['', 'Escolher ramo…'], ...Object.entries(RAMOS)]
      : [[ramoChefe, RAMOS[ramoChefe]]];

    const dados = {};
    let etapa = 0;
    const titulos = ['1. Dados pessoais', '2. Escolar e endereço', '3. Ficha médica', '4. Revisão'];
    const wrap = h('div', {});

    function draw() {
      const bar = h('div', { class: 'steps-bar' },
        titulos.map((t, i) => h('div', { class: 'step-pill' + (i === etapa ? ' active' : i < etapa ? ' done' : '') }, t))
      );

      let corpo;
      if (etapa === 0) {
        corpo = h('div', {},
          h('label', { class: 'field' }, h('span', {}, 'Nome completo *'), h('input', { id: 'w-nome', value: dados.nome || '', required: true })),
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Nome social (opcional)'), h('input', { id: 'w-social', value: dados.nome_social || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Data de nascimento'), h('input', { id: 'w-nasc', type: 'date', value: dados.nascimento || '' }))
          ),
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Ramo *'), h('select', { id: 'w-ramo' }, ramosOp.map(([k, v]) => h('option', { value: k, selected: (dados.ramo || ramoChefe || '') === k }, v)))),
            h('label', { class: 'field' }, h('span', {}, 'Registro UEB (opcional)'), h('input', { id: 'w-ueb', value: dados.registro_ueb || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Data de entrada'), h('input', { id: 'w-entrada', type: 'date', value: dados.data_entrada || S.hoje() }))
          ),
          h('p', { class: 'muted', style: 'font-size:.8rem;' }, '🔒 LGPD: CPF e RG são opcionais — evite duplicar dados que já estão seguros no Paxtu.')
        );
      } else if (etapa === 1) {
        corpo = h('div', {},
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Escola'), h('input', { id: 'w-escola', value: dados.escola || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Ano escolar'), h('input', { id: 'w-ano', value: dados.ano_escolar || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Período'), h('select', { id: 'w-periodo' },
              [['', '—'], ['matutino','Matutino'], ['vespertino','Vespertino'], ['integral','Integral'], ['noturno','Noturno']].map(([k, v]) =>
                h('option', { value: k, selected: (dados.periodo_escolar || '') === k }, v))))
          ),
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Endereço'), h('input', { id: 'w-end', value: dados.endereco || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Bairro'), h('input', { id: 'w-bairro', value: dados.bairro || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Cidade'), h('input', { id: 'w-cidade', value: dados.cidade || '' }))
          )
        );
      } else if (etapa === 2) {
        corpo = h('div', {},
          h('p', { class: 'muted', style: 'font-size:.82rem;' }, 'Dados salvos em tabela separada com acesso restrito.'),
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Tipo sanguíneo'), h('input', { id: 'w-sangue', placeholder: 'Ex.: O', value: dados.tipo_sanguineo || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Fator RH'), h('input', { id: 'w-rh', placeholder: 'Ex.: +', value: dados.fator_rh || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Plano de saúde / SUS'), h('input', { id: 'w-plano', value: dados.plano_saude || '' }))
          ),
          h('label', { class: 'field' }, h('span', {}, 'Alergias'), h('input', { id: 'w-alergias', value: dados.alergias || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Restrições alimentares'), h('input', { id: 'w-diet', value: dados.restricoes_alimentares || '' })),
          h('label', { class: 'field' }, h('span', {}, 'Medicamentos / condições'), h('textarea', { id: 'w-meds', rows: 2 }, dados.medicamentos || '')),
          h('div', { class: 'form-row' },
            h('label', { class: 'field' }, h('span', {}, 'Contato de emergência'), h('input', { id: 'w-em-nome', value: dados.contato_emergencia || '' })),
            h('label', { class: 'field' }, h('span', {}, 'Telefone emergência'), h('input', { id: 'w-em-tel', value: dados.telefone_emergencia || '' }))
          )
        );
      } else {
        corpo = h('div', { class: 'card', style: 'background:var(--surface-alt);margin:0;' },
          h('p', {}, h('strong', {}, 'Nome: '), dados.nome),
          h('p', {}, h('strong', {}, 'Ramo: '), RAMOS[dados.ramo] || '—'),
          h('p', {}, h('strong', {}, 'Nascimento: '), dt(dados.nascimento)),
          h('p', {}, h('strong', {}, 'Escola: '), dados.escola || '—'),
          h('p', {}, h('strong', {}, 'Ficha médica: '), (dados.alergias || dados.tipo_sanguineo || dados.plano_saude) ? 'Será salva na tabela protegida' : 'Sem informações adicionais agora'),
          h('p', { class: 'muted', style: 'font-size:.82rem;' }, 'Registrado automaticamente por: ' + (S.state.perfil.nome || S.state.perfil.email))
        );
      }

      function salvarCamposEtapa() {
        const g = id => S.$('#' + id)?.value?.trim() || '';
        if (etapa === 0) {
          dados.nome = g('w-nome'); dados.nome_social = g('w-social'); dados.nascimento = g('w-nasc');
          dados.ramo = g('w-ramo'); dados.registro_ueb = g('w-ueb'); dados.data_entrada = g('w-entrada');
          if (!dados.nome) { toast('Informe o nome completo.', 'erro'); return false; }
          if (!dados.ramo) { toast('Escolha o ramo.', 'erro'); return false; }
        } else if (etapa === 1) {
          dados.escola = g('w-escola'); dados.ano_escolar = g('w-ano'); dados.periodo_escolar = g('w-periodo');
          dados.endereco = g('w-end'); dados.bairro = g('w-bairro'); dados.cidade = g('w-cidade');
        } else if (etapa === 2) {
          dados.tipo_sanguineo = g('w-sangue'); dados.fator_rh = g('w-rh'); dados.plano_saude = g('w-plano');
          dados.alergias = g('w-alergias'); dados.restricoes_alimentares = g('w-diet'); dados.medicamentos = g('w-meds');
          dados.contato_emergencia = g('w-em-nome'); dados.telefone_emergencia = g('w-em-tel');
        }
        return true;
      }

      const acoes = h('div', { class: 'row between mt-3' },
        etapa > 0
          ? h('button', { type: 'button', class: 'btn-outline', onclick: () => { etapa--; draw(); } }, '← Voltar')
          : h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar'),
        etapa < 3
          ? h('button', { type: 'button', onclick: () => { if (salvarCamposEtapa()) { etapa++; draw(); } } }, 'Avançar →')
          : h('button', {
              type: 'button',
              onclick: run(async () => {
                const novo = await ok(sb.from('jovens').insert({
                  nome: dados.nome,
                  nome_social: dados.nome_social || null,
                  nascimento: dados.nascimento || null,
                  ramo: dados.ramo,
                  registro_ueb: dados.registro_ueb || null,
                  data_entrada: dados.data_entrada || null,
                  escola: dados.escola || null,
                  ano_escolar: dados.ano_escolar || null,
                  periodo_escolar: dados.periodo_escolar || null,
                  endereco: dados.endereco || null,
                  bairro: dados.bairro || null,
                  cidade: dados.cidade || null
                }).select().single());

                const temSaude = dados.tipo_sanguineo || dados.fator_rh || dados.plano_saude ||
                  dados.alergias || dados.restricoes_alimentares || dados.medicamentos ||
                  dados.contato_emergencia || dados.telefone_emergencia;
                if (temSaude) {
                  await ok(sb.from('fichas_medicas').upsert({
                    jovem_id: novo.id,
                    tipo_sanguineo: dados.tipo_sanguineo || null,
                    fator_rh: dados.fator_rh || null,
                    plano_saude: dados.plano_saude || null,
                    alergias: dados.alergias || null,
                    restricoes_alimentares: dados.restricoes_alimentares || null,
                    medicamentos: dados.medicamentos || null,
                    contato_emergencia: dados.contato_emergencia || null,
                    telefone_emergencia: dados.telefone_emergencia || null,
                    atualizado_por: S.state.user.id
                  }, { onConflict: 'jovem_id' }));
                }
                fecharModal();
                toast('Jovem cadastrado com sucesso!', 'ok');
                history.pushState({}, '', '?id=' + encodeURIComponent(novo.id));
                await renderDetalhe(novo.id);
              })
            }, '✅ Finalizar cadastro')
      );

      wrap.replaceChildren(bar, corpo, acoes);
    }

    draw();
    abrirModal('Cadastrar novo jovem', wrap);
  }

  async function renderDetalhe(id) {
    const main = S.$('#app');
    const [j, vincs, retiradas, profs, ficha, pres, hist] = await Promise.all([
      ok(sb.from('jovens').select('*, cadastrador:criado_por(nome)').eq('id', id).single()),
      ok(sb.from('vinculos').select('*, profiles:responsavel_id(nome, email)').eq('jovem_id', id)),
      ok(sb.from('autorizacoes_retirada').select('*').eq('jovem_id', id).order('nome')),
      ok(sb.from('profiles').select('id, nome, email, papel, is_admin').neq('papel', 'pendente').order('nome')),
      ok(sb.from('fichas_medicas').select('*').eq('jovem_id', id).maybeSingle()),
      ok(sb.from('presencas').select('situacao').eq('jovem_id', id)),
      ok(sb.from('status_historico').select('*').eq('entidade', 'jovem').eq('entidade_id', id).order('criado_em', { ascending: false }).limit(10))
    ]);

    const pr = pres.filter(p => p.situacao === 'presente').length;
    const just = pres.filter(p => p.situacao === 'justificada').length;

    // Form dados principais
    const selUser = h('select', { name: 'user_id' });
    setOpcoes(selUser, [['', 'Nenhuma conta vinculada'], ...profs.filter(p => p.papel === 'jovem' || p.is_admin).map(p => [p.id, `${p.nome || p.email} (${p.email})`])], j.user_id || '');

    const formDados = h('form', { class: 'card' },
      h('h3', {}, 'Dados cadastrais'),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Nome completo *'), h('input', { name: 'nome', value: j.nome, required: true })),
        h('label', { class: 'field' }, h('span', {}, 'Nome social'), h('input', { name: 'nome_social', value: j.nome_social || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Nascimento'), h('input', { type: 'date', name: 'nascimento', value: j.nascimento || '' }))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Ramo'), h('select', { name: 'ramo' }, Object.entries(RAMOS).map(([k, v]) => h('option', { value: k, selected: j.ramo === k }, v)))),
        h('label', { class: 'field' }, h('span', {}, 'Registro UEB'), h('input', { name: 'registro_ueb', value: j.registro_ueb || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Situação'), h('select', { name: 'situacao' }, Object.entries(SIT_MEMBRO).map(([k, v]) => h('option', { value: k, selected: j.situacao === k }, v))))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Motivo da alteração de situação'), h('input', { name: 'motivo_situacao', value: j.motivo_situacao || '', placeholder: 'Opcional (salvo no histórico)' })),
        h('label', { class: 'field' }, h('span', {}, 'Escola / ano / período'), h('input', { name: 'escola', value: j.escola || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Conta de login do jovem'), selUser)
      ),
      h('div', { class: 'row between mt-1' },
        h('small', { class: 'muted' }, 'Cadastrado por: ' + (j.cadastrador?.nome || 'Sistema') + ' em ' + dtHora(j.criado_em)),
        h('button', { type: 'submit' }, 'Salvar alterações')
      )
    );
    formDados.onsubmit = run(async e => {
      e.preventDefault();
      const f = formDados.elements;
      await ok(sb.from('jovens').update({
        nome: f.nome.value.trim(),
        nome_social: f.nome_social.value.trim() || null,
        nascimento: f.nascimento.value || null,
        ramo: f.ramo.value || null,
        registro_ueb: f.registro_ueb.value.trim() || null,
        situacao: f.situacao.value,
        motivo_situacao: f.motivo_situacao.value.trim() || null,
        escola: f.escola.value.trim() || null,
        user_id: f.user_id.value || null
      }).eq('id', id));
      toast('Dados salvos!', 'ok');
      await renderDetalhe(id);
    });

    // Vínculos com responsáveis
    const ja = new Set(vincs.map(v => v.responsavel_id));
    const selResp = h('select', { style: 'flex:1;min-width:200px;' });
    setOpcoes(selResp, [['', 'Escolher responsável…'], ...profs.filter(p => (p.papel === 'responsavel' || p.papel === 'chefe' || p.is_admin) && !ja.has(p.id)).map(p => [p.id, `${p.nome || p.email} (${p.email})`])], '');

    const cardVinc = h('section', { class: 'card' },
      h('h3', {}, '👨‍👩‍👧 Responsáveis vinculados'),
      vincs.length
        ? vincs.map(v => h('div', { class: 'list-item' },
            h('div', {},
              h('strong', {}, v.profiles?.nome || v.profiles?.email || '—'),
              h('div', { class: 'list-meta' },
                h('span', {}, v.parentesco || 'Responsável'),
                h('span', {}, '· LGPD: ' + (v.consentimento_em ? '✅ aceito' : '⏳ pendente')),
                h('span', {}, '· Acesso do jovem: ' + (v.jovem_acesso ? 'liberado' : 'bloqueado'))
              )
            ),
            h('button', {
              type: 'button', class: 'btn btn-danger btn-sm',
              onclick: run(async () => {
                if (!confirm('Remover este vínculo?')) return;
                await ok(sb.from('vinculos').delete().eq('id', v.id));
                toast('Vínculo removido', 'ok');
                await renderDetalhe(id);
              })
            }, 'Remover')
          ))
        : h('p', { class: 'muted' }, 'Nenhum responsável vinculado.'),
      h('div', { class: 'row mt-2 no-print' },
        selResp,
        h('button', {
          type: 'button',
          onclick: run(async () => {
            if (!selResp.value) return;
            await ok(sb.from('vinculos').insert({ jovem_id: id, responsavel_id: selResp.value }));
            toast('Responsável vinculado!', 'ok');
            await renderDetalhe(id);
          })
        }, 'Vincular')
      )
    );

    // Autorizações de retirada (tabela própria)
    const cardRetirada = h('section', { class: 'card' },
      h('div', { class: 'card-title' },
        h('h3', {}, '🚗 Autorizações de retirada'),
        h('button', {
          type: 'button', class: 'btn btn-outline btn-sm no-print',
          onclick: () => {
            const form = h('form', {},
              h('label', { class: 'field' }, h('span', {}, 'Nome completo *'), h('input', { name: 'nome', required: true })),
              h('div', { class: 'form-row' },
                h('label', { class: 'field' }, h('span', {}, 'Parentesco / relação'), h('input', { name: 'parentesco', placeholder: 'Ex.: Avó, Tio' })),
                h('label', { class: 'field' }, h('span', {}, 'Documento'), h('input', { name: 'documento' })),
                h('label', { class: 'field' }, h('span', {}, 'Telefone'), h('input', { name: 'telefone' }))
              ),
              h('button', { type: 'submit', class: 'mt-1' }, 'Adicionar pessoa')
            );
            form.onsubmit = run(async e => {
              e.preventDefault();
              const f = form.elements;
              await ok(sb.from('autorizacoes_retirada').insert({
                jovem_id: id, nome: f.nome.value.trim(),
                parentesco: f.parentesco.value.trim() || null,
                documento: f.documento.value.trim() || null,
                telefone: f.telefone.value.trim() || null
              }));
              fecharModal();
              toast('Autorização adicionada!', 'ok');
              await renderDetalhe(id);
            });
            abrirModal('Nova autorização de retirada', form);
          }
        }, '+ Adicionar')
      ),
      retiradas.length
        ? retiradas.map(r => h('div', { class: 'list-item' },
            h('div', {},
              h('strong', {}, r.nome),
              h('div', { class: 'list-meta' }, [r.parentesco, r.documento, r.telefone].filter(Boolean).join(' · ') || 'Autorizado')
            ),
            h('button', {
              type: 'button', class: 'btn btn-danger btn-sm no-print',
              onclick: run(async () => {
                await ok(sb.from('autorizacoes_retirada').delete().eq('id', r.id));
                await renderDetalhe(id);
              })
            }, 'Remover')
          ))
        : h('p', { class: 'muted' }, 'Nenhuma pessoa extra cadastrada para retirada.')
    );

    // Ficha médica restrita
    const fm = ficha || {};
    const formFicha = h('form', { class: 'card card-accent' },
      h('h3', {}, '🩺 Ficha médica (acesso restrito)'),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Tipo sanguíneo'), h('input', { name: 'tipo_sanguineo', value: fm.tipo_sanguineo || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Fator RH'), h('input', { name: 'fator_rh', value: fm.fator_rh || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Plano de saúde / SUS'), h('input', { name: 'plano_saude', value: fm.plano_saude || '' }))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Alergias'), h('input', { name: 'alergias', value: fm.alergias || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Restrições alimentares'), h('input', { name: 'restricoes_alimentares', value: fm.restricoes_alimentares || '' }))
      ),
      h('label', { class: 'field' }, h('span', {}, 'Condições médicas relevantes'), h('input', { name: 'condicoes_medicas', value: fm.condicoes_medicas || '' })),
      h('label', { class: 'field' }, h('span', {}, 'Medicamentos e orientações'), h('textarea', { name: 'medicamentos', rows: 2 }, fm.medicamentos || '')),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Contato de emergência'), h('input', { name: 'contato_emergencia', value: fm.contato_emergencia || '' })),
        h('label', { class: 'field' }, h('span', {}, 'Telefone de emergência'), h('input', { name: 'telefone_emergencia', value: fm.telefone_emergencia || '' }))
      ),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: 'vacinacao_em_dia', checked: !!fm.vacinacao_em_dia }), 'Carteira de vacinação em dia'),
      h('div', { class: 'row between mt-1' },
        h('small', { class: 'muted' }, fm.atualizado_em ? 'Atualizada em ' + dtHora(fm.atualizado_em) : 'Ainda não preenchida'),
        h('button', { type: 'submit', class: 'no-print' }, 'Salvar ficha médica')
      )
    );
    formFicha.onsubmit = run(async e => {
      e.preventDefault();
      const f = formFicha.elements;
      await ok(sb.from('fichas_medicas').upsert({
        jovem_id: id,
        tipo_sanguineo: f.tipo_sanguineo.value.trim() || null,
        fator_rh: f.fator_rh.value.trim() || null,
        plano_saude: f.plano_saude.value.trim() || null,
        alergias: f.alergias.value.trim() || null,
        restricoes_alimentares: f.restricoes_alimentares.value.trim() || null,
        condicoes_medicas: f.condicoes_medicas.value.trim() || null,
        medicamentos: f.medicamentos.value.trim() || null,
        contato_emergencia: f.contato_emergencia.value.trim() || null,
        telefone_emergencia: f.telefone_emergencia.value.trim() || null,
        vacinacao_em_dia: f.vacinacao_em_dia.checked,
        atualizado_por: S.state.user.id,
        atualizado_em: new Date().toISOString()
      }, { onConflict: 'jovem_id' }));
      toast('Ficha médica salva!', 'ok');
    });

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('button', {
            type: 'button', class: 'btn-link no-print',
            onclick: () => { history.pushState({}, '', 'jovens.html'); renderLista(); }
          }, '← Voltar à lista'),
          h('h1', { class: 'row' }, j.nome, statusBadge(j.situacao)),
          h('p', { class: 'sub' }, (RAMOS[j.ramo] || 'Sem ramo') + ' · Frequência: ' +
            (pres.length ? `${pr} presentes, ${just} justificadas de ${pres.length} reuniões (${Math.round(100 * pr / pres.length)}%)` : 'sem registros ainda'))
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => imprimirPdf('Ficha-' + j.nome.replace(/\s+/g, '-')) }, '🖨️ Exportar PDF'),
          S.isAdmin() ? h('button', {
            type: 'button', class: 'btn-danger btn-sm',
            onclick: run(async () => {
              if (!confirm('ATENÇÃO: excluir este jovem remove todos os registros vinculados. Prefira marcá-lo como "Inativo". Deseja excluir mesmo assim?')) return;
              await ok(sb.from('jovens').delete().eq('id', id));
              toast('Jovem excluído', 'ok');
              history.pushState({}, '', 'jovens.html');
              await renderLista();
            })
          }, 'Excluir') : null
        )
      ),
      formDados,
      cardVinc,
      cardRetirada,
      formFicha,
      hist.length ? h('section', { class: 'card' },
        h('h3', {}, '📜 Histórico de situação'),
        hist.map(x => h('div', { class: 'list-item' },
          h('div', {}, statusBadge(x.situacao_nova), x.motivo ? h('span', { style: 'margin-left:8px;' }, x.motivo) : null),
          h('small', { class: 'muted' }, dtHora(x.criado_em))
        ))
      ) : null
    );
  }

  S.register(async () => {
    const id = new URLSearchParams(location.search).get('id');
    if (id) await renderDetalhe(id);
    else await renderLista();
  });
})();
