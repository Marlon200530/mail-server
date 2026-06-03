import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createEmailQueue } from './queue.js';

const app = express();
const port = process.env.PORT || 4000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const requiredEnv = [
  'REDIS_URL',
];

const missingEnv = requiredEnv.filter((key) => !process.env[key]);
const emailQueue = createEmailQueue();

function isEmailPayloadValid(payload) {
  return Boolean(
    payload &&
      typeof payload.to === 'string' &&
      payload.to.trim() &&
      typeof payload.subject === 'string' &&
      payload.subject.trim() &&
      ((typeof payload.html === 'string' && payload.html.trim()) ||
        (typeof payload.text === 'string' && payload.text.trim())),
  );
}

app.get('/', (_req, res) => {
  res.json({
    service: 'ADEMO Email Service',
    status: 'online',
  });
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
  });
});

app.post('/send-email', async (req, res, next) => {
  if (missingEnv.length > 0) {
    return res.status(500).json({
      error: 'Email service is not configured.',
    });
  }

  if (!isEmailPayloadValid(req.body)) {
    return res.status(422).json({
      error: 'Invalid payload',
      message: 'Informe to, subject e pelo menos html ou text.',
    });
  }

  const { to, subject, html, text } = req.body;

  try {
    const job = await emailQueue.add('send-email', {
      to: to.trim(),
      subject: subject.trim(),
      html,
      text,
    });

    return res.status(202).json({
      status: 'queued',
      jobId: job.id,
      message: 'E-mail adicionado à fila.',
    });
  } catch (error) {
    return next(error);
  }
});

app.use((err, _req, res, _next) => {
  console.error('Email service error:', err);

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON',
      message: 'O corpo da requisição deve ser um JSON válido.',
    });
  }

  return res.status(500).json({
    error: 'Email could not be queued.',
    message: 'Ocorreu um erro ao adicionar o e-mail à fila.',
  });
});

app.listen(port, () => {
  console.log(`ADEMO Email Service running on port ${port}`);
});
