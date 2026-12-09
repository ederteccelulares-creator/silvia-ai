# Silvia IA — módulo operador do Windows 10

## Objetivo
Adicionar um companheiro instalável no Windows 10 para executar tarefas locais solicitadas por voz ou texto, mantendo o site como interface de conversa e painel. Este módulo é independente de Edertec OS Pro e Eparts.

## Estado verificado do projeto
- O site atual usa React, TypeScript e Vite.
- O Supabase já é usado para autenticação, conversas, mensagens, memórias, lembretes e agenda.
- A função silvia-chat declara explicitamente que, nesta versão, não executa ações externas.
- O README informa que a ativação por palavra-chave em segundo plano não é garantida pelo navegador e que a voz atual é manual.
- Portanto, o controle do Windows deve ser um componente novo, não uma promessa baseada apenas no site.

## Arquitetura proposta
1. **Site Silvia**: interface de conversa, histórico, memória, tarefas e painel de atividade.
2. **Silvia Desktop Agent**: aplicativo instalado no Windows 10, iniciado pelo usuário e conectado somente ao endereço local 127.0.0.1.
3. **Adaptadores de ação**: navegador (Playwright), automação de interface Windows (UI Automation) e operações de arquivos em pastas autorizadas.
4. **Camada de segurança**: lista explícita de ações permitidas, confirmação para ações externas ou destrutivas, registro local de atividades e botão imediato de pausa.

## Tecnologias candidatas
- Agente local: Python 3.11+ com FastAPI e empacotamento PyInstaller.
- Navegador: Playwright, começando por abrir páginas, pesquisar, ler resultados e preencher formulários sem enviar.
- Aplicativos Windows: pywinauto/UI Automation para operações que não sejam melhor resolvidas pelo navegador.
- Integração com o site: API local em 127.0.0.1, pareamento explícito e token local aleatório; nunca expor a API do agente na rede pública.
- Inicialização: aplicativo na bandeja do Windows, com estado conectado/desconectado e botão de pausa.

## Regras obrigatórias de segurança
- Não oferecer execução arbitrária de comandos de terminal, PowerShell ou scripts enviados pelo modelo.
- Não ler senhas, cookies, tokens, carteiras ou dados de autenticação do navegador.
- Não executar pagamentos, compras, exclusões, publicações ou envio de mensagens sem confirmação humana imediatamente antes da ação.
- Começar com permissões mínimas: abrir navegador, abrir URL, pesquisar e apresentar prévia.
- Restringir leitura e escrita de arquivos às pastas escolhidas pelo usuário.
- Validar origem, pareamento, tamanho e tipo de cada pedido; aplicar limite de tempo e permitir cancelar.
- Mostrar o que será feito e manter histórico local sem registrar conteúdo sensível.

## Etapas de entrega e testes
### Fase 1 — prova local
- Criar agente que inicia e encerra corretamente no Windows 10.
- Testar conexão local autenticada entre site e agente.
- Implementar somente abrir navegador, abrir URL e pesquisar.
- Testar cancelamento, desconexão, bloqueio de origem e ausência de acesso quando o agente está fechado.

### Fase 2 — operador assistido
- Ler páginas e resumir conteúdo visível.
- Preencher formulários em modo de prévia, sem enviar.
- Adicionar automação de aplicativos Windows por UI Automation.
- Exigir confirmação para cada ação de maior impacto.

### Fase 3 — voz
- Adicionar ativação local pelo nome Silvia, com indicador visual e opção de desligar.
- Não depender de uma aba do navegador ficar permanentemente aberta para escuta.
- Medir CPU, memória e custo de IA; enviar áudio à nuvem somente quando necessário e autorizado.

### Fase 4 — instalador e distribuição
- Gerar instalador assinado quando houver certificado disponível; até lá, documentar claramente o aviso do Windows.
- Atualização controlada, opção de desinstalar e restauração da versão anterior.
- Testar em Windows 10 real antes de declarar compatibilidade.

## Critérios de aceite
- O site não consegue controlar o computador se o agente não estiver instalado, pareado e aberto.
- O agente só aceita conexões locais autenticadas.
- Comandos não permitidos são recusados e explicados.
- Ações sensíveis sempre param para confirmação.
- Cada função tem teste reproduzível e resultado verificável.
- Nenhuma alteração é feita nos projetos Edertec OS Pro/Eparts nem nos bancos deles.

## Próximo passo técnico
Criar o esqueleto do agente local e um teste de conexão autenticada; só depois conectar os primeiros comandos de navegador. Não habilitar execução geral de mouse/teclado nem wake word contínuo antes de concluir a camada de segurança.
