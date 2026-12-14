# Ligando a nuvem e o catálogo online

O app continua funcionando sem nada disso (dados só no aparelho). Depois destes passos, ele ganha **login**, **sincronização entre aparelhos** e o **catálogo online** de cada salão. Leva uns 15 minutos e é tudo gratuito para começar.

## 1. Criar o banco no Supabase

1. Crie uma conta em [supabase.com](https://supabase.com) e clique em **New project**.
   - Nome: `meu-salao`
   - Região: **South America (São Paulo)**
   - Guarde a senha do banco num lugar seguro (o app não usa, mas o Supabase pede).
2. Com o projeto aberto, vá em **SQL Editor › New query**, cole todo o arquivo [`supabase/schema.sql`](../supabase/schema.sql) e clique em **Run**. Deve aparecer "Success".
   - Quando o app for atualizado, é só rodar o arquivo de novo: ele não apaga nada.
3. Em **Project Settings › API** (ou **Connect**), copie:
   - **Project URL** (algo como `https://abcd1234.supabase.co`)
   - **Publishable key** (ou "anon public"). É uma chave feita para ficar no app; a segurança vem das regras do banco.

## 2. Publicar o app na Vercel

1. Crie uma conta em [vercel.com](https://vercel.com) entrando com o GitHub.
2. **Add New › Project**, escolha o repositório `meu-salao`. A Vercel reconhece que é Vite.
3. Em **Environment Variables**, cadastre:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = a Publishable key
4. Clique em **Deploy**. O endereço fica algo como `meu-salao.vercel.app`, e cada catálogo fica em `meu-salao.vercel.app/nome-do-salao`.

(Na Netlify funciona igual: o arquivo `public/_redirects` já está pronto.)

## 3. Ajustar o login no Supabase

Em **Authentication › URL Configuration**:

- **Site URL**: o endereço da Vercel, ex.: `https://meu-salao.vercel.app`
- **Redirect URLs**: adicione `https://meu-salao.vercel.app/**`

Isso faz os links de "confirmar e-mail" e "esqueci minha senha" voltarem para o app.

Dica: em **Authentication › Emails** dá para traduzir os e-mails de confirmação para português. O envio gratuito do Supabase tem limite de poucos e-mails por hora; quando tiver muitas usuárias, vale ligar um serviço de e-mail próprio (Resend, por exemplo) em **SMTP Settings**.

## Como funciona por dentro

| Parte | Onde fica | Quem acessa |
| --- | --- | --- |
| Dados do salão (clientes, agenda, finanças, estoque) | tabela `saloes`, um registro por conta | só a dona |
| Catálogo (nome, fotos, serviços escolhidos, horários) | tabela `catalogos` | qualquer pessoa, se estiver publicado |
| Horários ocupados | dentro do catálogo, **sem nomes** | qualquer pessoa |
| Pedidos de horário | tabela `pedidos` | a cliente só cria (pela função `fazer_pedido`); só a dona lê e responde |
| Fotos | Storage, pasta `catalogo/<id da dona>/` | todas veem; só a dona envia ou apaga |

- **Sincronização:** o app salva no aparelho na hora e envia para a nuvem quando tem internet. Se dois aparelhos mexerem ao mesmo tempo, as mudanças são juntadas item a item (uma cliente nova num aparelho e um pagamento no outro ficam os dois). Se a mesma coisa for alterada nos dois, vale a última que foi enviada.
- **Pedidos:** a função `fazer_pedido` confere no servidor o serviço, o preço, a duração, o dia de funcionamento, o expediente, a antecedência mínima e se o horário continua livre. Também limita a 3 pedidos pendentes por telefone e 30 pedidos por hora por salão, contra spam.
- **Plano gratuito do Supabase:** o projeto "dorme" depois de 7 dias sem nenhum acesso e acorda no painel. Com o app em uso isso não acontece.

## Testando no computador

```bash
cp .env.example .env.local   # e preencha com a URL e a chave
npm run dev
```

O catálogo de teste abre em `http://localhost:5173/<link-do-salao>`.
