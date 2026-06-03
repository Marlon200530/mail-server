# ADEMO Email Service

API simples para enfileirar e enviar e-mails via SMTP, criada para o projecto ADEMO Eleitoral e preparada para hospedagem no Render com Redis Cloud e BullMQ.

## Requisitos

- Node.js 18 ou superior
- Redis Cloud ou outro Redis compatível
- Conta SMTP configurada

## Rodar localmente

Instale as dependências:

```bash
npm install
```

Crie o arquivo `.env` a partir do exemplo:

```bash
cp .env.example .env
```

Preencha as variáveis reais no `.env`:

```env
PORT=4000
REDIS_URL=redis://default:senha@host:6379
REDIS_CONNECT_TIMEOUT_MS=10000
EMAIL_QUEUE_ATTEMPTS=3
EMAIL_QUEUE_BACKOFF_MS=5000
EMAIL_WORKER_CONCURRENCY=5
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=email@dominio.com
SMTP_PASS=senha_ou_app_password
MAIL_FROM=ADEMO Eleitoral <email@dominio.com>
```

Inicie o servidor:

```bash
npm start
```

Em outro terminal, inicie o worker:

```bash
npm run worker
```

Teste o health check:

```bash
curl http://localhost:4000/health
```

Resposta esperada:

```json
{
  "status": "ok"
}
```

## Configurar no Render

Use dois serviços no Render apontando para o mesmo repositório.

### Web Service

- Environment: Node
- Build Command: `npm install`
- Start Command: `npm start`

### Background Worker

- Environment: Node
- Build Command: `npm install`
- Start Command: `npm run worker`

### Variáveis de ambiente

Adicione as mesmas variáveis no Web Service e no Background Worker:

```env
REDIS_URL=redis://default:senha@host:6379
REDIS_CONNECT_TIMEOUT_MS=10000
EMAIL_QUEUE_ATTEMPTS=3
EMAIL_QUEUE_BACKOFF_MS=5000
EMAIL_WORKER_CONCURRENCY=5
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=email@dominio.com
SMTP_PASS=senha_ou_app_password
MAIL_FROM=ADEMO Eleitoral <email@dominio.com>
```

Não é necessário definir `PORT` no Render, porque a plataforma injeta essa variável automaticamente.

Se a Redis Cloud fornecer uma URL com TLS, use o formato `rediss://...`.

## Endpoints

### `GET /`

```json
{
  "service": "ADEMO Email Service",
  "status": "online"
}
```

### `GET /health`

```json
{
  "status": "ok"
}
```

### `POST /send-email`

Valida o payload, adiciona o e-mail à fila Redis e responde imediatamente com `202 Accepted`. O envio real é feito pelo `worker.js`.

O campo `html` deve conter apenas o conteúdo da mensagem. O worker coloca esse conteúdo automaticamente dentro do layout visual ADEMO usado pelo backend Laravel: cabeçalho vermelho, card branco e rodapé automático.

Exemplo de envio:

```bash
curl -X POST http://localhost:4000/send-email \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d '{
    "to": "email@destino.com",
    "subject": "Assunto",
    "html": "<p>Mensagem HTML</p>",
    "text": "Mensagem texto"
  }'
```

Exemplo de resposta de sucesso:

```json
{
  "status": "queued",
  "jobId": "1",
  "message": "E-mail adicionado à fila."
}
```

Exemplo de erro por payload inválido:

```json
{
  "error": "Invalid payload",
  "message": "Informe to, subject e pelo menos html ou text."
}
```

Exemplo de erro seguro quando o envio falha:

```json
{
  "error": "Email could not be queued.",
  "message": "Ocorreu um erro ao adicionar o e-mail à fila."
}
```

## Filas

- A API usa BullMQ para adicionar jobs na fila `ademo-email-queue`.
- O worker processa a fila em segundo plano e envia os e-mails com Nodemailer.
- `EMAIL_QUEUE_ATTEMPTS` define quantas vezes um envio será tentado.
- `EMAIL_QUEUE_BACKOFF_MS` define o intervalo inicial entre tentativas.
- `EMAIL_WORKER_CONCURRENCY` define quantos e-mails o worker pode processar em paralelo.

## Segurança

- As credenciais SMTP devem ficar apenas em variáveis de ambiente.
- A URL do Redis deve ficar apenas em variáveis de ambiente.
- O arquivo `.env` é ignorado pelo Git.
- O código não contém senhas reais.
- O Nodemailer usa timeout de conexão, saudação e socket para evitar pedidos presos indefinidamente.
