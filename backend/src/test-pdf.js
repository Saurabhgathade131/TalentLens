const fs = require('fs');
const pdfParse = require('pdf-parse');
const path = require('path');

console.log('pdfParse type:', typeof pdfParse);
console.log('pdfParse value:', pdfParse);

async function testPdf() {
    try {
        console.log('Current directory:', __dirname);
        const uploadsDir = path.join(__dirname, '../data/uploads');
        console.log('Uploads dir:', uploadsDir);

        if (!fs.existsSync(uploadsDir)) {
            console.log('Uploads dir does not exist');
            return;
        }

        const files = fs.readdirSync(uploadsDir);

        if (files.length === 0) {
            console.log('No files found in uploads directory');
            return;
        }

        // Pick the last file
        const lastFile = files[files.length - 1];
        const filePath = path.join(uploadsDir, lastFile);

        console.log(`Testing PDF parsing for: ${filePath}`);

        if (!fs.existsSync(filePath)) {
            console.error('File does not exist');
            return;
        }

        const dataBuffer = fs.readFileSync(filePath);
        console.log(`Read ${dataBuffer.length} bytes`);

        const data = await pdfParse(dataBuffer);
        console.log('Success!');
        console.log('Text length:', data.text.length);
        console.log('Preview:', data.text.substring(0, 100));
    } catch (error) {
        console.error('Error parsing PDF:', error);
    }
}

testPdf();
