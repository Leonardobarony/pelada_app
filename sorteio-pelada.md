# PRD — Sorteio da Pelada

**Status:** v1 em teste com o grupo; v1.1 (partidas + página ao vivo) planejada
**Última atualização:** 02/12/2026 (v1.1)
**Formato de entrega:** HTML (HTML + CSS + JavaScript puro) como **PWA**, hospedado no **GitHub Pages**, com o elenco no **Firebase (Firestore)**, instalável na tela inicial do celular e com o sorteio funcionando offline

---

## 1. Objetivo

Sortear os times da pelada de forma **equilibrada**, usando uma classificação dos jogadores por estrelas, para evitar times muito fortes ou muito fracos. O sorteio considera **quem já chegou à quadra**: só os presentes entram nos times que começam jogando, e os atrasados vão automaticamente para os times de fora.

## 2. Contexto da pelada

- Modalidade: **futebol de salão (futsal)**.
- **2 goleiros fixos**: ficam no gol o dia todo e **não entram no sorteio**.
- Cada time tem **4 jogadores de linha**:
  - Os 2 times que entram jogando ficam com **5**, contando o goleiro fixo.
  - Os times de fora (reservas) têm **4 jogadores**.
- Em quadra são **8 jogadores de linha + 2 goleiros**.
- Horário de início por volta das **8h**, mas parte do pessoal chega depois (8h15, 8h20...).

## 3. Usuário e uso

- Quem usa é o organizador (Barony), no celular, na beira da quadra.
- O resultado é compartilhado no grupo do WhatsApp.

---

## 4. Funcionalidades

### 4.1 Cadastro do elenco (banco de dados no Firebase)

O elenco fica num **banco de dados no Firebase (Cloud Firestore)**, e não no celular. O cadastro é **manual**, feito pelo organizador no app.

- **Quem é cadastrado:** os jogadores fixos da pelada.
- **Quem não é cadastrado:** os **avulsos**. Eles nunca são salvos no banco (ver 4.1.2).
- **Campos por jogador:**
  - **Nome**: o nome principal, que aparece nos times;
  - **Apelidos**: outras formas de escrever o nome que aparecem nas listas (ex.: `Mbbape`, `Mbappé`), usadas para reconhecer a pessoa;
  - **Estrelas**: de 1 a 5, salvas e reutilizadas em todos os sorteios;
  - **Mensalista**: sim ou não. Serve só para **pré-marcar** a ⭐ prioridade na tela de presença. A regra de prioridade continua igual à seção 4.3/4.4;
  - **Ativo**: sim ou não. Permite tirar alguém do elenco sem apagar o histórico.
- **Ações:** adicionar, editar (estrelas, apelidos, mensalista) e desativar.
- **As estrelas são definidas uma vez**, no cadastro, e só mudam quando o organizador editar.

#### 4.1.1 Primeira carga do elenco

- Tela **"Cadastro rápido"**: cola-se uma lista de nomes (pode ser a própria lista do WhatsApp) e o app mostra todos de uma vez, cada um com 5 estrelinhas para tocar e a marcação de mensalista.
- Todos começam com 3 estrelas; o organizador ajusta e salva tudo de uma vez.
- Para montar o elenco inteiro, a estimativa é de uns 2 minutos.

#### 4.1.2 Avulsos

- Nome da lista que **não corresponde** a nenhum cadastrado nem apelido entra como **avulso**:
  - **3 estrelas** (padrão fixo);
  - **sem prioridade** como padrão, mas o organizador pode marcar a ⭐ na presença, se quiser, já que a regra é a da seção 4.3;
  - **não é salvo** no banco; vale só para o sorteio daquele dia.
- Na tela de revisão da lista, cada nome não reconhecido mostra 3 opções:
  - **Avulso** (padrão, nenhuma ação necessária);
  - **É apelido de...**: liga o nome a um cadastrado e salva o apelido;
  - **Cadastrar**: abre o cadastro já com o nome preenchido.

### 4.2 Importar a lista do WhatsApp

- Uma caixa de texto onde se cola a lista do grupo como ela vem (ex.: `1. João`, `2- Pedro ✅`, `3) Zé 🔥`).
- O app limpa a numeração, os emojis e os espaços extras.
- Correspondência com o elenco cadastrado:
  - sem diferenciar maiúsculas/minúsculas nem acentos;
  - comparando com o **nome e com os apelidos** de cada cadastrado;
  - nomes não reconhecidos viram **avulsos** com 3 estrelas (ver 4.1.2).
- **Goleiros:** na lista do WhatsApp, eles vêm com o **emoji de gol 🥅** antes ou depois do nome (ex.: `9 🥅 Marcelo`).
  - O app usa o 🥅 para identificar o goleiro, tira o emoji do nome e deixa o goleiro **fora do sorteio**.
  - **Só o 🥅 define quem é goleiro.** Qualquer outro emoji (⚡️, 🐢, 🇫🇷, 🍖, ⚽️ etc.) é apenas decoração, e a pessoa entra como **jogador de linha**.
  - A posição do cadastro **não** é usada para decidir quem é goleiro no dia. Vale apenas o que está na lista.
  - Os goleiros aparecem numa seção separada ("Goleiros: Carlos, Beto") no resultado e no texto para o WhatsApp.

