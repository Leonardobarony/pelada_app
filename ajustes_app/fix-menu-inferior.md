# PRD — Correção: menu inferior "flutuando" no meio da tela (iPhone)

**Projeto:** Sorteio da Pelada (PWA, GitHub Pages)
**Tipo:** bug de layout (mobile)
**Prioridade:** alta, porque atrapalha o uso durante o sorteio
**Data:** 02/12/2026

---

## 1. Problema

No iPhone, ao rolar a tela (ex.: aba **Lista** com muitos jogadores), a barra de navegação inferior (**Elenco · Lista · Presença · Resultado · Ajuda**) **não fica presa no rodapé**:

- ela sobe junto com o conteúdo e para no **meio da tela**, ficando por cima dos cards dos jogadores (ex.: por cima do card do André e do selo de estrelas);
- abaixo da barra sobra uma área vazia grande, e o conteúdo continua aparecendo por baixo dela;
- o resultado é a tela "distorcida", com a barra sobrepondo o conteúdo.

**Evidência:** print do iPhone (5G, 07:16) na aba Lista. O menu aparece no meio da tela, entre o card do André e o do Ismar.

## 2. Comportamento esperado

- A barra inferior fica **sempre fixa no rodapé da tela**, colada na borda de baixo, com ou sem rolagem.
- **Só o conteúdo rola**; a barra nunca se move.
- O último item da lista **nunca fica escondido** atrás da barra, porque o conteúdo tem espaço extra embaixo.
- A barra respeita a **área segura do iPhone** (a faixa da barrinha de gestos), sem ficar colada nem cortada.
- Funciona igual em:
  - iPhone pelo Safari;
  - iPhone com o app instalado na tela inicial (modo standalone);
  - Android pelo Chrome e instalado.

## 3. Causas prováveis (investigar nesta ordem)

1. **Ancestral com `transform`, `filter`, `backdrop-filter`, `perspective`, `will-change` ou `contain`.** No iOS, qualquer um deles em um elemento pai faz o `position: fixed` do menu passar a se comportar como `absolute` em relação a esse pai. É a causa mais comum desse sintoma.
2. **Menu dentro do container que rola.** Se o `<nav>` está dentro de um `div` com `overflow: auto/scroll` ou dentro da seção da aba, ele rola junto com o conteúdo.
3. **Uso de `height: 100vh`** em `html`, `body` ou no container principal. No iOS, o `100vh` não acompanha a barra de endereço do Safari, que aparece e some, e isso desloca elementos fixos.
4. **`position: sticky`** no lugar de `fixed`, ou `bottom` calculado em JS a partir de `window.innerHeight`.
5. **Altura da barra** inflada: `padding-bottom` ou `height` com `env(safe-area-inset-bottom)` somado em dobro, o que gera a área vazia vista no print.

## 4. Solução proposta

### 4.1 Estrutura HTML

O `<nav>` deve ser **filho direto do `<body>`**, fora de qualquer container de conteúdo ou de aba:

```html
<body>
  <main id="app"> ... conteúdo das abas ... </main>
  <nav class="tabbar"> ... 5 botões ... </nav>
</body>
```

### 4.2 Meta viewport

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

### 4.3 CSS

```css
html, body {
  margin: 0;
  min-height: 100%;
  /* nada de height:100vh / overflow:hidden aqui */
}

/* deixa o documento (body) rolar, e não um container interno */
#app {
  min-height: 100dvh;
  padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 16px);
}

:root { --tabbar-h: 64px; }

.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  height: calc(var(--tabbar-h) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);   /* aplicar o safe-area UMA vez só */
  box-sizing: border-box;
  display: flex;
  justify-content: space-around;
  align-items: center;
  background: #0f1a14;                           /* fundo sólido e opaco */
  border-top: 1px solid rgba(255,255,255,0.08);
}
```

### 4.4 Regras para não quebrar de novo

- **Remover** `transform`, `filter`, `backdrop-filter` e `will-change` de qualquer ancestral do `.tabbar` (`body`, `#app`, wrappers de aba). Se o efeito de vidro (`backdrop-filter`) for desejado, ele pode ficar **no próprio `.tabbar`**, mas nunca num pai dele.
- **Não** usar `100vh`. Usar `100dvh`, ou `min-height: 100%`, quando precisar de altura total.
- **Não** colocar `overflow: auto/scroll` em wrapper de página. Quem rola é o documento.
- **Não** posicionar o menu via JavaScript.
- A troca de aba só mostra e esconde as seções dentro de `#app`. O `<nav>` nunca é recriado nem movido.

