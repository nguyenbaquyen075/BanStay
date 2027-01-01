import { useEffect } from 'react';

// Vẽ tranh bị gió thổi bằng WebGL, dùng chung cho khu tài khoản và trang đăng nhập.
const vertex='attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}';
export const noise=`float hash(float i){return fract(sin(i*12.9898)*43758.5453);}
float noise(float x){float i=floor(x),f=x-i;return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));}`;
export const loadImage=src=>new Promise((done,fail)=>{const image=new Image();image.onload=()=>done(image);image.onerror=fail;image.src=src;});

function start(gl,{fragment,images,uniforms={}}){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  gl.uniform1f(gl.getUniformLocation(program,'wide'),gl.canvas.width/gl.canvas.height);
  for(const [name,value] of Object.entries(uniforms))gl['uniform'+value.length+'fv'](gl.getUniformLocation(program,name),value);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(program,'p');
  gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  Object.entries(images).forEach(([name,image],unit)=>{
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program,name),unit);
  });
  const time=gl.getUniformLocation(program,'t');
  return seconds=>{gl.uniform1f(time,seconds);gl.drawArrays(gl.TRIANGLES,0,3);};
}

// prepare() chỉ chạy khi canvas hiện trên màn hình. Canvas có data-live khi gió đang chạy;
// không có WebGL hoặc người dùng giảm chuyển động thì tranh tĩnh bên dưới vẫn hiện.
export function useWind(ref,prepare,deps){
  useEffect(()=>{
    const canvas=ref.current;
    if(!window.IntersectionObserver||!window.matchMedia('(prefers-reduced-motion: no-preference)').matches)return;
    let frame=0,draw,last=0,stopped=false,loading,visible=false;
    const still=()=>{cancelAnimationFrame(frame);delete canvas.dataset.live;};
    function tick(now){
      frame=requestAnimationFrame(tick);
      if(now-last<15)return;
      last=now;draw(now/1000);canvas.dataset.live='';
    }
    async function play(){
      loading??=prepare().then(scene=>{
        const gl=!stopped&&canvas.getContext('webgl');
        draw=gl&&(scene.begin?scene.begin(gl):start(gl,scene));
      }).catch(()=>{});
      await loading;
      if(draw&&!stopped&&visible){cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}
    }
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)play();else cancelAnimationFrame(frame);
    });
    observer.observe(canvas);
    const lost=()=>{stopped=true;still();};
    canvas.addEventListener('webglcontextlost',lost);
    return ()=>{stopped=true;still();observer.disconnect();canvas.removeEventListener('webglcontextlost',lost);};
  },deps);
}