### 4.2.1 Formato real da lista (exemplo do grupo)

```
Bom dia a todos!

Lista de presença da pelada Domingo 08:00⚽️🍻

1 André 
2 Ismar 
3 Nono
4 Gabigol 
5 madureira 
6 Junio 
7  Rhaysson 
8  Eder
9 🥅 Marcelo 
10 🥅 Joanito 
11 Wesley 
12  Arthur 
13  Duda 
14-Mbbape⚡️🐢🇫🇷
15 Marcos irmão 
16 
17 
...
23

*Lista da carne de todo domingo*

Nilson 
Barony 
André 
...
```

**Regras de leitura (parser):**

| # | Situação na lista | Regra |
|---|---|---|
| R1 | Cabeçalho ("Bom dia a todos!", "Lista de presença...") | Ignorar. **Só linhas que começam com número** são jogadores |
| R2 | Separador variado entre número e nome: `1 André`, `14-Mbbape`, `7  Rhaysson`, `1. João`, `2) Zé` | Aceitar espaço, `-`, `.`, `)` ou `–`, com qualquer quantidade de espaços |
| R3 | Vaga vazia (`16 `, `21`) | Ignorar a linha numerada sem nome |
| R4 | **Lista da carne** (seção `*Lista da carne...*` com nomes sem número) | **Ignorar por completo.** Por não ter número, a R1 já descarta. Por segurança, o parser **para de ler** ao encontrar uma linha entre asteriscos (`*...*`) depois de já ter lido jogadores |
| R5 | Goleiro com 🥅 **antes ou depois** do nome (`9 🥅 Marcelo`) | **Somente o 🥅** marca como goleiro. Tirar o emoji do nome |
| R6 | Qualquer outro emoji ou bandeira (`Mbbape⚡️🐢🇫🇷`, `Nônô 🍖`) | **Continua sendo jogador de linha.** Os emojis são removidos do nome, inclusive bandeiras e o seletor de variação `️`. Resultado: `Mbbape` (linha) |
| R7 | Espaços sobrando no fim ou entre palavras | Fazer *trim* e reduzir espaços múltiplos a um |
| R8 | Minúscula/maiúscula (`madureira`) | Comparar sem diferenciar maiúsculas. Na tela, exibir o nome como está no cadastro; se o nome for novo, sugerir com a inicial maiúscula (`Madureira`) |
| R9 | Acentos (`Eder` × `Éder`, `Nono` × `Nônô`) | Comparar **sem acentos**. `Eder` encontra `Éder` no cadastro |
| R10 | Nome composto ou apelido (`Marcos irmão`, `Gabigol`) | Manter o texto inteiro como nome. Não separar palavras |
| R11 | Nome repetido na lista | Considerar uma vez só e avisar ("André aparece 2x") |

**Resultado esperado para o exemplo acima:**

- **Goleiros (2):** Marcelo, Joanito, que ficam fora do sorteio.
- **Linha (13):** André, Ismar, Nono, Gabigol, Madureira, Junio, Rhaysson, Eder, Wesley, Arthur, Duda, Mbbape, Marcos irmão.
- **Ignorados:** cabeçalho, vagas 16 a 23 e toda a lista da carne.

**Caso de teste.** Com os 13 de linha presentes, o sorteio deve gerar:
- Time 1 e Time 2: 8 jogadores, 4 em cada;
- Time 3: 4 jogadores;
- Time 4: 1 jogador + 3 do time que perder (🎲 tampinha).

**Revisão antes de seguir:** depois de colar a lista, o app mostra os nomes reconhecidos em uma lista que pode ser editada, com botões para remover ou corrigir. Assim, se algum nome for lido errado, dá para ajustar antes de ir para a presença.
- O resultado é a **lista do dia**.

### 4.3 Lista de presença

- Mostra todos os jogadores de linha da lista do dia.
- Cada nome tem um botão grande (fácil de tocar) para marcar **"chegou"**.
- **A prioridade é definida aqui, na hora do sorteio.** Cada nome tem dois controles:
  - **"Chegou"**: marca a presença;
  - **"⭐ Prioridade"**: marca se a pessoa é mensalista. Só fica ativo depois que ela é marcada como presente.
- A flag "mensalista" do cadastro serve só para **pré-preencher** a prioridade quando a pessoa é marcada como presente. O organizador pode mudar na hora, e o que vale para o sorteio é o que está marcado nesta tela.
- A prioridade **não aparece** no resultado nem no texto para o WhatsApp.
- Contador no topo, por exemplo: `9 presentes (7 prioridade) / 18 na lista`.
- Só se marca quem **já está na quadra** no momento do sorteio.
- Quem não foi marcado é tratado automaticamente como **atrasado**. Não é preciso marcar ninguém depois.

### 4.4 Sorteio (um clique só)

Ao clicar em **"Sortear"**, os jogadores de linha são organizados em **faixas de prioridade**, nesta ordem:

