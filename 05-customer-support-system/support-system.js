const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const KB_PATH=path.join(__dirname,'knowledge-base.json');
const LOGS_JSON_PATH=path.join(__dirname,'conversation-logs.json');
const LOGS_CSV_PATH=path.join(__dirname,'conversation-logs.csv');
const OUTBOX_PATH=path.join(__dirname,'email-outbox.json');
const REPORTS_DIR=path.join(__dirname,'reports');
const ESCALATION_TRIGGERS=['human','agent','representative','escalate','urgent','outage','down','production','breach','double charged','lawsuit','legal','broken'];
function readJson(filePath,fallback){if(!fs.existsSync(filePath))return fallback;try{return JSON.parse(fs.readFileSync(filePath,'utf8'));}catch{return fallback;}}
function writeJson(filePath,data){fs.writeFileSync(filePath,JSON.stringify(data,null,2),'utf8');}
function appendCsv(logs){const headers=['conversationId','timestamp','sessionId','userName','userEmail','message','matchedKbId','matchedTopic','confidence','status','ticketId'];const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const lines=[headers.join(','),...logs.map(row=>headers.map(h=>esc(row[h])).join(','))];fs.writeFileSync(LOGS_CSV_PATH,lines.join('\n'),'utf8');}
function tokenize(text){return String(text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w.length>1);}
function searchKnowledgeBase(query){const kb=readJson(KB_PATH,[]),qLower=String(query||'').toLowerCase(),qTokens=new Set(tokenize(query));let best=null;for(const article of kb){let score=0;const kwHits=[];for(const kw of article.keywords)if(qLower.includes(kw.toLowerCase())){score+=.35;kwHits.push(kw);}const titleTokens=tokenize(article.title+' '+article.topic+' '+article.answer);let overlap=0;for(const t of titleTokens)if(qTokens.has(t))overlap++;score=Math.min(.99,Number((score+Math.min(.6,overlap*.12)).toFixed(3)));if(!best||score>best.confidence)best={article,confidence:score,matchedKeywords:kwHits};}return best;}
function sendEmailToOutbox({to,subject,body,type}){const outbox=readJson(OUTBOX_PATH,[]);const emailRecord={emailId:'MSG-'+crypto.randomUUID().slice(0,8).toUpperCase(),sentAt:new Date().toISOString(),type,to,subject,body,delivery:'outbox-logged'};outbox.unshift(emailRecord);writeJson(OUTBOX_PATH,outbox.slice(0,100));return emailRecord;}
async function handleSupportQuery({userEmail='customer@example.com',userName='Customer',message='',sessionId='sess_'+crypto.randomUUID().slice(0,6)}={}){
 const cleanMsg=String(message||'').trim();if(!cleanMsg)throw new Error('Support message cannot be empty');
 const timestamp=new Date().toISOString(),conversationId='CONV-'+crypto.randomUUID().slice(0,8).toUpperCase(),msgLower=cleanMsg.toLowerCase();
 const kbMatch=searchKnowledgeBase(cleanMsg),hasEscalationKeyword=ESCALATION_TRIGGERS.some(kw=>msgLower.includes(kw)),shouldEscalate=hasEscalationKeyword||!kbMatch||kbMatch.confidence<.35;
 let status='resolved_by_bot',ticketId='',reply='',escalationEmail=null;
 if(shouldEscalate){status='escalated_to_human';ticketId='TKT-'+Date.now().toString(36).toUpperCase();const reason=hasEscalationKeyword?'Urgent/escalation keyword detected':'Low Knowledge Base confidence';
 escalationEmail=sendEmailToOutbox({type:'escalation',to:process.env.SUPPORT_ESCALATION_EMAIL||'support-tier2@skillnexis.example.com',subject:`[ESCALATION ${ticketId}] Support Request from ${userName}`,body:[`Ticket ID: ${ticketId}`,`Conversation ID: ${conversationId}`,`Customer: ${userName} (${userEmail})`,`Reason: ${reason}`,`Confidence: ${kbMatch?kbMatch.confidence:0}`,`Query: ${cleanMsg}`].join('\n')});
 reply=`I've escalated your request to our specialist team under ticket ${ticketId}. An email alert has been sent to support, and a human agent will follow up with you at ${userEmail}.`;
 }else reply=`${kbMatch.article.answer} (Reference: ${kbMatch.article.id} - ${kbMatch.article.title})`;
 const logEntry={conversationId,timestamp,sessionId,userName,userEmail,message:cleanMsg,matchedKbId:kbMatch?.article?.id||'NONE',matchedTopic:kbMatch?.article?.topic||'Unmatched',confidence:kbMatch?.confidence||0,status,ticketId,reply};
 const logs=readJson(LOGS_JSON_PATH,[]);logs.unshift(logEntry);writeJson(LOGS_JSON_PATH,logs);appendCsv(logs);
 let sheetsSync='local-sheets-ledger';if(process.env.GOOGLE_SHEETS_SUPPORT_WEBHOOK){try{await fetch(process.env.GOOGLE_SHEETS_SUPPORT_WEBHOOK,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logEntry)});sheetsSync='live-google-sheets';}catch{sheetsSync='webhook-fallback-local';}}
 return{...logEntry,sheetsSync,escalationEmail};
}
function generateDailySummaryReport(targetDate=new Date().toISOString().slice(0,10)){
 const logs=readJson(LOGS_JSON_PATH,[]),dayLogs=logs.filter(l=>l.timestamp.startsWith(targetDate)),dataset=dayLogs.length>0?dayLogs:logs;
 const total=dataset.length,resolved=dataset.filter(l=>l.status==='resolved_by_bot').length,escalated=dataset.filter(l=>l.status==='escalated_to_human').length,resolutionRate=total>0?((resolved/total)*100).toFixed(1):'0.0';
 const topicCounts={};for(const l of dataset)topicCounts[l.matchedTopic]=(topicCounts[l.matchedTopic]||0)+1;
 const topTopics=Object.entries(topicCounts).sort((a,b)=>b[1]-a[1]).map(([topic,count])=>'- '+topic+': '+count).join('\n')||'- No conversations recorded yet';
 const markdownReport=[`# Daily Customer Support Summary Report (${targetDate})`,'',`- **Total Conversations:** ${total}`,`- **Auto-Resolved by Chatbot:** ${resolved} (${resolutionRate}%)`,`- **Escalated via Email:** ${escalated}`,'','## Top Topics',topTopics,'','## Recent Escalated Tickets',dataset.filter(l=>l.status==='escalated_to_human').slice(0,10).map(l=>`- **${l.ticketId}** (${l.userEmail}): ${l.message}`).join('\n')||'- None'].join('\n');
 if(!fs.existsSync(REPORTS_DIR))fs.mkdirSync(REPORTS_DIR,{recursive:true});const reportFile=path.join(REPORTS_DIR,`daily-report-${targetDate}.md`);fs.writeFileSync(reportFile,markdownReport,'utf8');
 const emailSent=sendEmailToOutbox({type:'daily_summary_report',to:process.env.SUPPORT_REPORT_EMAIL||'support-lead@skillnexis.example.com',subject:`Daily Support Summary Report - ${targetDate} (${total} conversations)`,body:markdownReport});
 return{date:targetDate,metrics:{total,resolved,escalated,resolutionRate:Number(resolutionRate),topicCounts},markdownReport,reportFile,emailSent};
}
function getSupportState(){return{knowledgeBase:readJson(KB_PATH,[]),logs:readJson(LOGS_JSON_PATH,[]),outbox:readJson(OUTBOX_PATH,[])};}
module.exports={handleSupportQuery,generateDailySummaryReport,getSupportState,searchKnowledgeBase};
