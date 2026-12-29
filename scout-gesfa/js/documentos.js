/* Biblioteca de documentos — links do Google Drive (custo zero!) ou PDF no Storage privado */
(function () {
  const S = window.Scout;
  const { h, ok, run, toast, dt, CAT_DOC, sanitizeUrl, signedUrl, abrirModal, fecharModal } = S;

  let docs = [];
  let filtroCat = '';

  async function carregar() {
    docs = await ok(sb.from('documentos').select('*').order('criado_em', { ascending: false }));
    renderizar();
  }

  function abrirForm() {
    const form = h('form', {},
      h('p', { class: 'muted', style: 'font-size:.84rem;' },
        '💡 Dica custo zero: para arquivos pesados, suba no Google Drive institucional do grupo e cole o link abaixo. Para PDFs pequenos (até 5 MB), você pode enviar direto.'),
      h('label', { class: 'field' }, h('span', {}, 'Título *'), h('input', { name: 'titulo', required: true })),
      h('div', { class: 'form-row' },
        h('label', { class: 'field' }, h('span', {}, 'Categoria'), h('select', { name: 'categoria' }, Object.entries(CAT_DOC).map(([k, v]) => h('option', { value: k }, v)))),
        h('label', { class: 'field' },
          h('span', {}, 'Quem pode ver'),
          h('select', { name: 'visibilidade' },
            h('option', { value: 'todos' }, 'Todos os membros ativos'),
            h('option', { value: 'chefes' }, 'Apenas chefia e diretoria'),
            h('option', { value: 'diretoria' }, 'Apenas diretoria e admin'),
            h('option', { value: 'admin' }, 'Somente administrador')
          )
        )
      ),
      h('label', { class: 'field' }, h('span', {}, 'Descrição'), h('textarea', { name: 'descricao', rows: 2 })),
      h('label', { class: 'field' }, h('span', {}, 'Link externo (Google Drive, site UEB, etc.)'), h('input', { type: 'url', name: 'url_externa', placeholder: 'https://drive.google.com/...' })),
      h('label', { class: 'field' }, h('span', {}, 'Ou enviar PDF/imagem (máx. 5 MB)'), h('input', { type: 'file', name: 'arquivo', accept: '.pdf,image/*' })),
      h('div', { class: 'row mt-2' },
        h('button', { type: 'submit' }, 'Salvar documento'),
        h('button', { type: 'button', class: 'btn-outline', onclick: fecharModal }, 'Cancelar')
      )
    );

    form.onsubmit = run(async e => {
      e.preventDefault();
      const f = form.elements;
      const urlExt = f.url_externa.value.trim();
      const file = f.arquivo.files?.[0];
      if (!urlExt && !file) {
        toast('Informe um link externo ou escolha um arquivo.', 'erro');
        return;
      }
      if (file && file.size > 5 * 1024 * 1024) {
        toast('Arquivo maior que 5 MB. Use um link do Google Drive para economizar espaço!', 'erro');
        return;
      }
      let storage_path = null;
      if (file) {
        const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
        storage_path = `docs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await sb.storage.from('anexos-gesfa').upload(storage_path, file);
        if (error) throw error;
      }
      await ok(sb.from('documentos').insert({
        titulo: f.titulo.value.trim(),
        categoria: f.categoria.value,
        visibilidade: f.visibilidade.value,
        descricao: f.descricao.value.trim() || null,
        url_externa: urlExt || null,
        storage_path
      }));
      fecharModal();
      toast('Documento adicionado!', 'ok');
      await carregar();
    });

    abrirModal('Novo documento', form);
  }

  function renderizar() {
    const main = S.$('#app');
    const lista = docs.filter(d => !filtroCat || d.categoria === filtroCat);
    const podeGerir = S.isChefe();

    main.replaceChildren(
      h('div', { class: 'page-header' },
        h('div', {},
          h('p', { class: 'eyebrow' }, 'Biblioteca'),
          h('h1', {}, 'Documentos e autorizações'),
          h('p', { class: 'sub' }, 'Fichas, autorizações de acampamento, atas e manuais institucionais.')
        ),
        podeGerir ? h('div', { class: 'page-actions' },
          h('button', { type: 'button', onclick: abrirForm }, '+ Adicionar documento')
        ) : null
      ),
      h('div', { class: 'tabs' },
        [['', 'Todos'], ...Object.entries(CAT_DOC)].map(([k, v]) =>
          h('button', {
            type: 'button',
            class: 'tab' + (filtroCat === k ? ' active' : ''),
            onclick: () => { filtroCat = k; renderizar(); }
          }, v)
        )
      ),
      lista.length
        ? lista.map(d => h('div', { class: 'list-item' },
            h('div', { style: 'min-width:0;' },
              h('strong', {}, d.titulo),
              d.descricao ? h('div', { class: 'muted', style: 'font-size:.84rem;' }, d.descricao) : null,
              h('div', { class: 'list-meta' },
                h('span', { class: 'badge badge-ramo badge-nodot' }, CAT_DOC[d.categoria] || d.categoria),
                h('span', {}, 'Visível: ' + d.visibilidade),
                h('span', {}, dt(d.criado_em))
              )
            ),
            h('div', { class: 'row' },
              h('button', {
                type: 'button',
                class: 'btn btn-sm',
                onclick: run(async () => {
                  const ext = sanitizeUrl(d.url_externa);
                  if (d.storage_path) {
                    const u = await signedUrl(d.storage_path, 600);
                    if (u) window.open(u, '_blank', 'noopener');
                    else toast('Não foi possível abrir o arquivo.', 'erro');
                  } else if (ext) {
                    window.open(ext, '_blank', 'noopener noreferrer');
                  }
                })
              }, 'Abrir'),
              podeGerir ? h('button', {
                type: 'button',
                class: 'btn btn-danger btn-sm',
                onclick: run(async () => {
                  if (!confirm('Excluir este documento?')) return;
                  if (d.storage_path) await sb.storage.from('anexos-gesfa').remove([d.storage_path]);
                  await ok(sb.from('documentos').delete().eq('id', d.id));
                  toast('Documento excluído', 'ok');
                  await carregar();
                })
              }, 'Excluir') : null
            )
          ))
        : h('div', { class: 'card empty-state' }, h('span', { class: 'ico' }, '📁'), 'Nenhum documento encontrado.')
    );
  }

  S.register(carregar);
})();
