import { useEffect, useRef } from 'react';

// Gió thổi hoa lá (hoa.webp) trước cảnh nền đứng yên (nen.webp).
// gio.webp: đỏ = độ mềm (0 ở gốc), lục = nhịp riêng của từng bông, lam = mức nhún dọc của cành ngang.
// Bộ banner-*.webp dùng cho banner Tổng quan; ở đó nen chỉ vá phần sau hoa lá, tranh đầy đủ là nền CSS.
const vertex='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}';
const fragment=`precision highp float;varying vec2 uv;uniform sampler2D plants,land,wind;uniform float t,wide;
float hash(float i){return fract(sin(i*12.9898)*43758.5453);}
float noise(float x){float i=floor(x),f=x-i;return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));}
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
const load=src=>new Promise((done,fail)=>{const image=new Image();image.onload=()=>done(image);image.onerror=fail;image.src=src;});

function start(gl,images){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  gl.uniform1f(gl.getUniformLocation(program,'wide'),gl.canvas.width/gl.canvas.height);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(program,'p');
  gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  images.forEach((image,unit)=>{
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program,['plants','land','wind'][unit]),unit);
  });
  const time=gl.getUniformLocation(program,'t');
  return seconds=>{gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3);};
}

// Chưa có WebGL, đang giảm chuyển động hoặc menu bị ẩn thì tranh tĩnh ở .season-foot::before vẫn hiện.
export default function SeasonWind({season,banner=false}){
  const ref=useRef(null);
  useEffect(()=>{
    const canvas=ref.current;
    if(!window.IntersectionObserver||!window.matchMedia('(prefers-reduced-motion: no-preference)').matches)return;
    let frame=0,draw,last=0,stopped=false,loading;
    const still=()=>{cancelAnimationFrame(frame);delete canvas.dataset.live;};
    function tick(now){
      frame=requestAnimationFrame(tick);
      if(now-last<15)return;
      last=now;draw(now/1000);canvas.dataset.live='';
    }
    async function play(){
      const folder='/images/account/'+season+'/';
      loading??=Promise.all(['hoa','nen','gio'].map(name=>load(folder+(banner?'banner-':'')+name+'.webp'))).then(images=>{
        const gl=!stopped&&canvas.getContext('webgl');
        draw=gl&&start(gl,images);
      }).catch(()=>{});
      await loading;
      if(draw&&!stopped&&visible){cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}
    }
    let visible=false;
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)play();else cancelAnimationFrame(frame);
    });
    observer.observe(canvas);
    const lost=()=>{stopped=true;still();};
    canvas.addEventListener('webglcontextlost',lost);
    return ()=>{stopped=true;still();observer.disconnect();canvas.removeEventListener('webglcontextlost',lost);};
  },[season,banner]);
  return <canvas ref={ref} className="season-wind" width={banner?2568:849} height={banner?418:810}/>;
}
