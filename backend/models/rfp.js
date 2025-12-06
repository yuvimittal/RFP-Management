const mongoose = require('mongoose');


const RfpSchema = new mongoose.Schema({
	
	title: { type: String, default: 'Untitled RFP' },
	description: String,
	structured: { type: Object, default: {} },
	vendors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' }],
	status: { type: String, enum: ['draft','sent','responses','closed'], default: 'draft' },
	createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Rfp', RfpSchema);