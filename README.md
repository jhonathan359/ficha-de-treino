# Ficha de treino

App de academia feito pra usar no celular durante o treino, pra uma pessoa ou pra duas que treinam juntas.

- Rotina semanal com fichas (ABC pronta, editável), ou rotação A, B, C… sem dia fixo
- Registro de séries com carga e repetições, mostrando o que você fez da última vez
- **Progressão automática**: o app diz quando subir carga, ganhar rep ou série, segurar ou recalibrar (e já preenche a meta)
- **Pra dois**: cada um com login, ficha e histórico; a semana é dos dois; quem chega depois cai no treino que o outro começou; o card mostra o que o outro faz na mesma máquina ("Juntos") e quem termina antes faz cardio até o outro acabar
- Timer de descanso, biblioteca com passo a passo, ilustrações (Everkinetic), boneco animado próprio e vídeo do YouTube ou enviado por vocês
- **Coach** por chat (Claude), que conhece as fichas dos dois
- Progresso: 1RM estimado, recordes, séries por músculo e histórico
- PWA: instala no celular e funciona offline

## Três jeitos de rodar (escolhidos sozinhos)

| Onde | Login | Dados | Coach | Vídeo enviado |
|---|---|---|---|---|
| Só os arquivos (GitHub Pages, `npm run dev`) | PIN do `config.js` | no aparelho (os dois perfis podem dividir o celular) | não | não |
| Artifact no claude.ai | PIN do `config.js` | banco do artifact (os dois veem) | Claude do próprio claude.ai | sim |
| Vercel + Supabase | e-mail e senha | Supabase, em tempo real | `/api/chat` com a sua chave | sim (Storage) |

## Configurar (`config.js`)

Nomes, PINs, e-mails e modo de cada um: `std` (progressão dupla) ou `base` (começando agora: reps → séries → carga). O PIN só separa perfis: quem abre o código vê. Login de verdade é o do Supabase.

## Subir na Vercel com Supabase

1. **Supabase:** crie um projeto. No `supabase/schema.sql`, troque os dois e-mails de exemplo (`ele@exemplo.com`, `ela@exemplo.com`) pelos de vocês e rode no SQL Editor. Só esses e-mails leem e gravam os dados.
2. Em *Authentication > Providers > Email*, desligue "Allow new users to sign up".
3. Em *Authentication > Users*, crie as duas contas (e-mail e senha).
4. **config.js:** preencha `supabase.url`, `supabase.anonKey` (*Project Settings > API*) e o `email` de cada um. A anon key é pública por natureza: quem protege os dados são as regras do `schema.sql`.
5. **Vercel:** importe o repositório (sem framework, sem build). Em *Settings > Environment Variables*:
   - `ANTHROPIC_API_KEY`: sua chave da API da Anthropic (nunca no código)
   - `SUPABASE_URL` e `SUPABASE_ANON_KEY`: os mesmos do `config.js`
   - `CASAL_EMAILS`: os dois e-mails separados por vírgula (só eles usam o coach e gastam a chave)
   - `ANTHROPIC_MODEL` (opcional, padrão `claude-sonnet-5-5`)
6. Deploy. Com o Supabase preenchido, o PIN deixa de valer e o login vira e-mail e senha.

Quem já usava o app no celular: no primeiro login, os dados antigos daquele aparelho ficam com quem entrar primeiro e sobem pra nuvem sozinhos.

## Rodar local
```bash
npm run dev      # abre em http://localhost:8080
npm install && npx playwright install chromium
npm test         # testes ponta a ponta (inclui dois aparelhos com um Supabase falso)
```
