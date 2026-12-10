import {characterIds,type CharacterId} from '../lib/avatars';
export {characterIds,characterNames,type CharacterId} from '../lib/avatars';
const positions:Record<CharacterId,[number,number]>={chiikawa:[20,55],momonga:[320,55],usagi:[620,8],hachiware:[920,55],kuri:[20,445],rakko:[320,435],shisa:[620,430],kani:[920,420]};

export function CharacterAvatar({kind='chiikawa',size=56}: {kind?:string;size?:number}){
 const id=characterIds.includes(kind as CharacterId)?kind as CharacterId:'chiikawa';
 const [x,y]=positions[id];
 return <svg width={size} height={size} viewBox={`${x} ${y} 260 260`} aria-hidden="true" focusable="false" style={{display:'block',flexShrink:0,overflow:'hidden',borderRadius:'50%',background:'#fff'}}>
  <image href="/characters.webp" x="0" y="0" width="1200" height="806"/>
 </svg>;
}
