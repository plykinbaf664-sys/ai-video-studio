import {interpolate,useCurrentFrame} from 'remotion';
import type {VisualBeat} from '../../director/visual-plan';

const OutputThumbnail:React.FC<{index:number;stage:string;selected:boolean;paper:string;ink:string;red:string}>=({index:i,stage,selected,paper,ink,red})=>{
 const color=i%2?'#404C49':red;
 if(stage==='autopilot')return <><rect x="88" y="17" width="258" height="214" rx="4" fill={paper} stroke={ink}/>{[65,100,135,170].map((y,j)=><path key={y} d={`M120 ${y}h${j%2?145:190}`} stroke={ink} strokeWidth="7" opacity=".4"/>)}{i===0?<><path d="M115 103l184-10M118 139l145-10M145 183l151-13" stroke={red} strokeWidth="4"/><path d="M299 176l37-48 9 8-37 48z" fill={red}/></>:<><circle cx="307" cy="165" r="49" fill={color}/><path d="M280 165l19 19 36-43" fill="none" stroke={paper} strokeWidth="8"/></>}</>;
 if(stage==='criteria')return <><rect x="70" y="23" width="294" height="204" fill={paper} stroke={ink}/>{[75,125,175].map((y,j)=><g key={y}><rect x="96" y={y-14} width="22" height="22" fill="none" stroke={ink} strokeWidth="2"/><path d={`M140 ${y}h${j===1?150:180}`} stroke={ink} opacity=".4" strokeWidth="6"/>{(i===0||j<2)&&<path d={`M98 ${y-5}l7 7 14-18`} stroke={red} strokeWidth="4" fill="none"/>}</g>)}</>;
 if(stage==='outputs'&&i===1)return <><rect x="22" y="25" width="390" height="204" rx="5" fill={color}/><path d="M22 56h390" stroke={paper} opacity=".4"/><circle cx="42" cy="40" r="5" fill={paper}/><path d="M280 41h45m15 0h45" stroke={paper} strokeWidth="5" opacity=".6"/><rect x="46" y="89" width="158" height="16" fill={paper}/><path d="M46 125h170m-170 17h130" stroke={paper} opacity=".5" strokeWidth="7"/><rect x="46" y="179" width="94" height="23" rx="11" fill={paper}/><rect x="258" y="83" width="126" height="120" rx="4" fill={paper} opacity=".25"/></>;
 if(stage==='outputs'&&i===2)return <><rect x="89" y="14" width="256" height="222" rx="4" fill={paper} stroke={ink}/><circle cx="119" cy="44" r="10" fill={red}/><path d="M140 40h100m-100 12h70" stroke={ink} opacity=".5" strokeWidth="5"/><rect x="110" y="75" width="214" height="72" fill={red} opacity=".8"/><path d="M111 170h211m-211 18h211m-211 18h143" stroke={ink} opacity=".4" strokeWidth="6"/></>;
 if(stage==='outputs'&&i===3)return <><rect x="53" y="38" width="271" height="76" rx="17" fill="#B6BEB8"/><path d="M73 66h200m-200 20h153" stroke={ink} opacity=".5" strokeWidth="6"/><rect x="132" y="132" width="250" height="80" rx="17" fill={color}/><path d="M154 163h195m-195 20h145" stroke={paper} opacity=".75" strokeWidth="6"/></>;
 return <><rect x="34" y="27" width="366" height="196" rx="4" fill={color}/><rect x="57" y="50" width={i%2?185:270} height="16" fill={paper} opacity=".8"/><rect x="57" y="81" width="142" height="9" fill={paper} opacity=".5"/><rect x="57" y="115" width={i%2?160:300} height="72" fill={paper} opacity=".16"/>{i%2===1&&<circle cx="316" cy="139" r="43" fill={paper} opacity=".35"/>}{selected&&<path d="M305 192l27 26 51-61" fill="none" stroke={paper} strokeWidth="10"/>}</>;
};

