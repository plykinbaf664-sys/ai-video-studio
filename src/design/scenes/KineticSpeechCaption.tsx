import {interpolate,useCurrentFrame} from 'remotion';
import {measuredEditorialLines} from '../editorial/SpeechTypography';
import type {CompiledSpeechAccent} from '../../director/speech-accents';
import type {EditorialPreset} from '../../director/editorial-job';

type SpeechWord={text:string;startMs:number;endMs:number};
type Props={words:SpeechWord[];preset:EditorialPreset;x:number;y:number;width:number;size:number;color:string;from:number;accent?:CompiledSpeechAccent};

/** Frame-driven emphasis is the ONLY current subtitle. Copy/timing comes from retained speech. */
export const KineticSpeechCaption:React.FC<Props>=({words,preset:p,x,y,width,size,color,from,accent})=>{
 const frame=useCurrentFrame(),ms=frame*1000/30,hero=accent?.mode==='hero';
 const text=words.map(w=>w.text.trim()).join(' ');
 const layout=measuredEditorialLines(text,hero?p.typography.hero:size,p.typography.minimum,width,p.typography.weight,p.typography.family);
 const entry=interpolate(frame-from,[0,p.motion.entryFrames],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 let index=0;
 return <div data-text-element data-current-speech="true" data-text-role={hero?'hero-speech':'speech'} data-font-size={layout.size} style={{position:'absolute',left:x,top:y,width,fontFamily:p.typography.family,fontSize:layout.size,fontWeight:p.typography.weight,letterSpacing:hero?-2:-.9,lineHeight:1.04,color,opacity:.85+.15*entry,transform:`translateY(${p.motion.translatePixels*(1-entry)}px)`,pointerEvents:'none'}}>
  {layout.lines.map((line,i)=><div key={i} data-speech-line style={{whiteSpace:'nowrap'}}>{line.split(' ').map((word,j)=>{
   const w=words[index++],highlight=!!(accent&&w&&w.startMs>=accent.startMs&&w.endMs<=accent.endMs);
   const started=!!w&&ms>=w.startMs;
   const pulse=started?interpolate(ms-w.startMs,[0,100,230],[.94,1.055,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}):.94;
   return <span key={j} style={{display:'inline-block',whiteSpace:'pre',color:highlight?p.palette.accent:color,opacity:started?1:0,fontWeight:highlight?Math.max(700,p.typography.weight):p.typography.weight,textShadow:hero?'0 6px 26px rgba(0,0,0,.4)':undefined,transform:`scale(${highlight?pulse:1})`,transformOrigin:'center bottom'}}>{j?' ':''}{word}</span>;
  })}</div>)}
  {hero&&<div aria-hidden style={{height:4,width:Math.min(220,width*.33)*entry,background:p.palette.accent,marginTop:16,borderRadius:3}}/>}
 </div>;
};
