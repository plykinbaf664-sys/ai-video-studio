import {CanvasImage,interpolate,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {storyPhotoImage} from '../../director/visual-plan';
import type {VisualAsset,VisualBeat} from '../../director/visual-plan';

/** Concrete full-frame story inserts, not an upper explanatory panel. */
export const LiveStoryVisual:React.FC<{beat:VisualBeat;asset:VisualAsset}>=({beat:b,asset})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),local=frame-b.from,draft=b.presentation==='prompt-draft';
 if(b.presentation==='reaction-meme')return <div data-context-visual={b.id} data-story-presentation="reaction-meme" data-asset-id={asset.id} style={{position:'absolute',inset:0,overflow:'hidden',background:'#171714'}}><CanvasImage src={staticFile(asset.runtimeFile!)} style={{position:'absolute',left:90,top:145,width:900,height:1140,objectFit:'contain',scale:interpolate(local,[0,5,b.until-b.from-1],[.97,1.015,1.025],{extrapolateRight:'clamp'})}}/></div>;
 const image=storyPhotoImage(asset,b,frame);
 const phrase=b.promptStage==='condition'?'Что изменит решение оппонента?':'Защити другую сторону.';
 const typing=interpolate(local,[.3*fps,1.3*fps],[0,phrase.length],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 return <div data-context-visual={b.id} data-story-presentation={b.presentation} data-asset-id={asset.id} style={{position:'absolute',inset:0,overflow:'hidden',pointerEvents:'none',background:'#151513'}}>
  <CanvasImage src={staticFile(asset.runtimeFile!)} style={{position:'absolute',left:image.x,top:image.y,width:image.width,height:image.height,opacity:draft?.24:1}}/>
  <div style={{position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(10,13,15,.05) 25%,transparent 45%,rgba(9,12,15,.35) 65%,rgba(9,12,15,.9) 94%)'}}/>
  {draft&&<div style={{position:'absolute',left:90,top:270,width:900,height:850,borderRadius:28,border:'1px solid rgba(255,255,255,.25)',background:'#202928',boxShadow:'0 30px 70px rgba(0,0,0,.4)',fontFamily:'PersonalOnest'}}>
   <div style={{height:88,borderBottom:'1px solid #45504B',display:'flex',alignItems:'center',gap:12,paddingLeft:30}}>{['#B76F58','#C7A66A','#739684'].map(c=><div key={c} style={{width:15,height:15,borderRadius:8,background:c}}/>)}</div>
   <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:44,top:132,fontSize:34,color:'#B6C4BC'}}>Запрос</div>
   <div style={{position:'absolute',left:32,top:218,width:836,height:394,borderRadius:20,border:'2px solid #61776A',background:'#283530'}}/>
   <div data-text-element data-diagram-label data-text-role="editorial-prompt" style={{position:'absolute',left:58,top:260,width:740,fontSize:64,fontWeight:600,lineHeight:1.2,color:'#F4F2EB',paddingBottom:10}}>{phrase.slice(0,Math.floor(typing))}<span style={{opacity:Math.floor(local/(fps*.4))%2===0?1:0,color:'#C7D6BD'}}>│</span></div>
   <div data-text-element data-text-role="editorial-context" style={{position:'absolute',left:50,top:726,fontSize:32,color:'#A4B5AB'}}>Черновик</div>
   <div style={{position:'absolute',right:38,bottom:34,width:74,height:74,borderRadius:37,background:'#C2D3BC',display:'grid',placeItems:'center'}}><svg width="36" height="36" viewBox="0 0 36 36"><path d="M18 29V7M8 17L18 7L28 17" fill="none" stroke="#20362D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
  </div>}
 </div>;
};