| Faixa | Quem | Observação |
|---|---|---|
| **1** | Presentes **mensalistas** (prioridade) | Ocupam as primeiras vagas |
| **2** | Presentes **não mensalistas** | Entram nas vagas que sobrarem |
| **3** | **Atrasados** (não marcados como presentes) | Sempre nos últimos times de fora. **Mensalista atrasado perde a prioridade** e é tratado igual a qualquer atrasado |

> **Regra:** a prioridade de mensalista só vale para quem **está presente** no momento do sorteio. Quem chega atrasado entra na condição normal, sem prioridade, mesmo sendo mensalista.

As vagas são preenchidas **na ordem dos times** (Time 1 e Time 2, depois Time 3, Time 4...), consumindo as faixas em sequência. Uma faixa só começa a ser usada quando a anterior acaba.

1. **Time 1 e Time 2 (entram jogando), com 8 vagas**
   - Preenchidas primeiro pela faixa 1.
   - Se houver **mais de 8 mensalistas presentes**, os 8 que entram são escolhidos entre eles pelo algoritmo de equilíbrio.
   - Se houver **menos de 8**, todos os mensalistas entram e as vagas restantes vêm da faixa 2.
2. **Times de fora (Time 3, Time 4, ...)**
   - Continuam a ordem: primeiro os mensalistas que sobraram, depois os não mensalistas presentes e, por último, os atrasados.
   - Cada time tem 4 jogadores, com equilíbrio de estrelas dentro do grupo que ocupa aquelas vagas.
   - A ordem dos times define a ordem de entrada.

**Exemplo:** 15 presentes, sendo 12 mensalistas e 3 não mensalistas, mais 2 atrasados.
- **Time 1 e Time 2:** 8 dos 12 mensalistas, com o melhor equilíbrio.
- **Time 3:** os 4 mensalistas restantes.
- **Time 4:** os 3 não mensalistas presentes + 1 atrasado.
- **Time 5:** 1 atrasado (incompleto, sinalizado).

Ou seja, um não mensalista **nunca entra na frente** de um mensalista presente.

**Validações:**
- Se houver menos de 8 jogadores de linha presentes, o app avisa ("faltam X para começar") e **não sorteia**.
- Se o total de jogadores de fora não for múltiplo de 4, o último time fica incompleto e será **completado pelo app com jogadores do time que perder** a partida (ver 4.7).

**Re-sortear:** o botão "Sortear de novo" gera outra combinação, também equilibrada.

### 4.5 Algoritmo de equilíbrio

- **Abordagem:** muitos sorteios aleatórios (cerca de 5.000) e escolha do melhor resultado.
- **Critério principal:** menor diferença entre as somas de estrelas dos times.
- **Desempate:** distribuição de estrelas mais parecida entre os times, para evitar, por exemplo, dois jogadores de 5 estrelas no mesmo time.
- O processo roda **separadamente** em cada etapa, sempre respeitando as faixas de prioridade:
  - **Etapa A (Time 1 e Time 2):** monta o grupo das 8 vagas. Primeiro entram os mensalistas presentes; se sobrarem vagas, elas são completadas com não mensalistas presentes. Quando uma faixa tem mais candidatos do que vagas, o algoritmo escolhe **dentro daquela faixa** quem entra, buscando o melhor equilíbrio. Em seguida divide os 8 em 2 times.
  - **Etapa B (times de fora):** os jogadores que restaram são ordenados pelas faixas (mensalista presente → não mensalista presente → atrasado) e preenchem as vagas em blocos de 4. O equilíbrio é feito entre times que **pertencem ao mesmo bloco de faixa**, sem misturar faixas para equilibrar.
- **Regra de ouro:** o equilíbrio **nunca** passa por cima da prioridade.
- **Vantagem sobre a ordem fixa de escolha (snake draft):** mantém a aleatoriedade, porque cada sorteio sai diferente, e continua equilibrado.

### 4.6 Resultado

- Os times aparecem em cards: Time 1 e Time 2 em destaque ("em quadra"), seguidos dos times de fora em ordem de entrada.
- Cada card mostra a **soma** e a **média de estrelas** do time.
- Os atrasados ganham um indicador visual (ex.: ícone de relógio).
- Opção para **mostrar ou ocultar as estrelas** no resultado (padrão: ocultas).
- Botão **"Copiar para WhatsApp"**, que gera texto formatado, por exemplo:

```
⚽ PELADA — 01/12

🟢 EM QUADRA
Time 1: João, Pedro, Zé, Lucas
Time 2: Marcos, André, Rafa, Gui

⏳ PRÓXIMOS
Time 3: ...
Time 4: ...
```

- **A partir da v1.1:** o WhatsApp vira **plano B**. O canal principal passa a ser a **página ao vivo** (ver 4.8), e o texto copiado inclui o link dela.

### 4.7 Fluxo de partidas (rodízio durante a pelada)

**Contexto:** a pelada dura **1h30**, com partidas de **7 minutos**, o que dá cerca de 12 partidas. Quando o total de jogadores de linha não é múltiplo de 4 (ex.: 13), sempre existe **um time incompleto no fim da fila**, e ele é completado a cada partida com jogadores do time que perdeu.

**Regras:**

