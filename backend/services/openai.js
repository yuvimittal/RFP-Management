const OpenAI = require('openai');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function extractRfpFromText(text) {
  const system = `You are a JSON-only extractor for procurement requests. Respond only with valid JSON matching schema:
{"title":string,"items":[{"name":string,"qty":int,"unit":string,"specs":string}],"budget":{"amount":number,"currency":string},"delivery":{"deadline_days":int,"deadline_date":string|null},"paymentTerms":string,"warranty":string,"notes":string}`;

  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: text }
  ];

  const resp = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages,
    max_tokens: 800
  });

  const raw = resp.choices[0].message.content;

  try {
    return JSON.parse(raw);
  } catch (e) {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    throw new Error('OpenAI returned non-JSON for RFP extraction');
  }
}

async function parseVendorProposal({ rfpStructured, subject, body, attachmentsText }) {
  const system = `You extract pricing and terms from vendor proposals. Output JSON only with schema:
{"lineItems":[{"name":"","qty":0,"unit":"","unitPrice":0,"totalPrice":0,"warranty":"","deliveryLeadDays":null}],"total":0,"currency":"","paymentTerms":"","exclusions":"","aiSummary":"","completenessScore":0}`;

  const userContent = `RFP:
${JSON.stringify(rfpStructured)}

Vendor email subject:
${subject}

Vendor email body:
${body}

Attachments text:
${attachmentsText || ''}`;

  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: userContent }
  ];

  const resp = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages,
    max_tokens: 1200
  });

  const raw = resp.choices[0].message.content;

  try {
    return JSON.parse(raw);
  } catch (e) {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    throw new Error('OpenAI returned non-JSON for proposal parsing');
  }
}

async function compareProposals({
  rfpStructured,
  proposals,
  weights = { price: 0.5, delivery: 0.2, warranty: 0.1, completeness: 0.2 }
}) {
  const totals = proposals.map(p =>
    p.parsed && p.parsed.total ? Number(p.parsed.total) : null
  );

  const validTotals = totals.filter(t => t !== null);
  const min = validTotals.length ? Math.min(...validTotals) : 0;
  const max = validTotals.length ? Math.max(...validTotals) : min;

  function normalizePriceScore(price) {
    if (price == null) return 0;
    if (max === min) return 100;
    const score = 1 - (price - min) / (max - min);
    return Math.round(score * 100);
  }

  const enriched = proposals.map(p => {
    const total = p.parsed?.total ? Number(p.parsed.total) : null;

    const priceScore = normalizePriceScore(total);

    const reqDays = rfpStructured?.delivery?.deadline_days || null;

    const vendorDays =
      p.parsed?.lineItems?.[0]?.deliveryLeadDays !== undefined
        ? Number(p.parsed.lineItems[0].deliveryLeadDays)
        : p.parsed?.deliveryLeadDays
        ? Number(p.parsed.deliveryLeadDays)
        : null;

    let deliveryScore = 0;
    if (reqDays == null || vendorDays == null) {
      deliveryScore = 50;
    } else {
      deliveryScore =
        vendorDays <= reqDays
          ? 100
          : Math.max(0, Math.round(100 - ((vendorDays - reqDays) / reqDays) * 100));
    }

    let warrantyScore = 0;
    const warrantyText =
      p.parsed?.lineItems?.[0]?.warranty || p.parsed?.warranty || '';

    const m = warrantyText.match(/(\d+)\s*(year|yr|months|month)/i);

    if (m) {
      const n = Number(m[1]);
      if (/month/i.test(m[2])) {
        warrantyScore = Math.min(100, Math.round((n / 12) * 100));
      } else {
        warrantyScore = Math.min(100, Math.round((n / 3) * 100));
      }
    } else {
      warrantyScore = warrantyText ? 70 : 30;
    }

    const completeness = p.parsed?.completenessScore
      ? Number(p.parsed.completenessScore)
      : 50;

    const aiScore = Math.round(
      weights.price * priceScore +
        weights.delivery * deliveryScore +
        weights.warranty * warrantyScore +
        weights.completeness * completeness
    );

    return {
      ...p.toObject(),
      priceScore,
      deliveryScore,
      warrantyScore,
      completeness,
      aiScore
    };
  });

  enriched.sort((a, b) => b.aiScore - a.aiScore);

  const ranked = enriched.map(e => ({
    vendorId: e.vendorId,
    aiScore: e.aiScore,
    reason: `Price ${e.priceScore}, Delivery ${e.deliveryScore}, Warranty ${e.warrantyScore}, Completeness ${e.completeness}`
  }));

  return {
    ranked,
    recommendedVendorId: ranked.length ? ranked[0].vendorId : null,
    details: enriched
  };
}

module.exports = { extractRfpFromText, parseVendorProposal, compareProposals };
