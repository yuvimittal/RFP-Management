// config/index.js
require('dotenv').config();

const getEnv = (k, fallback) => {
  const v = process.env[k];
  if (v === undefined || v === '') return fallback;
  if (typeof fallback === 'number') return Number(v);
  return v;
};

module.exports = {
  port: getEnv('PORT', 4000),
  mongoUri: getEnv('MONGO_URI', 'mongodb://localhost:27017/rfpdb'),
  openaiKey: getEnv('OPENAI_API_KEY', ''),
  openaiModel: getEnv('OPENAI_MODEL', 'gpt-4o-mini'),
  smtp: {
    host: getEnv('SMTP_HOST', ''),
    port: getEnv('SMTP_PORT', 587),
    user: getEnv('SMTP_USER', ''),
    pass: getEnv('SMTP_PASS', '')
  },
  fromEmail: getEnv('FROM_EMAIL', 'procurements@example.com'),
  inboundSharedSecret: getEnv('INBOUND_SHARED_SECRET', ''),
  // app-level defaults
  aiDefaults: {
    maxTokens: getEnv('AI_MAX_TOKENS', 1200)
  }
};
