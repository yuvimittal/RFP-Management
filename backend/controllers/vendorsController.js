// controllers/vendorsController.js
const Vendor = require('../models/vendor');

async function list(req, res) {
  try {
    const vendors = await Vendor.find().limit(500).sort({ name: 1 });
    res.json({ ok: true, vendors });
  } catch (err) {
    console.error('vendors.list error', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

async function create(req, res) {
  try {
    const { name, email, contact, tags, notes } = req.body;
    if (!name || !email) return res.status(400).json({ ok: false, error: 'name and email required' });
    const existing = await Vendor.findOne({ email });
    if (existing) return res.status(409).json({ ok: false, error: 'vendor with email already exists' });
    const vendor = await Vendor.create({ name, email, contact, tags, notes });
    res.status(201).json({ ok: true, vendor });
  } catch (err) {
    console.error('vendors.create error', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

async function update(req, res) {
  try {
    const { id } = req.params;
    const payload = req.body;
    const vendor = await Vendor.findByIdAndUpdate(id, payload, { new: true });
    if (!vendor) return res.status(404).json({ ok: false, error: 'Not found' });
    res.json({ ok: true, vendor });
  } catch (err) {
    console.error('vendors.update error', err);
    res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}

module.exports = { list, create, update };
