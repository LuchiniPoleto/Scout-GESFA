/* Avisos e comunicados — abas por ramo, fixados, foto comprimida, vídeo YouTube e WhatsApp */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, dtHora, CATEGORIAS_AVISO, extrairYoutubeId, comprimirImagem, signedUrl, abrirModal, fecharModal } = S;

  let abaAtual = 'todas';
  let avisosCache = [];

  async function carregar() {
    avisosCache = await ok(
      sb.from('avisos')
        .select('*, profiles:criado_por(nome)')
        .order('fixado', { ascending: false })
        .order('criado_em', { ascending: false })
        .limit(100)
    );
    await desenharLista();
  }

  async function desenharLista() {
    const box = S.$('#lista-avisos');
    if (!box) return;
    const filtrados = abaAtual === 'todas'
      ? avisosCache
      : avisosCache.filter(a => a.categoria === abaAtual);

    if (!filtrados.length) {
      box.replaceChildren(h('div', { class: 'card empty-state' },
        h('span', { class: 'ico' }, '📭'), 'Nenhum aviso nesta categoria.'));
      return;
    }

    const cards = await Promise.all(filtrados.map(async a => {
      const podeExcluir = S.isAdmin() || (S.isChefe() && a.criado_por === S.state.user.id);
      const ytId = extrairYoutubeId(a.video_url);
      const imgUrl = a.imagem_path ? await signedUrl(a.imagem_path, 3600) : null;
      const textoZap = encodeURIComponent(
        `⚜️ *Scout GESFA — ${a.titulo}*\n` +
        (a.data_atividade ? `📅 ${dt(a.data_atividade)}${a.horario_inicio ? ' · ' + a.horario_inicio : ''}\n` : '') +
        (a.local ? `📍 ${a.local}\n` : '') +
        (a.texto ? `\n${a.texto}` : '')
      );

      return h('article', { class: 'card aviso-card' + (a.fixado ? ' fixado' : '') },
        h('div', { class: 'row between' },
          h('div', { class: 'row' },
            a.fixado ? h('span', { class: 'badge badge-gold badge-nodot' }, '📌 Fixado') : null,
            h('span', { class: 'badge badge-nodot badge-' + (a.categoria === 'geral' ? 'ramo' : a.categoria) }, CATEGORIAS_AVISO[a.categoria] || a.categoria)
          ),
          h('small', { class: 'muted' }, dtHora(a.criado_em))
        ),
        h('h3', { class: 'mt-1' }, a.titulo),
        (a.data_atividade || a.local || a.horario_inicio)
          ? h('div', { class: 'list-meta', style: 'margin-bottom:8px;' },
              a.data_atividade ? h('span', {}, '📅 ' + dt(a.data_atividade)) : null,
              a.horario_inicio ? h('span', {}, '⏰ ' + a.horario_inicio + (a.horario_fim ? ' – ' + a.horario_fim : '')) : null,
              a.local ? h('span', {}, '📍 ' + a.local) : null
            )
          : null,
        a.texto ? h('p', { class: 'pre' }, a.texto) : null,
        imgUrl ? h('img', { class: 'aviso-img', src: imgUrl, alt: 'Anexo do aviso', loading: 'lazy' }) : null,
        ytId ? h('div', { class: 'video-wrap' },
          h('iframe', {
            src: 'https://www.youtube-nocookie.com/embed/' + ytId,
            title: a.titulo,
            allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
            allowfullscreen: true
          })
        ) : null,
        h('div', { class: 'row between mt-2' },
          h('small', { class: 'muted' }, 'Por: ' + (a.profiles?.nome || 'Chefia GESFA')),
          h('div', { class: 'row' },
            h('a', {
              class: 'btn btn-whatsapp btn-sm',
              href: 'https://wa.me/?text=' + textoZap,
              target: '_blank',
              rel: 'noopener noreferrer'
            }, 'WhatsApp'),
            podeExcluir ? h('button', {
              type: 'button',
              class: 'btn btn-outline btn-sm',
              onclick: run(async () => {
                await ok(sb.from('avisos').update({ fixado: !a.fixado }).eq('id', a.id));
                toast(a.fixado ? 'Aviso desafixado' : 'Aviso fixado no topo', 'ok');
                await carregar();
              })
            }, a.fixado ? 'Desafixar' : 'Fixar') : null,
            podeExcluir ? h('button', {
              type: 'button',
              class: 'btn btn-danger btn-sm',
              onclick: run(async () => {
                if (!confirm('Excluir este aviso?')) return;
                if (a.imagem_path) await sb.storage.from('anexos-gesfa').remove([a.imagem_path]);
                await ok(sb.from('avisos').delete().eq('id', a.id));
                toast('Aviso excluído', 'ok');
                await carregar();
              })
            }, 'Excluir') : null
          )
        )
      );
    }));

    box.replaceChildren(...cards);
  }

  function abrirFormAviso() {
    const ramoChefe = S.state.perfil.ramo_chefe;
    const catPermitidas = Object.entries(CATEGORIAS_AVISO).filter(([k]) => {
      if (S.isAdmin() || S.isDiretoria() || !ramoChefe) return true;
      return k === 'geral' || k === 'chefes' || k === ramoChefe;
    });

    const form = h('form', {},
      h('label', { class: 'field' }, h('span', {}, 'Título *'), h('input', { name: 'titulo', required: true, maxlength: 140 })),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' },
          h('span', {}, 'Seção / Categoria *'),
          h('select', { name: 'categoria' }, catPermitidas.map(([k, v]) => h('option', { value: k }, v)))
        ),
        h('label', { class: 'field' }, h('span', {}, 'Data da atividade (opcional)'), h('input', { type: 'date', name: 'data_atividade' }))
      ),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Início'), h('input', { type: 'time', name: 'horario_inicio' })),
        h('label', { class: 'field' }, h('span', {}, 'Término'), h('input', { type: 'time', name: 'horario_fim' })),
        h('label', { class: 'field' }, h('span', {}, 'Local'), h('input', { name: 'local', placeholder: 'Ex.: Sede do grupo' }))
      ),
      h('label', { class: 'field' }, h('span', {}, 'Descrição'), h('textarea', { name: 'texto', rows: 4, placeholder: 'Escreva os detalhes do comunicado…' })),
      h('label', { class: 'field' },
        h('span', {}, 'Foto (opcional — comprimida automaticamente para economizar espaço)'),
        h('input', { type: 'file', name: 'imagem', accept: 'image/*' })
      ),
      h('label', { class: 'field' },
        h('span', {}, 'Link de vídeo do YouTube (opcional — recomendado Não Listado)'),
        h('input', { type: 'url', name: 'video_url', placeholder: 'https://youtu.be/...' })
      ),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', name: 'fixado' }), 'Fixar no topo da lista'),
      h('div', { class: 'row mt-2' },
        h('button', { type: 'submit' }, 'Publicar aviso'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar')
      )
    );

    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Publicando…';
      try {
        let imagem_path = null;
        const arq = f.imagem.files?.[0];
        if (arq) {
          const comprimida = await comprimirImagem(arq, 1200, 0.78);
          const nome = `avisos/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
          const { error: upErr } = await sb.storage.from('anexos-gesfa').upload(nome, comprimida, { contentType: 'image/webp' });
          if (upErr) throw upErr;
          imagem_path = nome;
        }
        await ok(sb.from('avisos').insert({
          titulo: f.titulo.value.trim(),
          categoria: f.categoria.value,
          data_atividade: f.data_atividade.value || null,
          horario_inicio: f.horario_inicio.value || null,
          horario_fim: f.horario_fim.value || null,
          local: f.local.value.trim() || null,
          texto: f.texto.value.trim() || null,
          video_url: f.video_url.value.trim() || null,
          fixado: f.fixado.checked,
          imagem_path
        }));
        fecharModal();
        toast('Aviso publicado com sucesso!', 'ok');
        await carregar();
      } finally {
        btn.disabled = false;
        btn.textContent = 'Publicar aviso';
      }
    });

    abrirModal('Novo aviso', form);
  }

  S.register(async () => {
    const main = S.$('#app');
    const abas = [['todas', 'Todas'], ...Object.entries(CATEGORIAS_AVISO).filter(([k]) => k !== 'chefes' || S.isChefe())];

    const tabsEl = h('div', { class: 'tabs' },
      abas.map(([k, v]) => {
        const b = h('button', {
          type: 'button',
          class: 'tab' + (abaAtual === k ? ' active' : ''),
          onclick: () => {
            abaAtual = k;
            S.$$('.tab', tabsEl).forEach(t => t.classList.remove('active'));
            b.classList.add('active');
            desenharLista();
          }
        }, v);
        return b;
      })
    );

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Comunicação'),
          h('h1', {}, 'Avisos do grupo'),
          h('p', { class: 'sub' }, 'Comunicados organizados por seção com compartilhamento rápido no WhatsApp.')
        ),
        S.isChefe() ? h('div', { class: 'page-actions' },
          h('button', { type: 'button', onclick: abrirFormAviso }, '+ Novo aviso')
        ) : null
      ),
      tabsEl,
      h('div', { id: 'lista-avisos' })
    );

    await carregar();
  });
})();
