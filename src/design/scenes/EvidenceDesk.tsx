import {interpolate,useCurrentFrame} from 'remotion';
import type {ExplainerScene,ExplainerItem} from '../../director/explainer-plan';

const C={paper:'#EFECE4',ink:'#20332F',green:'#37695B',amber:'#B96D3B',line:'#C2C8BE',muted:'#77857D'};
const reveal=(f:number,start:number)=>interpolate(f-start,[0,12],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const Text:React.FC<{text:string;x:number;y:number;width:number;size?:number;color?:string;center?:boolean}>=({text,x,y,width,size=40,color=C.ink,center})=><div data-text-element data-diagram-label data-text-role="editorial-explanation" style={{position:'absolute',left:x,top:y,width,fontSize:size,fontWeight:600,color,lineHeight:1.15,paddingBottom:5,textAlign:center?'center':'left'}}>{text}</div>;
const Sheet:React.FC<{x:number;on:number;secondary?:boolean}>=({x,on,secondary})=><g opacity={.16+.84*on} transform={`translate(${x} ${12*(1-on)})`}>
 <rect x="0" y="0" width="300" height="184" rx="14" fill={secondary?'#E3E8DF':'#FBFAF5'} stroke={on>.8?C.green:C.line} strokeWidth={2}/>
 <path d="M27 35H165M27 60H250M27 83H228M27 106H244" stroke={C.muted} strokeWidth="3" strokeLinecap="round" opacity=".38"/>
 <rect x="26" y="138" width={160*on} height="7" rx="3" fill={secondary?C.green:C.amber} opacity=".8"/>
</g>;
const Connector:React.FC<{d:string;on:number;color?:string}>=({d,on,color=C.green})=><path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-on}/>;

