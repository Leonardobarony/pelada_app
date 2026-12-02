# ⚽ Sorteio da Pelada

App de celular (PWA) que sorteia os times da pelada de futsal de forma **equilibrada**, usando uma nota de 1 a 5 estrelas para cada jogador. Foi feito para ser usado na beira da quadra, muitas vezes sem sinal, e para mandar o resultado direto no grupo do WhatsApp.

🔗 **https://leonardobarony.github.io/pelada_app/**

## Instalar no celular

Abra o link e adicione à tela inicial. O app abre em tela cheia, como um app normal, e funciona sem internet depois do primeiro acesso.

| Celular | Passos |
|---|---|
| **Android (Chrome)** | Abra o link no Chrome → menu **⋮** → **Adicionar à tela inicial** (ou **Instalar app**) → **Adicionar** |
| **iPhone (Safari)** | Abra o link no Safari → **Compartilhar** (no iOS mais novo fica no menu **•••**) → **Adicionar à Tela de Início** → **Adicionar** |

Se o link abrir dentro do WhatsApp, abra no navegador antes. No próprio app, a aba **❓ Ajuda → Instalar** tem esse passo a passo e um botão que copia a mensagem pronta para mandar no grupo.

## Como usar

O app tem 5 abas no rodapé:

1. **👥 Elenco**: cadastro dos jogadores fixos, com nome, apelidos, estrelas (1 a 5), mensalista e ativo. Exige login com Google de um organizador. O **Cadastro rápido** monta o elenco inteiro colando uma lista de nomes.
2. **📋 Lista**: cole a lista do grupo do jeito que ela vem. O app lê só as linhas numeradas, tira emojis e numeração, reconhece os nomes e apelidos do elenco (sem diferenciar acentos nem maiúsculas) e separa os goleiros pelo emoji 🥅. Dá para corrigir nomes, ligar um nome a um jogador ("É apelido de…") ou cadastrar quem é novo.
3. **✅ Presença**: marque **Chegou** em quem já está na quadra. A **⭐ prioridade** vem marcada para mensalistas e pode ser mudada na hora.
4. **🎲 Resultado / ⚽ Partida**: um toque sorteia todos os times. Em **▶️ Começar pelada** a aba vira **Partida**: em quadra, a fila, **🏁 Fim da partida** (venceu ou empate 🎲), **➕ Chegou alguém**, **↩️ Desfazer**, cronômetro de 7 minutos e **🏁 Encerrar pelada**, que salva o histórico do dia. Copiar para o WhatsApp fica como plano B.
5. **❓ Ajuda**: três seções para os jogadores: **Como usar**, **Regras do Sorteio** e **Instalar** (com o botão que copia a mensagem para o grupo).

### Regras do sorteio

- **2 goleiros fixos** ficam fora do sorteio. Os times têm **4 jogadores de linha**.
- **Faixas de prioridade**: (1) presentes com ⭐, (2) presentes sem ⭐, (3) quem não chegou (atrasado). Mensalista atrasado perde a prioridade.
- **Time 1 e Time 2** (os 8 que começam) saem das primeiras faixas. Os times de fora seguem a ordem das faixas, em blocos de 4.
- **Equilíbrio**: o app faz cerca de 5.000 sorteios aleatórios e fica com o de menor diferença entre as somas de estrelas, desempatando pela distribuição parecida das estrelas. **O equilíbrio nunca passa por cima da prioridade.**
- Com menos de 8 presentes, o app não sorteia. Se o último time ficar incompleto, aparece "+ N do time que perder", e o app completa esse time na partida.
- **Durante a pelada**: quem ganha fica, sem limite. Quem perde sai; no empate, o app sorteia quem sai. O time que saiu completa o time incompleto, com preferência para quem sobrou menos vezes no dia e, entre esses, pelo equilíbrio de estrelas. Quem sobra vira o novo time incompleto no fim da fila.
- **Avulsos** (quem não está no elenco) entram com 3 estrelas e não são salvos.
- A mesma pessoa escrita de dois jeitos na lista conta uma vez só.

### Página ao vivo

O grupo acompanha os times em `ao-vivo.html?p=<código>`, uma página pública e só de leitura que atualiza sozinha a cada partida. O código é fixo (fica em `config.js`), então o link é mandado uma vez no grupo. A página mostra só nomes e times: nunca estrelas, prioridade ou mensalista.

### Mais de um organizador

