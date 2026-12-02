import {interpolate,useCurrentFrame} from 'remotion';
import type {ExplainerItem,ExplainerScene} from '../../director/explainer-plan';

const ink='#F5F3EE',accent='#F39855',muted='#A0A4AA';
const entry=(frame:number,from:number)=>interpolate(frame-from,[0,9],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const Arrow:React.FC<{lit:boolean}>=({lit})=><svg width={30} height={34} viewBox="0 0 30 42" style={{opacity:lit?1:.15}}><path d="M15 2V36M6 27L15 36L24 27" stroke={accent} strokeWidth={3} fill="none"/></svg>;
const Cell:React.FC<{item:ExplainerItem;frame:number;large?:boolean;compact?:boolean}>=({item,frame,large,compact})=>{
 const on=frame>=item.from,p=entry(frame,item.from),negative=item.tone==='negative';
 return <div style={{padding:large?'24px 28px':compact?'20px 16px':'20px 24px',borderRadius:18,border:`1.5px solid ${on?(negative?'#F37E6C':accent):'#353940'}`,background:on?(negative?'#322021':'#242B30'):'#181D23',opacity:on?p:.22,translate:`0 ${on?12*(1-p):0}px`,boxSizing:'border-box',minHeight:large?130:compact?142:104,display:'flex',flexDirection:'column',justifyContent:'center'}}>
  <div data-text-element data-diagram-label data-text-role={item.role} style={{fontSize:large?62:compact?44:46,fontWeight:650,lineHeight:1.2,paddingBottom:4,color:on?(negative?'#FFAC9D':ink):muted}}>{on?item.label:''}</div>
  {on&&item.detail&&<div data-text-element data-diagram-label data-text-role="editorial-explanation" style={{fontSize:30,lineHeight:1.2,color:muted,marginTop:12}}>{item.detail}</div>}
 </div>;
};
const MessageThread:React.FC<{scene:ExplainerScene;frame:number}>=({scene,frame})=><div style={{position:'relative',padding:'30px 24px',borderRadius:26,background:'linear-gradient(135deg,#D5DEA8,#9DCCB2)',minHeight:scene.layout==='cutaway'?820:240,overflow:'hidden'}}>
 <svg style={{position:'absolute',inset:0,opacity:.08}} width="100%" height="100%"><defs><pattern id="chat-lines" width="110" height="100" patternUnits="userSpaceOnUse"><path d="M20 20l30 20-30 20m60-40v50m-55 5h50" stroke="#17412F" strokeWidth="2" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#chat-lines)"/></svg>
 <div style={{position:'relative',display:'flex',flexDirection:'column',gap:20}}>
  {scene.items.filter(i=>frame>=i.from).map((item,i)=>{const p=entry(frame,item.from),out=scene.id==='draft'||i%2===0;return <div key={item.id} style={{maxWidth:'90%',alignSelf:out?'flex-end':'flex-start',background:out?'#DFFFC5':'#FFFFFF',color:'#18251C',borderRadius:out?'22px 22px 5px 22px':'22px 22px 22px 5px',boxShadow:'0 2px 2px #1638211A',padding:'22px 26px',opacity:p,scale:.95+.05*p,transformOrigin:out?'right bottom':'left bottom'}}><div data-text-element data-diagram-label data-text-role={item.role} style={{fontSize:scene.layout==='cutaway'?48:42,lineHeight:1.25,paddingBottom:4,fontWeight:500}}>{item.label}</div>{item.detail&&<div data-text-element data-text-role="editorial-explanation" style={{fontSize:28,color:'#59765B',marginTop:12}}>{item.detail}</div>}</div>;})}
 </div>
</div>;
const Branches:React.FC<{scene:ExplainerScene;frame:number}>=({scene,frame})=><div>
 <div data-text-element data-text-role="editorial-explanation" style={{textAlign:'center',fontSize:38,color:muted,padding:'10px 0'}}>Ответ ещё неизвестен</div>
 <svg width="100%" height={82} viewBox="0 0 804 82"><defs><marker id="reply-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill={accent}/></marker></defs>{scene.items.map((item,i)=>{const x=(i+.5)*804/scene.items.length;return <path key={item.id} d={`M402 2C402 35 ${x} 40 ${x} 72`} stroke={accent} strokeWidth={3} fill="none" markerEnd="url(#reply-arrow)" opacity={frame>=item.from?entry(frame,item.from):.12}/>;})}</svg>
 <div style={{display:'grid',gridTemplateColumns:`repeat(${scene.items.length},1fr)`,gap:16}}>{scene.items.map(item=><Cell key={item.id} item={item} frame={frame} compact/>)}</div>
</div>;
export const ContextExplainer:React.FC<{scene:ExplainerScene}>=({scene})=>{
 const frame=useCurrentFrame(),cutaway=scene.layout==='cutaway',visible=scene.items.filter(i=>frame>=i.from);
 return <div data-explainer-scene={scene.id} style={{position:'absolute',inset:0,pointerEvents:'none',fontFamily:'PersonalOnest',color:ink}}>
  {cutaway&&<div style={{position:'absolute',inset:0,background:'radial-gradient(ellipse at 95% 0%,#303038 0%,#11151B 55%)'}}/>}
  <div style={{position:'absolute',left:96,width:804,top:cutaway?180:140,opacity:entry(frame,scene.from)}}>
   <div data-text-element data-text-role="editorial-navigation" style={{fontFamily:'PersonalInter',fontSize:25,letterSpacing:2.2,textTransform:'uppercase',color:accent,marginBottom:24}}>{scene.eyebrow??'СМЫСЛ → ДЕЙСТВИЕ'}</div>
   <div data-text-element data-diagram-label data-text-role="editorial-explanation" style={{fontSize:cutaway?86:84,lineHeight:1.15,paddingBottom:6,fontWeight:700,letterSpacing:-2,marginBottom:cutaway?44:30}}>{scene.title}</div>
   {scene.kind==='telegram'?<MessageThread scene={scene} frame={frame}/>:scene.kind==='network'?<Branches scene={scene} frame={frame}/>:scene.kind==='comparison'?<div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:22}}>{scene.items.map(item=><Cell key={item.id} item={item} frame={frame}/>)}</div>:<div style={{display:'flex',flexDirection:'column',gap:cutaway?14:6}}>{scene.items.map((item,i)=><div key={item.id}><Cell item={item} frame={frame} large={cutaway}/>{i<scene.items.length-1&&<div style={{display:'flex',justifyContent:'center'}}><Arrow lit={frame>=scene.items[i+1].from}/></div>}</div>)}</div>}
   {scene.note&&<div data-text-element data-text-role="editorial-context" style={{fontFamily:'PersonalInter',fontSize:28,lineHeight:1.3,color:muted,marginTop:24}}>{scene.note}</div>}
   <div style={{height:3,background:'#32363E',marginTop:28,overflow:'hidden'}}><div style={{height:'100%',width:`${visible.length/scene.items.length*100}%`,background:accent}}/></div>
  </div>
 </div>;
};
