import { useRef } from 'react';
import { loadImage, useWind } from './windCanvas';
import { sway } from './wind3d';

// Gió ở trang đăng nhập. Mỗi phần có hai lớp: gio-*.webp là vật bay đã tách nền, gio-*-nen.webp là nền đã vá, đứng yên.
// Vật bay là lưới 3D trong wind3d.js; bản đồ gió cho biết mỗi mắt lưới mềm tới đâu:
// đỏ = độ mềm, lục = quãng từ gốc ra ngọn của vải, lam = 0 cây, .5 cành ngang, 1 vải.

// Nét gió: [loại, [x, y, bán kính, độ mềm], ...] từ gốc ra ngọn, tính bằng pixel của tranh gốc (card, backdrop).
const PLANT=0,BRANCH=.5,CLOTH=1;
const skirt=[PLANT,[1290,1130,120,0],[1300,1300,300,.16],[1300,1450,340,.3]];
const cards={
  xuan:[skirt,
    [CLOTH,[1161,1072,55,0],[1075,1118,100,.3],[978,1180,150,.75],[950,1278,170,1]],
    [CLOTH,[1373,678,35,0],[1401,729,60,.3],[1424,800,80,.6]],
    [PLANT,[1490,1000,130,0],[1510,890,185,.4],[1545,745,190,.75]]],
  ha:[skirt,
    [CLOTH,[1375,690,30,0],[1453,746,70,.35],[1533,775,95,.6],[1618,810,100,.85]],
    [PLANT,[1316,775,40,0],[1430,832,60,.25],[1555,860,75,.55]],
    [PLANT,[1490,1030,130,0],[1510,946,185,.4],[1530,880,190,.65]],
    [CLOTH,[1167,1095,50,0],[1064,1163,130,.3],[961,1215,190,.7],[870,1235,210,1]]],
  thu:[skirt,
    [CLOTH,[1155,1072,50,0],[1064,1106,105,.3],[961,1116,150,.7],[870,1156,190,1]],
    [PLANT,[1338,741,45,0],[1453,775,70,.45],[1578,798,95,.95]],
    [PLANT,[1490,1010,130,0],[1510,923,185,.4],[1530,835,190,.7]]],
  dong:[skirt,
    [CLOTH,[1247,1049,45,0],[1133,1083,90,.3],[984,1101,145,.65],[847,1173,210,1]],
    [CLOTH,[1315,689,35,0],[1338,741,60,.3],[1373,798,85,.6]],
    [PLANT,[1470,1010,130,0],[1490,923,190,.4],[1510,820,195,.7]]],
};
const peach=[BRANCH,[590,0,110,0],[800,60,170,.25],[1000,100,170,.5],[1200,120,160,.75],[1400,60,160,1]];
const meadow=[[PLANT,[30,1892,140,0],[45,1640,170,.3],[60,1440,190,.65],[80,1290,200,1]],
  ...[[170,330],[300,270],[450,200],[600,185],[720,130],[830,110],[950,80]].map(([x,tall])=>[PLANT,[x,1890,110,0],[x,1882-tall,140,.15+tall/420]])];
const bough=[BRANCH,[3344,165,90,0],[3174,100,120,.3],[3004,75,120,.65],[2874,40,130,1]];
const scenes={
  xuan:[...meadow,bough,[BRANCH,[3344,190,50,0],[3264,195,80,.5]]],
  ha:[...meadow,bough,[BRANCH,[3190,120,40,0],[3160,180,85,.45],[3190,235,95,.75]]],
  thu:[...meadow,bough,[BRANCH,[3330,150,40,0],[3170,135,85,.6]]],
  dong:[...meadow,bough,[PLANT,[3290,70,50,0],[3250,180,100,.4],[3280,250,100,.7]]],
};
const smooth=x=>x*x*(3-2*x);

export function windMap(strokes,width,height,cell=8){
  const w=Math.ceil(width/cell),h=Math.ceil(height/cell),data=new Uint8ClampedArray(w*h*4);
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const x=(col+.5)*width/w,y=(row+.5)*height/h;
    let soft=0,sum=1e-9,phase=0,kind=0;
    strokes.forEach(([type,...points])=>{
      // Lấy đoạn gần nhất tính theo bán kính của nét.
      let near=Infinity,give=0,along=0;
      for(let i=1;i<points.length;i++){
        const [ax,ay,ar,as]=points[i-1],[bx,by,br,bs]=points[i],dx=bx-ax,dy=by-ay;
        const k=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
        const far=Math.hypot(x-ax-k*dx,y-ay-k*dy)/(ar+(br-ar)*k);
        if(far<near){near=far;give=as+(bs-as)*k;along=(i-1+k)/(points.length-1);}
      }
      const edge=near>=1?0:smooth(Math.min(1,(1-near)/.45)),weight=Math.exp(-4*near*near);
      soft=Math.max(soft,edge*give);
      sum+=weight;kind+=weight*type;phase+=weight*along;
    });
    // Mép tranh đứng yên để không lộ viền bị kéo.
    const rim=smooth(Math.min(1,x/170,y/30,(width-x)/50));
    data.set([255*soft*rim,255*phase/sum,255*kind/sum,255],(row*w+col)*4);
  }
  return new ImageData(data,w,h);
}

// view: [x, y, rộng, cao] của phần tranh được cắt ra, tính bằng pixel tranh gốc.
const card=[2920,1512],backdrop=[3344,1882];
const parts={
  nguoi:{map:card,strokes:cards,view:[680,400,1020,1112],reach:48},
  dao:{map:card,strokes:{xuan:[peach]},view:[450,0,1030,260],reach:34},
  canh:{map:backdrop,strokes:scenes,view:[2742,0,602,360],reach:38},
  // Hoa nằm trước thẻ còn nền vá nằm sau thẻ, nên lớp nền là ảnh riêng trong Auth.jsx.
  hoa:{map:backdrop,strokes:scenes,view:[0,1182,1104,700],reach:56,bare:true},
};

export default function AuthWind({season,part}){
  const ref=useRef(null);
  const {map,strokes,view,reach,bare}=parts[part];
  const [x,y,width,height]=view;
  useWind(ref,async()=>{
    const folder=`/images/auth/${season}/gio-${part}`;
    const [layer,land]=await Promise.all([loadImage(folder+'.webp'),!bare&&loadImage(folder+'-nen.webp')]);
    const wind=windMap(strokes[season],...map),[wide]=map;
    return sway({layer,land,reach,width,height,soft(px,py){
      const scale=wind.width/wide,at=(Math.min(wind.height-1,(y+py)*scale|0)*wind.width+Math.min(wind.width-1,(x+px)*scale|0))*4;
      return [0,1,2].map(i=>wind.data[at+i]/255);
    }});
  },[season,part]);
  return <canvas key={season} ref={ref} className="auth-wind" data-part={part} aria-hidden="true" width={width} height={height}/>;
}
