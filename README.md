# Workflow Automation & Chatbots Suite

A complete, runnable Node.js suite and exportable configuration pack covering all 5 Workflow Automation & Chatbots deliverables:

1. **5-Step Zapier / Make Automation (`01-zapier-make-automation/`)**
   - `make-blueprint.json`: Importable Make.com 5-module scenario connecting **Typeform**, **Formatter**, **Google Sheets**, **Slack**, and **Gmail**.
   - `workflow-runner.js`: Executable 5-step workflow engine with optional live `SLACK_WEBHOOK_URL` and `SHEETS_WEBHOOK_URL` support.

2. **10-Intent FAQ Chatbot (`02-faq-chatbot/`)**
   - `dialogflow-intents.json` & `botpress-bot-export.json`: Importable 10-intent definitions (`faq.greeting`, `faq.pricing`, `faq.hours`, `faq.refund_policy`, `faq.password_reset`, `faq.shipping_delivery`, `faq.payment_methods`, `faq.integrations`, `faq.security_privacy`, `faq.contact_human`).
   - `chatbot-engine.js`: Local TF-IDF + exact-phrase intent classifier.

3. **Google Sheets Form Submission Automation (`03-google-sheets-automation/`)**
   - `Code.gs`: Production-ready Google Apps Script (`onFormSubmit` + `doPost` webhook) with email validation, 24h deduplication, P1–P4 SLA routing, summary sheet updates, and email alerts.
   - `sheets-processor.js`: Local Node.js mirror persisting to `submissions.json` and `submissions.csv`.

4. **AI PDF Document Classifier (`04-pdf-classifier/`)**
   - `pdf-parser.js`: Zero-dependency PDF text extractor (supports uncompressed & `FlateDecode` streams) + sample PDF generator.
   - `classifier.js`: Multi-topic classifier (Finance & Invoices, Legal & Contracts, HR & Resumes, Technical & Engineering, Sales & Marketing, Medical & Healthcare) with optional `GEMINI_API_KEY` support.

5. **Automated Customer Support System (`05-customer-support-system/`)**
   - `knowledge-base.json`: Structured support KB.
   - `support-system.js`: Answers common queries from KB, escalates complex/urgent issues via email (`email-outbox.json`), logs all conversations to Google Sheets (`conversation-logs.csv` + optional `GOOGLE_SHEETS_SUPPORT_WEBHOOK`), and generates/sends a Daily Summary Report (`reports/`).

## Quick Start

```bash
npm test
npm start
```

Open `http://localhost:3000` to use the interactive web console for all 5 modules.
