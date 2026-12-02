import {Easing,interpolate,interpolateColors,spring,useCurrentFrame,useVideoConfig} from 'remotion';
import type {MeaningCue} from '../../director/meaning-motion';
import type {VisualBeat} from '../../director/visual-plan';

const paper='#ECE8DE',ink='#242826',accent='#A84632',green='#40584F',muted='#827F73';
const clamp={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const ease=(f:number,start:number,d=18)=>interpolate(f,[start,start+d],[0,1],{...clamp,easing:Easing.bezier(.16,.8,.2,1)});
const progress=(f:number,start:number,d=22)=>interpolate(f,[start,start+d],[0,1],clamp);

/** Deliberately illustrative layouts. No client, statistics, fake AI chat or brand. */
const Artifact:React.FC<{kind?:number;tone?:string;marked?:number;label?:string}>=({kind=0,tone=accent,marked=0,label})=><svg viewBox="0 0 700 440" width="100%" height="100%" aria-hidden="true">
 <rect x="2" y="2" width="696" height="436" rx="20" fill="#F9F6EE" stroke="#CEC9BA" strokeWidth="2"/>
 {kind===0?<>
  <rect x="22" y="23" width="656" height="394" rx="12" fill={tone}/>
  <path d="M54 74h76" stroke="#F7EEE1" strokeWidth="4" opacity=".65"/>
  <text x="54" y="145" fontSize="57" fontWeight="700" fill="#FAF4E8">{label??'Презентация'}</text>
  <path d="M56 179h300m-300 25h221" stroke="#F7EEE1" strokeWidth="8" opacity=".45"/>
  {[0,1,2].map(i=><g key={i}><rect x={55+i*201} y="260" width="178" height="111" rx="6" fill="#F8EFDF" opacity={.14+i*.07}/><path d={`M${72+i*201} 287h103m-103 20h75`} stroke="#FBF4E5" strokeWidth="5" opacity=".6"/></g>)}
 </>:kind===1?<>
  <path d="M3 58h694" stroke="#CEC9BA" strokeWidth="2"/>
  {[0,1,2].map(i=><circle key={i} cx={29+i*20} cy="30" r="5" fill={i===0?accent:'#A9ADA3'}/>)}
  <rect x="150" y="19" width="397" height="23" rx="11" fill="#EAE6DA"/>
  <rect x="22" y="78" width="656" height="339" rx="10" fill={tone}/>
  <text x="56" y="174" fontSize="65" fontWeight="700" fill={paper}>{label??'Сайт'}</text>
  <path d="M58 214h235m-235 23h177" stroke={paper} strokeWidth="8" opacity=".5"/>
  <rect x="56" y="289" width="151" height="47" rx="23" fill={paper}/>
  <rect x="418" y="112" width="220" height="265" rx="12" fill={paper} opacity=".12"/>
  <circle cx="528" cy="224" r="66" fill={paper} opacity=".21"/>
 </>:kind===2?<>
  <circle cx="52" cy="49" r="19" fill={tone}/><path d="M88 40h156m-156 20h109" stroke={ink} strokeWidth="6" opacity=".35"/>
  <rect x="25" y="92" width="650" height="199" rx="12" fill={tone}/>
  <text x="58" y="207" fontSize="70" fontWeight="700" fill={paper}>{label??'Пост'}</text>
  <path d="M35 328h610m-610 28h610m-610 28h384" stroke={ink} strokeWidth="9" opacity=".27"/>
 </>:<>
  <rect x="34" y="36" width="423" height="128" rx="24" fill="#DDDCD2"/>
  <text x="63" y="85" fontSize="28" fontWeight="600" fill={ink}>Клиент</text>
  <path d="M64 113h300m-300 22h217" stroke={ink} strokeWidth="6" opacity=".3"/>
  <rect x="173" y="206" width="492" height="195" rx="24" fill={tone}/>
  <text x="203" y="268" fontSize="43" fontWeight="600" fill={paper}>{label??'Ответ клиенту'}</text>
  <path d="M206 309h388m-388 26h344m-344 26h220" stroke={paper} strokeWidth="8" opacity=".5"/>
 </>}
 {marked>0&&<g stroke={accent} strokeWidth="6" strokeLinecap="round" fill="none">
  <path d="M76 172l352-19M77 208l269-15" pathLength="1" strokeDasharray="1" strokeDashoffset={1-marked}/>
  <path d="M481 314l93-45 8 43-97 21z" pathLength="1" strokeDasharray="1" strokeDashoffset={1-marked}/>
 </g>}
</svg>;

const ArtifactCard:React.FC<{x:number;y:number;width:number;kind?:number;rotation?:number;scale?:number;opacity?:number;tone?:string;marked?:number;label?:string;children?:React.ReactNode}>=({x,y,width,kind,rotation=0,scale=1,opacity=1,tone,marked,label,children})=><div style={{position:'absolute',left:x,top:y,width,height:width*440/700,opacity,transform:`perspective(1600px) rotateY(${rotation}deg) rotateZ(${rotation*.14}deg) scale(${scale})`,transformOrigin:'50% 50%',filter:'drop-shadow(0 28px 22px rgba(27,31,28,.17))'}}><Artifact kind={kind} tone={tone} marked={marked} label={label}/>{children}</div>;

const Trace:React.FC<{d:string;amount:number;color?:string;width?:number}>=({d,amount,color=accent,width=4})=><path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-amount}/>;
const ObjectLabel:React.FC<{x:number;y:number;text:string;opacity?:number}>=({x,y,text,opacity=1})=><div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:x,top:y,maxWidth:900-x,fontSize:42,lineHeight:1.15,fontWeight:600,color:ink,opacity}}>{text}</div>;

