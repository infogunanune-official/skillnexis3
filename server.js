const http = require('http');
const fs = require('fs');
const path = require('path');

const { runFiveStepAutomation, getAutomationRuns } = require('./01-zapier-make-automation/workflow-runner');
const { detectIntent, loadIntents } = require('./02-faq-chatbot/chatbot-engine');
const { processFormSubmission, readSubmissions, computeSummary } = require('./03-google-sheets-automation/sheets-processor');
const { classifyPdfDocument, TOPIC_PROFILES } = require('./04-pdf-classifier/classifier');
const { createSamplePdfBuffer } = require('./04-pdf-classifier/pdf-parser');
const {
  handleSupportQuery,
  generateDailySummaryReport,
  getSupportState,
} = require('./05-customer-support-system/support-system');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_HTML = path.join(__dirname, 'public', 'index.html');

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function createAppServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    try {
      // Serve Dashboard
      if (req.method === 'GET' && url.pathname === '/') {
        const html = fs.readFileSync(PUBLIC_HTML, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      // Health check
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, service: 'skillnexis-automation-suite' });
      }

      // 1. 5-Step Zapier/Make Automation
      if (req.method === 'GET' && url.pathname === '/api/automation/runs') {
        return sendJson(res, 200, { runs: getAutomationRuns() });
      }
      if (req.method === 'POST' && url.pathname === '/api/automation/run') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const result = await runFiveStepAutomation(body);
        return sendJson(res, 200, result);
      }

      // 2. 10-Intent FAQ Chatbot
      if (req.method === 'GET' && url.pathname === '/api/chatbot/intents') {
        return sendJson(res, 200, { intents: loadIntents() });
      }
      if (req.method === 'POST' && url.pathname === '/api/chatbot/message') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const result = detectIntent(body.message);
        return sendJson(res, 200, result);
      }

      // 3. Google Sheets Form Automation
      if (req.method === 'GET' && url.pathname === '/api/sheets/submissions') {
        const rows = readSubmissions();
        return sendJson(res, 200, { submissions: rows, summary: computeSummary(rows) });
      }
      if (req.method === 'POST' && url.pathname === '/api/sheets/submit') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const result = await processFormSubmission(body);
        return sendJson(res, 200, result);
      }

      // 4. AI PDF Document Classifier
      if (req.method === 'GET' && url.pathname === '/api/pdf/topics') {
        return sendJson(res, 200, { topics: Object.keys(TOPIC_PROFILES) });
      }
      if (req.method === 'GET' && url.pathname === '/api/pdf/sample') {
        const sampleType = url.searchParams.get('type') || 'invoice';
        const samples = {
          invoice: [
            'INVOICE #INV-2026-0412',
            'Billing Account: Acme Corp\\nSubtotal: $4,200.00 USD\\nTax (VAT): $420.00\\nTotal Balance Due: $4,620.00\\nPlease remit payment via wire transfer within 14 days.',
          ],
          contract: [
            'MUTUAL NON-DISCLOSURE AGREEMENT',
            'This Agreement is entered into by and between Party A and Party B.\\nWhereas both parties wish to protect confidential intellectual property, liability and arbitration clauses are governed under Delaware jurisdiction.',
          ],
          technical: [
            'SYSTEM ARCHITECTURE SPECIFICATION',
            'Our microservice pipeline exposes a REST API endpoint with OAuth authentication, Docker deployment on Kubernetes, and webhook throughput optimization.',
          ],
        };
        const [title, bodyText] = samples[sampleType] || samples.invoice;
        const pdfBuf = createSamplePdfBuffer(title, bodyText);
        res.writeHead(200, {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="sample-${sampleType}.pdf"`,
        });
        return res.end(pdfBuf);
      }
      if (req.method === 'POST' && url.pathname === '/api/pdf/classify') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const buffer = body.base64 ? Buffer.from(body.base64, 'base64') : null;
        const result = await classifyPdfDocument({
          buffer,
          filename: body.filename || 'uploaded.pdf',
          textOverride: body.text,
        });
        return sendJson(res, 200, result);
      }

      // 5. Automated Customer Support System
      if (req.method === 'GET' && url.pathname === '/api/support/state') {
        return sendJson(res, 200, getSupportState());
      }
      if (req.method === 'POST' && url.pathname === '/api/support/query') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const result = await handleSupportQuery(body);
        return sendJson(res, 200, result);
      }
      if (req.method === 'POST' && url.pathname === '/api/support/daily-report') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const report = generateDailySummaryReport(body.date);
        return sendJson(res, 200, report);
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Bad request' });
    }
  });
}

if (require.main === module) {
  const server = createAppServer();
  server.listen(PORT, () => {
    console.log(`Workflow Automation & Chatbots Suite running at http://localhost:${PORT}`);
  });
}

module.exports = { createAppServer };
