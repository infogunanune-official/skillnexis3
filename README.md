# Workflow Automation & Chatbots Suite

A complete, runnable Node.js suite and exportable configuration pack covering all 5 Workflow Automation & Chatbots deliverables:

1. **5-Step Zapier / Make Automation (`01-zapier-make-automation/`)**
   - `make-blueprint.json`: Importable Make.com 5-module scenario connecting **Typeform**, **Formatter**, **Google Sheets**, **Slack**, and **Gmail**.
   - `workflow-runner.js`: Executable 5-step workflow engine with optional live `SLACK_WEBHOOK_URL` and `SHEETS_WEBHOOK_URL` support.

2. **10-Intent FAQ Chatbot (`02-faq-chatbot/`)**
   - `dialogflow-intents.json` & `botpress-bot-export.json`: Importable 10-intent definitions.
   - `chatbot-engine.js`: Local TF-IDF + exact-phrase intent classifier.

3. **Google Sheets Form Submission Automation (`03-google-sheets-automation/`)**
   - `Code.gs`: Google Apps Script for form submissions and webhook handling.
   - `sheets-processor.js`: Local Node.js processor persisting submissions.

4. **AI PDF Document Classifier (`04-pdf-classifier/`)**
   - `pdf-parser.js`: PDF text extraction and sample PDF generation.
   - `classifier.js`: Multi-topic classifier with optional `GEMINI_API_KEY` support.

5. **Automated Customer Support System (`05-customer-support-system/`)**
   - `knowledge-base.json`: Structured support knowledge base.
   - `support-system.js`: Query handling, escalation, logging, and daily reporting.

## Quick Start

```bash
npm test
npm start
```

Open `http://localhost:3000` to use the interactive web console for all 5 modules.