const Lens:React.FC<{s:ExplainerScene;f:number}>=({s,f})=>{
 const [a,b]=s.items,one=a?reveal(f,a.from):0,two=b?reveal(f,b.from):0;
 return <div style={{position:'relative',height:310}}><svg width="804" height="240" viewBox="0 0 804 240">
  <Sheet x={0} on={one}/><Sheet x={504} on={two} secondary/>
  <Connector d="M310 92H474M457 79L475 92L457 105" on={one}/>
  <circle cx={330+122*((f-s.from)%100)/100} cy="92" r="6" fill={C.amber} opacity={one}/>
  {s.id==='source-lens'&&<><path d="M504 0V184M804 0L504 184" stroke={C.paper} strokeWidth="12" opacity={.86*two}/><circle cx="654" cy="92" r="38" fill={C.paper} opacity={two}/><path d="M640 92H668" stroke={C.muted} strokeWidth="4" opacity={two}/></>}
 </svg>{a&&f>=a.from&&<Text text={a.label} x={0} y={214} width={330} size={39}/>} {b&&f>=b.from&&<Text text={b.label} x={474} y={214} width={330} size={39}/>}</div>;
};
const Loop:React.FC<{s:ExplainerScene;f:number}>=({s,f})=>{
 const [a,b,c]=s.items,one=a?reveal(f,a.from):0,two=b?reveal(f,b.from):0,three=c?reveal(f,c.from):0;
 return <div style={{position:'relative',height:310}}><svg width="804" height="310">
  <circle cx="140" cy="80" r="65" fill="#E3E8DF" stroke={C.green} strokeWidth="2"/>
  <rect x="574" y="18" width="130" height="124" rx="22" fill="#FBFAF5" stroke={C.amber} strokeWidth="2"/>
  <path d="M613 63H666M613 84H654M613 105H666" stroke={C.amber} strokeWidth="4" strokeLinecap="round"/>
  <Connector d="M221 58C320 8 460 8 550 58M536 43L551 58L531 61" on={two}/>
  <Connector d="M558 130C440 203 312 203 220 130M233 147L219 130L240 130" on={three} color={C.amber}/>
  <circle cx="140" cy="61" r="18" fill={C.green} opacity={one}/><path d="M104 116Q140 64 176 116" fill={C.green} opacity={one}/>
 </svg>{a&&f>=a.from&&<Text text={a.label} x={0} y={222} width={295} size={38}/>} {b&&f>=b.from&&<Text text={b.label} x={509} y={222} width={295} size={38}/>} {c&&f>=c.from&&<Text text={c.label} x={245} y={96} width={300} size={36} center/>}</div>;
};
const Briefs:React.FC<{s:ExplainerScene;f:number}>=({s,f})=>{
 const [a,b]=s.items,one=a?reveal(f,a.from):0,two=b?reveal(f,b.from):0;
 return <div style={{position:'relative',height:320}}><svg width="804" height="230">
  <Sheet x={0} on={one}/><Sheet x={504} on={two} secondary/>
  <path d="M402 9V190" stroke={C.line} strokeWidth="2" strokeDasharray="6 9"/>
  <circle cx="402" cy="90" r="31" fill={C.paper} stroke={C.amber} strokeWidth="2"/>
  <path d="M390 80L414 101M414 80L390 101" stroke={C.amber} strokeWidth="3" opacity={two}/>
 </svg>{a&&f>=a.from&&<Text text={a.label} x={0} y={212} width={340} size={39}/>} {b&&f>=b.from&&<Text text={b.label} x={464} y={212} width={340} size={39}/>}</div>;
};
const Steps:React.FC<{s:ExplainerScene;f:number}>=({s,f})=>{
 const cut=s.layout==='cutaway';
 return <div style={{position:'relative',height:cut?700:320}}>{s.items.map((i:ExplainerItem,n:number)=>{
  const on=reveal(f,i.from),y=n*(cut?270:90);
  return <div key={i.id} style={{opacity:.16+.84*on,translate:`${18*(1-on)}px 0`}}>
   <div style={{position:'absolute',left:0,top:y,width:cut?76:60,height:cut?76:60,borderRadius:'50%',border:`2px solid ${on>.5?C.green:C.line}`,background:on>.5?'#DDE8DE':'transparent'}}/>
   {f>=i.from&&<><Text text={String(n+(s.id==='change'?3:1)).padStart(2,'0')} x={cut?14:11} y={y+(cut?15:10)} width={cut?50:42} size={cut?38:30} color={C.green}/><Text text={i.label} x={cut?112:90} y={y+8} width={cut?670:700} size={cut?54:40}/>{cut&&i.detail&&<Text text={i.detail} x={112} y={y+142} width={670} size={38} color={C.muted}/>}</>}
  </div>;
 })}</div>;
};
export const EvidenceDesk:React.FC<{scene:ExplainerScene}>=({scene:s})=>{
 const f=useCurrentFrame(),cut=s.layout==='cutaway';
 return <div data-explainer-scene={s.id} data-treatment="evidence-desk-v1" style={{position:'absolute',inset:0,pointerEvents:'none',fontFamily:'PersonalOnest',color:C.ink}}>
  {cut&&<div style={{position:'absolute',inset:0,background:C.paper}}/>}
  <div style={{position:'absolute',left:96,top:cut?180:140,width:804,opacity:reveal(f,s.from)}}>
   <div data-text-element data-text-role="editorial-navigation" style={{fontSize:24,letterSpacing:2,fontFamily:'PersonalInter',color:C.amber,height:31}}>{s.eyebrow}</div>
   <div data-text-element data-diagram-label data-text-role="editorial-explanation" style={{marginTop:20,fontSize:cut?78:64,fontWeight:700,lineHeight:1.16,letterSpacing:-1.5,paddingBottom:10}}>{s.title}</div>
   <div style={{position:'absolute',top:cut?246:210,width:804}}>
    {s.kind==='input-lens'?<Lens s={s} f={f}/>:s.kind==='confirmation-loop'?<Loop s={s} f={f}/>:s.kind==='opposing-briefs'?<Briefs s={s} f={f}/>:<Steps s={s} f={f}/>}
   </div>
  </div>
 </div>;
};
