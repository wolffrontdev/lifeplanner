# LifePlanner

Organizador pessoal responsivo para tarefas, calendário, finanças, hábitos e metas.

## Estrutura

- `index.html`: página principal do Dashboard.
- `src/dashboard.js`: lógica e renderização do Dashboard.
- `src/data.js`: carregamento e sincronização dos dados no Supabase.
- `src/supabase.js`: configuração do cliente Supabase.
- `src/styles.css`: tema base e componentes visuais.
- `src/dashboard.css`: estilos específicos do Dashboard.
- `src/sidebar.css`: estilos da navegação lateral.
- `supabase/migrations/001_lifeplanner.sql`: estrutura das tabelas e políticas RLS.
- `package.json`: scripts e dependências de desenvolvimento.

## Executar

```powershell
npm install
npm run dev
```

## Configurar o Supabase

1. Copie `.env.example` para `.env.local`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Execute `supabase/migrations/001_lifeplanner.sql` no SQL Editor do projeto.
4. Ative Email/Password em Authentication → Providers.
5. Para Google ou GitHub, habilite o provedor correspondente e cadastre a URL do app como redirect URL.

O login bloqueia o e-mail por 15 minutos após cinco tentativas inválidas. Os dados ficam isolados por usuário graças às políticas RLS do Supabase.

## Build de produção

```powershell
npm run build
npm run preview
```

Os dados são sincronizados no Supabase. Os dados locais antigos são migrados no primeiro acesso.