| # | Regra |
|---|---|
| P1 | **Quem ganha fica na quadra**, sem limite de vitórias seguidas |
| P2 | **Quem perde sai.** Em caso de **empate**, o app faz um **sorteio aleatório (50/50)** entre os dois times para definir quem é o "perdedor" |
| P3 | O time que perdeu (na partida ou no sorteio do empate) **completa o time incompleto** da fila com os jogadores que faltam |
| P4 | Quem é escolhido para completar segue o **equilíbrio de estrelas**: a soma do time completado deve ficar o mais próxima possível da **média da soma dos outros times completos** |
| P5 | **Rodízio de quem sobra:** entre os jogadores do time que perdeu, quem **sobrou menos vezes no dia** tem prioridade para completar o time. O equilíbrio de estrelas decide entre os que estão empatados nesse critério. Isso evita que a mesma pessoa sobre toda rodada |
| P6 | Quem sobra do time que perdeu **vira o novo time incompleto no fim da fila** |
| P7 | O **próximo time da fila** entra contra o vencedor |
| P8 | Se não existe time incompleto (total múltiplo de 4), o time que perdeu vai **inteiro para o fim da fila** |

**Exemplo da sequência (13 jogadores de linha):**

| Partida | Em quadra | Resultado | O app faz | Fila depois |
|---|---|---|---|---|
| 1 | T1 × T2 | T1 vence | 3 do T2 completam o T4; 1 sobra e forma o T5 (1 jogador) | T3, T4, T5(1) |
| 2 | T1 × T3 | T3 vence | 3 do T1 completam o T5; 1 sobra e forma o T6 (1 jogador) | T4, T5, T6(1) |
| 3 | T3 × T4 | Empate → 🎲 T4 perde | 3 do T4 completam o T6; 1 sobra e forma o T7 (1 jogador) | T5, T6, T7(1) |

**Tela "Partida"** (substitui a tela de Resultado depois do sorteio inicial):
- No topo: **Em quadra: T1 × T3**, com o número de vitórias seguidas de cada time.
- No meio: a **fila** com os próximos times; o time incompleto fica marcado, por exemplo `T5 (1/4)`.
- Embaixo: um botão grande, **"Fim da partida"**, que abre as opções **Venceu T1**, **Venceu T3** e **Empate 🎲**.
- No caso de empate, aparece uma animação curta de moeda e a mensagem "Sorteio: T3 sai".
- Uma **confirmação rápida** mostra os jogadores do time que perdeu, todos já marcados; desmarca-se só quem foi embora. Em seguida, o app mostra quem completou o time e quem sobrou, com os botões **Confirmar** e **Sortear de novo**.
- **"+ Chegou alguém":** adiciona um jogador atrasado direto ao time incompleto. Se esse time ficar completo, ele vai para a fila normalmente.
- **"Desfazer última partida":** volta ao estado anterior, para o caso de o resultado ter sido marcado errado.
- **Cronômetro de 7 minutos** (opcional). No fim, só no celular que controla a pelada: **apito de juiz** (curto, curto, longo, gerado pelo app, sem download) repetido a cada 4 s, vibração no Android e **"⏱️ TEMPO!" em tela cheia piscando** até alguém tocar em "Parar alarme". Para sozinho se o cronômetro parar, a partida acabar, outro celular assumir ou depois de 2 min. O apito toca como mídia (elemento `<audio>` com um WAV gerado pelo app, liberado no toque em "Iniciar": começa a tocar e pausa dentro do silêncio inicial do arquivo; pausa quando o app sai da frente), então toca mesmo com o celular no silencioso e no volume de mídia. Web Audio não serve: no iPhone obedece ao silencioso e é pausado depois de minutos parado. Se o app for reaberto mais de 1 min depois do fim, mostra o "TEMPO!" (com a hora do fim) sem apitar atrasado. O som só é liberado com um cronômetro correndo no celular que controla.
- **Tela acesa:** com a pelada em andamento e o app aberto, a tela não apaga sozinha (Wake Lock do navegador, como num vídeo). Vale para quem controla e para quem acompanha; ao encerrar, volta ao normal. Onde o navegador não suporta (iPhone com o app instalado antes do iOS 18.4), a tela segue o bloqueio automático do celular.

**Estado da pelada:**
- Fica salvo **no celular** em `localStorage`, como fonte principal e para funcionar offline. Inclui os times, a fila, quem está em quadra, as vitórias seguidas, a contagem de sobras de cada jogador e o histórico de partidas, com um snapshot por partida para o desfazer.
- Uma cópia **sem estrelas** é publicada no Firestore para a página ao vivo (ver 4.8).

