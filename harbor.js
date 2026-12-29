/* Tide archive · "The last ferry" — standalone, deterministic pixel illustration. */
window.drawHarbor = function drawHarbor(canvas) {
  const W = canvas.width = 510, H = canvas.height = 100;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  let seed = 9018;
  function random(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  }
  function paint(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function dot(x,y,c) { paint(x,y,1,1,c); }
  function line(c, ...p) {
    for (let i=2; i<p.length; i+=2) {
      const dx=p[i]-p[i-2], dy=p[i+1]-p[i-1], steps=Math.max(Math.abs(dx),Math.abs(dy));
      for (let t=0; t<=steps; t++) dot(p[i-2]+dx*t/steps,p[i-1]+dy*t/steps,c);
    }
  }
  function poly(c,...p) {
    const ys=p.filter((_,i)=>i%2);
    for(let y=Math.min(...ys); y<=Math.max(...ys); y++) {
      const xs=[];
      for(let i=0; i<p.length; i+=2) {
        const j=(i+2)%p.length;
        const y1=p[i+1], y2=p[j+1];
        if ((y1<=y && y<y2)||(y2<=y && y<y1)) xs.push(p[i]+(p[j]-p[i])*(y-y1)/(y2-y1));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length-1;i+=2) paint(Math.round(xs[i]),y,Math.round(xs[i+1])-Math.round(xs[i])+1,1,c);
    }
    line(c,...p,p[0],p[1]);
  }
  function star(x,y,r,c) {
    paint(x-r,y,2*r+1,1,c); paint(x,y-r-1,1,r*2+3,c);
    if (r>1) paint(x-1,y-1,3,3,c);
    dot(x,y,"#fff6df");
  }
  // Quantized bands of dusk. The light falls off across the headline area.
  const sky=["#121938","#1a2348","#232d58","#30396c","#3c4682","#4c5195",
    "#655da2","#7b68a9","#9b73af","#b77faf","#d789aa","#eb8e9d",
    "#fda28e","#ffb281","#ffc38c","#ffd59d","#ffe6b0"];
  for(let x=0;x<W;x++) {
    const distance=Math.abs(x-278);
    const fall=(x<278?0.00235:0.00155)*Math.pow(distance,1.55);
    for(let y=0;y<76;y++) {
      const shade=Math.floor(3+y*0.158+Math.max(0,y-52)*0.12-fall*(.56+y*.008));
      dot(x,y,sky[Math.min(sky.length-1,Math.max(0,shade))]);
    }
  }
  for (let i=0;i<136;i++) dot(random(W),random(46),["#7178b5","#a09cd2","#d1bde2","#fff4cf"][random(4)]);
  for(const [x,y] of [[23,18],[117,10],[174,46],[206,19],[253,8],[302,14],[429,10],[488,17]]) star(x,y,1,"#dac9f1");
  function cloud(x,y,width,ht,body,light,rim) {
    for(let j=0;j<width;j++) {
      const u=j/width;
      const d=Math.max(0, Math.sin(u*3.14)*(0.7+0.23*Math.sin(15*u+1)+0.12*Math.cos(38*u+6)+0.05*Math.sin(64*u)));
      const h=Math.floor(ht*d);
      if (h>0) paint(x+j,y-h,1,h,body);
      if (h>2 && u>.18) paint(x+j,y-1-Math.floor(h*.24),1,1+Math.floor(h*.24),light);
    }
    for(let i=0;i<9;i++) paint(x+random(width),y+random(4)-1,2+random(width/5),1,i<4?body:rim);
  }
  cloud(100,49,94,16,"#303568","#454479","#59518a");
  cloud(141,55,77,13,"#494578","#655690","#956cac");
  cloud(197,40,59,7,"#75649e","#a577b3","#ec97a6");
  cloud(216,53,52,8,"#a36fa3","#db86a0","#ffac97");
  cloud(235,24,43,4,"#535895","#836cb0","#a77daa");
  cloud(244,58,27,3,"#e49399","#ff9d92","#ffc18c");
  cloud(375,56,100,16,"#584f8e","#9369a7","#d083a4");
  cloud(394,48,90,13,"#383f7c","#655ca3","#956da7");
  cloud(468,35,66,13,"#222855","#34376e","#4a5089");
  cloud(144,63,83,8,"#504477","#67538a","#976599");
  const sunset="#ffedb2";
  for(let y=-8;y<=8;y++) {
    const r=Math.round(Math.sqrt(71-y*y));
    paint(275-r,62+y,r*2+1,1,sunset);
  }
  paint(260,63,11,1,"#ffc398"); paint(278,60,13,1,"#ffc28c");
  paint(265,66,20,1,"#ffd291");paint(276,68,18,1,"#ffe4a3");
  line("#ffc499",248,60,259,60); line("#ffe0a3",285,66,303,66);
  // Layered coastal headlands.
  poly("#be7893",172,76,193,57,211,60,225,65,236,62,247,68,253,67,268,75);
  poly("#c17893",285,74,303,70,317,65,329,68,343,64,362,69,375,75);
  poly("#836394",93,75,138,52,168,59,186,55,201,60,218,65,226,64,238,69,250,71,258,76);
  poly("#956896",295,74,318,72,346,65,361,66,386,57,397,60,403,57,423,54,447,75);
  poly("#5d5183",316,75,356,70,381,61,389,64,402,60,417,59,437,52,489,60,509,76);
  const water=["#f29794","#df8798","#cb7d9d","#b574a1","#a16fa5","#8f68a4","#795e9f","#675898","#525090","#424985","#343f75","#283566","#1b2b56","#162247","#111b3b"];
  for(let x=0;x<W;x++) for(let y=75;y<H;y++) {
    const i=Math.floor((y-75)/3+Math.abs(x-277)*0.044);
    dot(x,y,water[Math.min(i,14)]);
  }
  for(let i=0;i<500;i++) {
    const x=125+random(365),y=75+random(25);
    const k=Math.floor((y-75)/3+Math.abs(x-277)*0.044);
    paint(x,y,1+random(8),1,water[Math.max(0,Math.min(14,k+random(7)-3))]);
  }
  for(let y=75;y<100;y++) {
    const r=4+(y-75)*.55;
    paint(275-r*.5+random(6)-3,y,2+random(r),1,y<81?sunset:y<89?"#ffc395":"#ed9198");
    for(let i=0;i<4;i++) paint(275-r*1.8+random(r*3.6),y,1+random(4),1,y<87?"#ffd399":"#ffb08b");
  }
  function city(x1,x2,base,height,shade,lit) {
    for(let x=x1;x<x2;) {
      const w=2+random(6), h=1+random(height)+Math.round(Math.abs(x-277)/30);
      paint(x,base-h,w,h,shade);
      if (random(3)===0) paint(x+1,base-h-2,1,3,shade);
      for(let j=x+1;j<x+w-1;j+=2) for(let k=base-2;k>base-h;k-=2) {
        if(random(4)===0) dot(j,k,lit);
      }
      if(random(4)===0) paint(x,base+1,3,1,lit);
      x+=w+random(2);
    }
  }
  city(183,249,76,4,"#684f82","#ffc598"); city(309,387,76,4,"#715689","#ffd191");
  city(129,226,77,6,"#383663","#f69983"); city(352,468,78,7,"#383768","#ffb487");
  line("#725883",298,74,319,74,327,75);
  line("#755986",294,73,307,72,320,72);paint(301,71,1,4,"#755986");
  for(const [x,y] of [[250,78],[321,82],[328,88],[312,93],[271,91],[347,78],[247,86],[382,81]])star(x,y,1,"#ffd493");
  // Ships and a tiny harbour lantern.
  poly("#403364",291,80,303,80,300,82,294,82);
  paint(296,78,4,2,"#443264");paint(298,76,1,3,"#443264");dot(297,79,"#ffde9b");
  line("#f6928a",293,83,300,83);
  poly("#261f4e",183,79,198,73,205,74,222,74,228,78,234,79);
  paint(206,62,5,14,"#322c58");paint(207,63,2,9,"#e58b80");paint(205,61,7,2,"#30284d");
  paint(206,59,5,2,"#ffcf83");paint(205,58,7,1,"#241f4c");paint(207,57,3,1,"#241f4c");
  // Shore rooftops and lit windows.
  const ink="#10162f", blue="#24264e", trim="#47396b", orange="#ffac67";
  function house(x,y,w,h) {
    paint(x,y,w,h,ink); paint(x+1,y,w-3,h,blue);
    poly(ink,x-2,y+1,x+3,y-4,x+w-6,y-4,x+w+2,y+1);
    line(trim,x-2,y,x+3,y-5,x+w-6,y-5);
    paint(x+1,y+1,w-3,2,ink);
    for(let j=x+2;j<x+w-3;j+=5) for(let k=y+4;k<y+h-1;k+=6) {
      const lit=random(3);
      paint(j,k,3,3,lit?orange:trim);paint(j+1,k,1,3,blue);
      if(lit) paint(j,k+2,3,1,"#d46152");
    }
  }
  poly("#1a2041",363,80,384,74,409,67,436,64,472,66,509,73,509,94,410,88);
  house(392,68,18,12);house(420,65,14,13);house(439,61,20,16);
  house(458,59,25,18);house(487,53,23,24);
  for(let x=386;x<=506;x+=9) {
    paint(x,79,3,1,orange);paint(x+1,81,2,1,"#c07480");
  }
  poly("#0e1733",0,100,0,56,67,54,125,61,165,65,188,77,202,80,233,91,237,100);
  for(let i=0;i<210;i++) {
    let x=random(226), y=55+Math.round(x*x*.00075)-random(5);
    paint(x,y,1+random(6),6+random(5),"#101932");
  }
  for(let i=0;i<21;i++) {
    const x=124+random(74), y=Math.floor(56+(x-124)*.24)+random(8);
    paint(x,y,random(4)+1,random(5)+1,"#101932");
  }
  for (let i=0;i<58;i++) {
    const x=135+random(88), y=Math.floor(70+(x-135)*.24)+random(11);
    paint(x,y,random(3)+1,1,"#212247");
  }
  // The koi: broad creamy belly, vermilion markings and trailing ribbon fins.
  const rust="#a0344c", red="#e95139", tangerine="#ff7b3c", gold="#ffb34a",
    honey="#ffce74", pearl="#fff2c2", ivory="#fffbe4", blush="#ffbb87", shadow="#d86a63";
  // Twin tails.
  poly(rust,365,32,377,27,385,20,392,15,401,12,408,12,415,9,409,15,401,19,395,27,382,33,391,35,404,33,414,36,425,41,415,40,405,42,395,44,385,43,374,38,365,39);
  poly(tangerine,366,32,377,28,387,19,394,15,403,13,410,12,403,17,398,22,391,28,382,31,375,34);
  poly(pearl,375,29,384,21,392,15,404,12,414,10,410,13,404,16,396,16,389,19,381,26);
  poly(honey,381,29,389,23,398,19,394,24,390,27);
  poly(red,369,35,377,34,388,36,406,34,418,39,412,39,402,42,391,43,381,40);
  poly(honey,374,35,383,36,391,37,406,34,423,40,413,38,400,38,387,39);
  line(pearl,378,35,392,36,404,33,412,35,420,39);
  line(blush,380,38,390,42,399,42,413,39);
  line(orange,386,26,391,21,397,19);
  line(honey,383,32,391,31,399,29,405,25,412,24);
  // Dorsal fin.
  poly(rust,316,27,322,20,328,18,333,18,344,20,352,18,349,22,342,25,331,26,321,29);
  poly(tangerine,319,25,324,20,331,19,340,21,349,20,342,24,330,25);
  line(pearl,318,25,324,19,330,18,343,20,352,18);
  line(gold,323,24,329,20,334,20);line(honey,330,25,339,22,344,22);
  // Rear fins drape down into the sky.
  poly(rust,344,43,353,46,360,52,369,55,381,56,390,53,384,58,374,61,364,60,351,55,344,50);
  poly(tangerine,347,46,353,47,359,52,369,56,382,56,387,54,381,58,370,59,362,58,351,53);
  line(pearl,351,49,358,54,369,57,377,57,385,55);
  line(blush,351,52,361,58,371,60,378,59);
  poly(rust,354,42,363,44,369,47,380,48,376,50,369,50,360,48,353,45);
  line(honey,357,43,367,48,378,48);
  // Fish silhouette, lower shade and sunlit head.
  poly(rust,291,36,295,31,303,27,315,24,330,23,343,25,356,29,365,31,375,30,379,36,370,39,361,44,351,49,339,53,328,55,316,54,305,51,298,47,294,42,292,41,291,39,293,38);
  poly(shadow,293,37,298,31,305,28,319,25,336,25,350,28,365,32,375,31,377,36,365,41,352,48,339,52,326,54,315,53,302,48,296,43);
  poly(blush,295,37,301,31,314,26,335,25,352,29,365,32,375,31,374,36,359,43,349,48,337,51,322,52,311,50,301,46,295,41);
  poly(pearl,292,36,297,31,306,27,315,25,332,24,344,26,360,31,366,32,374,31,369,35,358,40,349,44,340,47,326,50,313,49,301,45,295,40,296,38);
  poly(ivory,292,36,297,31,306,27,315,25,332,24,348,27,358,31,346,30,332,27,320,28,313,30,305,30,299,33);
  line(ivory,296,42,300,45,308,48,316,49);
  // Hi patches and light flecks.
  poly(red,303,29,313,26,322,25,322,27,326,29,325,34,321,35,318,38,310,39,307,37,307,33);
  poly(tangerine,302,29,308,27,318,25,322,28,322,32,319,33,316,36,309,35,308,31);
  poly(gold,307,28,314,26,319,26,317,29,312,30);
  line(pearl,309,27,314,26,318,26);
  poly(red,332,25,339,26,343,28,347,28,355,31,355,35,351,37,344,37,342,41,336,42,334,41,330,41,326,37,327,34,331,31,330,28);
  poly(tangerine,332,25,339,26,343,28,352,30,353,34,347,35,342,34,340,38,336,39,334,38,329,38,329,34,331,32);
  line(gold,332,26,337,26,342,28,348,29);
  poly(tangerine,359,32,366,33,374,31,374,36,368,39,362,38);
  line(gold,364,34,375,31);line(red,368,38,376,35);
  poly(tangerine,343,45,346,42,351,41,354,42,348,45);
  paint(321,40,3,2,tangerine);paint(322,39,2,1,gold);dot(326,41,red);
  for(const [x,y,c] of [[313,31,honey],[318,30,honey],[332,32,honey],[338,29,honey],[343,31,honey],[333,35,gold],[338,33,gold],[347,32,gold],[304,41,blush],[309,43,blush],[315,41,blush],[323,45,blush],[328,43,blush],[335,45,blush],[348,38,blush],[353,39,blush],[359,37,blush]]) {
    line(c,x-1,y,x,y+1,x+1,y+1,x+2,y);
  }
  // Smile, eye and whiskers.
  line(shadow,312,34,314,38,313,42,309,45);
  line(ivory,311,36,312,40,310,43);
  paint(300,33,5,5,blush);paint(299,34,7,3,blush);
  paint(300,34,5,3,"#401e3b");paint(301,33,3,5,"#401e3b");paint(301,34,2,2,ivory);
  dot(304,36,gold);
  paint(302,40,4,1,"#ff9571");paint(303,41,2,1,"#ff9571");
  dot(295,35,rust);
  line(rust,292,38,296,39,298,38);
  line(pearl,292,39,295,40);
  line(honey,294,40,286,42,281,41,277,38,272,38);
  line(pearl,294,39,289,40,285,40);
  line(pearl,295,41,291,46,287,47,284,46);
  // Wide near-side pectoral fin, tapering into two ribbons.
  poly(rust,316,43,321,43,328,47,334,54,342,58,354,59,361,57,356,62,349,64,338,63,330,60,322,54,318,49);
  poly(tangerine,317,44,322,44,329,49,334,55,342,59,354,60,358,59,354,62,347,63,338,62,329,58,322,52);
  poly(gold,317,44,321,45,329,51,333,56,340,60,333,58,325,52);
  line(pearl,319,44,323,45,328,48,335,55,344,59,354,59,360,57);
  line(honey,320,47,328,54,336,59,344,61,352,61);
  line(pearl,320,49,326,55,336,61,345,63,351,63);
  line(pearl,320,51,327,59,332,62,339,65,346,65);
  line(honey,318,49,323,57,329,62);
  for(const [x,y,r] of [[281,26,2],[313,60,1],[302,53,1],[359,15,2],[384,13,1],[381,66,1],[411,51,2],[425,24,1],[267,33,1],[230,51,1]])star(x,y,r,"#ffda86");
  for(const [x,y] of [[287,29],[275,32],[270,22],[290,50],[306,58],[314,66],[350,11],[369,19],[376,21],[397,48],[405,47],[432,28],[433,41],[392,54],[406,19]]) {
    dot(x,y,"#fff2cf"); if(random(2)) dot(x+1,y,honey);
  }
  // Foreground, handrail, lamp and power lines.
  const black="#0c1229", edge="#563b5d";
  poly(black,344,100,359,96,402,94,415,90,448,86,494,86,509,82,509,100);
  paint(383,95,127,5,black);
  for(let x=380;x<W;x+=19) {
    paint(x,81,2,14,black);dot(x,81,"#b06565");
  }
  paint(380,82,130,1,black);paint(380,87,130,1,black);
  paint(354,94,156,2,black);paint(354,93,156,1,edge);
  paint(397,92,113,1,black);
  for(let i=0;i<13;i++)paint(374+random(123),94+random(6),2+random(7),1,"#1c1b38");
  for(let i=0;i<68;i++){
    const x=459+random(54),y=87-random(7)-Math.floor((x-459)/3);
    paint(x,y,1+random(5),10,black);
  }
  paint(455,17,4,78,black);paint(455,23,1,57,"#352847");
  paint(446,21,21,2,black);paint(449,27,15,2,black);
  for(let x=447;x<=465;x+=6)paint(x,18,2,3,black);
  paint(460,33,4,9,black);paint(461,33,2,8,blue);
  line(black,456,38,447,28,440,28,436,32);
  paint(434,32,6,1,black);paint(435,33,4,2,"#ff955c");paint(436,33,2,2,"#fff2b7");
  line(black,447,18,428,14,405,7,386,0);
  line(black,455,21,439,18,416,12,398,5,386,0);
  line(black,463,18,478,21,493,22,509,22);line(black,465,20,476,23,497,25,509,25);
  line(black,462,27,477,33,496,36,509,36);line(black,457,27,474,37,490,43,509,49);
  line(black,453,28,443,42,425,56,410,63);
  line(black,452,26,443,39,425,53,411,60);
  // Cat at the end of the pier, looking up.
  paint(360,71,9,8,black);paint(359,73,2,5,black);
  poly(black,360,72,359,68,363,71,365,71,369,68,369,73);
  poly(black,362,77,368,76,371,82,371,88,360,88,362,81);
  line(black,369,86,374,88,380,92,382,92,385,90);
  line(black,369,87,374,89,380,93,383,93,386,90);
  line("#ef946c",359,68,361,70,363,70);line("#dc7568",359,73,359,76);
  line("#ff935c",361,78,367,78);dot(362,79,"#ffd38a");
  line("#bd6273",361,80,360,84,360,86);
  line("#ffb270",368,68,369,71);
  dot(360,74,"#ffc495");
  paint(356,88,16,6,black);
  paint(355,87,18,1,edge);
  paint(362,87,8,1,black);
  for(let i=0;i<200;i++) {
    const x=483+random(31), y=random(36);
    if(x>479+y*.76+random(7)) paint(x,y,1+random(6),1+random(4),black);
  }
};