export const MeaningMotion:React.FC<{beat:VisualBeat}>=({beat:b})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),m=b.meaning!,t=frame-b.from;
 const cue=(id:string)=>m.cues.find(c=>c.id===id)!;
 const rise=(c:MeaningCue,d=18)=>ease(frame,c.frame,d);
 const kinetic=(c:MeaningCue)=>spring({frame:frame-c.frame,fps,config:{damping:25,stiffness:165,mass:.9}});
 const stage=m.stage,enter=ease(t,0,10);
 const eyebrow={deliverables:'ПОРУЧЕНИЯ',autopilot:'ПРИВЫЧКА',appearance:'ВЫБОР',delegation:'ДЕЛЕГИРОВАНИЕ',criteria:'СВОЁ РЕШЕНИЕ','task-fit':'ОТБОР ПО ЗАДАЧЕ'};
 return <div data-context-visual={b.id} data-meaning-stage={stage} style={{position:'absolute',inset:0,background:'#232422',fontFamily:'PersonalOnest',color:ink}}>
  <div style={{position:'absolute',inset:'0 0 auto',height:1240,background:paper,overflow:'hidden'}}>
   <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,top:148,fontSize:27,letterSpacing:3,color:accent,opacity:enter}}>{eyebrow[stage]}</div>
   <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,top:210,width:804,fontSize:78,lineHeight:1.04,fontWeight:700,whiteSpace:'pre-line',translate:`0 ${(1-enter)*19}px`,opacity:enter}}>{m.heading}</div>

   {stage==='deliverables'&&<>
    <svg width="1080" height="1240" style={{position:'absolute',inset:0}}>
     <Trace d="M380 449H467M615 449H806V523" amount={ease(t,0,15)} color="#AFAE9E" width={3}/>
     <path d="M794 507l12 16 12-16" stroke="#AFAE9E" strokeWidth="3" fill="none"/>
    </svg>
    <ObjectLabel x={96} y={421} text="Твоя задача"/>
    <div style={{position:'absolute',left:467,top:405,width:148,height:84,borderRadius:24,background:ink,color:paper,fontSize:45,fontWeight:700,display:'grid',placeItems:'center',boxShadow:'0 13px 20px #24282621'}}>ИИ</div>
    {m.cues.map((c,i)=>{
     if(frame<c.frame)return null;
     const travel=m.cues.slice(1).reduce((n,c)=>n+rise(c,20),0),v=kinetic(c);
     return <ArtifactCard key={c.id} x={151+(i-travel)*980} y={555+(1-v)*88} width={778} kind={i} label={c.label} rotation={(1-v)*-16} scale={.91+.09*v} opacity={Math.min(1,v*1.6)}/>;
    })}
    <div style={{position:'absolute',left:96,width:804,top:1112,display:'flex',gap:16}}>{m.cues.map((c,i)=>{
     const active=frame>=c.frame&&(i===m.cues.length-1||frame<m.cues[i+1].frame),visible=frame>=c.frame;
     return <div key={c.id} data-text-element data-text-role="editorial-context" style={{flex:i===3?1.6:i===0?1.3:.7,opacity:visible?1:0,borderTop:`${active?5:2}px solid ${active?accent:'#BDB9AC'}`,paddingTop:17,fontSize:29,lineHeight:1.15,fontWeight:active?700:500,color:active?accent:muted}}>{c.label}</div>;
    })}</div>
   </>}

   {stage==='autopilot'&&(()=>{
    const edit=cue('edit'),accept=cue('accept'),auto=cue('automatic'),a=rise(accept,22),loop=rise(auto,20),draw=rise(edit,27);
    return <>
     {[2,1].map(i=><ArtifactCard key={i} x={160+i*19*loop} y={485-i*32*loop} width={758} kind={2} tone={green} rotation={i*3*loop} scale={1-i*.035*loop} opacity={loop*.56}/>)}
     <ArtifactCard x={160} y={515-12*a} width={758} kind={2} tone={green} marked={draw*(1-a)}/>
     <svg width="1080" height="1240" style={{position:'absolute',inset:0,pointerEvents:'none'}}>
      <g opacity={draw*(1-a)} transform={`translate(${530+150*draw} ${820-50*draw}) rotate(-18)`}><path d="M0 0v80l22-18 18 35 16-8-19-35 29-3z" fill={ink} stroke={paper} strokeWidth="4"/></g>
      <g opacity={a} transform={`translate(690 810) rotate(-12) scale(${.6+.4*a})`}><circle r="103" fill={green} stroke={paper} strokeWidth="7"/><Trace d="M-43 0l30 31 58-69" amount={a} color={paper} width={12}/></g>
      <Trace d="M269 1060C189 1000 209 931 270 926" amount={loop} color={accent} width={4}/>
      <path d="M254 914l17 12-20 10" fill="none" stroke={accent} strokeWidth="4" opacity={loop}/>
     </svg>
     <ObjectLabel x={330} y={1040} text={frame<accept.frame?edit.label:frame<auto.frame?accept.label:auto.label}/>
    </>;
   })()}

   {stage==='appearance'&&(()=>{
    const a=rise(cue('solid')),r=rise(cue('rich')),q=rise(cue('question'),24);
    return <>
     <ArtifactCard x={50-26*q} y={547} width={469} rotation={-8+3*a} scale={.94+.06*a} tone="#4E514A" opacity={a*(1-.22*q)}/>
     <ArtifactCard x={563+26*q} y={533} width={469} rotation={8-3*r} scale={.94+.06*r} tone={accent} opacity={r*(1-.22*q)}/>
     <ObjectLabel x={96} y={912} text={cue('solid').label} opacity={a}/><ObjectLabel x={591} y={912} text={cue('rich').label} opacity={r}/>
     <div style={{position:'absolute',left:393,top:572,width:294,height:294,borderRadius:'50%',background:paper,boxShadow:'0 17px 45px #24282624',display:'grid',placeItems:'center',fontSize:193,fontWeight:500,color:accent,opacity:q,scale:.64+.36*q}}>?</div>
     <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,width:804,top:1068,textAlign:'center',fontSize:42,fontWeight:600,opacity:q}}>{cue('question').label}</div>
    </>;
   })()}

   {stage==='delegation'&&(()=>{
    const a=rise(cue('production'),35),j=rise(cue('judgment'),35);
    return <>
     <div style={{position:'absolute',left:178,top:435,width:196,height:196,borderRadius:98,border:'3px solid #9F9E90',display:'grid',placeItems:'center',fontSize:67,fontWeight:600}}>Я</div>
     <div style={{position:'absolute',left:622,top:435,width:196,height:196,borderRadius:45,background:ink,color:paper,boxShadow:'0 18px 25px #24282622',display:'grid',placeItems:'center',fontSize:67,fontWeight:700}}>ИИ</div>
     <svg width="1080" height="1240" style={{position:'absolute',inset:0}}><Trace d="M374 537H621" amount={a} color="#999D90" width={3}/><path d="M600 522l22 15-22 15" stroke="#999D90" fill="none" strokeWidth="3" opacity={a}/></svg>
     <div style={{position:'absolute',left:96+444*a,top:688,width:360,height:151,borderRadius:16,background:'#FAF6EB',boxShadow:'0 15px 24px #2428261b',border:'1px solid #CEC9BA',display:'flex',alignItems:'center',gap:24,padding:27,boxSizing:'border-box',rotate:`${-4*Math.sin(a*Math.PI)}deg`}}>
      <svg width="64" height="82" viewBox="0 0 64 82"><path d="M3 3h40l18 18v58H3z" fill="none" stroke={green} strokeWidth="3"/><path d="M15 34h31m-31 14h31m-31 14h20" stroke={green} strokeWidth="3"/></svg>
      <span data-text-element data-text-role="editorial-context" style={{fontSize:36,fontWeight:600,lineHeight:1.15}}>{cue('production').label}</span>
     </div>
     <div style={{position:'absolute',left:96+444*j,top:895,width:360,height:151,borderRadius:16,background:interpolateColors(j,[0,1],['#DDDACC',ink]),color:j>.5?paper:ink,boxShadow:'0 15px 24px #2428261b',display:'flex',alignItems:'center',gap:24,padding:27,boxSizing:'border-box',opacity:frame<cue('judgment').frame?0:1,rotate:`${4*Math.sin(j*Math.PI)}deg`}}>
      <svg width="70" height="80" viewBox="0 0 70 80"><circle cx="35" cy="34" r="25" stroke="currentColor" strokeWidth="3" fill="none"/><path d="M22 33l10 11 18-23M19 56l-5 19 21-11 21 11-5-19" fill="none" stroke="currentColor" strokeWidth="3"/></svg>
      <span data-text-element data-text-role="editorial-context" style={{fontSize:36,fontWeight:600,lineHeight:1.15}}>{cue('judgment').label}</span>
     </div>
    </>;
   })()}

   {stage==='criteria'&&(()=>{
    const own=rise(cue('own'),18),criteria=rise(cue('criteria'),22);
    return <>
     <div style={{position:'absolute',left:431,top:442,width:218,height:218,borderRadius:109,background:green,color:paper,boxShadow:'0 18px 30px #24282629',display:'grid',placeItems:'center',fontSize:82,fontWeight:700,scale:.7+.3*own,opacity:own}}>Я</div>
     <svg width="1080" height="1240" style={{position:'absolute',inset:0}}>
      <Trace d="M540 741V755M178 832v-77h724v77M178 1010v76h724v-76" amount={criteria} color={green} width={6}/>
      {[0,1,2].map(i=><g key={i} opacity={progress(frame,cue('criteria').frame+i*3,12)}><path d={`M${283+i*256} 858v135`} stroke="#B4B5A7" strokeWidth="3"/><circle cx={283+i*256} cy={904+i%2*41} r="17" fill={accent}/></g>)}
     </svg>
     <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,top:681,width:804,textAlign:'center',fontSize:44,fontWeight:600,opacity:criteria}}>{cue('criteria').label}</div>
    </>;
   })()}

   {stage==='task-fit'&&(()=>{
    const select=cue('target'),p=rise(select,28),gate=rise(cue('variants'),24);
    return <>
     {[0,1,2].map(i=><ArtifactCard key={i} x={65+i*319+(i-1)*p*170} y={590+(i===1?-1:1)*p*70} width={312} rotation={(i-1)*(7+9*p)} scale={i===1?1+.7*p:1-.15*p} opacity={i===1?1:1-.85*p} tone={i===1?interpolateColors(p,[0,1],[accent,green]):accent}/>)}
     <svg width="1080" height="1240" style={{position:'absolute',inset:0,pointerEvents:'none'}}>
      <Trace d={`M${48+212*p} ${525-40*p}v-56H${1032-212*p}v56M${48+212*p} ${900-35*p}v56H${1032-212*p}v-56`} amount={gate} color={green} width={5}/>
      <g transform={`translate(755 790) scale(${.5+.5*p})`} opacity={p}><circle r="74" fill={green} stroke={paper} strokeWidth="5"/><Trace d="M-30 0l21 23 42-49" amount={p} color={paper} width={9}/></g>
     </svg>
     <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:96,width:804,top:1043,textAlign:'center',fontSize:43,fontWeight:600,opacity:p}}>{select.label}</div>
    </>;
   })()}
  </div>
 </div>;
};
