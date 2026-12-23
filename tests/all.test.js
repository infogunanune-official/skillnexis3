const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { runFiveStepAutomation } = require('../01-zapier-make-automation/workflow-runner');
const { detectIntent, loadIntents } = require('../02-faq-chatbot/chatbot-engine');
const { processFormSubmission } = require('../03-google-sheets-automation/sheets-processor');
const { classifyPdfDocument } = require('../04-pdf-classifier/classifier');
const { createSamplePdfBuffer } = require('../04-pdf-classifier/pdf-parser');
const { handleSupportQuery, generateDailySummaryReport } = require('../05-customer-support-system/support-system');

describe('1. 5-Step Zapier/Make Automation', () => {
  it('executes all 5 steps across connected apps', async () => {
    const res = await runFiveStepAutomation({fullName:'Elena Vance',email:'ELENA@Example.com',company:'Vance Labs',budget:12000});
    assert.equal(res.status,'completed'); assert.equal(res.totalSteps,5);
    assert.equal(res.steps[1].output.normalizedEmail,'elena@example.com');
    assert.equal(res.steps[1].output.leadScore,'High'); assert.ok(res.appsConnected.length>=3);
  });
});
describe('2. 10-Intent FAQ Chatbot', () => {
  it('loads exactly 10 intents from Dialogflow export',()=>{assert.equal(loadIntents().length,10);});
  it('matches pricing, refund, and password reset intents accurately',()=>{
    const pricing=detectIntent('How much does the pro plan cost?'); assert.equal(pricing.displayName,'faq.pricing'); assert.ok(pricing.confidence>=.3);
    assert.equal(detectIntent('Can I get a refund?').displayName,'faq.refund_policy');
    assert.equal(detectIntent('I forgot my password').displayName,'faq.password_reset');
  });
});
describe('3. Google Sheets Form Automation',()=>{
  it('validates, routes priority/SLA, and deduplicates submissions',async()=>{
    const uniqueEmail=`test-${Date.now()}@example.com`;
    const first=await processFormSubmission({name:'Test User',email:uniqueEmail,category:'Billing',urgency:'Critical',message:'Double invoice charge'});
    assert.equal(first.status,'processed'); assert.equal(first.record.priority,'P1 - Urgent'); assert.equal(first.record.slaHours,2);
    const dup=await processFormSubmission({name:'Test User',email:uniqueEmail,category:'Billing',urgency:'Critical',message:'Double invoice charge'});
    assert.equal(dup.status,'duplicate_skipped');
  });
});
describe('4. AI PDF Document Classifier',()=>{
  it('extracts text from generated PDF binary and classifies topic',async()=>{
    const invoicePdf=createSamplePdfBuffer('INVOICE #9921','Subtotal $1200 USD, VAT tax $120, Total balance due via wire transfer to bank account.');
    const invResult=await classifyPdfDocument({buffer:invoicePdf,filename:'invoice-9921.pdf'});
    assert.equal(invResult.topic,'Finance & Invoices'); assert.ok(invResult.characterCount>20);
    const legalPdf=createSamplePdfBuffer('NON-DISCLOSURE AGREEMENT','Whereas the parties hereby agree to confidential arbitration and indemnification under governing jurisdiction.');
    const legalResult=await classifyPdfDocument({buffer:legalPdf,filename:'nda.pdf'});
    assert.equal(legalResult.topic,'Legal & Contracts');
  });
});
describe('5. Automated Customer Support System',()=>{
  it('resolves KB queries, escalates urgent issues via email, logs to sheets, and generates daily report',async()=>{
    const resolved=await handleSupportQuery({userName:'Ava',userEmail:'ava@example.com',message:'How do I reset my password?'});
    assert.equal(resolved.status,'resolved_by_bot'); assert.equal(resolved.matchedKbId,'KB-001');
    const escalated=await handleSupportQuery({userName:'Liam',userEmail:'liam@example.com',message:'URGENT production outage, everything is down!'});
    assert.equal(escalated.status,'escalated_to_human'); assert.ok(escalated.ticketId.startsWith('TKT-')); assert.ok(escalated.escalationEmail);
    const report=generateDailySummaryReport(); assert.ok(report.metrics.total>=2); assert.ok(fs.existsSync(report.reportFile));
  });
});
