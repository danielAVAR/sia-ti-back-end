import 'dotenv/config';

const UMBRAL_POR_DEFECTO = 0.75;
const TOP_K_POR_DEFECTO = 5;
const TIEMPO_ESPERA_POR_DEFECTO_MS = 30000;

export const configuracionIA = Object.freeze({
  n8nWebhookUrl: (process.env.N8N_WEBHOOK_URL || '').replace(/\/+$/, ''),
  n8nWebhookSecret: process.env.N8N_WEBHOOK_SECRET || '',
  n8nTimeoutMs: Number(process.env.N8N_TIMEOUT_MS || TIEMPO_ESPERA_POR_DEFECTO_MS),
  similarityThreshold: Number(process.env.SIMILARITY_THRESHOLD || UMBRAL_POR_DEFECTO),
  topK: Number(process.env.TOP_K || TOP_K_POR_DEFECTO),
});
