/* =====================================================================
   SCOUT GESFA v2.0 — Núcleo Compartilhado (core.js)
   Responsável por:
   • Sessão, perfil e bloqueio de contas pendentes/inativas
   • Menu lateral (desktop), topo + menu inferior (mobile) injetados uma vez
   • Tema claro/escuro e instalação como App (PWA)
   • Helpers seguros (DOM anti-XSS, CSV, PDF via print, compressão de fotos)
   ===================================================================== */
(function () {
  const BASE = location.pathname.includes('/pages/') ? '../' : './';
  const PAGE = (location.pathname.split('/').pop() || 'painel.html').replace(/\.html$/i, '');

  const RAMOS = {
    lobinho: 'Lobinho',
    escoteiro: 'Escoteiro',
    senior: 'Sênior',
    pioneiro: 'Pioneiro'
  };
  const PAPEL = {
    pendente: 'Aguardando aprovação',
    chefe: 'Chefe',
    diretoria: 'Diretoria',
    responsavel: 'Responsável',
    jovem: 'Jovem'
  };
  const SIT_MEMBRO = {
    ativo: 'Ativo',
    inativo: 'Inativo',
    reativado: 'Reativado'
  };
  const CATEGORIAS_AVISO = {
    geral: 'Geral',
    lobinho: 'Lobinhos',
    escoteiro: 'Escoteiros',
    senior: 'Sêniores',
    pioneiro: 'Pioneiros',
    chefes: 'Chefes'
  };
  const TIPO_PAG = {
    mensal: 'Mensalidade',
    anual_ueb: 'Registro Anual UEB',
    evento: 'Evento / Acampamento',
    outro: 'Outro'
  };
  const TIPO_EVT = {
    reuniao: 'Reunião',
    acampamento: 'Acampamento',
    evento: 'Evento',
    especial: 'Data especial'
  };
  const SIT_PRES = {
    presente: 'Presente',
    falta: 'Falta',
    justificada: 'Justificada'
  };
  const CAT_DOC = {
    autorizacao: 'Autorização',
    institucional: 'Institucional',
    ficha: 'Ficha',
    ata: 'Ata',
    manual: 'Manual',
    outro: 'Outro'
  };

  // Menu único do sistema (editar só aqui muda TODAS as páginas!)
  const MENU = [
    { group: 'Principal', items: [
      { id: 'painel',     label: 'Início',     ico: '🏠', href: 'pages/painel.html',     roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] },
      { id: 'avisos',     label: 'Avisos',     ico: '📢', href: 'pages/avisos.html',     roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] },
      { id: 'calendario', label: 'Calendário', ico: '📅', href: 'pages/calendario.html', roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] },
      { id: 'chefes',     label: 'Chefias',    ico: '📞', href: 'pages/chefes.html',     roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] },
      { id: 'documentos', label: 'Documentos', ico: '📁', href: 'pages/documentos.html', roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] }
    ]},
    { group: 'Seção e Família', items: [
      { id: 'jovens',   label: 'Jovens',   ico: '⚜️', href: 'pages/jovens.html',   roles: ['chefe','diretoria','admin'] },
      { id: 'presenca', label: 'Presença', ico: '✅', href: 'pages/presenca.html', roles: ['chefe','diretoria','admin'] },
      { id: 'filhos',   label: 'Meus filhos', ico: '👨‍👩‍👧', href: 'pages/filhos.html', roles: ['responsavel'] },
      { id: 'perfil',   label: 'Meu perfil',  ico: '🪪', href: 'pages/perfil.html', roles: ['chefe','diretoria','responsavel','jovem','financeiro','admin'] }
    ]},
    { group: 'Gestão', items: [
      { id: 'financeiro', label: 'Financeiro', ico: '💰', href: 'pages/financeiro.html', roles: ['financeiro','diretoria','admin'] },
      { id: 'usuarios',   label: 'Usuários',   ico: '🛡️', href: 'pages/usuarios.html',   roles: ['admin'] }
    ]}
  ];

  const state = { user: null, perfil: null, tokens: [], deferredInstall: null };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const hoje = () => new Date().toLocaleDateString('sv-SE');
  const brl = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(n) || 0);
  const dt = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  const dtHora = d => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  const statusPag = p => p.pago_em ? 'pago' : (p.vencimento < hoje() ? 'atrasado' : 'aberto');
  const PAG_ROT = { pago: 'Pago', aberto: 'Em aberto', atrasado: 'Em atraso' };

  function iniciais(nome) {
    const parts = String(nome || '?').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
  }

  // Construtor DOM seguro contra XSS (nunca usa innerHTML com dados do usuário)
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'selected') el.selected = !!v;
      else if (k === 'dataset' && typeof v === 'object') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  function setOpcoes(select, lista, valor) {
    select.replaceChildren(...lista.map(([v, t]) =>
      h('option', { value: v, selected: String(v) === String(valor ?? '') }, t)
    ));
  }

  function statusBadge(sit, label) {
    const cls = sit || 'ativo';
    return h('span', { class: 'badge badge-' + cls }, label || SIT_MEMBRO[cls] || PAG_ROT[cls] || SIT_PRES[cls] || cls);
  }

  let toastWrap = null;
  function toast(msg, tipo = '') {
    if (!toastWrap) {
      toastWrap = h('div', { class: 'toast-wrap', 'aria-live': 'polite' });
      document.body.append(toastWrap);
    }
    const t = h('div', { class: 'toast ' + tipo }, msg);
    toastWrap.append(t);
    setTimeout(() => t.remove(), 3800);
  }

  async function ok(promise) {
    const { data, error } = await promise;
    if (error) {
      error.avisado = true;
      toast(error.message || 'Erro ao acessar o banco.', 'erro');
      throw error;
    }
    return data;
  }

  const run = fn => async (...a) => {
    try { await fn(...a); }
    catch (e) {
      console.error(e);
      if (!e || !e.avisado) toast('Algo deu errado. Tente novamente.', 'erro');
    }
  };

  function baixarCsv(arquivo, linhas) {
    const csv = '\ufeff' + linhas.map(l =>
      l.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')
    ).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = h('a', { href: url, download: arquivo });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function imprimirPdf(titulo) {
    const old = document.title;
    if (titulo) document.title = titulo;
    window.print();
    setTimeout(() => { document.title = old; }, 500);
  }

  function abrirModal(titulo, conteudo) {
    fecharModal();
    const bg = h('div', {
      class: 'modal-backdrop',
      id: 'scout-modal',
      onclick: e => { if (e.target === bg) fecharModal(); }
    },
      h('div', { class: 'modal-box', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'modal-header' },
          h('h3', { class: 'mb-0' }, titulo),
          h('button', { type: 'button', class: 'btn-outline btn-sm', onclick: fecharModal }, 'Fechar')
        ),
        conteudo
      )
    );
    document.body.append(bg);
  }
  function fecharModal() {
    const m = $('#scout-modal');
    if (m) m.remove();
  }

  function extrairYoutubeId(url) {
    if (!url) return null;
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function sanitizeUrl(url) {
    if (!url) return null;
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
    } catch (_) {}
    return null;
  }

  // Comprime imagem no navegador antes do upload (economiza o 1 GB grátis do Supabase!)
  async function comprimirImagem(file, maxW = 1200, quality = 0.78) {
    if (!file || !file.type.startsWith('image/')) return file;
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const scale = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * scale);
        const ht = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = ht;
        canvas.getContext('2d').drawImage(img, 0, 0, w, ht);
        canvas.toBlob(blob => {
          if (!blob) return reject(new Error('Falha ao comprimir imagem.'));
          resolve(new File([blob], (file.name.replace(/\.[^.]+$/, '') || 'foto') + '.webp', { type: 'image/webp' }));
        }, 'image/webp', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('Imagem inválida.')); };
      img.src = objUrl;
    });
  }

  async function signedUrl(path, segundos = 3600) {
    if (!path) return null;
    const { data, error } = await window.sb.storage.from('anexos-gesfa').createSignedUrl(path, segundos);
    return error ? null : data.signedUrl;
  }

  function hasRole(list) {
    if (!list || !list.length) return true;
    return list.some(r => state.tokens.includes(r));
  }

  function isAdmin() { return state.tokens.includes('admin'); }
  function isDiretoria() { return state.tokens.includes('diretoria') || isAdmin(); }
  function isChefe() { return state.tokens.includes('chefe') || isDiretoria(); }
  function isFinanceiro() { return state.tokens.includes('financeiro') || isAdmin(); }
  function isResponsavel() { return state.tokens.includes('responsavel'); }

  function aplicarTema(tema) {
    const t = tema || localStorage.getItem('scout_tema') || 'light';
    document.documentElement.dataset.theme = t;
    localStorage.setItem('scout_tema', t);
  }
  function alternarTema() {
    const atual = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    aplicarTema(atual === 'dark' ? 'light' : 'dark');
    const btn = $('#btn-tema');
    if (btn) btn.textContent = atual === 'dark' ? '🌙 Modo escuro' : '☀️ Modo claro';
  }

  function registrarSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      state.deferredInstall = e;
      const b = $('#btn-instalar');
      if (b) b.hidden = false;
    });
  }

  async function instalarPwa() {
    if (!state.deferredInstall) {
      toast('No iPhone: toque em Compartilhar → Adicionar à Tela de Início.', 'ok');
      return;
    }
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice.catch(() => {});
    state.deferredInstall = null;
    const b = $('#btn-instalar');
    if (b) b.hidden = true;
  }

  async function meusJovemIds() {
    const [v, j] = await Promise.all([
      ok(sb.from('vinculos').select('jovem_id').eq('responsavel_id', state.user.id)),
      ok(sb.from('jovens').select('id').eq('user_id', state.user.id))
    ]);
    return [...new Set([...v.map(x => x.jovem_id), ...j.map(x => x.id)])];
  }

  function montarLayout(mainEl) {
    const p = state.perfil;
    const papelLabel = p.is_admin ? 'Administrador' : (PAPEL[p.papel] || p.papel) + (p.is_financeiro ? ' · Fin.' : '');

    const sidebar = h('aside', { class: 'sidebar', id: 'sidebar' },
      h('div', { class: 'tricolor-bar' }),
      h('a', { class: 'sb-brand', href: BASE + 'pages/painel.html' },
        h('img', { src: BASE + 'assets/logo-gesfa.png', alt: 'GESFA' }),
        h('div', {},
          h('strong', {}, 'Scout GESFA'),
          h('span', {}, 'São Francisco de Assis')
        )
      ),
      h('div', { class: 'sb-user' },
        h('div', { class: 'sb-avatar' }, iniciais(p.nome || p.email)),
        h('div', { class: 'sb-user-info' },
          h('strong', {}, p.nome || p.email),
          h('div', { class: 'sb-user-meta' },
            h('span', {}, papelLabel),
            statusBadge(p.situacao)
          )
        )
      ),
      h('nav', { class: 'sb-nav', 'aria-label': 'Menu principal' },
        MENU.map(g => {
          const vis = g.items.filter(i => hasRole(i.roles));
          if (!vis.length) return null;
          return h('div', {},
            h('div', { class: 'sb-group-title' }, g.group),
            vis.map(i => h('a', {
              class: 'sb-link' + (PAGE === i.id ? ' active' : ''),
              href: BASE + i.href
            }, h('span', { class: 'ico' }, i.ico), h('span', {}, i.label)))
          );
        })
      ),
      h('div', { class: 'sb-footer' },
        h('button', {
          type: 'button',
          class: 'sb-action install',
          id: 'btn-instalar',
          hidden: !state.deferredInstall,
          onclick: instalarPwa
        }, '📲 Instalar App'),
        h('button', {
          type: 'button',
          class: 'sb-action',
          id: 'btn-tema',
          onclick: alternarTema
        }, document.documentElement.dataset.theme === 'dark' ? '☀️ Modo claro' : '🌙 Modo escuro'),
        h('button', {
          type: 'button',
          class: 'sb-action',
          onclick: async () => { await sb.auth.signOut(); location.replace(BASE + 'index.html'); }
        }, '↩ Sair da conta')
      )
    );

    const backdrop = h('div', { class: 'sb-backdrop', id: 'sb-backdrop' });
    const fecharMenu = () => { sidebar.classList.remove('open'); backdrop.classList.remove('open'); };
    backdrop.onclick = fecharMenu;

    const topbar = h('header', { class: 'topbar' },
      h('button', {
        type: 'button',
        class: 'topbar-btn',
        'aria-label': 'Abrir menu',
        onclick: () => { sidebar.classList.add('open'); backdrop.classList.add('open'); }
      }, '☰'),
      h('div', { class: 'topbar-brand' },
        h('img', { src: BASE + 'assets/logo-gesfa.png', alt: '' }),
        h('span', {}, 'Scout GESFA')
      ),
      h('a', {
        class: 'topbar-btn',
        href: BASE + 'pages/perfil.html',
        'aria-label': 'Meu perfil',
        style: 'text-decoration:none;'
      }, '🪪')
    );

    // Barra inferior mobile com os 5 atalhos mais usados para o perfil
    const bItems = [
      { id: 'painel', label: 'Início', ico: '🏠', href: 'pages/painel.html' },
      { id: 'avisos', label: 'Avisos', ico: '📢', href: 'pages/avisos.html' },
      isChefe()
        ? { id: 'presenca', label: 'Chamada', ico: '✅', href: 'pages/presenca.html' }
        : (isResponsavel()
            ? { id: 'filhos', label: 'Filhos', ico: '👨‍👩‍👧', href: 'pages/filhos.html' }
            : { id: 'calendario', label: 'Agenda', ico: '📅', href: 'pages/calendario.html' }),
      isFinanceiro()
        ? { id: 'financeiro', label: 'Caixa', ico: '💰', href: 'pages/financeiro.html' }
        : { id: 'calendario', label: 'Agenda', ico: '📅', href: 'pages/calendario.html' },
      { id: 'perfil', label: 'Perfil', ico: '🪪', href: 'pages/perfil.html' }
    ];
    // Remove duplicados caso haja sobreposição (ex.: calendário)
    const seen = new Set();
    const bottomNav = h('nav', { class: 'bottom-nav', 'aria-label': 'Navegação rápida' },
      bItems.filter(x => !seen.has(x.id) && seen.add(x.id)).map(i =>
        h('a', { class: PAGE === i.id ? 'active' : '', href: BASE + i.href },
          h('span', { class: 'ico' }, i.ico),
          h('span', {}, i.label)
        )
      )
    );

    const printHeader = h('div', { class: 'print-only print-header' },
      h('img', { src: BASE + 'assets/logo-gesfa.png', alt: 'GESFA' }),
      h('div', {},
        h('strong', { style: 'font-size:13pt;color:#174D35;' }, 'Grupo Escoteiro São Francisco de Assis — Scout GESFA'),
        h('div', { style: 'font-size:9pt;color:#555;' }, 'Relatório gerado em ' + new Date().toLocaleString('pt-BR'))
      )
    );

    const appMain = h('div', { class: 'app-main' }, topbar, printHeader, mainEl, bottomNav);
    const shell = h('div', { class: 'app-shell' }, sidebar, backdrop, appMain);
    document.body.prepend(shell);
  }

  function renderTelaBloqueio(titulo, texto) {
    const main = h('main', { class: 'login-shell' },
      h('section', { class: 'login-card' },
        h('div', { class: 'login-brand' },
          h('img', { src: BASE + 'assets/logo-gesfa.png', alt: 'GESFA' }),
          h('div', {}, h('h1', {}, 'Scout GESFA'), h('small', {}, 'Grupo Escoteiro São Francisco de Assis'))
        ),
        h('h2', {}, titulo),
        h('p', { class: 'muted' }, texto),
        h('div', { class: 'row mt-2' },
          h('button', { type: 'button', onclick: async () => { await sb.auth.signOut(); location.replace(BASE + 'index.html'); } }, 'Sair da conta'),
          h('a', { class: 'btn btn-outline', href: BASE + 'pages/painel.html' }, 'Voltar ao início')
        )
      )
    );
    document.body.replaceChildren(main);
  }

  let initFn = null;
  async function start() {
    aplicarTema();
    registrarSW();

    if (!window.SCOUT_CONFIGURED || !window.sb) {
      renderTelaBloqueio(
        'Configuração inicial pendente',
        'Abra o arquivo js/config.js e preencha SUPABASE_URL e SUPABASE_ANON_KEY com os dados do seu projeto gratuito no Supabase.'
      );
      return;
    }

    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      location.replace(BASE + 'index.html');
      return;
    }
    state.user = session.user;

    const { data: perfil, error } = await sb.from('profiles').select('*').eq('id', session.user.id).single();
    if (error || !perfil) {
      renderTelaBloqueio(
        'Perfil não encontrado',
        'Não foi possível carregar seu perfil. Confira se o script supabase/001_schema_completo.sql foi executado no Supabase.'
      );
      return;
    }
    state.perfil = perfil;

    // Bloqueia contas pendentes
    if (perfil.papel === 'pendente' && !perfil.is_admin) {
      renderTelaBloqueio(
        'Cadastro aguardando aprovação ⏳',
        'Sua solicitação foi recebida! Assim que o administrador liberar seu perfil, você poderá acessar a plataforma.'
      );
      return;
    }

    // Bloqueia contas desativadas
    if (perfil.situacao === 'inativo' && !perfil.is_admin) {
      renderTelaBloqueio(
        'Conta temporariamente inativa',
        'Seu acesso foi desativado pela administração do grupo. Procure a chefia ou diretoria caso precise reativar.'
      );
      return;
    }

    // Monta tokens de permissão acumuláveis (uma pessoa pode ser Chefe + Financeiro!)
    const tokens = new Set([perfil.papel]);
    if (perfil.is_financeiro) tokens.add('financeiro');
    if (perfil.is_admin) {
      ['admin', 'diretoria', 'chefe', 'financeiro', 'responsavel', 'jovem'].forEach(t => tokens.add(t));
    }
    state.tokens = [...tokens];

    const mainEl = $('main') || h('main', { class: 'page-content' });
    mainEl.classList.add('page-content');
    montarLayout(mainEl);

    const needed = (document.body.dataset.roles || '').split(/\s+/).filter(Boolean);
    if (needed.length && !hasRole(needed)) {
      mainEl.replaceChildren(
        h('section', { class: 'card card-warn mt-2' },
          h('h2', {}, 'Acesso restrito 🔒'),
          h('p', { class: 'muted' }, 'Seu perfil não possui permissão para visualizar esta página.'),
          h('a', { class: 'btn mt-1', href: BASE + 'pages/painel.html' }, 'Voltar ao painel')
        )
      );
      return;
    }

    if (initFn) await run(initFn)();
  }

  document.addEventListener('DOMContentLoaded', start);

  window.Scout = {
    BASE, PAGE, state,
    RAMOS, PAPEL, SIT_MEMBRO, CATEGORIAS_AVISO, TIPO_PAG, TIPO_EVT, SIT_PRES, CAT_DOC, PAG_ROT,
    $, $$, h, setOpcoes, statusBadge, toast, ok, run,
    hoje, brl, dt, dtHora, statusPag, iniciais,
    baixarCsv, imprimirPdf, abrirModal, fecharModal,
    extrairYoutubeId, sanitizeUrl, comprimirImagem, signedUrl,
    hasRole, isAdmin, isDiretoria, isChefe, isFinanceiro, isResponsavel,
    meusJovemIds,
    register: fn => { initFn = fn; }
  };
})();