**Mais de um organizador (v1.2, "passar a vez"):**
- **Um celular controla a pelada por vez.** O estado do dia (lista, presença, sorteio e pelada) também é copiado para um documento **privado** do Firestore (`dia/<código>`, só admins), junto com quem é o **dono** (o celular) e um número de **mandato**.
- O celular dono continua funcionando **sem sinal**: grava no próprio celular e as cópias (estado do dia e página ao vivo) são enviadas juntas quando a internet voltar.
- Os outros celulares de organizador **acompanham em tempo real, só para ver**: Lista, Presença e Partida aparecem com o aviso "📱 A pelada está no celular de <nome>" e o botão **"Assumir a pelada"**.
- **Assumir** precisa de internet: o app pega o estado mais recente da nuvem, este celular vira o dono e o anterior passa a só acompanhar. Antes de confirmar, o app confere o servidor e a pergunta mostra **quantas partidas** a pelada tem e **a hora da última atualização**. Se o celular anterior estava sem sinal, o que ele marcou e ainda não tinha enviado se perde.
- **Voltar para o app** (depois de ir ao WhatsApp, bloquear a tela etc.) reconecta com o servidor. No iPhone, a conexão pode ficar parada em segundo plano sem dar erro. Enquanto o app confere quem está com a pelada, aparece "🔄 Conferindo com os outros celulares…", e as ações do dia esperam até 5 s pela resposta (sem resposta, seguem como sem sinal).
- Se o celular que perdeu o controle não ficou sabendo e marca algo, a gravação é recusada. Ele confere o servidor na hora, passa a acompanhar e avisa: "<nome> assumiu a pelada às HH:MM. O que foi marcado aqui depois disso não foi salvo." A versão recusada fica guardada no celular (`pelada.diaRecusado`), para recuperar se for preciso.
- Quando a pelada do dia está **livre** (encerrada, lista vazia ou estado de outro dia), qualquer organizador começa a nova pelada sem precisar confirmar: o app assume sozinho no primeiro toque (também precisa de internet).
- Gravações atrasadas de um celular que perdeu o controle são **recusadas pelas regras** (o mandato mudou), então nunca sobrescrevem a pelada nem a página ao vivo.
- **Vários celulares mexendo ao mesmo tempo não é suportado** (exigiria internet a cada toque).

### 4.8 Página ao vivo (substitui o envio pelo WhatsApp)

- **Link fixo:** `leonardobarony.github.io/pelada/ao-vivo.html?p=<código>`, em que o código é fixo e difícil de adivinhar (ex.: `k7x2p`). O link é enviado **uma vez** no grupo e pode ficar fixado lá.
- **Somente leitura, sem login.** A página mostra:
  - a data e o status da pelada (aguardando sorteio, em andamento ou encerrada);
  - os **goleiros**;
  - os times **em quadra**, em destaque;
  - a **fila**, com os próximos times na ordem de entrada e o time incompleto marcado;
  - as **vitórias do dia** de cada time (opcional);
  - "**Atualizado às HH:MM**", para ninguém confundir informação velha com atual.
- **Atualização em tempo real:** a página usa `onSnapshot` do Firestore, então a tela de todo mundo muda em 1 ou 2 segundos depois que o organizador toca em "Fim da partida".
- **Privacidade:** a página **nunca recebe estrelas, prioridade nem a marcação de mensalista**, apenas nomes e times.
- **Sem sinal na quadra:** as atualizações ficam guardadas no celular do organizador e são enviadas quando a internet voltar. Enquanto isso, a página mostra o horário da última atualização recebida.
- **Mesmo visual** do app (tema escuro, mobile-first), com a barra fixa corrigida (ver `fix-menu-inferior.md`).

---

## 5. Telas

0. **Login**: entrada do organizador com conta Google, feita **uma vez** no celular. Depois disso, o elenco é carregado e editado sem pedir login de novo.
1. **Elenco**: cadastro e edição de jogadores (estrelas, apelidos, mensalista, ativo), com o "Cadastro rápido" para a primeira carga.
2. **Lista do dia**: colar o texto do WhatsApp e revisar o reconhecimento dos nomes.
3. **Presença**: marcar quem chegou.
4. **Resultado**: o sorteio inicial, com o botão para re-sortear.
5. **Partida**: em quadra, a fila, o botão "Fim da partida", "+ Chegou alguém", "Desfazer" e o cronômetro. O botão de copiar para o WhatsApp fica como plano B.
6. **Ao vivo** (`ao-vivo.html`): página pública, só de leitura, para o grupo.

Navegação por abas no rodapé, pensada para celular.

## 6. Requisitos técnicos

- App principal em `index.html`, com HTML, CSS e JS embutidos.
- Única dependência externa: **Firebase JS SDK** (modular, v10+), com **cópia local** no repositório (`vendor/firebase/`) para funcionar offline.
- **O sorteio roda 100% no celular**: o algoritmo não depende do banco nem da internet.
- Layout mobile-first, com botões grandes.

### 6.0 Banco de dados — Firebase (Cloud Firestore)

**Por que Firebase:** o plano gratuito (Spark) **não pausa por falta de uso**, ao contrário do Supabase gratuito. Os limites gratuitos de leitura, escrita e armazenamento sobram para um elenco de poucas dezenas de jogadores.

**Coleção `jogadores`** (um documento por jogador):

| Campo | Tipo | Observação |
|---|---|---|
| *(id do documento)* | string | gerado automaticamente pelo Firestore |
| `nome` | string | nome principal, exibido nos times |
| `apelidos` | array de strings | variações de escrita (ex.: `["Mbbape", "Mbappé"]`) |
| `estrelas` | number | de 1 a 5, padrão 3 (validado nas regras de segurança) |
| `mensalista` | boolean | padrão `false`; pré-marca a ⭐ prioridade |
| `ativo` | boolean | padrão `true` |
| `criadoEm` | timestamp | `serverTimestamp()` |
| `atualizadoEm` | timestamp | `serverTimestamp()` a cada edição |

