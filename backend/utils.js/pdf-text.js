const fs = require('fs');
const pdfParse = require('pdf-parse');


async function extractTextFromPdfBuffer(buffer){
try{
const data = await pdfParse(buffer);
return data.text;
}catch(e){ return ''; }
}
module.exports = { extractTextFromPdfBuffer };