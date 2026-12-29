/* Original 24-pixel portraits. No remote fonts, shaders or image requests. */
(() => {
  'use strict';
  const cache = new Map();
  const size = 24;
  const backgrounds = {
    me: ['#39888e', '#5eb9b3', '#87d6c0'], fish: ['#427384', '#6597a2', '#97cbcb'],
    long: ['#64519d', '#9972ab', '#dfa3cc'], kig: ['#a94b72', '#cf7c8a', '#ffb994'],
    tie: ['#437875', '#74a590', '#b7cb9a'], film: ['#885e61','#c58978','#ffbf91'],
    soda: ['#49679b', '#688fb4', '#98d3da'], rice: ['#bd6d50', '#e69966', '#ffd58c'],
    cat: ['#55569a', '#9278b0', '#dc9fc5'], bug: ['#528260','#84b46e','#cecf78'],
    sea: ['#395a93', '#668cc6', '#99d0d8'], pie: ['#8f5b78', '#d48390', '#ffc4a1'],
    lamp: ['#5a4773', '#855d90', '#de8795']
  };
  function paint(id) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const ink = '#241e39', shadow = '#403055', cream = '#ffebc3', w = '#fff8e5';
    const yel = '#ffca57', coral = '#ee6447', orange = '#ff943a', pink = '#ff8a8a';
    const cyan = '#88ecdb', navy = '#34385f', pale = '#fff2da', peach = '#f6ae84';
    let a = Array(size * size);
    function dot(x,y,c){ if(x>=0 && x<size && y>=0 && y<size) a[y*size+x]=c; }
    function r(x,y,b,h,c){ for(let j=y;j<y+h;j++) for(let i=x;i<x+b;i++) dot(i,j,c); }
    function oval(x,y,b,h,c) {
      for(let j=0;j<h;j++) for(let i=0;i<b;i++)
        if(((i+.5)*2/b-1)**2 + ((j+.5)*2/h-1)**2<=1) dot(x+i,y+j,c);
    }
    // Scanline rasterization keeps edges pixel-aligned even on Retina displays.
    function poly(c,...xy) {
      for(let y=0;y<size;y++){
        const spans = [];
        for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2) {
          const v=xy[i+1],u=xy[j+1];
          if((u>y+.5)!==(v>y+.5)) spans.push(xy[j]+(xy[i]-xy[j])*(y+.5-u)/(v-u));
        }
        spans.sort((p,q)=>p-q);
        for(let i=0;i<spans.length;i+=2) for(let x=Math.round(spans[i]);x<Math.round(spans[i+1]);x++) dot(x,y,c);
      }
    }
    function stroke(draw,col=ink) {
      const before=a; a=Array(size*size); draw(); const top=a; a=before;
      top.forEach((c,i)=>{
        const x=i%size,y=Math.floor(i/size);
        dot(x-1,y,col);dot(x+1,y,col);dot(x,y-1,col);dot(x,y+1,col);
      });
      top.forEach((c,i)=>a[i]=c);
    }
    function sparkle(x,y,c=w){r(x-1,y,3,1,c);r(x,y-1,1,3,c);}
    function face(x,y,gap=7) {
      for(const p of [x,x+gap]) r(p,y,2,3,ink);
      r(x+Math.floor(gap/2),y+3,3,1,ink);
      r(x-2,y+3,2,1,pink);r(x+gap+2,y+3,2,1,pink);
    }
    if(id!=='logo') {
      const [b,m,t] = backgrounds[id] || backgrounds.me;
      r(0,0,24,24,b);r(0,0,24,18,m);r(0,0,24,7,t);
      for(const [x,y] of [[0,8],[2,6],[4,7],[21,6],[23,8],[1,17],[3,19],[21,19],[23,17]]) dot(x,y,y>10?b:m);
      sparkle(2,4,cream);dot(21,9,w);dot(19,2,w);
    }
    if(id==='fish' || id==='logo'){
      // Plump koi, split tail and heart-shaped pectoral fin.
      const outline=id==='logo'?'#732e25':ink;
      stroke(()=>{
        poly(coral,14,11,19,10,23,6,22,12,23,17,17,15,13,14);
        poly(orange,17,12,22,7,21,12,22,16,17,13);
        poly(coral,6,8,9,4,14,4,12,6,17,8);
        r(9,5,4,2,orange);
        poly(coral,7,17,13,17,14,21,11,20);
        oval(1,6,18,13,coral);oval(1,6,17,12,orange);
        oval(2,7,12,6,'#ffad43');
        poly(cream,1,13,4,14,10,15,16,14,17,16,13,18,6,18,3,17);
        poly(w,11,7,14,7,16,9,15,12,13,14,12,13,13,10);
        r(6,7,4,1,yel);r(4,8,3,1,pale);
        r(1,12,3,1,outline);r(3,13,2,1,outline);dot(5,12,outline);
        oval(5,9,4,4,ink);r(5,9,2,2,w);
        r(7,14,3,1,'#fa7561');r(8,13,2,1,coral);
        poly('#b94535',10,12,15,12,15,16,13,16,10,14);
        r(11,12,3,2,'#ffb53b');r(13,14,2,1,orange);
        dot(17,10,cream);
      },outline);
      if(id==='fish'){sparkle(19,4);r(2,7,2,1,cyan);}
      else {r(2,5,2,2,cream);dot(5,3,w);}
    } else if(id==='me'){
      // Deep-sea helmet with brass trim and a reflection across the glass.
      stroke(()=>{
        oval(2,2,20,21,'#a75233');oval(3,2,18,18,orange);
        oval(4,2,16,14,yel);r(9,3,5,1,cream);r(6,4,3,1,w);
        r(1,10,22,5,ink);r(1,10,2,4,yel);r(21,10,2,4,orange);
        r(6,19,12,5,ink);r(6,21,12,1,orange);r(4,23,16,1,yel);
      });
      stroke(()=>{
        oval(4,6,16,13,'#145474');oval(4,6,16,11,'#227d92');
        oval(5,6,14,7,'#36b1b2');r(8,7,6,1,cyan);r(6,8,3,1,w);
        r(5,9,2,2,w);dot(16,9,cyan);
        for(const x of [8,14]) {r(x,11,2,4,ink);r(x,11,1,2,w);dot(x+1,13,'#8ae9d7');}
        r(11,15,2,1,ink);
        r(6,15,2,1,pink);r(16,15,2,1,pink);
      });
      stroke(()=>{r(9,18,6,3,navy);r(10,18,4,1,'#89c4cd');dot(11,20,ink);dot(13,20,ink);});
      sparkle(20,4);
    } else if(id==='kig'||id==='long'||id==='tie'){
      const horn=id==='long',hat=id==='tie';
      const [dark,mid,hi,shine,iris]=horn?
        ['#503273','#8560bb','#bd91ef','#eed5ff','#e77039']:hat?
        ['#622f31','#9b5543','#bd7552','#ffbd77','#437072']:
        ['#a33d69','#e86892','#ff97ac','#ffd4cc','#5372be'];
      stroke(()=>{
        if(!hat) for(const x of [1,17]) {
          oval(x,8,6,16,dark);oval(x,8,6,13,mid);r(x+1,11,2,7,hi);
        }
        oval(3,3,18,18,dark);
        oval(4,3,16,16,mid);
        r(6,20,12,4,navy);r(7,20,10,2,hi);r(10,21,4,3,cream);
        r(11,21,2,3,horn?'#dda126':coral);
      });
      oval(4,7,16,14,peach);oval(5,7,14,13,pale);
      r(7,19,10,1,cream);r(9,20,6,1,cream);
      for(const x of [6,14]){
        r(x,12,4,1,ink);r(x+1,13,3,4,ink);r(x+1,14,2,2,iris);
        dot(x+1,13,w);r(x+1,16,2,1,iris);dot(x+3,11,dark);
      }
      r(6,17,3,1,pink);r(16,17,3,1,pink);r(11,18,2,1,ink);
      if(!hat){
        poly(dark,3,10,6,5,17,4,21,10,18,15,16,10,14,12,12,10,9,12,8,10,5,13,5,17,3,15);
        oval(4,3,16,8,mid);
        poly(hi,4,11,6,6,10,4,16,4,20,8,19,11,16,8,16,11,13,9,12,11,10,8,8,10,7,8);
        r(7,6,3,1,shine);r(10,5,5,1,shine);r(15,6,2,1,shine);
        if(horn){
          stroke(()=>{
            poly('#d58849',2,1,5,4,8,6,6,8,3,7,2,5);
            poly('#d58849',22,1,19,4,16,6,18,8,21,7,22,5);
            r(3,4,1,2,yel);r(4,5,2,2,cream);r(20,4,1,2,yel);r(18,5,2,2,cream);
          });
          sparkle(19,10,yel);r(3,13,1,3,cyan);
        } else {
          stroke(()=>{
            r(2,5,3,4,coral);r(7,5,2,4,coral);r(4,6,4,2,yel);dot(3,6,cream);
          },dark);
          sparkle(18,8,w);r(18,12,2,1,cream);
        }
      } else {
        stroke(()=>{
          r(3,10,18,2,mid);r(5,10,5,1,dark);
          oval(5,3,14,9,'#d88c45');oval(6,3,12,7,'#ffc969');
          r(7,5,4,1,cream);r(5,7,14,2,'#805137');r(2,9,20,2,yel);
          r(2,10,20,1,'#d99051');r(11,7,3,2,'#66b4a1');
        });
        for(const x of [5,13]){
          r(x,12,6,1,ink);r(x,17,6,1,ink);r(x,13,1,4,ink);r(x+5,13,1,4,ink);
          r(x+1,13,1,2,w);
        }
        r(11,14,2,1,ink);
      }
    } else if(id==='film') {
      stroke(()=>{
        r(2,7,20,13,navy);r(2,7,20,5,cream);r(2,11,20,2,'#9892ae');
        r(4,5,4,2,coral);r(10,4,7,4,cream);r(11,5,5,2,w);
        r(3,8,4,2,ink);r(18,8,3,2,coral);
        r(4,15,2,3,pink);r(19,15,2,3,pink);
      });
      stroke(()=>{
        oval(7,9,10,10,'#c3adc3');oval(8,10,8,8,ink);
        oval(9,11,6,6,'#34629a');oval(9,11,5,5,'#54baca');
        oval(10,12,4,4,ink);r(9,11,2,2,w);dot(13,15,cyan);
      });
      sparkle(20,4);
    } else if(id==='soda'){
      stroke(()=>{
        r(9,3,6,5,'#5eaec6');r(10,4,4,4,cream);
        r(8,2,8,3,coral);r(9,2,5,1,cream);
        r(8,7,8,14,'#0e7692');r(6,9,12,12,'#269bb3');
        r(7,10,10,10,'#4ed3ce');r(8,8,6,3,cyan);
        r(7,11,10,6,'#fff0bd');r(7,19,8,1,cyan);r(7,9,2,2,w);
        for(const x of [9,14])r(x,12,1,2,ink);
        r(11,15,2,1,coral);dot(14,18,w);
      });
      sparkle(19,8);r(4,15,1,2,cyan);r(18,3,2,2,cyan);
    } else if(id==='rice') {
      stroke(()=>{
        oval(7,4,10,9,cream);poly(cream,7,7,17,7,22,17,21,20,3,20,2,17);
        oval(7,4,9,8,w);poly(w,8,6,16,7,20,16,18,17,3,17);
        r(9,16,7,5,ink);r(9,17,7,3,'#34565c');dot(10,18,'#69a48d');
        r(10,3,4,2,coral);r(11,2,2,1,pink);dot(9,7,'#ecc3a3');dot(15,8,'#ecc3a3');
        face(7,11,8);
      });
    } else if(id==='cat'){
      stroke(()=>{
        poly(orange,3,14,3,3,9,7,15,7,21,3,21,14);
        poly(pink,4,10,4,5,8,9);poly(pink,20,10,20,5,16,9);
        oval(2,7,20,15,orange);oval(3,8,18,12,'#ffbd63');
        r(10,7,3,3,coral);r(7,8,1,2,coral);r(15,8,1,2,coral);
        oval(4,15,16,6,cream);r(7,12,2,4,ink);r(15,12,2,4,ink);
        r(11,15,2,1,coral);r(9,17,2,1,ink);r(13,17,2,1,ink);r(11,16,2,1,ink);
        r(2,14,3,1,coral);r(19,14,3,1,coral);
      });
      r(0,16,4,1,ink);r(20,16,4,1,ink);r(1,18,3,1,ink);r(20,18,3,1,ink);
    } else if(id==='bug'){
      stroke(()=>{
        oval(4,7,16,15,'#459d6f');oval(4,7,16,12,'#9acc62');
        oval(6,8,12,9,'#d6e979');r(6,5,2,4,'#72b061');r(16,5,2,4,'#72b061');
        r(5,4,2,2,yel);r(17,4,2,2,yel);
        face(7,11,8);r(8,18,8,1,'#2d7d68');r(9,20,6,1,cyan);
        r(2,12,3,4,'#79cf9a');r(19,12,3,4,'#79cf9a');
      });
    } else if(id==='sea'){
      stroke(()=>{
        poly('#6489ca',15,13,21,12,23,9,22,16,16,18);
        oval(2,7,17,13,'#4b81c3');oval(3,7,14,10,'#72b5e7');
        r(7,8,5,1,cyan);
        oval(3,15,13,5,cream);r(2,14,4,1,ink);dot(6,13,ink);
        r(7,11,2,3,ink);dot(7,11,w);r(8,14,2,1,pink);
        poly('#315c9a',11,13,17,15,16,18,12,17);
      });
      r(10,3,1,3,cyan);r(8,2,2,2,w);r(12,2,2,2,cyan);dot(15,4,w);
    } else if(id==='pie'){
      stroke(()=>{
        oval(2,7,20,14,'#ac5135');r(3,13,18,4,orange);
        oval(2,6,20,11,yel);oval(4,7,16,8,'#cc4051');
        for(let j=7;j<15;j++)for(let i=4;i<20;i++)
          if(((i-12)**2/64+(j-11)**2/16)<1 && ((i+j)%5<2||(i-j+25)%5<2))dot(i,j,'#ffad58');
        r(4,14,16,3,yel);r(6,17,12,2,orange);face(8,14,6);
        oval(10,3,5,5,'#bd2749');r(11,4,2,1,pink);r(14,2,3,2,'#79b762');
      });
    } else if(id==='lamp'){
      stroke(()=>{
        r(10,2,4,3,navy);r(8,4,8,3,coral);r(6,6,12,14,'#d15a3b');
        oval(4,6,16,14,orange);oval(5,7,14,12,yel);oval(7,8,10,10,cream);
        r(8,19,8,2,navy);r(11,21,2,3,coral);
        face(8,11,6);r(8,8,3,1,w);
      });
      sparkle(20,5,yel);sparkle(3,19,yel);
    } else {
      stroke(()=>{oval(4,4,16,16,cyan);face(7,10,8);});
    }
    a.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(i%size,Math.floor(i/size),1,1);});
    return canvas.toDataURL('image/png');
  }
  window.avatarURL = function avatarURL(id) {
    if(!Object.prototype.hasOwnProperty.call(backgrounds,id)&&id!=='logo')id='unknown';
    if(!cache.has(id)) cache.set(id,paint(id));
    return cache.get(id);
  };
})();
