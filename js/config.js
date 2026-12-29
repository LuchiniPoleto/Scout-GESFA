/* =====================================================================
   CONFIGURAÇÃO DO SUPABASE — ÚNICO lugar onde ficam as chaves públicas.
   1. No painel do Supabase: Project Settings -> API
   2. Copie a "Project URL" e a chave "anon" / "publishable".
   3. NUNCA coloque a chave "service_role" / "secret" neste arquivo!
   ===================================================================== */
const SUPABASE_URL = 'https://lxkhgaetoswcckfzwcgi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_KBv-S00LQUQv_x0mgvHu5w_M8BZvjh_';

window.SCOUT_CONFIGURED =
  /^https:\/\/.+/.test(SUPABASE_URL) &&
  !SUPABASE_URL.includes('COLE_AQUI') &&
  !SUPABASE_ANON_KEY.includes('COLE_AQUI') &&
  SUPABASE_ANON_KEY.length > 20;

window.sb = window.SCOUT_CONFIGURED && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
