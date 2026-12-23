const zlib=require('zlib');
function extractTextFromPdf(pdfBuffer){
 if(!Buffer.isBuffer(pdfBuffer))throw new Error('Expected a Buffer for PDF extraction');
 const raw=pdfBuffer.toString('latin1');if(!raw.startsWith('%PDF'))throw new Error('Invalid PDF file: missing %PDF header');
 const chunks=[],re=/<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)\r?\n?endstream/g;let m;
 while((m=re.exec(raw))!==null){let data=m[2];if(/\/FlateDecode/.test(m[1])){try{data=zlib.inflateSync(Buffer.from(data,'latin1')).toString('latin1');}catch{continue;}}
 const extracted=extractPdfTextOperators(data);if(extracted)chunks.push(extracted);}
 if(!chunks.length){const fallback=extractPdfTextOperators(raw);if(fallback)chunks.push(fallback);}
 return chunks.join('\n').replace(/\s+/g,' ').trim();
}
function extractPdfTextOperators(content){
 const parts=[];let m;const tj=/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
 while((m=tj.exec(content))!==null)parts.push(unescapePdfString(m[1]));
 const arr=/\[([^\]]*)\]\s*TJ/g;
 while((m=arr.exec(content))!==null){const re=/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;let s,line='';while((s=re.exec(m[1]))!==null)line+=unescapePdfString(s[1]);if(line)parts.push(line);}
 return parts.join(' ');
}
function unescapePdfString(s){return s.replace(/\\n/g,'\n').replace(/\\r/g,'\r').replace(/\\t/g,'\t').replace(/\\\(/g,'(').replace(/\\\)/g,')').replace(/\\\\/g,'\\');}
function createSamplePdfBuffer(title,bodyText){
 const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
 const lines=[title,'',...String(bodyText).split(/\r?\n/)];
 const ops=lines.map((line,i)=>`BT /F1 ${i===0?14:11} Tf 50 ${750-i*18} Td (${escape(line)}) Tj ET`).join('\n');
 const bytes=Buffer.from(ops,'latin1');
 const objects=['1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n','2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n','3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',`4 0 obj\n<< /Length ${bytes.length} >>\nstream\n${ops}\nendstream\nendobj\n`,'5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'];
 let pdf='%PDF-1.4\n';const offsets=[0];for(const obj of objects){offsets.push(Buffer.byteLength(pdf,'latin1'));pdf+=obj;}
 const xref=Buffer.byteLength(pdf,'latin1');pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;for(let i=1;i<offsets.length;i++)pdf+=`${String(offsets[i]).padStart(10,'0')} 00000 n \n`;
 pdf+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(pdf,'latin1');
}
module.exports={extractTextFromPdf,createSamplePdfBuffer};