- Comparação de nomes: o app normaliza os nomes (sem acentos, em minúsculas) **no próprio celular**, já que o elenco é pequeno e é baixado inteiro.
- Os **avulsos não são gravados** no banco.

**Segurança (Firestore Security Rules):**
- **Leitura:** só para usuários autenticados que estejam na lista de administradores. As estrelas não ficam expostas para quem só tem o link do site.
- **Escrita (create/update):** só para o e-mail do organizador. A regra compara `request.auth.token.email` com uma lista de e-mails autorizados (coleção `config/admins` ou lista fixa nas regras), o que permite incluir outro organizador no futuro.
- **Validação nas regras:** `estrelas` entre 1 e 5, `nome` como string não vazia, `apelidos` como lista.
- **Delete:** não permitido; usa-se `ativo = false`.
- A configuração do Firebase no front (`apiKey`, `projectId` etc.) **não é secreta**. A proteção vem das regras de segurança.

**Exemplo de regras (`firestore.rules`):**

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email in ['SEU_EMAIL@gmail.com'];
    }
    function jogadorValido() {
      let d = request.resource.data;
      return d.nome is string && d.nome.size() > 0
        && d.estrelas is int && d.estrelas >= 1 && d.estrelas <= 5
        && d.apelidos is list
        && d.mensalista is bool && d.ativo is bool;
    }
    match /jogadores/{id} {
      allow read: if isAdmin();
      allow create, update: if isAdmin() && jogadorValido();
      allow delete: if false;
    }
    // página ao vivo: leitura pública, escrita só do organizador
    // (o documento NUNCA contém estrelas)
    match /aoVivo/{codigo} {
      allow read: if true;
      allow write: if isAdmin();
    }
    // histórico das peladas (privado)
    match /peladas/{data} {
      allow read, write: if isAdmin();
    }
  }
}
```

**Autenticação (Firebase Authentication):**
- **Login com conta Google**, sem senha nova para criar.
- O domínio `leonardobarony.github.io` precisa ser incluído em **Authentication → Settings → Authorized domains**.
- A sessão fica guardada no celular (`browserLocalPersistence`), então o login é feito uma vez.
- **Ponto de atenção:** no iPhone, com o app instalado na tela inicial (modo standalone), o login por popup ou redirecionamento pode falhar. Testar primeiro no iPhone. Se der problema, as alternativas são:
  - fazer o login uma vez pelo Safari;
  - trocar para o login por **link no e-mail** (*email link*).

**Modo offline:**
- Usar o cache offline nativo do Firestore (`initializeFirestore` com `persistentLocalCache`). O elenco fica salvo no celular e é lido sem internet.
- Na quadra sem sinal, o app usa o cache, e o sorteio funciona normalmente.
- **Bônus do Firestore:** edições feitas sem internet ficam na fila e são **sincronizadas sozinhas** quando o sinal volta. O app mostra o aviso "Alteração salva no celular, será enviada quando tiver internet".
- O estado do dia (lista colada, presença e resultado) fica **só no celular**, em `localStorage` com `try/catch`. Não vai para o banco na v1.

**Configuração do projeto Firebase (passo a passo):**
1. Criar o projeto em `console.firebase.google.com`. O Google Analytics é opcional e pode ficar desligado.
2. Adicionar um app **Web** e copiar o objeto `firebaseConfig` para o `config.js`.
3. Ativar o **Firestore Database** em modo produção, numa região próxima (ex.: `southamerica-east1`, São Paulo).
4. Ativar **Authentication → Google**.
5. Incluir `leonardobarony.github.io` nos domínios autorizados.
6. Publicar as regras de `firestore.rules`.

### 6.1 PWA (Progressive Web App)

Arquivos do projeto:

```
pelada/
├── index.html        # app completo
├── manifest.json     # nome, ícone, cores, modo tela cheia
├── sw.js             # service worker (cache para funcionar offline)
├── config.js         # firebaseConfig do projeto
├── vendor/
│   └── firebase/     # Firebase SDK: app, auth e firestore (cópia local)
├── firestore.rules   # regras de segurança do Firestore
└── icons/
    ├── icon-192.png
    └── icon-512.png
```

- **manifest.json:**
  - `name`: "Sorteio da Pelada"; `short_name`: "Pelada";
  - `display`: `standalone`, para abrir sem a barra do navegador;
  - `start_url`: `./`;
  - cores de tema e de fundo;
  - ícones de 192 e 512 px.
- **sw.js:**
  - estratégia *cache-first* para `index.html`, `manifest.json`, os arquivos de `vendor/firebase/` e os ícones;
  - as chamadas ao Firestore e ao Auth **não** passam pelo cache do service worker; o cache do elenco é feito pelo próprio Firestore (ver 6.0);
  - funciona **sem internet na quadra** depois do primeiro acesso;
  - o nome do cache inclui a versão (ex.: `pelada-v1`) e o cache antigo é limpo na ativação, para as atualizações chegarem.
- No `index.html`: `<link rel="manifest">`, `<meta name="theme-color">`, `apple-touch-icon` e as metas `apple-mobile-web-app-*` para o iPhone, além do registro do service worker.

### 6.2 Hospedagem — GitHub Pages

- Repositório público `pelada` no GitHub (conta `Leonardobarony`).
- GitHub Pages ativado na branch `main`, pasta raiz.
- URL final: `https://leonardobarony.github.io/pelada/`.
- HTTPS automático, que é obrigatório para o service worker funcionar.
- Para atualizar o app: fazer commit e push, e incrementar a versão do cache no `sw.js`.
- Alternativa equivalente: Vercel, conectado ao mesmo repositório.

