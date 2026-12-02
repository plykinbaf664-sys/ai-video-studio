/** Readable small sheets made directly from actual frame files, not crops of a GPU-sized atlas. */
import {readFile,writeFile} from 'node:fs/promises';
import {loadJob} from './lib/editorial-job.mjs';
import {contactSheet} from './lib/contact-sheet.mjs';
import {fingerprint} from './lib/media.mjs';
const ctx=await loadJob(),flag=process.argv.indexOf('--kind'),kind=flag<0?'storyboard':process.argv[flag+1];
if(!['storyboard','motion','final'].includes(kind))throw Error('Use --kind storyboard|motion|final');
const source=`${ctx.report}/${kind==='storyboard'?'storyboard':kind==='motion'?'motion-previews':'final-previews'}.json`,data=JSON.parse(await readFile(source,'utf8')),items=Array.isArray(data)?data:data.stills;
if(!items?.length)throw Error('No actual frame files');
if(kind==='storyboard'&&data.jobSha256!==ctx.jobSha256)throw Error('Storyboard belongs to an old job');
const pages=[];
for(let i=0;i<items.length;i+=12){
 const part=items.slice(i,i+12),file=`${ctx.report}/${kind}-review-${pages.length+1}.png`;
 await contactSheet({output:file,title:`${kind} · ${i+1}–${i+part.length}/${items.length}`,items:part.map(f=>({...f,label:f.label??`${f.seconds.toFixed(2)}с · ${f.frame}`})),columns:4,width:270});
 pages.push({file,sha256:await fingerprint(file),frames:part.map(f=>f.frame)});
}
await writeFile(`${ctx.report}/${kind}-review-pages.json`,JSON.stringify({jobSha256:ctx.jobSha256,source,sourceSha256:await fingerprint(source),kind,frames:items.length,pages,method:'Each page rendered directly from12 original individual frame files; no oversized screenshot crops.'},null,2)+'\n');
console.log(JSON.stringify({kind,frames:items.length,pages:pages.length}));
