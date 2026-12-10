# Silvia para Windows 10 — arquitetura e etapas

## Objetivo

Entregar um aplicativo instalável no Windows 10 que reutilize a interface React e os serviços online da Silvia, acrescentando capacidades locais de computador. O site continua funcionando normalmente.

## Arquitetura escolhida

- **Interface compartilhada:** React + TypeScript + Vite, já existente em `src/`.
- **Aplicativo desktop:** Tauri 2, com instalador para Windows.
- **Serviços online:** Supabase atual do projeto Silvia. Não criar outro projeto nem alterar Edge Functions nesta etapa.
- **Capacidades locais:** comandos nativos do Tauri, expostos por uma camada pequena e validada. O site não recebe essas permissões.
- **Sincronização:** conversas, agenda, lembretes e preferências permanecem no Supabase e podem ser acessados pelo site e pelo desktop após login.

## Segurança obrigatória

1. Não permitir execução arbitrária de comandos recebidos da IA.
2. Criar ações locais específicas e permitidas (por exemplo, abrir um aplicativo conhecido ou abrir uma pasta escolhida pelo usuário).
3. Pedir confirmação antes de ações destrutivas, envio de mensagens, exclusão ou alteração de arquivos.
4. Mostrar claramente quando a Silvia estiver usando acesso ao computador.
5. Começar com permissões desativadas e permitir que o usuário habilite cada capacidade.
6. Nunca colocar chaves secretas do Supabase no frontend ou no instalador. Usar apenas a chave pública apropriada no cliente e manter segredos no servidor.

## Etapas de implementação

### Etapa 1 — preparar desktop sem afetar o site
- Adicionar a estrutura Tauri 2 ao mesmo repositório.
- Manter o build e o deploy do GitHub Pages funcionando.
- Criar uma compilação Windows no GitHub Actions para gerar o instalador.
- Não habilitar automação de mouse/teclado ainda.

### Etapa 2 — integração local segura
- Implementar um pequeno conjunto de ações locais com permissões explícitas.
- Começar por abrir programas e pastas escolhidos pelo usuário.
- Registrar o resultado das ações e apresentar erros de forma compreensível.

### Etapa 3 — assistência visual e automação
- Adicionar captura de tela somente após consentimento explícito.
- Implementar automação de mouse/teclado com confirmação e limites.
- Incluir botão para interromper imediatamente qualquer automação.

### Etapa 4 — voz e inicialização
- Ativação por “Silvia”, com opção de ligar/desligar o microfone.
- Inicialização com o Windows somente se o usuário ativar essa opção.
- Gerar instalador assinado quando houver certificado de assinatura disponível.

## Estado atual

O repositório já contém a aplicação web React/Vite e a integração Supabase. O aplicativo Tauri, o instalador Windows e o agente local ainda não foram implementados. O GitHub Pages publica somente a versão web.
