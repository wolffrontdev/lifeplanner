# LifePlanner

Organizador pessoal responsivo para tarefas, calendário, finanças, hábitos e metas.

## Estrutura

- `index.html`: página principal do Dashboard.
- `src/dashboard.js`: lógica e renderização do Dashboard.
- `src/styles.css`: tema base e componentes visuais.
- `src/dashboard.css`: estilos específicos do Dashboard.
- `src/sidebar.css`: estilos da navegação lateral.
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
