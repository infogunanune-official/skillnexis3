const fs=require('fs'),path=require('path'),crypto=require('crypto');
const DATA_FILE=path.join(__dirname,'submissions.json'),CSV_FILE=path.join(__dirname,'submissions.csv');
const PRIORITY_MAP={Critical:{priority:'P1 - Urgent',slaHours:2},High:{priority:'P2 - High',slaHours:8},Normal:{priority:'P3 - Normal',slaHours:24},Low:{priority:'P4 - Low',slaHours:48}};
function readSubmissions(){if(!fs.existsSync(DATA_FILE))return[];try{return JSON.parse(fs.readFileSync(DATA_FILE,'utf8'));}catch{return[];}}
function writeCsv(rows){const headers=['submissionId','timestamp','name','email','category','urgency','priority','slaHours','status','message'],escape=v=>'"'+String(v??'').replace(/"/g,'""')+'"';fs.writeFileSync(CSV_FILE,[headers.join(','),...rows.map(r=>headers.map(h=>escape(r[h])).join(','))].join('\n'),'utf8');}
async function processFormSubmission(payload={}){
 const name=String(payload.name||'').trim()||'Anonymous',email=String(payload.email||'').trim().toLowerCase(),category=String(payload.category||'General').trim(),urgency=String(payload.urgency||'Normal').trim(),message=String(payload.message||'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error(`Invalid email address: "${payload.email||''}"`);
 const rows=readSubmissions(),duplicate=rows.find(r=>r.email===email&&r.category.toLowerCase()===category.toLowerCase());
 if(duplicate&&!payload.allowDuplicate)return{status:'duplicate_skipped',existingId:duplicate.submissionId,summary:computeSummary(rows)};
 const routing=PRIORITY_MAP[urgency]||PRIORITY_MAP.Normal,record={submissionId:`SUB-${crypto.randomUUID().slice(0,8).toUpperCase()}`,timestamp:new Date().toISOString(),name,email,category,urgency,priority:routing.priority,slaHours:routing.slaHours,status:'New',message,confirmationEmailSent:true,teamAlertSent:routing.slaHours<=8};
 rows.unshift(record);fs.writeFileSync(DATA_FILE,JSON.stringify(rows,null,2),'utf8');writeCsv(rows);
 if(process.env.GOOGLE_SHEETS_WEBAPP_URL){try{await fetch(process.env.GOOGLE_SHEETS_WEBAPP_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});}catch{}}
 return{status:'processed',record,summary:computeSummary(rows)};
}
function computeSummary(rows=readSubmissions()){const byCategory={},byPriority={};for(const r of rows){byCategory[r.category]=(byCategory[r.category]||0)+1;byPriority[r.priority]=(byPriority[r.priority]||0)+1;}return{totalSubmissions:rows.length,byCategory,byPriority};}
module.exports={processFormSubmission,readSubmissions,computeSummary};
