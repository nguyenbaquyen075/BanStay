import { useRef } from 'react';
import { loadImage, noise, useWind } from '../../components/windCanvas';

// Gió thổi hoa lá (hoa.webp) trước cảnh nền đứng yên (nen.webp).
// gio.webp: đỏ = độ mềm (0 ở gốc), lục = nhịp riêng của từng bông, lam = mức nhún dọc của cành ngang.
// Bộ banner-*.webp dùng cho banner Tổng quan; ở đó nen chỉ vá phần sau hoa lá, tranh đầy đủ là nền CSS.
const fragment=`precision highp float;varying vec2 uv;uniform sampler2D plants,land,wind;uniform float t,wide;
${noise}
void main(){
  vec3 map=texture2D(wind,uv).rgb;
  vec2 p=uv*vec2(wide,1.);
  float at=t-p.x*1.3-map.g*.5;
  float gust=smoothstep(.12,.82,noise(at*.55))*.8+noise(at*1.4+40.)*.2;
  float lean=.1+.9*gust;
  float swing=sin(t*2.9+map.g*2.2)*(.2+.26*gust)+sin(t*4.7+map.g*3.)*(.04+.09*gust);
  float flutter=sin(t*11.+map.g*6.+p.x*50.+p.y*38.)*.04*gust;
  float side=(lean+swing)*(1.-.5*map.b)+flutter;
  float drop=mix(.2*lean*lean,.12+1.5*swing-.55*lean,map.b)+flutter;
  // Lam sáng hẳn là vải: nơ và khăn lượn sóng từ nút buộc ra ngọn.
  float cloth=smoothstep(.86,.97,map.b),wave=t*5.6-p.x*16.;
  side=mix(side,.22*cos(wave),cloth);
  drop=mix(drop,(.75*sin(wave)+.3*sin(t*8.9-p.x*27.+p.y*6.))*(.45+.55*gust)-.25*gust,cloth);
  vec4 plant=texture2D(plants,uv-map.r*vec2(side,drop)*vec2(.054/wide,.054));
  gl_FragColor=plant+texture2D(land,uv)*(1.-plant.a);
}`;

// Gió chưa chạy thì tranh tĩnh ở .season-foot::before vẫn hiện.
export default function SeasonWind({season,banner=false}){
  const ref=useRef(null);
  useWind(ref,async()=>{
    const [plants,land,wind]=await Promise.all(['hoa','nen','gio'].map(name=>loadImage('/images/account/'+season+'/'+(banner?'banner-':'')+name+'.webp')));
    return {fragment,images:{plants,land,wind}};
  },[season,banner]);
  return <canvas ref={ref} className="season-wind" width={banner?2568:849} height={banner?418:810}/>;
}
