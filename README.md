# SILVIA AI

Assistente pessoal independente, em português do Brasil.

## Stack inicial
- React + TypeScript + Vite
- Interface responsiva, preparada para PWA
- Voz no navegador (quando suportada)
- Integração Supabase será conectada após configurar autenticação e políticas RLS

## Desenvolvimento
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Segurança
- Não enviar chaves privadas para o frontend.
- Não versionar arquivos `.env`.
- Toda informação pessoal deverá ser protegida por autenticação e RLS no Supabase.
- A frase de ativação em segundo plano não é garantida por navegadores/PWA; esta primeira versão usa ativação manual de voz.
### Segredos da função de chat

No painel Supabase, abra **Edge Functions → Secrets** e adicione `OPENAI_API_KEY`. Opcionalmente adicione `OPENAI_MODEL` para escolher outro modelo compatível. Não adicione a chave em `.env.example`, no frontend ou em arquivos versionados.
