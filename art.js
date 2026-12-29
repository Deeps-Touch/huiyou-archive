// Small, hand-pixelled objects for the four archive counters.
function sprite(key){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=c.height=32
 function box(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
 function rect(x,y,w,h,r,col){for(let j=0;j<h;j++){let dx=Math.max(0,r-Math.min(j,h-1-j));box(x+dx,y+j,w-dx*2,1,col)}}
 function star(x,y,col){box(x-1,y,3,1,col);box(x,y-1,1,3,col)}
 const dark='#15172d',cream='#fff7d1'
 if(key===0){
  rect(8,10,22,17,4,'#633955');rect(8,9,22,16,4,'#f87163');rect(10,10,18,12,3,'#ffa16d')
  box(22,24,5,2,'#fa7059');box(24,26,3,2,'#fd7059')
  rect(2,5,23,17,4,'#994755');rect(2,4,23,16,4,'#ff996e');rect(3,4,21,14,3,'#ffd298')
  box(6,5,14,1,cream);box(4,7,2,2,cream);box(6,18,5,3,'#ffd298');box(6,21,3,2,'#ffb479')
  for(let i=0;i<3;i++)box(7+i*5,10,3,3,'#9d4640');star(28,5,cream);star(3,27,'#ff856d')
 } else if(key===1){
  function person(x,y,a,b,d){
   rect(x-8,y+6,17,10,4,d);rect(x-7,y+6,15,8,3,b);rect(x-5,y+6,10,5,2,a);box(x-6,y+10,2,3,a)
   rect(x-6,y-6,13,13,4,dark);rect(x-5,y-6,11,12,3,d);rect(x-5,y-6,11,10,3,b);rect(x-4,y-6,8,8,3,a);box(x-2,y-5,3,1,cream)
  }
  person(21,10,'#b8b6ff','#8388fa','#5752bd');person(11,13,'#a6f9ec','#55cbbf','#308da9')
  star(6,5,'#76e7ea');star(28,17,'#efccff')
 } else if(key===2){
  rect(3,6,26,23,3,'#584b9c');rect(3,5,26,22,3,'#a291ff');rect(5,9,22,16,1,'#e7dfff')
  rect(3,5,26,8,2,'#aa8bfc');box(3,9,26,3,'#9268dc');box(6,6,19,1,'#e8c6ff')
  for(const i of [9,21]){rect(i-1,3,4,7,1,'#66479e');box(i,2,2,6,cream)}
  for(let i=0;i<8;i++)box(7+(i%4)*5,14+Math.floor(i/4)*5,3,3,i===6?'#ff7795':'#a696eb')
  star(30,4,'#e2befe')
 } else {
  rect(3,5,13,10,2,'#ffdf8d');rect(3,7,26,20,2,'#db773c');box(4,8,23,14,'#f39940');rect(6,10,21,13,1,'#ffefbb');box(8,11,16,1,'#edbc85')
  for(let i=0;i<14;i++){const x=4-Math.floor(i/5);box(x,13+i,27,1,i<2?'#ffec93':i<11?'#ffca57':'#f99c42')}
  box(12,18,8,2,'#f49a44');box(13,18,6,1,cream);star(24,4,cream);star(2,12,cream)
 }
 return c.toDataURL()
}
const objects=[0,1,2,3].map(sprite)
function paintHero(){
 const c=document.querySelector('#harbor')
 if(!c)return
 drawHarbor(c)
 const sky=c.parentElement
 for(let i=0;i<20;i++){
   const s=document.createElement('i');s.className='twinkle'
   s.style.cssText='left:'+((i*37.1+7)%96)+'%;top:'+((i*31+8)%48)+'%;animation-delay:-'+(i*.67)+'s'
   sky.append(s)
 }
}