/** Editorial contact sheets and selection marks, never screenshots of real AI output. */
export const EssayVisual:React.FC<{beat:VisualBeat}>=({beat:b})=>{
 const frame=useCurrentFrame(),t=frame-b.from,stage=b.essayStage!,nodes=b.nodes??[],paper='#ECE8DE',ink='#242423',red='#A84632';
 const titles={outputs:'МНОГО ГОТОВОГО',autopilot:'ПРИНЯТЬ. ЕЩЁ РАЗ.',choice:'ПОЧЕМУ ЭТО ЛУЧШЕ?',authority:'КТО РЕШАЕТ?',criteria:'СНАЧАЛА КРИТЕРИИ',fit:'ПОДХОДИТ К ЗАДАЧЕ?'};
 const enter=interpolate(t,[0,9],[.975,1],{extrapolateRight:'clamp'}),paired=nodes.length===2;
 return <div data-context-visual={b.id} data-essay-stage={stage} style={{position:'absolute',inset:0,background:'#232422',fontFamily:'PersonalOnest',color:paper}}>
  <div style={{position:'absolute',left:0,right:0,top:0,height:1240,background:paper}}/>
  <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,top:148,width:804,fontSize:30,letterSpacing:2,color:red}}>{stage==='outputs'?'ПРИМЕРЫ ЗАДАЧ':'РЕДАКЦИОННЫЙ ПРИМЕР'}</div>
  <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,top:220,width:804,fontSize:84,fontWeight:700,lineHeight:1.04,color:ink}}>{titles[stage]}</div>
  <div style={{position:'absolute',left:96,right:96,top:440,height:2,background:ink,opacity:.24}}/>
  {nodes.map((n,i)=>{
   if(frame<n.revealFrame)return null;
   const x=paired?96+i*414:96+i%2*414,y=paired?535:450+Math.floor(i/2)*335,w=390,h=paired?410:310,selected=stage==='criteria'?i===0:stage==='fit'&&i===1;
   return <div key={n.id} style={{position:'absolute',left:x,top:y,width:w,height:h,background:i%2?'#D6D5CD':'#E0D9CA',border:`${selected?4:1}px solid ${selected?red:'#A7A298'}`,boxSizing:'border-box',scale:enter,rotate:stage==='choice'?`${i===0?-1.4:1.2}deg`:'0deg'}}>
    <svg width="100%" height={paired?260:184} viewBox="0 0 434 250" aria-hidden="true">
     {stage==='authority'?<><circle cx="217" cy="110" r="68" fill="none" stroke={ink} strokeWidth="3"/><path d={i===0?'M182 110h70M217 75v70':'M180 111l25 25 54-60'} fill="none" stroke={red} strokeWidth="8"/></>:<OutputThumbnail index={i} stage={stage} selected={selected} paper={paper} ink={ink} red={red}/>}
    </svg>
    <div data-text-element data-diagram-label data-editorial-role={n.role} style={{position:'absolute',left:25,right:25,bottom:24,fontSize:paired?44:42,fontWeight:600,lineHeight:1.25,paddingBottom:8,color:ink}}>{n.label}</div>
   </div>;
  })}
  {stage==='autopilot'&&<svg width="900" height="160" viewBox="0 0 900 160" style={{position:'absolute',left:90,top:1000}}><path d="M60 70h760m-36-30l36 30-36 30" fill="none" stroke={red} strokeWidth="5" strokeDasharray="12 10" strokeDashoffset={-t*3}/></svg>}
  {stage==='choice'&&<svg width="900" height="100" viewBox="0 0 900 100" style={{position:'absolute',left:90,top:1050}}><path d="M80 50c90-65 140 65 240 0s160-65 250 0" fill="none" stroke={red} strokeWidth="6" strokeLinecap="round"/></svg>}
 </div>;
};
