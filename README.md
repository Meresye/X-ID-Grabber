# X ID Grabber

Extensão para Chrome, Brave e Edge que mostra o **ID permanente** de qualquer conta do X (Twitter), avisa quando uma conta salva **troca de `@`, nome ou foto** e **salva posts completos** em vários formatos, com botões discretos dentro do próprio X.

Criado por **[Meresye](https://x.com/Meresye)**.

## O que ela faz

- **Botões nos posts:** ao lado do autor de cada post, também nos posts citados:
  - **ID** copia o ID numérico permanente da conta (ex.: `1234567890`). O `@` pode mudar; o ID nunca muda.
  - **Ícone de link** copia o link com ID: `https://x.com/i/user/ID`. Ele abre o perfil direto, mesmo que a conta troque de `@`.
- **Botões nos perfis:** os mesmos botões ao lado do `@`, no topo do perfil.
- **Botões nas listas:** seguidores, seguindo, busca de pessoas, "Quem seguir" e o cartão que aparece ao passar o mouse em um nome.
- **Botão certo, conta certa:** o ID é procurado pelo `@` que está na tela na hora do clique. Se o X não informar o ID, a extensão avisa e não copia nada.
- **Visual do X:** botões transparentes, com cor só ao passar o mouse, no tema claro e no escuro.

### Salvar um post

O ícone de baixar, ao lado do autor de cada post, abre um menu:

- **Copiar imagem:** põe o post inteiro na área de transferência, para colar com Ctrl+V.
- **Salvar tudo (ZIP):** imagem, PDF, página offline, texto, dados, fotos e vídeos originais e um arquivo de verificação.
- **Um formato só:** PNG, PDF, HTML, TXT, JSON ou apenas as fotos e vídeos.

O arquivo leva texto completo, autor com ID, data e hora exatas, números, descrições das fotos, post citado, post respondido, enquete, nota da comunidade, histórico de edição e as respostas já carregadas na página. Na janela da extensão dá para escolher o que entra e quais formatos vão no ZIP, e também gerar o ZIP com um print da aba.

**Sobre provas:** o `verificacao.txt` traz o SHA-256 de cada arquivo, que muda se o arquivo for alterado. Isso mostra que nada mudou desde que você salvou, mas não prova sozinho que o post existiu. Para uso jurídico, faça uma ata notarial. A imagem é recriada com os dados que o X carregou; o print da aba é a tela de verdade.

Vídeos que o autor não permite baixar não são baixados: ficam a capa e o link.

### Contas salvas

- Toda conta que você copia, anota ou favorita fica na lista da extensão.
- Clique em uma conta para ver o histórico de mudanças, escrever uma nota e escolher o que guardar quando ela mudar: `@`, nome e foto.
- Quem trocou de `@` nos últimos 90 dias aparece no X com a etiqueta "antes @fulano", e a sua nota aparece ao lado do nome. Só você vê.
- A mudança é notada quando a conta aparece na sua tela. A extensão não fica consultando o X.
- Exporte e importe contas, notas e opções em um arquivo, ou exporte uma planilha CSV.

### Atalhos

- **Alt+I** copia o ID da conta aberta.
- **Alt+S** abre o menu de salvar do post aberto.

Dá para trocar os dois nas opções. A extensão fala português e inglês, conforme o idioma do navegador.

## Instalação (modo desenvolvedor)

1. Baixe o ZIP da [versão mais recente](https://github.com/Meresye/X-ID-Grabber/releases/latest) e descompacte em uma pasta que você não vá apagar.
2. Abra `chrome://extensions` (ou `brave://extensions`, `edge://extensions`).
3. Ative o **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e escolha a pasta que tem o `manifest.json`.
5. Recarregue as abas do X que já estavam abertas.

Para atualizar, troque os arquivos da pasta, clique em recarregar (↻) no cartão da extensão e recarregue as abas do X.

## Privacidade

A extensão só funciona em `x.com` e `twitter.com`. Ela lê dados que a página do X já carregou, não chama a API do X e não envia nada a ninguém. Contas, notas, histórico e opções ficam só no seu navegador (permissão `storage`). As notas ficam fora do alcance da página do X. Fotos e vídeos são baixados dos servidores do próprio X, e o print da aba só é tirado quando você clica no botão (permissão `activeTab`). Os arquivos salvos não incluem nada da sua conta, como as suas curtidas.

## Como funciona (resumo técnico)

- O X novo guarda as contas da tela em um banco na memória da página (Relay). O `content.js` chega nele pelos componentes React e procura o usuário pelo `@` visível.
- No X antigo, o usuário é lido das propriedades dos componentes, e só vale se o `@` for o mesmo da tela.
- A linha do `@` é reconhecida pelo formato, não por nomes internos do X, então menções no meio do texto ficam sem botão.
- O post é lido do mesmo banco, por uma lista fechada de campos. O `save.js` monta a imagem, o PDF e o ZIP no próprio navegador, sem bibliotecas.
- Os botões só entram depois que o X termina de montar a página, e um `MutationObserver` olha apenas o que foi adicionado.

## Estrutura

```
├── manifest.json   # Manifest V3
├── content.js      # Botões, busca do ID e leitura do post (roda na página do X)
├── content.css     # Visual dos botões e do aviso
├── bridge.js       # Menu de salvar, notas, etiquetas e avisos
├── save.js         # Gera imagem, PDF, página, texto, dados e ZIP
├── keys.js         # Protege o que você digita dos atalhos do X
├── background.js   # Guarda contas e histórico; atalhos do teclado
├── popup.html      # Janela da extensão
├── popup.css
├── popup.js
├── _locales/       # Textos em português e inglês
├── icons/          # Ícones nos tamanhos do navegador
└── tests/          # node tests/run.mjs e node tests/save.mjs
```

## Links

- GitHub: [github.com/Meresye](https://github.com/Meresye)
- X: [@Meresye](https://x.com/Meresye)

---

Feito por Meresye. Se algum botão não aparecer em alguma parte do X, é só reportar.
