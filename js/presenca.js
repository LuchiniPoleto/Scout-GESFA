/* Presença / Chamada — presente, falta ou justificada, otimizado para celular */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, hoje, RAMOS, TIPO_EVT } = S;

  async function renderLista() {
    const main = S.$('#app');
    const reunioes = await ok(sb.from('reunioes').select('*').order('data', { ascending: false }).limit(80));
    const ramoChefe = S.state.perfil.ramo_chefe;
    const ramosOp = S.isAdmin() || S.isDiretoria() || !ramoChefe
      ? [['', 'Todos os ramos'], ...Object.entries(RAMOS)]
      : [[ramoChefe, RAMOS[ramoChefe]]];

    const form = h('form', { class: 'card' },
      h('h3', {}, '+ Nova reunião para chamada'),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Data *'), h('input', { type: 'date', name: 'data', required: true, value: hoje() })),
        h('label', { class: 'field' }, h('span', {}, 'Título *'), h('input', { name: 'titulo', required: true, placeholder: 'Ex.: Reunião semanal' })),
        h('label', { class: 'field' }, h('span', {}, 'Ramo'), h('select', { name: 'ramo' }, ramosOp.map(([k, v]) => h('option', { value: k }, v))))
      ),
      h('button', { type: 'submit' }, 'Criar e abrir chamada')
    );
    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      const r = await ok(sb.from('reunioes').insert({
        data: f.data.value, titulo: f.titulo.value.trim(), ramo: f.ramo.value || null, tipo: 'reuniao'
      }).select().single());
      history.pushState({}, '', '?id=' + encodeURIComponent(r.id));
      await renderChamada(r.id);
    });

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Chamada'),
          h('h1', {}, 'Controle de presença'),
          h('p', { class: 'sub' }, 'Registre presente, falta ou ausência justificada.')
        )
      ),
      form,
      h('section', { class: 'card' },
        h('h3', {}, 'Reuniões recentes'),
        reunioes.length
          ? reunioes.map(r => h('div', {
              class: 'list-item clickable',
              onclick: () => { history.pushState({}, '', '?id=' + encodeURIComponent(r.id)); renderChamada(r.id); }
            },
              h('div', {},
                h('strong', {}, r.titulo),
                h('div', { class: 'list-meta' },
                  h('span', {}, dt(r.data)),
                  h('span', { class: 'badge badge-info badge-nodot' }, TIPO_EVT[r.tipo] || 'Reunião'),
                  h('span', { class: 'badge badge-ramo badge-nodot' }, r.ramo ? RAMOS[r.ramo] : 'Todos')
                )
              ),
              h('span', { class: 'muted' }, 'Abrir ›')
            ))
          : h('div', { class: 'empty-state' }, 'Nenhuma reunião criada ainda.')
      )
    );
  }

  async function renderChamada(id) {
    const main = S.$('#app');
    const r = await ok(sb.from('reunioes').select('*').eq('id', id).single());
    let q = sb.from('jovens').select('id, nome, ramo').neq('situacao', 'inativo').order('nome');
    if (r.ramo) q = q.eq('ramo', r.ramo);
    const [jovens, pres] = await Promise.all([
      ok(q),
      ok(sb.from('presencas').select('*').eq('reuniao_id', id))
    ]);

    const mapa = new Map();
    jovens.forEach(j => {
      const p = pres.find(x => x.jovem_id === j.id);
      mapa.set(j.id, p ? p.situacao : 'presente');
    });

    const resumoEl = h('span', { class: 'muted' });
    const btnsMap = new Map();

    function atualizarResumo() {
      let pr = 0, fl = 0, jt = 0;
      mapa.forEach(v => { if (v === 'presente') pr++; else if (v === 'falta') fl++; else jt++; });
      resumoEl.textContent = `${pr} presentes · ${fl} faltas · ${jt} justificadas`;
    }

    function setSit(jovemId, sit) {
      mapa.set(jovemId, sit);
      const grupo = btnsMap.get(jovemId);
      if (grupo) {
        Object.entries(grupo).forEach(([k, b]) => b.classList.toggle('active', k === sit));
      }
      atualizarResumo();
    }

    const linhas = jovens.map(j => {
      const atual = mapa.get(j.id);
      const mk = (sit, lbl) => h('button', {
        type: 'button',
        class: 'pres-btn ' + sit + (atual === sit ? ' active' : ''),
        onclick: () => setSit(j.id, sit)
      }, lbl);
      const g = { presente: mk('presente', 'P'), falta: mk('falta', 'F'), justificada: mk('justificada', 'J') };
      btnsMap.set(j.id, g);

      return h('div', { class: 'chamada-row' },
        h('div', {},
          h('strong', {}, j.nome),
          !r.ramo && j.ramo ? h('span', { class: 'badge badge-ramo badge-nodot', style: 'margin-left:6px;' }, RAMOS[j.ramo]) : null
        ),
        h('div', { class: 'pres-group' }, g.presente, g.falta, g.justificada)
      );
    });

    atualizarResumo();

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('button', { type: 'button', class: 'btn-link', onclick: () => { history.pushState({}, '', 'presenca.html'); renderLista(); } }, '← Voltar'),
          h('h1', {}, r.titulo),
          h('p', { class: 'sub' }, dt(r.data) + (r.ramo ? ' · ' + RAMOS[r.ramo] : ' · Todos os ramos') + ' — ', resumoEl)
        ),
        h('div', { class: 'page-actions' },
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => jovens.forEach(j => setSit(j.id, 'presente')) }, 'Todos P'),
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: () => jovens.forEach(j => setSit(j.id, 'falta')) }, 'Todos F'),
          h('button', {
            type: 'button',
            onclick: run(async () => {
              if (!jovens.length) return;
              await ok(sb.from('presencas').upsert(
                jovens.map(j => ({ reuniao_id: id, jovem_id: j.id, situacao: mapa.get(j.id), registrado_por: S.state.user.id })),
                { onConflict: 'reuniao_id,jovem_id' }
              ));
              toast('Chamada salva!', 'ok');
            })
          }, '💾 Salvar chamada')
        )
      ),
      h('section', { class: 'card' },
        h('p', { class: 'muted', style: 'font-size:.82rem;margin-bottom:8px;' }, 'P = Presente · F = Falta · J = Justificada'),
        linhas.length ? linhas : h('div', { class: 'empty-state' }, 'Nenhum jovem ativo neste ramo.')
      )
    );
  }

  S.register(async () => {
    const id = new URLSearchParams(location.search).get('id');
    if (id) await renderChamada(id);
    else await renderLista();
  });
})();