### 6.3 Instalação no celular

| Plataforma | Passos |
|---|---|
| **Android (Chrome)** | Abrir o link → menu ⋮ → **"Adicionar à tela inicial"** ou **"Instalar app"** |
| **iPhone (Safari)** | Abrir o link → botão **Compartilhar** → **"Adicionar à Tela de Início"** |

- Depois disso, o app abre pelo ícone, em tela cheia e offline.
- Observação: no iPhone a instalação precisa ser feita pelo **Safari**.
- **Não usar o arquivo `.html` solto no celular.** No iPhone ele só abre como prévia e não salva os dados; no Android o comportamento é inconsistente.

---

## 7. Decisões

| # | Questão | Padrão proposto |
|---|---------|-----------------|
| 1 | Como o time incompleto é completado? | ✅ **Decidido (v1.1):** **pelo app**, com jogadores do time que perdeu, por equilíbrio de estrelas e rodízio de sobra (ver 4.7). A tampinha não é mais usada |
| 2 | Os goleiros aparecem na lista do WhatsApp? | ✅ **Decidido:** sim, com o **emoji 🥅** para identificar. O app reconhece o emoji e deixa o goleiro fora do sorteio |
| 3 | Quando há mais candidatos da mesma faixa do que vagas, quem fica de fora? | ✅ **Decidido:** escolhido pelo **equilíbrio das estrelas** |
| ~~4~~ | ~~Um mensalista atrasado passa na frente de um não mensalista presente?~~ | ✅ **Decidido:** não. A prioridade só vale para quem está presente |
| ~~5~~ | ~~Entre os atrasados, os mensalistas vêm antes?~~ | ✅ **Decidido:** não. Mensalista atrasado é tratado como atrasado comum, sem prioridade |
| 6 | O selo de prioridade aparece no resultado e no WhatsApp? | ✅ **Decidido:** não. A prioridade é marcada **na tela de presença, na hora do sorteio**, junto com o "chegou" |
| 7 | Quem ganha fica sempre, ou existe limite de vitórias? | ✅ **Decidido:** **quem ganha fica**, sem limite |
| 8 | Em caso de empate, quem sai? | ✅ **Decidido:** o app faz um **sorteio aleatório** entre os dois times, e quem perder o sorteio é tratado como perdedor |
| 9 | Como os times são divulgados durante a pelada? | ✅ **Decidido:** pela **página ao vivo**; o WhatsApp fica como plano B |
| 10 | Existe rodízio de quem sobra do time que perdeu? | ✅ **Decidido:** sim. Quem sobrou **menos vezes no dia** tem prioridade para completar o time, e o equilíbrio de estrelas desempata. Assim, ninguém fica de fora sempre |
| 11 | Dá para usar mais de um celular de organizador? | ✅ **Decidido (v1.2):** sim, **um por vez**. Outro organizador acompanha em tempo real e pode **assumir a pelada** (precisa de internet); o anterior passa a só acompanhar. Dois celulares mexendo ao mesmo tempo não é suportado (ver 4.7) |

**Todas as decisões estão fechadas. O PRD está pronto para a implementação.**

## 8. Fora do escopo (possível versão 2)

- Regra "não podem cair juntos" para pares de jogadores.
- Ajuste automático das estrelas com base nas vitórias e derrotas registradas.
- Ranking e estatísticas da temporada (vitórias por jogador, partidas jogadas).
- Histórico de sorteios salvo no Firestore.

---

## 9. Prompt para o Claude Code — v1.1 (partidas + página ao vivo)

