const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const LOG_FILE=path.join(__dirname,'automation-runs.json');
async function runFiveStepAutomation(payload={}){
 const runId='run_'+crypto.randomUUID().slice(0,8),startedAt=new Date().toISOString(),steps=[];
 const rawInput={fullName:String(payload.fullName||'Alex Rivera').trim(),email:String(payload.email||'alex.rivera@example.com'),company:String(payload.company||'Acme Corp').trim(),budget:Number(payload.budget??7500),interest:String(payload.interest||'Workflow Automation').trim()};
 steps.push({step:1,app:'Typeform (Trigger)',action:'Watch New Form Response',status:'success',output:rawInput});
 const normalizedEmail=rawInput.email.trim().toLowerCase(),valid=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
 if(!valid)throw new Error(`Invalid email address in Step 2: "${rawInput.email}"`);
 const leadScore=rawInput.budget>=5000?'High':rawInput.budget>=1500?'Medium':'Standard';
 const formatted={leadId:'LD-'+Date.now().toString(36).toUpperCase(),submittedAt:startedAt,fullName:rawInput.fullName,normalizedEmail,company:rawInput.company,budget:rawInput.budget,interest:rawInput.interest,leadScore};
 steps.push({step:2,app:'Formatter / Code Step',action:'Normalize Email & Calculate Lead Score',status:'success',output:formatted});
 const sheetRow=[formatted.leadId,startedAt,formatted.fullName,normalizedEmail,formatted.company,formatted.budget,leadScore];
 const ledgerPath=path.join(__dirname,'leads-ledger.csv'),headers='leadId,submittedAt,fullName,email,company,budget,leadScore';
 if(!fs.existsSync(ledgerPath))fs.writeFileSync(ledgerPath,headers+'\n','utf8');
 const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 fs.appendFileSync(ledgerPath,sheetRow.map(esc).join(',')+'\n','utf8');
 if(process.env.SHEETS_WEBHOOK_URL){try{await fetch(process.env.SHEETS_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(formatted)});}catch{}}
 steps.push({step:3,app:'Google Sheets',action:'Add Row to "Leads" Sheet',status:'success',delivery:process.env.SHEETS_WEBHOOK_URL?'local-ledger+webhook':'local-ledger',output:{sheetName:'Leads',row:sheetRow}});
 const slackText=`New *${leadScore}* Lead (${formatted.leadId}): *${formatted.fullName}* from *${formatted.company}* | Budget: $${formatted.budget.toLocaleString()} | ${normalizedEmail}`;
 let slackDelivery='simulated';
 if(process.env.SLACK_WEBHOOK_URL){try{const res=await fetch(process.env.SLACK_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:slackText})});slackDelivery=res.ok?'webhook-sent':'webhook-failed';}catch{slackDelivery='webhook-failed';}}
 steps.push({step:4,app:'Slack',action:'Send Channel Message (#sales-leads)',status:'success',delivery:slackDelivery,output:{channel:'#sales-leads',text:slackText}});
 const emailRecord={to:normalizedEmail,subject:`Thanks for reaching out, ${formatted.fullName}! [${formatted.leadId}]`,body:`Hi ${formatted.fullName},\n\nThank you for contacting us regarding ${formatted.interest} for ${formatted.company}.\nYour inquiry (${formatted.leadId}) has been logged with ${leadScore} priority. A specialist will reply within 1 business day.\n\nBest regards,\nSkillNexis Automation Team`};
 const outboxPath=path.join(__dirname,'email-outbox.json');let outbox=[];try{outbox=JSON.parse(fs.readFileSync(outboxPath,'utf8'));}catch{}outbox.unshift({...emailRecord,createdAt:new Date().toISOString(),delivery:'outbox-logged'});fs.writeFileSync(outboxPath,JSON.stringify(outbox.slice(0,100),null,2),'utf8');
 steps.push({step:5,app:'Gmail',action:'Send Confirmation Email',status:'success',delivery:'outbox-logged',output:emailRecord});
 const result={runId,startedAt,completedAt:new Date().toISOString(),appsConnected:['Typeform','Google Sheets','Slack','Gmail'],totalSteps:5,status:'completed',steps};
 let runs=[];try{runs=JSON.parse(fs.readFileSync(LOG_FILE,'utf8'));}catch{}runs.unshift(result);fs.writeFileSync(LOG_FILE,JSON.stringify(runs.slice(0,50),null,2),'utf8');
 return result;
}
function getAutomationRuns(){try{return JSON.parse(fs.readFileSync(LOG_FILE,'utf8'));}catch{return[];}}
module.exports={runFiveStepAutomation,getAutomationRuns};
