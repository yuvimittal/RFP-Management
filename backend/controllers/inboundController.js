// controllers/inboundController.js
const formidable = require('formidable');
const fs = require('fs');
const Vendor = require('../models/vendor');
const Rfp = require('../models/rfp');
const Proposal = require('../models/proposal');
const { parseVendorProposal } = require('../services/openai');
const { extractTextFromPdfBuffer } = require('../utils/pdf-text');

async function receiveWebhook(req, res) {
  try {
    // handle multipart/form-data (attachments) and JSON both
    if (req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) {
      const form = formidable({ multiples: true });
      form.parse(req, async (err, fields, files) => {
        if (err) return res.status(400).json({ ok: false, error: err.message });

        const from = fields.from || fields.From || '';
        const subject = fields.subject || fields.Subject || '';
        const text = fields.text || fields.text_plain || fields['text'] || '';

        // extract RFP id: subject tag [RFP-<id>] or X-RFP-ID header
        const m = subject.match(/RFP-([a-f0-9]{24})/i) || subject.match(/RFP-(\\w+)/i);
        const rfpId = (m && m[1]) || (fields['headers'] && fields['headers']['x-rfp-id']) || null;
        if (!rfpId) return res.status(400).json({ ok: false, error: 'RFP id not found in subject or headers' });

        const rfp = await Rfp.findById(rfpId);
        if (!rfp) return res.status(404).json({ ok: false, error: 'RFP not found' });

        // read attachments text if present
        let attachmentsText = '';
        if (files && Object.keys(files).length) {
          for (const k of Object.keys(files)) {
            const f = files[k];
            try {
              const buf = fs.readFileSync(f.path);
              if (f.mimetype === 'application/pdf' || f.type === 'application/pdf') {
                attachmentsText += await extractTextFromPdfBuffer(buf);
              } else {
                attachmentsText += `\\n[attachment:${f.name}]\\n`;
              }
            } catch (ex) {
              console.warn('attachment read error', f.name, ex.message);
            }
          }
        }

        const fromEmail = (from.match(/<(.+)>/) && from.match(/<(.+)>/)[1]) || from;
        let vendor = await Vendor.findOne({ email: fromEmail });
        if (!vendor) vendor = await Vendor.create({ name: fromEmail, email: fromEmail });

        const parsed = await parseVendorProposal({ rfpStructured: rfp.structured, subject, body: text, attachmentsText });
        const proposal = await Proposal.create({
          rfpId: rfp._id,
          vendorId: vendor._id,
          rawEmail: { from, subject, text },
          parsed,
          createdAt: new Date()
        });

        rfp.status = 'responses';
        await rfp.save();
        res.json({ ok: true, proposalId: proposal._id, parsed });
      });
    } else {
      // JSON body (common with some webhook providers)
      const { from, subject, text } = req.body;
      const m = subject && subject.match(/RFP-([a-f0-9]{24})/i);
      const rfpId = (m && m[1]) || (req.headers['x-rfp-id'] || null);
      if (!rfpId) return res.status(400).json({ ok: false, error: 'RFP id not found' });
      const rfp = await Rfp.findById(rfpId);
      if (!rfp) return res.status(404).json({ ok: false, error: 'RFP not found' });
      const fromEmail = (from && from.match && from.match(/<(.+)>/) && from.match(/<(.+)>/)[1]) || from;
      let vendor = await Vendor.findOne({ email: fromEmail });
      if (!vendor) vendor = await Vendor.create({ name: fromEmail, email: fromEmail });

      const parsed = await parseVendorProposal({ rfpStructured: rfp.structured, subject, body: text, attachmentsText: '' });
      const proposal = await Proposal.create({
        rfpId: rfp._id,
        vendorId: vendor._id,
        rawEmail: { from, subject, text },
        parsed,
        createdAt: new Date()
      });
      rfp.status = 'responses'; await rfp.save();
      res.json({ ok: true, proposalId: proposal._id, parsed });
    }
  } catch (err) {
    console.error('inbound.receiveWebhook error', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

module.exports = { receiveWebhook };