```
Leia o sorteio-pelada.md (seções 4.7, 4.8, 6.0 e 7) e implemente a v1.1 do
app "Sorteio da Pelada" (PWA em HTML/CSS/JS puro + Firebase).

1. TELA "PARTIDA" (após o sorteio inicial)
   - Em quadra (2 times), fila de próximos (time incompleto marcado "1/4"),
     vitórias seguidas por time.
   - Botão "Fim da partida" → [Venceu A] [Venceu B] [Empate 🎲].
   - Empate: sorteio 50/50 com animação curta de moeda; quem perde sai.
   - Regras: quem ganha fica (sem limite). Quem perde sai.
     Se houver time incompleto na fila: completar com jogadores do perdedor.
       * prioridade a quem sobrou MENOS vezes no dia (rodízio);
       * entre empatados, escolher a combinação cuja soma de estrelas do
         time completado fique mais próxima da média dos times completos
         (desempate aleatório);
       * quem sobra vira o novo time incompleto no FIM da fila
         (incrementar o contador de "sobras" dessa pessoa).
     Se não houver incompleto: perdedor vai inteiro para o fim da fila.
     O próximo da fila entra contra o vencedor.
   - Confirmação: lista do perdedor pré-marcada (desmarcar quem foi embora),
     mostra quem completou e quem sobrou, botões [Confirmar] [Sortear de novo].
   - "+ Chegou alguém": adiciona atrasado ao time incompleto.
   - "Desfazer última partida": snapshot por partida.
   - Cronômetro opcional de 7 min com apito de juiz repetido e "TEMPO!" em tela cheia no fim (ver 4.7).
   - Estado completo da pelada em localStorage (try/catch), sobrevive a
     fechar o app.

2. PÁGINA AO VIVO (ao-vivo.html?p=<codigo>)
   - Pública, só leitura, sem login. Lê aoVivo/{codigo} com onSnapshot.
   - Mostra: data/status, goleiros, em quadra (destaque), fila (incompleto
     marcado), vitórias do dia, "Atualizado às HH:MM".
   - O app publica nesse documento a cada mudança (sorteio inicial, fim de
     partida, chegou alguém, desfazer). NUNCA publicar estrelas, prioridade
     ou mensalista — só nomes e estrutura dos times.
   - Offline: usar o cache/fila de escrita nativa do Firestore.
   - Mesmo tema escuro do app e barra inferior fixa (ver fix-menu-inferior.md).

3. FIRESTORE
   - Atualizar firestore.rules: aoVivo/{codigo} read: true, write: isAdmin();
     peladas/{data} read/write: isAdmin(). Manter regras de jogadores.
   - Ao encerrar a pelada, salvar o histórico em peladas/{yyyy-mm-dd}.

4. WHATSAPP
   - Manter "Copiar para WhatsApp" como plano B, incluindo o link ao vivo.

5. Atualizar a versão do cache no sw.js e incluir ao-vivo.html no cache.

NÃO alterar: parser da lista, regras de prioridade/presença do sorteio
inicial, cadastro do elenco.

Ao final: liste os arquivos alterados e um roteiro de teste simulando
13 jogadores de linha e 5 partidas (incluindo 1 empate e 1 desfazer).
```

---

## Resumo

- **O que é:** um PWA (HTML + manifest + service worker) para sortear times de futsal equilibrados por estrelas (1 a 5).
- **Como usar no celular:** hospedado no GitHub Pages → "Adicionar à tela inicial" → vira um ícone de app e funciona offline.
- **Elenco no Firebase (Firestore):** cadastro manual pelo app, com nome, apelidos, estrelas (definidas uma vez), mensalista e ativo. Login com conta Google, e as regras de segurança liberam leitura e edição só para o organizador. O plano gratuito **não pausa**. Com o cache offline do Firestore, o sorteio funciona sem internet, e edições feitas offline são sincronizadas depois.
- **Avulsos:** quem não está cadastrado entra com **3 estrelas** e **não é salvo**. Na revisão dá para ligar o nome a um cadastrado (apelido) ou cadastrar a pessoa.
- **Formato:** 2 goleiros fixos fora do sorteio; times de 4 jogadores de linha.
- **Fluxo:** colar a lista do WhatsApp → marcar presença → **um clique sorteia tudo**.
- **Regra principal:** os 8 que entram jogando (Time 1 e Time 2) saem **só dos presentes**; as sobras e os atrasados formam automaticamente os times de fora.
- **Prioridade dos mensalistas:** o cadastro tem a flag "mensalista". As vagas são preenchidas nesta ordem: mensalistas presentes → não mensalistas presentes → atrasados. O equilíbrio de estrelas acontece **dentro** dessa ordem, nunca passando por cima dela. **Mensalista atrasado perde a prioridade.**
- **Equilíbrio:** cerca de 5.000 sorteios aleatórios, escolhendo a menor diferença na soma de estrelas.
- **Saída:** cards dos times + texto pronto para o WhatsApp, com as estrelas ocultas por padrão.
- **Goleiros:** identificados pelo 🥅 na lista do WhatsApp e mantidos fora do sorteio.
- **Leitura da lista:** só valem as linhas numeradas com nome. O app ignora cabeçalho, vagas vazias, emojis e a lista da carne, e compara nomes sem diferenciar acentos nem maiúsculas. O exemplo real e o caso de teste estão na seção 4.2.1.
- **Partidas (v1.1):** quem ganha fica, e em caso de empate o app sorteia quem sai. O time que perdeu completa automaticamente o time incompleto, por equilíbrio de estrelas e rodízio de quem sobra, e quem sobra vira o novo time incompleto no fim da fila. Um toque por partida, com opção de desfazer.
- **Página ao vivo (v1.1):** um link fixo e público, só de leitura, que atualiza em tempo real via Firestore, sem estrelas. Substitui o envio dos times pelo WhatsApp.
- **Mais de um organizador (v1.2):** um celular controla a pelada por vez; os outros acompanham em tempo real e podem **assumir a pelada** com um toque (precisa de internet). Ver 4.7.
- **Estado:** v1.1 no ar e validada. v1.2 (passar a vez entre celulares) descrita em 4.7 e na decisão 11.
