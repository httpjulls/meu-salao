# Meu Salão

**Beleza que organiza e cresce.** App para profissionais da beleza cuidarem da agenda, das clientes, do estoque e das finanças num lugar só, com a **Glow**, assistente virtual que registra tudo a partir de uma frase.

![Telas do Meu Salão](docs/preview.png)

## Stack

- **PWA mobile-first** com React 19 + TypeScript + Vite. Abre no navegador do celular e pode ser instalada na tela inicial ("Adicionar à tela de início"). Funciona sem internet.
- Dados guardados no próprio aparelho (`localStorage`), funcionando sem internet. Com uma conta, tudo é sincronizado na nuvem ([Supabase](https://supabase.com)) e dá para usar no celular e no computador.
- **Catálogo online por salão** em `/<link-do-salao>`, com pedidos de horário que caem na Agenda. Como ligar a nuvem e publicar: [docs/nuvem.md](docs/nuvem.md).
- Ícones [Lucide](https://lucide.dev), fontes do manual de marca (Unbounded, Sora e Plus Jakarta Sans) empacotadas via Fontsource.
- Se no futuro precisar publicar nas lojas, dá para empacotar a mesma base com Capacitor.

## Rodando

```bash
npm install
npm run dev      # desenvolvimento em http://localhost:5173
npm run build    # gera a versão final em dist/
npm run preview  # serve a versão final
```

## O que tem nesta primeira versão

Seguindo a "Primeira versão" do plano de ideias:

| Área | O que faz |
| --- | --- |
| **Glow** (centro da barra) | Entende frases como "Atendi Camila, pagou 35 no Pix e fez manicure", mostra um cartão para revisar (cliente, serviços, valor, forma de pagamento) e só registra depois da confirmação. Também responde "quanto faturei?", "quem está devendo?", "agenda de amanhã", "o que está acabando?", "quem precisa voltar?". Aceita áudio quando o navegador oferece reconhecimento de voz. |
| **Início** | Faturamento do mês com progresso da meta, atendimentos e previsto do dia, próximos horários, alertas (estoque, retorno, fiado, aniversários). |
| **Agenda** | Semana com dias marcados, linha do tempo com horários livres e intervalos, novo agendamento, confirmação por WhatsApp com mensagem pronta, concluir e receber, falta e cancelamento. |
| **Clientes** | Ficha com preferências, alergias e cuidados, observações, aniversário e lembrete de retorno; histórico de atendimentos e pagamentos; filtros "Hora do retorno" e "Clientes fiéis". |
| **Finanças** | Lucro líquido, entradas, saídas, meta do mês, serviços que mais rendem por hora, fiado com lembrete gentil por WhatsApp, quem pagou o quê (por forma de pagamento), saídas e "meu salário" (pró-labore). |
| **Estoque** | Produtos por categoria com mínimo e validade, aviso de "acabando", lista de compras para compartilhar. |
| **Tempo de química** | Cronômetros de pausa por cliente, com som e vibração. |
| **Conta e nuvem** (Mais) | Entrar ou criar conta com e-mail e senha, sincronização automática entre aparelhos, "Já tenho conta" nas boas-vindas para trazer os dados para um aparelho novo. |
| **Meu catálogo** (Mais) | Link próprio para Instagram e WhatsApp, capa, logo, galeria, apresentação, endereço, serviços e preços que aparecem, horários de atendimento, regras dos pedidos. |
| **Catálogo público** (`/<link>`) | A cliente vê serviços, fotos e horários, escolhe serviços e um horário livre e pede. O pedido aparece na Agenda para aceitar (vira horário confirmado e cadastra a cliente) ou recusar, com mensagem pronta no WhatsApp. |

O app abre com dados de exemplo para dar para explorar; em **Mais › Ajustes** dá para apagar tudo e começar do zero.

## Identidade visual

Tokens do Manual de Marca v1.0 em `src/index.css`: Rosa pop `#F21885`, Roxo elétrico `#7828D2`, Coral `#FF7849`, Lima `#E2F78B`, Blush `#FFF0F7`, Ameixa `#24132E`; cards com raio de 16–20 px, botões de 48–52 px, microinterações de 150–250 ms e respeito a "reduzir movimento".

### Glow

A mascote muda de expressão conforme a conversa (`src/assets/glow/`):

- **feliz**: boas-vindas, registro concluído, meta batida, respostas positivas;
- **surpresa**: quando pede para revisar algo antes de registrar, ou avisa de estoque e retornos;
- **triste**: quando não entende, quando o registro é cancelado ou quando o assunto é fiado.

### Adesivos

A cartela foi dividida em adesivos individuais (`design/stickers/` em PNG original, `src/assets/stickers/` otimizados). Cada um aparece só na seção do seu assunto:

| Adesivo | Onde aparece |
| --- | --- |
| Meta em progresso / Meta alcançada | Cartão de faturamento no Início e meta em Finanças |
| Lucro no caixa | Lucro em Finanças e confirmação de pagamento |
| Agenda em dia / Calendário | Agenda toda confirmada, dia vazio, novo agendamento |
| Confirmação enviada | Depois de mandar a confirmação por WhatsApp |
| Hora do retorno | Clientes na hora de voltar |
| Cliente fiel | Ficha e filtro de clientes com 10+ atendimentos |
| Hora de repor / Estoque em dia | Alertas de estoque |
| Tempo de química | Cronômetro de química |
| Dona do meu negócio | Menu Mais e "meu salário" |
| Tesoura, secador, tigela, esmalte, cosméticos | Ícones de serviços e produtos |

## Novidades da versão 0.2

- **Ficha técnica do serviço**: quanto de cada produto o serviço gasta, custo por atendimento e aviso quando o preço está abaixo do justo. O estoque baixa sozinho a cada atendimento.
- **Calculadora de custo**: produtos, descartáveis, custos fixos por hora, taxa da maquininha e margem → preço justo e quanto cai na conta em cada forma de pagamento.
- **Finanças**: taxas da maquininha, caixa previsto pela agenda, lucro por hora descontando produto, relatório de crescimento e MEI (DAS e limite anual).
- **Estoque**: registro de compra pela nota fiscal (QR Code + texto da NFC-e), comparador de preços por loja e lista de compras com total.
- **Agenda inteligente**: intervalo de limpeza, sugestões para horário vago, lista de espera com encaixe quando alguém desmarca, sinal via Pix para quem já faltou, pedido de avaliação, horários vazios.
- **Clientes**: ficha de saúde, fidelidade, pacotes e assinaturas, fórmulas de coloração, indicações, galeria antes/depois com autorização de imagem, filtros (retorno, aniversário, sumidas, fiéis).
- **Dia a dia**: conta rápida, calculadora de mistura, checklist de abertura e fechamento, registro de esterilização (exporta planilha).
- **Divulgação**: mensagens prontas, posts de antes e depois para feed e stories, campanhas por data.

## Próximos passos

- Prévia do link do catálogo no WhatsApp e Instagram com a foto e o nome de cada salão.

## App Android (APK)

O app é empacotado para Android com o [Capacitor](https://capacitorjs.com). A cada mudança no `main`, o GitHub Actions (`.github/workflows/android-apk.yml`) gera um APK e publica em **Releases**, pronto para baixar no celular e instalar.

- Gerar na mão: `npm run android:apk` (precisa de Node 24, JDK 21 e Android SDK). O arquivo sai em `android/app/build/outputs/apk/release/`.
- Abrir no Android Studio: `npm run android && npx cap open android`.
- Os ícones e a tela de abertura ficam em `android/app/src/main/res` (feitos a partir de `design/brand/icone.png`).
- Assinatura: por padrão usa `android/app/meusalao-sideload.keystore`, que serve para instalar direto no celular e manter as atualizações. Antes de publicar na Play Store, crie uma chave privada e cadastre nos segredos do repositório: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`.
- Nuvem no APK: o endereço e a publishable key do Supabase ficam em `.env.production`. Para o link do catálogo aparecer certo dentro do app, cadastre `VITE_PUBLIC_URL` (endereço do site na Vercel) em Settings > Secrets and variables > Actions > **Variables**.
