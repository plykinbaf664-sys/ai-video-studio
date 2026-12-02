import {interpolate,useCurrentFrame} from 'remotion';
import {measuredEditorialLines} from '../editorial/SpeechTypography';
import {captionFitsBand,formatSpokenCaption} from '../../director/caption-safe-band';
import type {CaptionBand} from '../../director/caption-safe-band';
import {speechAccentContains} from '../../director/speech-accents';
import type {CompiledSpeechAccent} from '../../director/speech-accents';
import type {EditorialPreset} from '../../director/editorial-job';

type SpeechWord={text:string;startMs:number;endMs:number};
type Props={words:SpeechWord[];preset:EditorialPreset;x:number;y:number;width:number;size:number;color?:string;from:number;accent?:CompiledSpeechAccent;band?:CaptionBand;joinHyphens:boolean};

/** Render one caption, keeping each displayed fragment tied to its spoken word. */
export const KineticSpeechCaption:React.FC<Props>=({words,preset:p,x,y,width,size,color,from,accent,band,joinHyphens})=>{
 const frame=useCurrentFrame(),ms=frame*1000/30;
 const visibleWords=words.filter(word=>word.startMs<=ms);
 if(!visibleWords.length)return null;

 const displayWords:SpeechWord[][]=[];
 for(const word of visibleWords){
  for(const text of word.text.trim().split(/\s+/u)){
   const previous=displayWords[displayWords.length-1];
   const fragment={...word,text};
   if(previous&&joinHyphens&&formatSpokenCaption(` ${text}`)===text)previous.push(fragment);
   else displayWords.push([fragment]);
  }
 }
 const text=displayWords.map(parts=>parts.map(part=>part.text).join('')).join(' ');
 const hero=accent?.mode==='hero'&&visibleWords.some(word=>speechAccentContains(accent,word));
 const preferred=hero&&visibleWords.every(word=>speechAccentContains(accent,word))?Math.max(size,p.typography.hero):size;
 const area=band??p.safe;
 const left=band?.x??x,captionWidth=band?.width??width;
 const fits=(layout:{size:number;lines:string[]})=>captionFitsBand(area,y,layout.size,layout.lines.length,p.motion.translatePixels);
 const measure=(fontSize:number)=>measuredEditorialLines(text,fontSize,p.typography.minimum,captionWidth,p.typography.weight,p.typography.family);
 let layout=measure(preferred);
 if(!fits(layout)&&preferred>size)layout=measure(size);
 if(!fits(layout))throw Error(`Speech leaves its reserved caption area: ${text}`);

 const entry=interpolate(frame-from,[0,p.motion.entryFrames],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 let index=0;
 return <div data-text-element data-current-speech="true" data-text-role={hero?'hero-speech':'speech'} data-font-size={layout.size} style={{position:'absolute',left,top:y,width:captionWidth,fontFamily:p.typography.family,fontSize:layout.size,fontWeight:p.typography.weight,letterSpacing:-.9,lineHeight:1.04,color:color??p.palette.ink,opacity:.85+.15*entry,transform:`translateY(${p.motion.translatePixels*(1-entry)}px)`,pointerEvents:'none'}}>
  {layout.lines.map((line,i)=><div key={i} data-speech-line style={{whiteSpace:'nowrap'}}>{line.split(' ').map((word,j)=>{
   const fragments=displayWords[index++];
   const highlighted=accent&&fragments.find(part=>speechAccentContains(accent,part));
   const pulse=highlighted?interpolate(ms-highlighted.startMs,[0,100],[hero ? .92 : .96,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'}):1;
   return <span key={j}>{j?' ':''}{accent&&highlighted
    ?<span style={{display:'inline-block',transform:`scale(${pulse})`,transformOrigin:'center bottom'}}>{fragments.map((part,k)=>{
     const accented=speechAccentContains(accent,part);
     return <span key={k} style={{color:accented?p.palette.accent:undefined,boxShadow:accented&&hero?`inset 0 -3px ${p.palette.accent}`:undefined}}>{part.text}</span>;
    })}</span>
    :word}</span>;
  })}</div>)}
 </div>;
};
