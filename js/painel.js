/* Painel inicial — resumo personalizado por perfil + atalhos UEB/Paxtu */
(function () {
  const S = window.Scout;
  const { h, ok, dt, brl, hoje, statusPag, statusBadge, CATEGORIAS_AVISO, RAMOS, TIPO_EVT } = S;

  S.register(async () => {
    const main = S.$('#app');
    const p = S.state.perfil;
    const primeiroNome = (p.nome || p.email).split(' ')[0];

    const [avisos, eventos] = await Promise.all([
      ok(sb.from('avisos').select('*').order('fixado', { ascending: false }).order('criado_em', { ascending: false }).limit(4)),
      ok(sb.from('reunioes').select('*').gte('data', hoje()).order('data', { ascending: true }).limit(4))
    ]);

    let kpis = [];
    if (S.isChefe()) {
      const js = await ok(sb.from('jovens').select('id, situacao'));
      const ativos = js.filter(j => j.situacao !== 'inativo').length;
      kpis.push(h('div', { class: 'kpi info' }, h('small', {}, 'Jovens ativos'), h('strong', {}, ativos)));
    }
    if (S.isFinanceiro() || S.isDiretoria()) {
      const pags = await ok(sb.from('pagamentos').select('valor, vencimento, pago_em'));
      const atraso = pags.filter(x => statusPag(x) === 'atrasado').reduce((a, b) => a + Number(b.valor), 0);
      const aberto = pags.filter(x => statusPag(x) === 'aberto').reduce((a, b) => a + Number(b.valor), 0);
      kpis.push(h('div', { class: 'kpi warn' }, h('small', {}, 'A vencer'), h('strong', {}, brl(aberto))));
      kpis.push(h('div', { class: 'kpi bad' }, h('small', {}, 'Em atraso'), h('strong', {}, brl(atraso))));
    }
    if (S.isAdmin()) {
      const pend = await ok(sb.from('profiles').select('id').eq('papel', 'pendente'));
      kpis.push(h('div', { class: 'kpi ' + (pend.length ? 'warn' : 'ok') },
        h('small', {}, 'Contas pendentes'), h('strong', {}, pend.length)));
    }
    if (S.isResponsavel() && !S.isAdmin()) {
      const ids = await S.meusJovemIds();
      if (ids.length) {
        const pags = await ok(sb.from('pagamentos').select('valor, vencimento, pago_em').in('jovem_id', ids));
        const pend = pags.filter(x => statusPag(x) !== 'pago').length;
        kpis.push(h('div', { class: 'kpi ' + (pend ? 'warn' : 'ok') },
          h('small', {}, 'Pagamentos pendentes'), h('strong', {}, pend)));
      }
    }

    const header = h('section', { class: 'hero-banner' },
      h('img', {
        class: 'hero-compass',
        alt: '',
        'aria-hidden': 'true',
        src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' fill='none'%3E%3Ccircle cx='100' cy='100' r='82' stroke='%23ffffff' stroke-width='2.5'/%3E%3Ccircle cx='100' cy='100' r='68' stroke='%23FACC15' stroke-width='2' stroke-dasharray='6 8'/%3E%3Cpath d='M100 6 L116 84 L194 100 L116 116 L100 194 L84 116 L6 100 L84 84 Z' fill='%23FACC15'/%3E%3Cpath d='M36 36 L100 88 L164 36 L112 100 L164 164 L100 112 L36 164 L88 100 Z' fill='%23EF4444' fill-opacity='0.85'/%3E%3Ccircle cx='100' cy='100' r='14' fill='%2314532D' stroke='%23fff' stroke-width='3'/%3E%3C/svg%3E"
      }),
      h('p', { class: 'eyebrow' }, 'Grupo Escoteiro São Francisco de Assis'),
      h('h1', {}, 'Olá, ' + primeiroNome + '! ⚜️'),
      h('p', { class: 'sub' }, 'Bem-vindo ao Scout GESFA — tudo do grupo organizado em um só lugar.'),
      h('div', { class: 'hero-meta' },
        statusBadge(p.situacao),
        p.ramo_chefe ? h('span', { class: 'badge badge-nodot badge-' + p.ramo_chefe }, 'Seção: ' + (RAMOS[p.ramo_chefe] || p.ramo_chefe)) : null
      )
    );

    const kpiGrid = kpis.length ? h('div', { class: 'grid-4', style: 'margin-bottom:16px;' }, kpis) : null;

    const avisosCard = h('section', { class: 'card' },
      h('div', { class: 'card-title' },
        h('h3', {}, '📢 Avisos recentes'),
        h('a', { class: 'btn btn-outline btn-sm', href: 'avisos.html' }, 'Ver todos')
      ),
      avisos.length
        ? avisos.map(a => h('div', { class: 'list-item' },
            h('div', { style: 'min-width:0;' },
              h('strong', {}, (a.fixado ? '📌 ' : '') + a.titulo),
              h('div', { class: 'list-meta' },
                h('span', { class: 'badge badge-nodot badge-' + (a.categoria === 'geral' ? 'ramo' : a.categoria) }, CATEGORIAS_AVISO[a.categoria] || a.categoria),
                h('span', {}, a.data_atividade ? 'Atividade: ' + dt(a.data_atividade) : dt(a.criado_em))
              )
            )
          ))
        : h('div', { class: 'empty-state' }, 'Nenhum aviso publicado ainda.')
    );

    const agendaCard = h('section', { class: 'card' },
      h('div', { class: 'card-title' },
        h('h3', {}, '📅 Próximas atividades'),
        h('a', { class: 'btn btn-outline btn-sm', href: 'calendario.html' }, 'Calendário')
      ),
      eventos.length
        ? eventos.map(ev => h('div', { class: 'list-item' },
            h('div', {},
              h('strong', {}, ev.titulo),
              h('div', { class: 'list-meta' },
                h('span', { class: 'badge badge-info badge-nodot' }, TIPO_EVT[ev.tipo] || 'Atividade'),
                h('span', {}, dt(ev.data) + (ev.horario ? ' · ' + ev.horario : '')),
                ev.local ? h('span', {}, '· ' + ev.local) : null
              )
            )
          ))
        : h('div', { class: 'empty-state' }, 'Nenhuma atividade futura cadastrada.')
    );

    const atalhosCard = h('section', { class: 'card card-accent' },
      h('div', { class: 'card-title' }, h('h3', {}, '🔗 Central de plataformas escoteiras')),
      h('div', { class: 'row' },
        h('a', { class: 'pill-link', href: 'https://www.escoteiros.org.br/', target: '_blank', rel: 'noopener noreferrer' }, '⚜️ União dos Escoteiros (UEB)'),
        h('a', { class: 'pill-link', href: 'https://paxtu.escoteiros.org.br/', target: '_blank', rel: 'noopener noreferrer' }, '🧭 Paxtu'),
        h('a', { class: 'pill-link', href: 'https://paxtu.escoteiros.org.br/meupaxtu/', target: '_blank', rel: 'noopener noreferrer' }, '📱 Meu Paxtu'),
        h('a', { class: 'pill-link', href: 'documentos.html' }, '📁 Documentos do grupo'),
        h('a', { class: 'pill-link', href: 'chefes.html' }, '📞 Contatos da chefia')
      )
    );

    main.replaceChildren(
      header,
      kpiGrid,
      h('div', { class: 'grid-2' }, avisosCard, agendaCard),
      atalhosCard
    );
  });
})();
