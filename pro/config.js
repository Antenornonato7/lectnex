/* Lectnex PRO · configuração pública do Supabase.
   Estes dois valores são PÚBLICOS por natureza (a chave "anon/publishable" foi feita para o navegador):
   a proteção dos dados é feita no banco, pelas regras de Row Level Security de supabase/migrations/.
   NUNCA coloque aqui a chave service_role / secret. Vazio = a página mostra "configuração pendente". */
window.LX_PRO_CONFIG = {
    supabaseUrl: '',
    supabaseKey: ''
};
