/* One audio element for the entire walk. The player never creates a second stream. */
(function(root){
class GardenMusic {
 constructor(audio,src,active,onChange){
  this.audio=audio;this.src=src;this.active=active;this.onChange=onChange;this.state='idle';this.pending=false;this.epoch=0;this.position=0;this.restore=null;this.waitTimer=null;
  audio.loop=true;audio.preload='none';audio.setAttribute('playsinline','');audio.src=src;
  const listen=(event,fn)=>audio.addEventListener(event,fn);
  listen('playing',()=>{if(!this.active()||audio.paused)return;this.pending=false;this.clearWait();this.setState('playing')});
  listen('pause',()=>{if(!audio.paused)return;this.pending=false;this.clearWait();if(this.state!=='error')this.setState(this.active()?'interrupted':'paused')});
  listen('error',()=>{this.pending=false;this.clearWait();this.setState('error')});
  listen('waiting',()=>this.buffering());listen('stalled',()=>this.buffering());
  listen('loadedmetadata',()=>{if(this.restore!==null){try{audio.currentTime=Number.isFinite(audio.duration)?Math.min(this.restore,Math.max(0,audio.duration-.1)):this.restore;this.restore=null}catch{}}});
  listen('timeupdate',()=>{if(Number.isFinite(audio.currentTime))this.position=audio.currentTime;if(!audio.paused&&audio.readyState>=3&&this.active()){this.clearWait();if(this.state==='buffering'||this.state==='interrupted')this.setState('playing')}});
  listen('ended',()=>{if(this.active()){audio.currentTime=0;this.position=0;this.play()}});
 }
 setState(state){this.state=state;this.onChange?.(state)}
 clearWait(){if(this.waitTimer!==null){clearTimeout(this.waitTimer);this.waitTimer=null}}
 buffering(){if(!this.active())return;this.setState('buffering');this.clearWait();const at=this.audio.currentTime;this.waitTimer=setTimeout(()=>{this.waitTimer=null;if(this.active()&&this.audio.currentTime===at)this.setState('interrupted')},8000)}
 suspend(){this.epoch++;this.pending=false;this.clearWait();this.setState('paused');this.audio.pause()}
 play(reload=false){
  if(!this.active())return Promise.resolve(false);
  if(this.pending&&!reload)return this.promise||Promise.resolve(false);
  if(!reload&&!this.audio.paused&&this.state==='playing')return Promise.resolve(true);
  const version=++this.epoch,a=this.audio;
  this.clearWait();this.pending=true;
  if(reload||a.error){this.restore=Number.isFinite(a.currentTime)&&a.currentTime>0?a.currentTime:this.position;a.src=this.src;a.load()}
  a.preload='auto';this.setState('loading');
  let attempt;try{attempt=a.play()}catch(error){attempt=Promise.reject(error)}
  this.promise=Promise.resolve(attempt).then(()=>{
   if(version!==this.epoch)return false;
   this.pending=false;if(!this.active()){this.suspend();return false}
   this.setState(a.paused?'interrupted':'playing');return !a.paused;
  }).catch(error=>{
   if(version!==this.epoch)return false;
   this.pending=false;this.clearWait();
   this.setState(!this.active()?'paused':error.name==='NotAllowedError'?'blocked':error.name==='AbortError'?'interrupted':'error');return false;
  });return this.promise;
 }
 recover(){if(!this.active())return Promise.resolve(false);return this.play(this.state==='error'||!!this.audio.error||this.state==='interrupted'&&!this.audio.paused)}
 fromGesture(event){if(!event.isTrusted||event.repeat||!this.active())return;if(event.target?.closest?.('#start,#resume,#musicToggle,#musicResume,#pauseButton,#settingsButton,input'))return;if(this.audio.paused||['blocked','interrupted','error'].includes(this.state))this.recover()}
}
root.GardenMusic=GardenMusic;if(typeof module!=='undefined')module.exports=GardenMusic;
})(typeof window!=='undefined'?window:globalThis);
