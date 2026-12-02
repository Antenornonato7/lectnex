/* Lectnex PRO · configuração pública do Supabase.
   Estes dois valores são PÚBLICOS por natureza (a chave "anon/publishable" foi feita para o navegador):
   a proteção dos dados é feita no banco, pelas regras de Row Level Security de supabase/migrations/.
   NUNCA coloque aqui a chave service_role / secret. Vazio = a página mostra "configuração pendente". */
window.LX_PRO_CONFIG = {
    supabaseUrl: 'https://eydeezhmozolbjlwbrvv.supabase.co',
    supabaseKey: 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56',
    // ID público do cliente OAuth do Google (só leitura do Gmail, para buscar notas de corretagem). Vazio = botão mostra como ligar.
    googleClientId: ''
};
