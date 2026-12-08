const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const loadStatus=document.querySelector('output');
const images=new Map();
let movie, hovered, pressed, unlocked=false;
function sound(id) {
  if (unlocked) new Audio('assets/'+id+'.mp3').play().catch(()=>{});
}
const tintedImages = new Map();
let renderScale = 1;
function resizeCanvas() {
  const displayWidth = canvas.getBoundingClientRect().width;
  const width = Math.max(1, Math.round(displayWidth * window.devicePixelRatio));
  if (canvas.width === width) return;
  canvas.width = width;
  canvas.height = Math.max(1, Math.round(width * 400 / 550));
  renderScale = width / 550;
  ctx.setTransform(renderScale,0,0,canvas.height/400,0,0);
  tintedImages.clear();
}
function artwork(id, rgb) {
  const image = images.get(id);
  if (!rgb) return image;
  const key = id + '/' + rgb.join(',');
  if (tintedImages.has(key)) return tintedImages.get(key);
  const buffer = document.createElement('canvas');
  buffer.width = Math.max(1, Math.ceil(image.width * renderScale));
  buffer.height = Math.max(1, Math.ceil(image.height * renderScale));
  const painter = buffer.getContext('2d');
  painter.drawImage(image,0,0,buffer.width,buffer.height);
  const pixels = painter.getImageData(0,0,buffer.width,buffer.height);
  for (let i=0;i<pixels.data.length;i+=4) {
    for (let channel=0;channel<3;channel++) {
      pixels.data[i+channel] = pixels.data[i+channel]*rgb[channel]+rgb[channel+3];
    }
  }
  painter.putImageData(pixels,0,0);
  tintedImages.set(key,buffer);
  return buffer;
}
function paint(def,clip) {
  if (def.image) {
    const [l,t,r,b]=def.bounds;
    ctx.drawImage(artwork(def.image,clip.place.rgb),l,t,r-l,b-t);
  } else if (def.field!==undefined) {
    const [l,t,r]=def.bounds;
    const value=clip._parent?.[def.field] ?? def.initial;
    ctx.font='bold '+def.size+'px sans-serif';
    ctx.textBaseline='top'; ctx.fillStyle=def.color;
    String(value).split(/\\r|\\n|[\r\n]+/).forEach((line,i)=>ctx.fillText(line,l+2,t+2+i*def.size,r-l));
  }
}
function draw(clip) {
  if (clip.removed || clip.alpha<=0) return;
  ctx.save();ctx.transform(...clip.matrix);ctx.globalAlpha*=Math.min(1,clip.alpha);
  paint(clip.def,clip);
  if (clip.def.Up) {
    for (const [id,m] of (hovered===clip && clip.def.Over.length ? clip.def.Over : clip.def.Up)) {
      ctx.save();ctx.transform(...m);paint(symbols[id] || {},clip);ctx.restore();
    }
  }
  for(const child of Object.values(clip.children)) draw(child);
  ctx.restore();
}
function target(event) {
  const rect=canvas.getBoundingClientRect(), x=(event.clientX-rect.left)*550/rect.width,y=(event.clientY-rect.top)*400/rect.height;
  let button=null;
  movie?.root.walk(c=>{
    if (!c.def.events || !['release','press','rollOver'].some(k=>k in c.def.events)) return;
    const b=c.bounds();
    if(b && x>=b[0] && x<=b[2] && y>=b[1] && y<=b[3]) button=c;
  });
  return button;
}
canvas.onpointermove=e=>{
  const next=target(e);
  if(next!==hovered) next?.event('rollOver');
  hovered=next;canvas.style.cursor=next?'pointer':'default';
};
canvas.onpointerdown=e=>{
  unlocked=true;pressed=target(e);pressed?.event('press');
  if(!pressed) movie?.key('Down');
};
canvas.onpointerup=e=>{
  if(pressed && target(e)===pressed) pressed.event('release');
  pressed=null;
};
canvas.onpointercancel=()=>{ pressed=null; };
const controls = new Map([
  [document.getElementById('drop'), 'Down'],
  [document.getElementById('bomb'), 'Up'],
]);
for (const [control,key] of controls) {
  control.onclick=()=>{
    unlocked=true;
    movie?.key(key);
  };
}
onkeydown=e=>{
  if(!e.key.startsWith('Arrow')) return;
  e.preventDefault();unlocked=true;if(!e.repeat) movie?.key(e.key.slice(5));
};
async function start() {
  const assets=Object.values(symbols).filter(s=>s.image);
  await Promise.all(assets.map(async ({image}) => {
    const img = new Image();
    img.src = 'assets/' + image + '.svg';
    await img.decode();
    images.set(image, img);
  }));
  movie=new Movie(Math.random,sound);
  let last=performance.now(),elapsed=0;
  function render(now) {
    elapsed+=Math.min(250,now-last);last=now;
    while(elapsed>=1000/18){movie.step();elapsed-=1000/18;}
    resizeCanvas();ctx.clearRect(0,0,550,400);draw(movie.root);requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  for (const control of controls.keys()) control.disabled = false;
  loadStatus.textContent = '';
}
start().catch(e=>{loadStatus.textContent='游戏资源加载失败，请刷新重试。';console.error(e);});
