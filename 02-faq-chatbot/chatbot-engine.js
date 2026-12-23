const fs = require('fs');
const path = require('path');
const INTENTS_PATH = path.join(__dirname, 'dialogflow-intents.json');
const STOPWORDS = new Set(['a','an','the','is','are','am','be','to','of','in','on','for','with','do','does','did','can','could','you','your','my','me','i','we','it','this','that','there','how','what','when','where','by','or','and']);
function tokenize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(t=>t.length>1&&!STOPWORDS.has(t));
}
function loadIntents() { return JSON.parse(fs.readFileSync(INTENTS_PATH,'utf8')).intents; }
function detectIntent(message) {
  const intents=loadIntents(), query=String(message||'').trim();
  if(!query) return {intentId:'fallback',displayName:'Default Fallback Intent',confidence:0,response:'Please type a question so I can help you!'};
  const qTokens=tokenize(query), lower=query.toLowerCase();
  const docs=intents.map(i=>tokenize([...i.trainingPhrases,i.displayName.replace(/^faq\./,'').replace(/_/g,' ')].join(' ')));
  const df=new Map();
  for(const d of docs) for(const t of new Set(d)) df.set(t,(df.get(t)||0)+1);
  let best=null;
  intents.forEach((intent,index)=>{
    const tf=new Map(),qf=new Map();
    for(const t of docs[index]) tf.set(t,(tf.get(t)||0)+1);
    for(const t of qTokens) qf.set(t,(qf.get(t)||0)+1);
    let dot=0,qn=0,dn=0;
    for(const term of new Set([...qf.keys(),...tf.keys()])){
      const idf=Math.log((intents.length+1)/((df.get(term)||0)+1))+1;
      const q=(qf.get(term)||0)*idf,d=(tf.get(term)||0)*idf;
      dot+=q*d; qn+=q*q; dn+=d*d;
    }
    let score=qn&&dn?dot/(Math.sqrt(qn)*Math.sqrt(dn)):0;
    for(const phrase of intent.trainingPhrases){const p=phrase.toLowerCase();if(lower===p)score=Math.max(score,.98);else if(lower.includes(p)||p.includes(lower))score=Math.max(score,.78);}
    if(!best||score>best.confidence) best={intentId:intent.id,displayName:intent.displayName,confidence:Number(score.toFixed(3)),response:intent.responses[0]};
  });
  if(!best||best.confidence<.22) return {intentId:'fallback',displayName:'Default Fallback Intent',confidence:best?best.confidence:0,response:"I'm not sure I understood that. I can help with pricing, support hours, refunds, password resets, shipping, payment methods, integrations, security, or connecting you to a human agent."};
  return best;
}
module.exports={detectIntent,loadIntents};
