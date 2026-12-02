import {interpolate} from 'remotion';
import type {ExplainerItem,ExplainerScene} from '../../director/explainer-plan';

const C={paper:'#101B24',ink:'#F5F2E9',muted:'#8FA6AE',line:'#39505B',accent:'#F3B36B',mint:'#A8D9C6'};
const progress=(f:number,from:number)=>interpolate(f-from,[0,14],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const Label:React.FC<{item:ExplainerItem;frame:number;x:number;y:number;width:number;size?:number}>=({item,frame,x,y,width,size=33})=>frame<item.from?null:<div data-text-element data-diagram-label data-text-role={item.role} style={{position:'absolute',left:x,top:y,width,color:item.tone==='negative'?C.accent:C.ink,fontSize:size,fontWeight:600,lineHeight:1.2,textAlign:'center',opacity:progress(frame,item.from),paddingBottom:6}}>{item.label}</div>;
const Wire:React.FC<{d:string;on:number;color?:string}>=({d,on,color=C.mint})=><path d={d} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-on} opacity={on}/>;
const ActionGlyph:React.FC<{kind:string;x:number;y:number;on:number}>=({kind,x,y,on})=><g transform={`translate(${x} ${y})`} opacity={on} fill="none" stroke={C.mint} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
 {kind==='press'?<><rect x={-43} y={-30} width={86} height={60} rx={30}/><circle r={14} stroke={C.accent}/></>:kind==='compare'?<><rect x={-42} y={-34} width={29} height={68} rx={4}/><rect x={13} y={-34} width={29} height={68} rx={4}/><path d="M-5-12H5M-5 12H5" stroke={C.accent}/></>:kind==='extract'?<><path d="M-38-40H26V40H-38ZM-25-23H12M-25-7H12M-25 10H-11M-4 23H45M31 9L45 23L31 37"/><path d="M-25 10H-11" stroke={C.accent}/></>:kind==='context'||kind==='understand'?<><circle cx={-6} cy={-6} r={29}/><path d="M15 15L41 41M-46-39H-57V-13M25-39H42V-16M-46 29H-57V8"/><path d="M-21-6H9M-6-21V9" stroke={C.accent}/></>:kind==='analyse'||kind==='analysis'?<><path d="M-43 37H43M-31 22V-7M-5 22V-35M21 22V-17"/><circle cx={28} cy={-27} r={15} stroke={C.accent}/><path d="M39-16L49-6" stroke={C.accent}/></>:kind==='invent'?<><path d="M-18 19C-45-8-25-38 0-38S45-8 18 19L15 33H-15ZM-13 44H13"/><path d="M0-25V9M-11-8L0 4L11-8" stroke={C.accent}/></>:<><path d="M-40-33H40V20H0L-21 39V20H-40ZM-24-15H24M-24 1H10"/></>}
</g>;
const Glyph:React.FC<{kind:string;x:number;y:number;on:number}>=({kind,x,y,on})=><g transform={`translate(${x} ${y})`} opacity={on} stroke={C.mint} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none">
 {kind==='intake'?<><path d="M-37-43H17L37-23V43H-37ZM17-43V-23H37M-21-6H19M-21 10H19M-21 26H6"/><circle cx={-35} cy={-41} r={7} fill={C.accent} stroke="none"/></>:kind==='crm'?<><ellipse cx={0} cy={-31} rx={42} ry={15}/><path d="M-42-31V29C-42 49 42 49 42 29V-31M-42-2C-42 18 42 18 42-2"/></>:kind==='manager'?<><circle cy={-22} r={21}/><path d="M-42 42C-42-6 42-6 42 42Z"/></>:kind==='reason'?<><path d="M0-48L48 0L0 48L-48 0Z"/><path d="M-24 0H-8L0-19L9 19L18 0H27" stroke={C.accent}/></>:kind==='code'?<><path d="M-18-25L-43 0L-18 25M18-25L43 0L18 25M8-38L-8 38" stroke={C.accent}/></>:<><circle r={40}/><path d="M-16 0L-3 14L20-15"/></>}
</g>;

