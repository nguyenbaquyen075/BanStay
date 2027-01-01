// Vật bay trong gió là một tấm lưới 3D phủ lên tranh đã tách nền. Mỗi mắt lưới có quán tính, bị gió đẩy cả ngang, dọc
// lẫn chiều sâu, và luôn giữ khoảng cách với mắt bên cạnh nên tranh không bị kéo giãn.
// pace: nhịp gió, nhỏ hơn 1 là chậm và êm hơn.
const cell=16,focal=2600,step=1/60,pace=.6;
const vertex=`attribute vec3 spot;attribute vec2 art;attribute float glow;uniform vec2 size;uniform float focal;
varying vec2 uv;varying float light;
void main(){
  // Nhìn hơi chếch từ trên và từ trái, nên sóng theo chiều sâu hiện thành nếp cong.
  vec2 at=spot.xy+spot.z*vec2(.22,-.42);
  float w=1.-spot.z/focal;
  vec2 clip=vec2(at.x/size.x*2.-1.,1.-at.y/size.y*2.);
  gl_Position=vec4(clip,0.,w);
  uv=art/size;light=glow;
}`;
const fragment=`precision mediump float;varying vec2 uv;varying float light;uniform sampler2D picture;
void main(){vec4 color=texture2D(picture,uv);gl_FragColor=vec4(min(color.rgb*light,vec3(color.a)),color.a);}`;

const wrap=x=>x-Math.floor(x);
const hash=i=>wrap(Math.sin(i*12.9898)*43758.5453);
const noise=x=>{const i=Math.floor(x),f=x-i;return hash(i)+(hash(i+1)-hash(i))*f*f*(3-2*f);};
const ease=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k);};

// Lưới chỉ phủ chỗ tranh có hình; hai mắt cách nhau bởi khoảng trống thì không nối.
export function weave(alpha,cols,rows,width,height,soft){
  const index=new Int32Array((cols+1)*(rows+1)).fill(-1),rest=[],info=[],faces=[],links=[];
  const dx=width/cols,dy=height/rows,id=(c,r)=>r*(cols+1)+c;
  const node=(c,r)=>{
    if(index[id(c,r)]<0){index[id(c,r)]=rest.length/2;rest.push(c*dx,r*dy);info.push(soft(c*dx,r*dy));}
    return index[id(c,r)];
  };
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(alpha[r*cols+c]){
    const a=node(c,r),b=node(c+1,r),d=node(c,r+1),e=node(c+1,r+1);
    faces.push(a,b,d,b,e,d);
  }
  const join=(a,b)=>{if(a>=0&&b>=0)links.push(a,b);};
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const a=index[id(c,r)];
    if(a<0)continue;
    if(c<cols)join(a,index[id(c+1,r)]);
    if(r<rows){join(a,index[id(c,r+1)]);if(c<cols)join(a,index[id(c+1,r+1)]);if(c)join(a,index[id(c-1,r+1)]);}
  }
  return {rest,info,faces,links};
}

