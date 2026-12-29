/* Calendário mensal de reuniões, acampamentos e eventos */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, hoje, RAMOS, TIPO_EVT, abrirModal, fecharModal } = S;

  const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  let ano = new Date().getFullYear();
  let mes = new Date().getMonth();
  let eventos = [];

  async function carregar() {
    eventos = await ok(sb.from('reunioes').select('*').order('data', { ascending: true }));
    renderizar();
  }

  function detalheEvento(ev) {
    const podeEditar = S.isAdmin() || S.isDiretoria() || (S.isChefe() && (!S.state.perfil.ramo_chefe || !ev.ramo || ev.ramo === S.state.perfil.ramo_chefe));
    const box = h('div', {},
      h('div', { class: 'row', style: 'margin-bottom:10px;' },
        h('span', { class: 'badge badge-info badge-nodot' }, TIPO_EVT[ev.tipo] || 'Atividade'),
        h('span', { class: 'badge badge-ramo badge-nodot' }, ev.ramo ? RAMOS[ev.ramo] : 'Todo o grupo')
      ),
      h('p', {}, h('strong', {}, 'Data: '), dt(ev.data) + (ev.data_fim ? ' até ' + dt(ev.data_fim) : '')),
      ev.horario ? h('p', {}, h('strong', {}, 'Horário: '), ev.horario) : null,
      ev.local ? h('p', {}, h('strong', {}, 'Local: '), ev.local) : null,
      ev.descricao ? h('p', { class: 'pre' }, ev.descricao) : null,
      h('div', { class: 'row mt-2' },
        S.isChefe() ? h('a', { class: 'btn btn-sm', href: 'presenca.html?id=' + encodeURIComponent(ev.id) }, '✅ Fazer chamada') : null,
        podeEditar ? h('button', {
          type: 'button',
          class: 'btn btn-danger btn-sm',
          onclick: run(async () => {
            if (!confirm('Excluir esta atividade? As presenças dela também serão removidas.')) return;
            await ok(sb.from('reunioes').delete().eq('id', ev.id));
            fecharModal();
            toast('Atividade excluída', 'ok');
            await carregar();
          })
        }, 'Excluir') : null
      )
    );
    abrirModal(ev.titulo, box);
  }

  function abrirFormEvento(dataDefault) {
    const ramoChefe = S.state.perfil.ramo_chefe;
    const ramosOpcoes = S.isAdmin() || S.isDiretoria() || !ramoChefe
      ? [['', 'Todo o grupo'], ...Object.entries(RAMOS)]
      : [[ramoChefe, RAMOS[ramoChefe]]];

    const form = h('form', {},
      h('label', { class: 'field' }, h('span', {}, 'Título *'), h('input', { name: 'titulo', required: true, placeholder: 'Ex.: Reunião de sábado / Acampamento de Outono' })),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Tipo'), h('select', { name: 'tipo' }, Object.entries(TIPO_EVT).map(([k, v]) => h('option', { value: k }, v)))),
        h('label', { class: 'field' }, h('span', {}, 'Seção / Ramo'), h('select', { name: 'ramo' }, ramosOpcoes.map(([k, v]) => h('option', { value: k }, v))))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Data início *'), h('input', { type: 'date', name: 'data', required: true, value: dataDefault || hoje() })),
        h('label', { class: 'field' }, h('span', {}, 'Data fim (opcional)'), h('input', { type: 'date', name: 'data_fim' }))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Horário'), h('input', { name: 'horario', placeholder: 'Ex.: 14h30 às 17h30' })),
        h('label', { class: 'field' }, h('span', {}, 'Local'), h('input', { name: 'local', placeholder: 'Ex.: Sede do grupo' }))
      ),
      h('label', { class: 'field' }, h('span', {}, 'Observações'), h('textarea', { name: 'descricao', rows: 3 })),
      h('div', { class: 'row mt-2' },
        h('button', { type: 'submit' }, 'Salvar atividade'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar')
      )
    );
    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      await ok(sb.from('reunioes').insert({
        titulo: f.titulo.value.trim(),
        tipo: f.tipo.value,
        ramo: f.ramo.value || null,
        data: f.data.value,
        data_fim: f.data_fim.value || null,
        horario: f.horario.value.trim() || null,
        local: f.local.value.trim() || null,
        descricao: f.descricao.value.trim() || null
      }));
      fecharModal();
      toast('Atividade adicionada ao calendário!', 'ok');
      await carregar();
    });
    abrirModal('Nova atividade', form);
  }

  function renderizar() {
    const main = S.$('#app');
    const primeiro = new Date(ano, mes, 1);
    const startDow = primeiro.getDay();
    const diasMes = new Date(ano, mes + 1, 0).getDate();
    const diasAnt = new Date(ano, mes, 0).getDate();
    const todayStr = hoje();

    const cells = [];
    ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(d => cells.push(h('div', { class: 'cal-dow' }, d)));

    for (let i = 0; i < 42; i++) {
      let dNum, isOther = false, cellDate;
      if (i < startDow) {
        dNum = diasAnt - startDow + i + 1;
        isOther = true;
        cellDate = new Date(ano, mes - 1, dNum);
      } else if (i >= startDow + diasMes) {
        dNum = i - startDow - diasMes + 1;
        isOther = true;
        cellDate = new Date(ano, mes + 1, dNum);
      } else {
        dNum = i - startDow + 1;
        cellDate = new Date(ano, mes, dNum);
      }
      const iso = cellDate.toLocaleDateString('sv-SE');
      const doDia = eventos.filter(ev => {
        const ini = ev.data;
        const fim = ev.data_fim || ev.data;
        return iso >= ini && iso <= fim;
      });
      cells.push(h('div', { class: 'cal-day' + (isOther ? ' other' : '') + (iso === todayStr ? ' today' : '') },
        h('strong', {}, dNum),
        doDia.slice(0, 3).map(ev => h('span', {
          class: 'cal-evt ' + (ev.tipo || 'reuniao'),
          title: ev.titulo,
          onclick: () => detalheEvento(ev)
        }, ev.titulo))
      ));
    }

    const doMes = eventos.filter(ev => {
      const prefix = `${ano}-${String(mes + 1).padStart(2, '0')}`;
      return (ev.data || '').startsWith(prefix);
    });

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Agenda'),
          h('h1', {}, 'Calendário de atividades')
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => S.imprimirPdf('Calendario-GESFA-' + MESES[mes] + '-' + ano) }, '🖨️ PDF'),
          S.isChefe() ? h('button', { type: 'button', onclick: () => abrirFormEvento() }, '+ Nova atividade') : null
        )
      ),
      h('section', { class: 'card' },
        h('div', { class: 'row between', style: 'margin-bottom:12px;' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => { mes--; if (mes < 0) { mes = 11; ano--; } renderizar(); } }, '← Anterior'),
          h('h2', { class: 'mb-0' }, MESES[mes] + ' ' + ano),
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => { mes++; if (mes > 11) { mes = 0; ano++; } renderizar(); } }, 'Próximo →')
        ),
        h('div', { class: 'cal-grid' }, cells)
      ),
      h('section', { class: 'card' },
        h('h3', {}, 'Atividades em ' + MESES[mes]),
        doMes.length
          ? doMes.map(ev => h('div', { class: 'list-item clickable', onclick: () => detalheEvento(ev) },
              h('div', {},
                h('strong', {}, ev.titulo),
                h('div', { class: 'list-meta' },
                  h('span', { class: 'badge badge-info badge-nodot' }, TIPO_EVT[ev.tipo] || 'Atividade'),
                  h('span', {}, dt(ev.data) + (ev.horario ? ' · ' + ev.horario : '')),
                  ev.ramo ? h('span', { class: 'badge badge-nodot badge-' + ev.ramo }, RAMOS[ev.ramo]) : null
                )
              ),
              ev.local ? h('small', { class: 'muted' }, '📍 ' + ev.local) : null
            ))
          : h('div', { class: 'empty-state' }, 'Nenhuma atividade neste mês.')
      )
    );
  }

  S.register(carregar);
})();
