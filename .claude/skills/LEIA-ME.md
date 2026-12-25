# Skills do repositório

Material de terceiros, lido antes de entrar e com versão fixa. Pasta com ponto no nome: o GitHub Pages não publica.

| Skill | Origem | Versão | Licença |
|---|---|---|---|
| accessibility, best-practices, core-web-vitals, performance, seo, web-quality-audit | github.com/addyosmani/web-quality-skills | 2.0.0 (commit afa8da942115f2961fdbfa80807ea0b232ff6c00) | MIT |
| modern-web-guidance | github.com/GoogleChrome/modern-web-guidance | 1.0.5, texto adaptado | Apache-2.0 (guias CC-BY 4.0) |
| supabase, supabase-postgres-best-practices | github.com/supabase/agent-skills | 0.1.2 e 1.1.1 (commit c9be0e931b7930f7d02126d04774d904c381e7d7) | MIT |

- As seis primeiras são cópia fiel. Só leem e sugerem; o único script é `web-quality-audit/scripts/analyze.sh`, que apenas lê HTML.
- Se uma sugestão bater com uma regra do site (cores, CSP, testes, prévia antes de publicar), vale a regra do site.
- Os testes de acessibilidade do site usam o axe-core já instalado nos workflows: não é preciso instalar o `@axe-core/cli` que a skill cita.
- As duas do Supabase são cópia fiel, só texto (nenhum script). No PRO vale a rotina da casa: migração numerada em `supabase/migrations/`, teste em `tests/pro/rls*.sql` e nada aplicado no banco sem o OK do Antenor, mesmo que a skill sugira rodar SQL direto. Ela também cita abrir issue de feedback no GitHub: não fazer sem ele pedir.
