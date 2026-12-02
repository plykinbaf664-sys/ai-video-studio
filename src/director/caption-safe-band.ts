export type CaptionBand={x:number;y:number;width:number;height:number};
export const formatSpokenCaption=(text:string)=>text.replace(/\s+(-[\p{L}\p{N}]+)/gu,'$1');
export const captionFitsBand=(band:CaptionBand,y:number,size:number,lines:number,translation:number,presenterTop?:number)=>lines>=1&&lines<=2&&y>=band.y&&y+size*1.04*lines+Math.max(0,translation)<=band.y+band.height&&(presenterTop===undefined||band.y+band.height<=presenterTop-24);
