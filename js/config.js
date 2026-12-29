/* =====================================================================
   CONFIGURAÇÃO DO SUPABASE — ÚNICO lugar onde ficam as chaves públicas.
   1. No painel do Supabase: Project Settings -> API
   2. Copie a "Project URL" e a chave "anon" / "publishable".
   3. NUNCA coloque a chave "service_role" / "secret" neste arquivo!
   ===================================================================== */
const SUPABASE_URL = 'COLE_AQUI_A_URL_DO_PROJETO';
const SUPABASE_ANON_KEY = 'COLE_AQUI_A_CHAVE_ANON';

window.SCOUT_CONFIGURED =
  /^https:\/\/.+/.test(SUPABASE_URL) &&
  !SUPABASE_URL.includes('https://lxkhgaetoswcckfzwcgi.supabase.co') &&
  !SUPABASE_ANON_KEY.includes('sb_publishable_KBv-S00LQUQv_x0mgvHu5w_M8BZvjh_') &&
  SUPABASE_ANON_KEY.length > 20;

window.sb = window.SCOUT_CONFIGURED && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