export function simulate({rest,info,faces,links},reach){
  const count=rest.length/2,now=new Float32Array(count*3),old=new Float32Array(count*3),glow=new Float32Array(count).fill(1);
  const normal=new Float32Array(count*3),pinned=new Uint8Array(count),length=new Float32Array(links.length/2);
  for(let i=0;i<count;i++){now[i*3]=old[i*3]=rest[i*2];now[i*3+1]=old[i*3+1]=rest[i*2+1];pinned[i]=info[i][0]<.015;}
  for(let k=0;k<length.length;k++){const a=links[k*2],b=links[k*2+1];length[k]=Math.hypot(rest[a*2]-rest[b*2],rest[a*2+1]-rest[b*2+1]);}
  // Mối nối giữa hai mắt ghim không bao giờ đổi nên bỏ qua.
  const pairs=Int32Array.from({length:length.length},(_,k)=>k).filter(k=>!(pinned[links[k*2]]&&pinned[links[k*2+1]]));
  const from=Int32Array.from(pairs,k=>links[k*2]),to=Int32Array.from(pairs,k=>links[k*2+1]),keep=Float32Array.from(pairs,k=>length[k]);
  function advance(t){
    for(let i=0;i<count;i++){
      if(pinned[i])continue;
      const [give,along,kind]=info[i],x=rest[i*2],y=rest[i*2+1],cloth=ease(.6,.95,kind),nod=Math.min(1,kind*2);
      const at=t-x*.0009,gust=ease(.15,.8,noise(at*.5))*.8+noise(at*1.3+40)*.2;
      const swing=Math.sin(t*2.1+x*.004)*(.14+.26*gust)+Math.sin(t*3.7+x*.007)*.1*gust;
      // Cây: ngả theo gió, ngọn cúi vào trong; cành ngang: nhún lên xuống.
      let px=(.85*gust+swing)*(1-.6*nod),pz=(.75*gust-.3+1.3*swing)*(1-.4*nod)+.35*Math.sin(t*2.9+x*.011+y*.006)*(.3+gust);
      let py=.16*px*px*(1-nod)+nod*(.9*swing-.25*gust);
      if(cloth){
        const wave=t*5-along*7,cross=Math.sin(t*3.1-along*4+y*.012);
        const force=.6+.4*gust;
        px+=((-.15+.2*Math.cos(wave))*force-px)*cloth;
        py+=((.3*Math.sin(wave+.6)-.12*gust)*force-py)*cloth;
        pz+=((1.15*Math.sin(wave)+.4*cross+.2*Math.sin(t*8.6-along*12))*force-pz)*cloth;
      }
      // Thân cây cong dần từ gốc như cần câu, còn vải mềm đều.
      const pull=.05+.05*cloth,hold=.86,amount=reach*give**(1.6-.6*cloth),j=i*3;
      const goal=[x+px*amount,y+py*amount,pz*amount*1.1];
      for(let k=0;k<3;k++){const was=now[j+k];now[j+k]+=(was-old[j+k])*hold+(goal[k]-was)*pull;old[j+k]=was;}
    }
    // Duyệt xuôi rồi ngược để sức căng truyền đều về cả gốc lẫn ngọn.
    for(let turn=0;turn<10;turn++)for(let n=0;n<keep.length;n++){
      const k=turn%2?keep.length-1-n:n,a=from[k],b=to[k],wa=pinned[a]?0:1,wb=pinned[b]?0:1,i=a*3,j=b*3;
      const x=now[j]-now[i],y=now[j+1]-now[i+1],z=now[j+2]-now[i+2],far=Math.sqrt(x*x+y*y+z*z)||1;
      const fix=(far-keep[k])/far/(wa+wb);
      if(wa){now[i]+=x*fix;now[i+1]+=y*fix;now[i+2]+=z*fix;}
      if(wb){now[j]-=x*fix;now[j+1]-=y*fix;now[j+2]-=z*fix;}
    }
  }
  function shade(){
    normal.fill(0);
    for(let f=0;f<faces.length;f+=3){
      const a=faces[f]*3,b=faces[f+1]*3,c=faces[f+2]*3;
      const ux=now[b]-now[a],uy=now[b+1]-now[a+1],uz=now[b+2]-now[a+2],vx=now[c]-now[a],vy=now[c+1]-now[a+1],vz=now[c+2]-now[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      for(const i of [a,b,c]){normal[i]+=nx;normal[i+1]+=ny;normal[i+2]+=nz;}
    }
    for(let i=0;i<count;i++){
      const j=i*3,size=Math.hypot(normal[j],normal[j+1],normal[j+2])||1,cloth=ease(.6,.95,info[i][2]);
      // Nắng từ trên bên phải; tranh phẳng có độ sáng đúng bằng bản vẽ.
      const light=(.5*normal[j]-.62*normal[j+1]+.6*normal[j+2])/size-.6;
      glow[i]=Math.min(1.22,Math.max(.64,1+light*(.3+.75*cloth)));
    }
  }
  return {now,glow,advance,shade,length};
}

function link(gl){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program,gl.LINK_STATUS)&&program;
}

export function sway({layer,land,reach,width,height,soft}){
  const cols=Math.round(width/cell),rows=Math.round(height/cell);
  const sheet=Object.assign(document.createElement('canvas'),{width:cols*4,height:rows*4}),pen=sheet.getContext('2d',{willReadFrequently:true});
  pen.drawImage(layer,0,0,cols*4,rows*4);
  const {data}=pen.getImageData(0,0,cols*4,rows*4),alpha=new Uint8Array(cols*rows);
  for(let i=3;i<data.length;i+=4)if(data[i]>6){const at=i>>2;alpha[(at/(cols*4)>>2)*cols+(at%(cols*4)>>2)]=1;}
  const mesh=weave(alpha,cols,rows,width,height,soft),body=simulate(mesh,reach);
  return {begin(gl){
    const program=link(gl);
    if(!program)return null;
    gl.useProgram(program);
    gl.uniform2f(gl.getUniformLocation(program,'size'),width,height);
    gl.uniform1f(gl.getUniformLocation(program,'focal'),focal);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const paint=image=>{
      const texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      return texture;
    };
    const store=(name,size,values,usage)=>{
      const buffer=gl.createBuffer(),at=gl.getAttribLocation(program,name);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,values,usage);gl.enableVertexAttribArray(at);
      return ()=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(at,size,gl.FLOAT,false,0,0);};
    };
    const count=mesh.rest.length/2;
    // Bốn đỉnh cuối là tấm nền phẳng.
    const spot=new Float32Array((count+4)*3),glow=new Float32Array(count+4).fill(1),corners=[0,0,width,0,0,height,width,height];
    corners.forEach((value,i)=>{spot[(count+(i>>1))*3+i%2]=value;});
    const useSpot=store('spot',3,spot,gl.DYNAMIC_DRAW),useGlow=store('glow',1,glow,gl.DYNAMIC_DRAW);
    store('art',2,new Float32Array([...mesh.rest,...corners]),gl.STATIC_DRAW)();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array([...mesh.faces,...[0,1,2,1,3,2].map(i=>count+i)]),gl.STATIC_DRAW);
    const art=paint(layer),back=land&&paint(land);
    let clock=0,debt=1.5;
    return seconds=>{
      debt+=clock?Math.min(.05,seconds-clock):0;clock=seconds;
      for(;debt>=step;debt-=step)body.advance((seconds-debt)*pace);
      body.shade();
      spot.set(body.now);glow.set(body.glow);
      useSpot();gl.bufferSubData(gl.ARRAY_BUFFER,0,spot);useGlow();gl.bufferSubData(gl.ARRAY_BUFFER,0,glow);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if(back){gl.bindTexture(gl.TEXTURE_2D,back);gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,mesh.faces.length*2);}
      gl.bindTexture(gl.TEXTURE_2D,art);gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_SHORT,0);
    };
  }};
}