Um celular controla a pelada por vez. Os outros organizadores acompanham em tempo real, só para ver, e podem tocar em **🙋 Assumir a pelada** (precisa de internet) para passar a vez: o celular anterior passa a só acompanhar. Depois de encerrada, qualquer organizador começa a próxima pelada direto.

A especificação completa, com todas as decisões, está em [`sorteio-pelada.md`](sorteio-pelada.md).

## Como funciona

- **HTML, CSS e JavaScript puros**, sem framework nem build. O app inteiro fica em [`index.html`](index.html).
- **Firebase**: o elenco fica no **Cloud Firestore** (coleção `jogadores`, além de `aoVivo` para a página ao vivo, `dia` com o estado do dia do celular que controla a pelada e `peladas` para o histórico) e o login é com **Google** (Firebase Authentication). O SDK do Firebase (10.14.1) fica copiado em `vendor/firebase/`, sem CDN, para funcionar offline.
- **Offline**: o service worker ([`sw.js`](sw.js)) guarda o app no celular, e o cache do próprio Firestore guarda o elenco. Edições feitas sem internet ficam na fila e são enviadas quando o sinal volta. O estado do dia (lista, presença, sorteio e pelada) fica no celular que controla a pelada, que funciona sem sinal; uma cópia vai para o Firestore quando há internet, para os outros organizadores acompanharem e poderem assumir.
- **Hospedagem**: GitHub Pages, servindo a raiz da branch `main`.

### Estrutura

```
index.html          app completo (CSS + lógica pura testável + interface)
ao-vivo.html        página ao vivo, pública e só de leitura
sw.js               service worker (cache do app; a versão sobe a cada deploy)
manifest.json       dados do PWA (nome, ícones, cores)
config.js           configuração pública do Firebase (projeto pelada-7bd1e)
firestore.rules     regras de segurança do Firestore (com marcador no lugar dos e-mails)
firebase.json       configuração da Firebase CLI
vendor/firebase/    SDK do Firebase (cópia local)
icons/              ícones 192 e 512 px
tests/run.js        testes da lógica (parser, reconhecimento e sorteio)
sorteio-pelada.md   PRD: especificação e decisões
CLAUDE.md           guia para o Claude Code trabalhar no projeto
```

## Desenvolvimento

Rodar localmente. Precisa ser por HTTP, não `file://`, porque o service worker exige localhost ou HTTPS:

```bash
python3 -m http.server
# abra http://localhost:8000/
```

O service worker guarda os arquivos em cache. Depois de editar, recarregue forçando (ou desregistre o service worker nas ferramentas do navegador).

Rodar os testes (Node, sem dependências):

```bash
node tests/run.js
```

Os testes rodam a lógica pura do bloco `<script id="logica">` do `index.html`. Entre outras coisas, conferem o exemplo real de lista do PRD (2 goleiros e 13 jogadores de linha → times de 4, 4, 4 e 1 + 3 do time que perder) e que o equilíbrio nunca quebra a prioridade.

## Publicar

1. Rode os testes.
2. Suba a versão do cache em `sw.js` (`pelada-vN` → `pelada-vN+1`). Sem isso, os celulares continuam com o app antigo.
3. Faça commit e push na `main`. O GitHub Pages atualiza em 1 ou 2 minutos.
4. Se `firestore.rules` mudou, publique as regras (veja abaixo).

No Claude Code, o comando de projeto `/deploy` faz esses passos e pede confirmação antes do commit.

## Firebase e segurança

- **Projeto**: `pelada-7bd1e`. Firestore na edição Standard, em `southamerica-east1` (São Paulo), no plano gratuito.
- **Acesso**: só os organizadores leem e editam o elenco, com login Google e e-mail verificado. Ninguém apaga jogadores; eles são desativados. As regras também validam os campos, o tamanho dos textos e as datas.
- **E-mails dos organizadores**: como o repositório é público, eles **não ficam no git**. O `firestore.rules` tem o marcador `'SEU_EMAIL@gmail.com'`. A lista real fica no `firestore.local.rules` (no `.gitignore`), que é o arquivo publicado:

  ```bash
  sed "s/'SEU_EMAIL@gmail.com'/'organizador1@gmail.com', 'organizador2@gmail.com'/" firestore.rules > firestore.local.rules
  npx -y firebase-tools@latest deploy --only firestore:rules
  ```

  Use os e-mails em minúsculas, do jeito que o login Google entrega.
- A configuração em `config.js` (apiKey etc.) **não é secreta**. Quem protege os dados são as regras.
