const { extractTextFromPdf } = require('./pdf-parser');
const TOPIC_PROFILES = {
  'Finance & Invoices':['invoice','payment','balance','due','tax','vat','subtotal','total','billing','receipt','remittance','account','ledger','expense','revenue','audit','fiscal','quarter','wire','bank','usd','amount'],
  'Legal & Contracts':['agreement','contract','whereas','hereby','party','parties','liability','indemnify','termination','confidential','nda','jurisdiction','governing','clause','arbitration','warranty','intellectual','property','compliance','signatory'],
  'HR & Resumes':['resume','curriculum','vitae','experience','skills','education','bachelor','master','university','candidate','employment','onboarding','salary','benefits','hiring','recruit','references','internship','portfolio','linkedin'],
  'Technical & Engineering':['architecture','api','endpoint','database','schema','deployment','docker','kubernetes','latency','throughput','microservice','authentication','oauth','repository','algorithm','server','cloud','sdk','json','webhook','pipeline'],
  'Sales & Marketing':['campaign','conversion','funnel','lead','roi','ctr','brand','audience','customer','growth','newsletter','seo','social','proposal','quarter','pipeline','demo','prospect','pricing','discount','pitch'],
  'Medical & Healthcare':['patient','diagnosis','prescription','clinical','treatment','dosage','symptoms','hospital','physician','lab','blood','therapy','hipaa','medical','health','allergy','radiology','vital','discharge']
};
function tokenize(text){return String(text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w.length>2);}
function classifyTextLocally(text){
 const tokens=tokenize(text),topics=Object.keys(TOPIC_PROFILES);
 if(!tokens.length)return{topic:'Unclassified',confidence:0,engine:'local-tfidf',matchedKeywords:[],scores:{}};
 const raw={},matched={};
 for(const topic of topics){const keys=new Set(TOPIC_PROFILES[topic]);let hits=0;const found=new Set();for(const tok of tokens)if(keys.has(tok)){hits++;found.add(tok);}raw[topic]=(hits+.5)/(tokens.length+10)+found.size*.04;matched[topic]=Array.from(found);}
 const max=Math.max(...Object.values(raw)),exp={},sum=0;
 for(const topic of topics){exp[topic]=Math.exp((raw[topic]-max)*8);}
 const total=Object.values(exp).reduce((a,b)=>a+b,0),scores={};let top=topics[0],prob=-1;
 for(const topic of topics){const p=Number((exp[topic]/total).toFixed(3));scores[topic]=p;if(p>prob){prob=p;top=topic;}}
 return{topic:top,confidence:prob,engine:'local-bayesian-classifier',matchedKeywords:matched[top],scores};
}
async function classifyPdfDocument({buffer,filename='document.pdf',textOverride}){
 const extractedText=textOverride!==undefined?String(textOverride):extractTextFromPdf(buffer);
 if(process.env.GEMINI_API_KEY&&extractedText.length>0){try{
  const prompt=`Classify the following document into exactly one of these topics: ${Object.keys(TOPIC_PROFILES).join(', ')}. Respond in JSON with keys "topic", "confidence" (0-1), and "summary".\n\nDocument:\n${extractedText.slice(0,4000)}`;
  const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})});
  if(res.ok){const data=await res.json(),raw=data?.candidates?.[0]?.content?.parts?.[0]?.text||'',m=raw.match(/\{[\s\S]*\}/);if(m){const parsed=JSON.parse(m[0]);return{filename,characterCount:extractedText.length,preview:extractedText.slice(0,220),topic:parsed.topic,confidence:Number(parsed.confidence??.9),engine:'gemini-api',summary:parsed.summary||''};}}
 }catch{}}
 return{filename,characterCount:extractedText.length,preview:extractedText.slice(0,220),...classifyTextLocally(extractedText)};
}
module.exports={classifyPdfDocument,classifyTextLocally,TOPIC_PROFILES};
