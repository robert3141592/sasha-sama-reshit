(function(root){
class GameState{
 constructor(config,saved={}){this.c=config;this.collected=new Set((Array.isArray(saved.collected)?saved.collected:[]).filter(id=>config.fruits.some(f=>f.id===id)));this.hair=!!saved.hair;this.neat=saved.neat??this.hair;this.lamps=[!!saved.lamps?.[0],!!saved.lamps?.[1]];this.secret=!!saved.secret;this.routes=Array.isArray(saved.routes)?saved.routes.filter(x=>['pretty','own'].includes(x)):[];this.finished=!!saved.finished;this.x=240;this.y=480;if(Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&this.canStand(saved.x,saved.y)){this.x=saved.x;this.y=saved.y;}}
 get zone(){return this.y<700?0:this.y<1400?1:2}
 unlocked(f){return !f.requires||(f.requires==='hair'&&this.hair)||(f.requires==='lamps'&&this.lamps.every(Boolean))}
 collect(id){const f=this.c.fruits.find(f=>f.id===id);if(!f||!this.unlocked(f)||this.collected.has(id))return false;this.collected.add(id);return true}
 canStand(x,y){if(x<28||x>452||y<115||y>2110)return false;if(y>670&&y<720&&this.collected.size<3)return false;if(y>1370&&y<1420&&this.collected.size<6)return false;if(y>1935&&y<1965&&this.collected.size<9)return false;if(x>175&&x<305&&y>890&&y<1170)return false;if(x>290&&x<371&&y>258&&y<326)return false;return true}
 move(dx,dy,dt){const l=Math.hypot(dx,dy)||1;let x=this.x+dx/l*this.c.speed*dt,y=this.y+dy/l*this.c.speed*dt;if(this.canStand(x,this.y))this.x=x;if(this.canStand(this.x,y))this.y=y;}
 save(){return {collected:[...this.collected],hair:this.hair,neat:this.neat,lamps:this.lamps,secret:this.secret,routes:this.routes,finished:this.finished,x:this.x,y:this.y}}
}
root.GameState=GameState;if(typeof module!=='undefined')module.exports=GameState;
})(typeof window!=='undefined'?window:globalThis);
