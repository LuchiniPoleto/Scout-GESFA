/* =====================================================================
   SCOUT GESFA v2.0 — Autenticação (index.html)
   • Login com e-mail e senha
   • Cadastro com confirmação de senha (nasce sempre 'pendente' no banco)
   • Recuperação e redefinição de senha via Supabase Auth
   • Suporte a PWA (registro do Service Worker)
   ===================================================================== */
(function () {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const savedTheme = localStorage.getItem('scout_tema');
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;

  const forms = {
    entrar: document.querySelector('#form-entrar'),
    cadastro: document.querySelector('#form-cadastro'),
    nova: document.querySelector('#form-nova-senha')
  };

  function mostrar(nome) {
    Object.values(forms).forEach(f => { f.hidden = true; });
    forms[nome].hidden = false;
  }

  function msg(form, texto, erro = false) {
    const el = form.querySelector('.msg');
    if (el) {
      el.textContent = texto;
      el.classList.toggle('erro', !!erro);
    }
  }

  document.querySelectorAll('[data-mostrar]').forEach(btn => {
    btn.addEventListener('click', () => mostrar(btn.dataset.mostrar));
  });

  if (!window.SCOUT_CONFIGURED || !window.sb) {
    const warn = document.querySelector('#setup-warning');
    if (warn) warn.hidden = false;
    document.querySelectorAll('button[type="submit"], #btn-esqueci').forEach(b => { b.disabled = true; });
    return;
  }

  forms.entrar.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget;
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    msg(f, 'Entrando…');
    try {
      const { error } = await sb.auth.signInWithPassword({
        email: f.elements.email.value.trim(),
        password: f.elements.senha.value
      });
      if (error) {
        msg(f, 'E-mail ou senha inválidos (ou confirme seu e-mail antes de entrar).', true);
        return;
      }
      location.replace('pages/painel.html');
    } finally {
      btn.disabled = false;
    }
  });

  forms.cadastro.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget;
    const senha = f.elements.senha.value;
    if (senha !== f.elements.confirmacao.value) {
      msg(f, 'As senhas não coincidem.', true);
      return;
    }
    const btn = f.querySelector('button[type="submit"]');
    btn.disabled = true;
    msg(f, 'Criando solicitação…');
    try {
      const { data, error } = await sb.auth.signUp({
        email: f.elements.email.value.trim(),
        password: senha,
        options: {
          data: { nome: f.elements.nome.value.trim() },
          emailRedirectTo: location.origin + location.pathname
        }
      });
      if (error) {
        msg(f, error.message, true);
        return;
      }
      msg(f, data.session
        ? 'Conta criada! Aguarde a aprovação do administrador para acessar.'
        : 'Solicitação enviada! Confirme seu e-mail e aguarde a aprovação do administrador.');
      f.reset();
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelector('#btn-esqueci').addEventListener('click', async () => {
    const email = forms.entrar.elements.email.value.trim();
    if (!email) {
      msg(forms.entrar, 'Digite seu e-mail acima antes de clicar em "Esqueci minha senha".', true);
      return;
    }
    msg(forms.entrar, 'Enviando instruções…');
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: location.origin + location.pathname
    });
    msg(forms.entrar,
      error ? error.message : 'Se o e-mail estiver cadastrado, enviamos um link de recuperação.',
      !!error
    );
  });

  forms.nova.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget;
    if (f.elements.senha.value !== f.elements.confirmacao.value) {
      msg(f, 'As senhas não coincidem.', true);
      return;
    }
    const { error } = await sb.auth.updateUser({ password: f.elements.senha.value });
    if (error) {
      msg(f, error.message, true);
      return;
    }
    msg(f, 'Senha atualizada! Redirecionando…');
    setTimeout(() => location.replace('pages/painel.html'), 1000);
  });

  (async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (location.hash.includes('type=recovery')) {
      mostrar('nova');
    } else if (session) {
      location.replace('pages/painel.html');
    }
  })();
})();
