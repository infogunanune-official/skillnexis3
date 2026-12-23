/**
 * Google Apps Script: Automated Form Submission Processor for Google Sheets
 * Attach to a Google Sheet linked to a Google Form, or deploy as a Web App (doPost).
 */
const SHEET_SUBMISSIONS='Submissions';
const SHEET_SUMMARY='Summary';
const TEAM_ALERT_EMAIL='ops-team@example.com';
function setupTrigger(){const ss=SpreadsheetApp.getActiveSpreadsheet();ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();}
function onFormSubmit(e){const named=e&&e.namedValues?e.namedValues:{};return processSubmission({name:(named['Full Name']&&named['Full Name'][0])||'',email:(named['Email']&&named['Email'][0])||'',category:(named['Category']&&named['Category'][0])||'General',urgency:(named['Urgency']&&named['Urgency'][0])||'Normal',message:(named['Message']&&named['Message'][0])||''});}
function doPost(e){const payload=JSON.parse(e.postData.contents||'{}');const result=processSubmission(payload);return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);}
function processSubmission(payload){
 const ss=SpreadsheetApp.getActiveSpreadsheet(),sheet=ss.getSheetByName(SHEET_SUBMISSIONS)||ss.insertSheet(SHEET_SUBMISSIONS);
 if(sheet.getLastRow()===0)sheet.appendRow(['Submission ID','Timestamp','Name','Email','Category','Urgency','Priority','SLA Hours','Status','Message']);
 const email=String(payload.email||'').trim().toLowerCase(),name=String(payload.name||'').trim()||'Anonymous',category=String(payload.category||'General').trim(),urgency=String(payload.urgency||'Normal').trim(),message=String(payload.message||'').trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Invalid email address: '+email);
 const existing=sheet.getDataRange().getValues();
 for(let i=1;i<existing.length;i++)if(String(existing[i][3]).toLowerCase()===email&&existing[i][4]===category)return{status:'duplicate_skipped',existingId:existing[i][0]};
 const map={Critical:{priority:'P1 - Urgent',sla:2},High:{priority:'P2 - High',sla:8},Normal:{priority:'P3 - Normal',sla:24}};
 const routing=map[urgency]||map.Normal,subId='SUB-'+Utilities.getUuid().slice(0,8).toUpperCase(),timestamp=new Date().toISOString();
 sheet.appendRow([subId,timestamp,name,email,category,urgency,routing.priority,routing.sla,'New',message]);updateSummarySheet(ss,sheet);
 MailApp.sendEmail({to:email,subject:`[${subId}] We received your ${category} submission`,body:`Hi ${name},\n\nThank you for your submission (${subId}).\nPriority: ${routing.priority}\nExpected SLA: ${routing.sla} hours.\n\nBest regards,\nOperations Team`});
 if(routing.sla<=8)MailApp.sendEmail({to:TEAM_ALERT_EMAIL,subject:`[ALERT ${routing.priority}] New Form Submission ${subId}`,body:`Submitter: ${name} (${email})\nCategory: ${category}\nMessage: ${message}`});
 return{status:'processed',submissionId:subId,priority:routing.priority};
}
function updateSummarySheet(ss,dataSheet){const summary=ss.getSheetByName(SHEET_SUMMARY)||ss.insertSheet(SHEET_SUMMARY);summary.clear();const rows=dataSheet.getDataRange().getValues().slice(1),byCategory={};rows.forEach(r=>{const cat=r[4]||'General';byCategory[cat]=(byCategory[cat]||0)+1;});summary.appendRow(['Metric','Value']);summary.appendRow(['Total Submissions',rows.length]);Object.keys(byCategory).forEach(cat=>summary.appendRow([`Category: ${cat}`,byCategory[cat]]));}
