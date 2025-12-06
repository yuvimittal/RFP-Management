const mongoose = require('mongoose');

const ProposalSchema = new mongoose.Schema({
	rfpId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rfp', required: true },
	vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
	rawEmail: { type: Object },
	parsed: { type: Object, default: {} },
	attachments: [{ filename: String, url: String }],
	completenessScore: { type: Number, default: 0 },
	aiScore: { type: Number, default: 0 },
	aiSummary: String,
	createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Proposal', ProposalSchema);