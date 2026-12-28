(function(root){
"use strict";
function parseDelimited(text,delimiter){
  text=text.replace(/^\uFEFF/,''); let rows=[],row=[],field='',quoted=false,closed=false;
  function cell(){row.push(field);field='';closed=false}
  function line(){cell();rows.push(row);row=[]}
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
    if(c===delimiter){cell();continue}
    if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue}
    if(closed){if(c===' '||c==='\t')continue;throw Error('Unexpected text after closing quote.')}
    if(c==='"'){if(field.length)throw Error('Unexpected quote in CSV.');quoted=true;continue}
    field+=c;
  }
  if(quoted)throw Error('Unclosed quoted field.');
  if(row.length||field.length||closed)line();
  return rows.filter(r=>r.some(v=>v.trim()!==''));
}
const required=['phase','section','item','action'];
function parseCSV(text){
  let lastError;
  for(const delim of [';',',']){
    try{
      const data=parseDelimited(text,delim);if(!data.length)throw Error('The CSV is empty.');
      const head=data[0].map(v=>v.trim().toLowerCase());const index=required.map(v=>head.indexOf(v));
      if(index.some(i=>i<0)||required.some(v=>head.filter(h=>h===v).length!==1))throw Error('Required headers: Phase, Section, Item, Action.');
      const rows=data.slice(1).map((r,i)=>{
        if(index.some(j=>j>=r.length))throw Error('Incomplete CSV record '+(i+2)+'. Check the separator and column count.');
        const item=index.map(j=>r[j]);
        if(!item[0].trim()||!item[2].trim())throw Error('Missing Phase or Item in record '+(i+2)+'.');
        return item;
      });
      if(!rows.length)throw Error('No procedure items found.');
      return rows;
    }catch(e){if(!lastError||!e.message.startsWith('Required headers'))lastError=e}
  }
  throw lastError||Error('Invalid CSV.');
}
function groupPhases(rows){const out=[];for(const row of rows){let p=out[out.length-1];if(!p||p.name!==row[0]){p={name:row[0],items:[]};out.push(p)}p.items.push(row.slice(1))}return out}
function decodeCSV(buffer){const bytes=new Uint8Array(buffer);if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('windows-1252').decode(bytes)}}
root.FPCSV={parseCSV,groupPhases,decodeCSV};if(typeof module!=='undefined')module.exports=root.FPCSV;
})(globalThis);
