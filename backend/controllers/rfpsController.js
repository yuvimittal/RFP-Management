// controllers/rfpsController.js
const Rfp = require('../models/rfp');
const Vendor = require('../models/vendor');
const Proposal = require('../models/proposal');
const { extractRfpFromText, compareProposals } = require('../services/openai');
const { sendRfpEmail } = require('../services/email');

async function createFromText(req, res) {
  try {
    const { text, title } = req.body;
    if (!text) return res.status(400).json({ ok: false, error: 'text is required' });

    // call OpenAI to extract structured RFP
    const structured = await extractRfpFromText(text);
    const rfp = await Rfp.create({
      title: title || structured.title || 'RFP',
      description: text,
      structured
    });
    res.status(201).json({ ok: true, rfp });
  } catch (err) {
    console.error('rfps.createFromText', err);
    res.status(500).json({ ok: false, error: 'Failed to create RFP' });
  }
}

async function list(req, res) {
  try {
    const rfps = await Rfp.find().sort({ createdAt: -1 }).limit(200);
    res.json({ ok: true, rfps });
  } catch (err) {
    console.error('rfps.list', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

async function getOne(req, res) {
  try {
    const { id } = req.params;
    const rfp = await Rfp.findById(id).populate('vendors');
    if (!rfp) return res.status(404).json({ ok: false, error: 'RFP not found' });
    const proposals = await Proposal.find({ rfpId: id }).populate('vendorId');
    res.json({ ok: true, rfp, proposals });
  } catch (err) {
    console.error('rfps.getOne', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

async function sendToVendors(req, res) {
  try {
    const { id } = req.params;
    const { vendorIds } = req.body;
    if (!Array.isArray(vendorIds) || !vendorIds.length) {
      return res.status(400).json({ ok: false, error: 'vendorIds array required' });
    }
    const rfp = await Rfp.findById(id);
    if (!rfp) return res.status(404).json({ ok: false, error: 'RFP not found' });

    const vendors = await Vendor.find({ _id: { $in: vendorIds } });
    const sent = [];
    for (const v of vendors) {
      try {
        await sendRfpEmail({ to: v.email, rfp, rfpId: rfp._id });
        sent.push(v.email);
      } catch (e) {
        console.warn('failed send to', v.email, e.message);
      }
    }
    rfp.status = 'sent';
    rfp.vendors = vendorIds;
    await rfp.save();
    res.json({ ok: true, sent });
  } catch (err) {
    console.error('rfps.sendToVendors', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

async function compare(req, res) {
  try {
    const { id } = req.params;
    const rfp = await Rfp.findById(id);
    if (!rfp) return res.status(404).json({ ok: false, error: 'RFP not found' });
    const proposals = await Proposal.find({ rfpId: id });
    const comparison = await compareProposals({ rfpStructured: rfp.structured, proposals });
    res.json({ ok: true, comparison });
  } catch (err) {
    console.error('rfps.compare', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

module.exports = {
  createFromText,
  list,
  getOne,
  sendToVendors,
  compare
};
