# Silvia Desktop Agent — prova local

Primeiro protótipo do companheiro instalável para Windows 10. Nesta etapa ele oferece somente:
- estado de saúde local;
- verificação autenticada do pareamento;
- abertura de um endereço HTTP/HTTPS no navegador padrão.

**Ainda não controla mouse/teclado, não lê arquivos, não executa comandos de terminal e não possui ativação por voz.** Essas capacidades só entram após testes e confirmação de segurança.

## Requisitos
- Windows 10 atualizado;
- Python 3.11 ou superior.

## Executar para teste
Abra o PowerShell nesta pasta e execute:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
py agent.py
```

O agente escuta exclusivamente em `127.0.0.1:8765`. Na primeira execução, gera um token aleatório e guarda em `%LOCALAPPDATA%\SilviaAI\agent.token`. O token aparece no terminal para permitir pareamento manual futuro. Não envie esse token a ninguém.

## Testes locais
Em outro PowerShell:

```powershell
Invoke-RestMethod http://127.0.0.1:8765/health
```

A rota de abertura do navegador exige o token:

```powershell
$token = Get-Content "$env:LOCALAPPDATA\SilviaAI\agent.token" -Raw
$headers = @{ Authorization = "Bearer $($token.Trim())" }
$body = @{ url = "https://www.google.com" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8765/v1/browser/open -Headers $headers -ContentType "application/json" -Body $body
```

## Limites desta prova
- Não é ainda um instalador; é um protótipo executado pelo Python.
- A integração com o site ainda não foi ligada.
- O navegador pode solicitar permissão para o site acessar a rede local, conforme a versão e as políticas do navegador.
- CORS não substitui autenticação; todas as rotas de ação exigem token aleatório.
- Para publicar a integração, será necessário implementar uma tela de pareamento no site, proteção contra pedidos repetidos, cancelamento e confirmação explícita antes de ações sensíveis.
- O token é um segredo local. Não o coloque no GitHub, no Supabase, em capturas de tela ou em mensagens.

## Segurança
O serviço só faz bind em loopback, rejeita esquemas diferentes de HTTP/HTTPS e não aceita comandos arbitrários. Não use encaminhamento de porta nem exponha a porta 8765 à rede.
