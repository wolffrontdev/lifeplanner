# LifePlanner

Organizador pessoal responsivo para tarefas, calendário, finanças, hábitos e metas.

## Estrutura

- `index.html`: estrutura inicial da página.
- `src/app.js`: lógica e renderização da aplicação.
- `src/styles.css`: tema, layout e componentes visuais.
- `package.json`: scripts e dependências de desenvolvimento.

## Executar

```powershell
npm install
npm run dev
```

## Build de produção

```powershell
npm run build
npm run preview
```

Os dados ficam salvos no navegador (`localStorage`). A fonte Geist é carregada do Google Fonts; sem internet, o app usa uma fonte do sistema.