// All words come from the scene contract. Empty stages stay empty until their
// source-supported reveal; motion never advances a later explanation early.
const Route:React.FC<{scene:ExplainerScene;frame:number;cut:boolean;reason?:boolean;contrast?:boolean}>=({scene:s,frame:f,cut,reason,contrast})=>{
 const rows=contrast?2:Math.ceil(s.items.length/3),rowHeight=cut?280:190;
 return <div style={{position:'relative',height:rows*rowHeight}}>{Array.from({length:rows},(_,row)=>{
  const items=s.items.slice(row*3,row*3+3),step=804/items.length,y=row*rowHeight;
  return <div key={row} style={{position:'absolute',top:y,width:804,height:rowHeight}}>
   <svg width={804} height={cut?190:112} viewBox={`0 0 804 ${cut?190:112}`}>
    {items.map((item,n)=>{const on=progress(f,item.from),cx=step*(n+.5),cy=cut?85:52,rad=cut?1:.7;
     const kind=contrast?(row===0?(n===1?'code':'check'):(n===1?'reason':'check')):s.id==='route'?['intake','crm','manager'][n]:reason?(n===1?'reason':'check'):n===1?'code':'check';
     return <g key={item.id}>{n>0&&!reason&&<Wire d={`M${cx-step+60} ${cy}H${cx-66}M${cx-80} ${cy-10}L${cx-66} ${cy}L${cx-80} ${cy+10}`} on={Math.min(on,progress(f,items[n-1].from))} color={kind==='code'?C.accent:C.mint}/>}<g transform={`translate(${cx} ${cy}) scale(${rad})`}>{reason?<ActionGlyph x={0} y={0} kind={item.id} on={on}/>:<Glyph x={0} y={0} kind={kind} on={on}/>}</g></g>;
    })}
   </svg>
   {items.map((item,n)=><Label key={item.id} item={item} frame={f} x={step*n+6} y={cut?192:118} width={step-12} size={cut?(s.items.length>3?31:39):31}/>)}
  </div>;
 })}</div>;
};
const Rule:React.FC<{scene:ExplainerScene;frame:number}>=({scene:s,frame:f})=>{
 const [x,y,code]=s.items,on=Math.min(progress(f,x.from),progress(f,y.from));
 return <div style={{position:'relative',height:360}}><svg width={804} height={220} style={{overflow:'visible'}}>
  <Glyph kind="check" x={102} y={85} on={progress(f,x.from)}/><Glyph kind="check" x={702} y={85} on={progress(f,y.from)}/>
  <Wire d="M163 85H641M625 73L641 85L625 97" on={on}/>
  {code&&<g opacity={progress(f,code.from)}><path d="M402 30V85" stroke={C.accent} strokeWidth={2}/><rect x={365} y={-38} width={74} height={68} rx={9} fill={C.paper} stroke={C.accent}/><g transform="translate(402 -4) scale(.55)"><Glyph kind="code" x={0} y={0} on={1}/></g></g>}
 </svg><Label item={x} frame={f} x={0} y={192} width={214} size={36}/><Label item={y} frame={f} x={590} y={192} width={214} size={36}/>{code&&<Label item={code} frame={f} x={248} y={-115} width={308} size={36}/>}</div>;
};
const Semantic:React.FC<{scene:ExplainerScene;frame:number}>=({scene:s,frame:f})=>{
 const actions=s.items.filter(i=>i.id!=='candidate'),candidate=s.items.find(i=>i.id==='candidate');
 return <div style={{position:'relative',height:680}}>
  <svg width={804} height={570}><rect x={150} y={20} width={504} height={510} rx={24} fill="#1A303B" stroke={C.line} strokeWidth={2}/><circle cx={64} cy={275} r={39} stroke={C.mint} fill={C.paper}/><circle cx={740} cy={275} r={39} stroke={C.mint} fill={C.paper}/>{actions.map((item,n)=><g key={item.id} transform={`translate(202 ${88+n*90}) scale(.48)`}><ActionGlyph kind={item.id} x={0} y={0} on={progress(f,item.from)}/></g>)}</svg>
  {['X','Y'].map((text,n)=><div key={text} data-text-element data-text-role="editorial-navigation" style={{position:'absolute',left:n?710:34,top:252,width:60,textAlign:'center',fontSize:38,color:C.mint,fontWeight:600}}>{text}</div>)}
  {actions.map((item,n)=><Label key={item.id} item={item} frame={f} x={240} y={68+n*90} width={388} size={31}/>)}
  {candidate&&f>=candidate.from&&<div style={{position:'absolute',left:150,top:580,width:504,height:84,borderTop:`2px solid ${C.accent}`,background:'#24363E',opacity:progress(f,candidate.from)}}><Label item={candidate} frame={f} x={10} y={21} width={484} size={36}/></div>}
 </div>;
};
const Contrast:React.FC<{scene:ExplainerScene;frame:number}>=({scene:s,frame:f})=>{
 const lanes=[s.items.slice(0,2),s.items.slice(2)];
 return <div style={{position:'relative',height:620}}><svg width={804} height={580}><path d="M402 0V560" stroke={C.line} strokeWidth={2} strokeDasharray="5 12"/>{lanes.map((items,lane)=>items.map((item,n)=><g key={item.id} transform={`translate(${lane?470:68} ${70+n*190}) scale(.6)`}>{item.id==='code'?<Glyph kind="code" x={0} y={0} on={progress(f,item.from)}/>:n===0?<Glyph kind="manager" x={0} y={0} on={progress(f,item.from)}/>:<ActionGlyph kind={item.id} x={0} y={0} on={progress(f,item.from)}/>}</g>))}</svg>{lanes.map((items,lane)=>items.map((item,n)=><Label key={item.id} item={item} frame={f} x={lane?510:108} y={48+n*190} width={286} size={31}/>))}</div>;
};
const Button:React.FC<{scene:ExplainerScene;frame:number;cut:boolean}>=({scene:s,frame:f,cut})=>{
 const first=s.items[0],on=progress(f,first.from),later=s.items[1],two=later?progress(f,later.from):0;
 return <div style={{position:'relative',height:cut?730:310}}><svg width={804} height={cut?470:200} viewBox="0 0 804 300" preserveAspectRatio="xMidYMid meet">
  <rect x={240} y={56} width={324} height={166} rx={83} fill="#263D49" stroke={C.accent} strokeWidth={3} opacity={on}/>
  <circle cx={402} cy={139} r={41} fill="none" stroke={C.accent} strokeWidth={4} opacity={on}/><path d="M402 88V137" stroke={C.accent} strokeWidth={7} strokeLinecap="round" opacity={on}/>
  <Wire d="M110 139H220M584 139H704M689 128L704 139L689 150" on={on}/>
  <path d="M210 139C210 8 594 8 594 139" stroke={C.muted} strokeWidth={3} strokeDasharray="7 10" fill="none" opacity={two}/>
  <path d="M378 10L426 58M426 10L378 58" stroke={C.accent} strokeWidth={4} opacity={two}/>
 </svg>{s.items.map((item,n)=><Label key={item.id} item={item} frame={f} x={n===0?180:n===1?0:540} y={n===0?(cut?470:205):(cut?605:270)} width={n===0?444:264} size={cut?42:30}/>)}</div>;
};
export const ProcessDecisionVisual:React.FC<{scene:ExplainerScene;frame:number}>=({scene:s,frame:f})=>{
 const cut=s.layout==='cutaway',twoRows=s.id==='contrast'||s.items.length>3;
 return <div data-treatment="process-decision-v1" data-explainer-scene={s.id} style={{position:'absolute',inset:0,pointerEvents:'none',fontFamily:'PersonalOnest',color:C.ink}}>
  {cut&&<div style={{position:'absolute',inset:0,background:`radial-gradient(ellipse at 50% 44%,#1B303D 0%,${C.paper} 65%)`}}/>}
  {cut&&<svg width={1080} height={1320} style={{position:'absolute',left:0,top:0,opacity:progress(f,s.from)}} aria-hidden="true">
   <defs><pattern id={`process-grid-${s.id}`} width={48} height={48} patternUnits="userSpaceOnUse"><circle cx={1} cy={1} r={1.2} fill={C.muted} opacity={.19}/></pattern></defs>
   <rect x={96} y={490} width={804} height={740} rx={28} fill="#152630" stroke={C.line} strokeWidth={1.5}/>
   <rect x={97} y={491} width={802} height={738} rx={27} fill={`url(#process-grid-${s.id})`}/>
   <path d="M120 534H156M120 534V570M876 534H840M876 534V570M120 1186H156M120 1186V1150M876 1186H840M876 1186V1150" fill="none" stroke={C.muted} strokeWidth={2} opacity={.45}/>
   <path d="M156 1126H840" fill="none" stroke={C.line} strokeWidth={1} opacity={.65}/>
  </svg>}
  <div style={{position:'absolute',left:96,top:cut?180:140,width:804,opacity:progress(f,s.from)}}>
   {s.eyebrow&&<div data-text-element data-text-role="editorial-navigation" style={{fontFamily:'PersonalInter',fontSize:23,letterSpacing:2,color:C.accent,height:32}}>{s.eyebrow}</div>}
   <div data-text-element data-diagram-label data-text-role="editorial-explanation" style={{marginTop:18,fontSize:cut?72:57,lineHeight:1.12,fontWeight:700,letterSpacing:-1,paddingBottom:8}}>{s.title}</div>
   <div style={{position:'absolute',top:cut?(s.id==='button'?270:twoRows?350:500):190,width:804}}>{s.id==='button'?<Button scene={s} frame={f} cut={cut}/>:s.id==='rule'?<Rule scene={s} frame={f}/>:s.id==='semantic'?<Semantic scene={s} frame={f}/>:s.id==='contrast'?<Contrast scene={s} frame={f}/>:<Route scene={s} frame={f} cut={cut} reason={s.id==='reasoning'}/>}</div>
  </div>
 </div>;
};
