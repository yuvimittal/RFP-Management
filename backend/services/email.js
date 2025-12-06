const nodemailer = require('nodemailer');
const { v4: uuidv4 } = require('uuid');


const transporter = nodemailer.createTransport({
host: process.env.SMTP_HOST,
port: Number(process.env.SMTP_PORT || 587),
secure: false,

auth: {
user: process.env.SMTP_USER,
pass: process.env.SMTP_PASS
}
});


async function sendRfpEmail({ to, rfp, rfpId }){
	const subject = `[RFP-${rfpId}] ${rfp.title || 'Request for Proposal'}`;
	const body = `Hello,\n\nPlease find our RFP below and reply to this email with your proposal.\n\n${rfp.description}\n\nStructured requirements:\n${JSON.stringify(rfp.structured, null, 2)}\n\nReply will be processed automatically.\n\nThanks.`;
	const info = await transporter.sendMail({ from: process.env.FROM_EMAIL, to, subject, text: body, headers: { 'X-RFP-ID': rfpId } });
	return info;
}


module.exports = { sendRfpEmail };