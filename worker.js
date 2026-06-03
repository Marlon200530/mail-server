import 'dotenv/config';
import nodemailer from 'nodemailer';
import { Worker } from 'bullmq';
import { EMAIL_QUEUE_NAME, getRedisConnection } from './queue.js';
import { renderAdemoEmailHtml } from './emailTemplate.js';

const requiredEnv = [
  'REDIS_URL',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'MAIL_FROM',
];

const missingEnv = requiredEnv.filter((key) => !process.env[key]);

if (missingEnv.length > 0) {
  console.error(`Missing environment variables: ${missingEnv.join(', ')}`);
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
});

const worker = new Worker(
  EMAIL_QUEUE_NAME,
  async (job) => {
    const { to, subject, html, text } = job.data;

    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to,
      subject,
      html: renderAdemoEmailHtml({
        title: subject,
        preheader: text,
        html,
        text,
      }),
      text,
    });

    return {
      messageId: info.messageId,
    };
  },
  {
    connection: getRedisConnection({ worker: true }),
    concurrency: Number(process.env.EMAIL_WORKER_CONCURRENCY || 5),
  },
);

worker.on('completed', (job, result) => {
  console.log(`Email job ${job.id} completed: ${result.messageId}`);
});

worker.on('failed', (job, error) => {
  console.error(`Email job ${job?.id} failed:`, error.message);
});

async function shutdown() {
  console.log('Stopping email worker...');
  await worker.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log(`ADEMO Email Worker listening on queue ${EMAIL_QUEUE_NAME}`);