## 5. Critérios de aceite

- [ ] Em todas as abas, rolando até o fim e voltando ao topo, a barra **permanece colada no rodapé**.
- [ ] Nenhum card fica por cima da barra nem escondido atrás dela; o último jogador da lista aparece inteiro acima da barra.
- [ ] Não sobra faixa vazia abaixo da barra; a altura fica igual em todas as abas.
- [ ] No iPhone, a barra fica acima da barrinha de gestos, sem ser cortada.
- [ ] Rolar rápido (com "efeito elástico" no topo e no fim) não desloca a barra.
- [ ] Teclado aberto (ao digitar um nome) não deixa a barra no meio da tela. Esconder a barra enquanto o teclado está aberto é aceitável.
- [ ] Testado em: **iPhone Safari**, **iPhone app instalado**, **Android Chrome**, **Android app instalado**.

## 6. Passos para reproduzir e testar

1. Abrir o app no iPhone, na aba **Lista**.
2. Colar a lista de exemplo do PRD (seção 4.2.1, com 15 nomes) e tocar em **Ler lista**.
3. Rolar até o fim da lista e voltar para o topo, devagar e depois rápido.
4. Repetir nas abas **Elenco**, **Presença** e **Resultado**.
5. Repetir com o app aberto pelo ícone da tela inicial.
6. Depois de publicar, **incrementar a versão do cache no `sw.js`** (ex.: `pelada-v2`) para o celular baixar o CSS novo. Se ainda aparecer a versão antiga, fechar e abrir o app de novo.

---

## 7. Prompt pronto para colar no Claude Code

```
Corrija um bug de layout no app "Sorteio da Pelada" (PWA em HTML/CSS/JS puro).

PROBLEMA: no iPhone, ao rolar a tela, a barra de navegação inferior
(Elenco/Lista/Presença/Resultado/Ajuda) não fica fixa no rodapé — ela sobe
e fica no meio da tela, sobrepondo os cards, com uma área vazia embaixo.

OBJETIVO: a barra deve ficar SEMPRE fixa no rodapé, só o conteúdo rola,
respeitando a safe area do iPhone, no Safari e no app instalado (standalone).

FAÇA:
1. Investigue a causa nesta ordem e me diga qual era:
   a) ancestral do <nav> com transform / filter / backdrop-filter /
      will-change / perspective / contain (quebra position:fixed no iOS);
   b) <nav> dentro de container com overflow auto/scroll ou dentro da aba;
   c) uso de 100vh em html/body/container;
   d) position:sticky ou posição calculada via JS;
   e) env(safe-area-inset-bottom) aplicado em dobro (gera a faixa vazia).
2. Mova o <nav class="tabbar"> para ser filho direto do <body>, fora do
   container de conteúdo. A troca de aba não pode recriar/mover o nav.
3. Garanta viewport-fit=cover na meta viewport.
4. CSS do nav: position:fixed; left:0; right:0; bottom:0; z-index alto;
   fundo opaco; height = altura base + env(safe-area-inset-bottom);
   padding-bottom: env(safe-area-inset-bottom) aplicado UMA vez.
5. Deixe o documento rolar (não um wrapper com overflow). Troque 100vh por
   100dvh. Adicione padding-bottom no conteúdo = altura da barra + safe area
   + 16px, para o último item não ficar escondido.
6. Remova transform/filter/backdrop-filter/will-change dos ancestrais do nav
   (pode manter backdrop-filter no próprio nav, se quiser).
7. Incremente a versão do cache no sw.js para forçar a atualização.

NÃO altere a lógica do sorteio, o parser da lista nem o Firebase — apenas
HTML/CSS da estrutura e da barra.

Ao final, liste o que mudou e um checklist de teste para iPhone Safari,
iPhone instalado, Android Chrome e Android instalado.
```

---

## Resumo

- **Bug:** no iPhone, a barra inferior rola junto com o conteúdo e fica no meio da tela, sobrepondo os cards.
- **Causa mais provável:** um elemento pai com `transform`, `filter` ou `backdrop-filter`, ou o menu dentro de um container com rolagem própria, além de `100vh` e safe area aplicada em dobro.
- **Correção:**
  - `<nav>` como filho direto do `<body>`;
  - `position: fixed` com `bottom: 0` e `env(safe-area-inset-bottom)` aplicado uma vez;
  - `viewport-fit=cover`;
  - `100dvh` no lugar de `100vh`;
  - espaço extra embaixo do conteúdo.
- **Depois de publicar:** incrementar a versão do cache no `sw.js`.
- **Prompt pronto** para colar no Claude Code na seção 7.
