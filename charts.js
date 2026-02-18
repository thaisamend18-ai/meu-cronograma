// Tiny charts (canvas) — sem bibliotecas

function chartClear(ctx, w, h){
  ctx.clearRect(0,0,w,h);
}

function chartAxes(ctx, w, h){
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border').trim();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(44, 14);
  ctx.lineTo(44, h-28);
  ctx.lineTo(w-12, h-28);
  ctx.stroke();
}

function chartLine(canvas, labels, values){
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  chartClear(ctx,w,h);
  chartAxes(ctx,w,h);

  const max = Math.max(1, ...values);
  const min = 0;
  const plotW = w-60;
  const plotH = h-48;

  // grid
  ctx.strokeStyle = 'rgba(154,164,199,.18)';
  for(let i=0;i<=4;i++){
    const y = 14 + (plotH/4)*i;
    ctx.beginPath();
    ctx.moveTo(44,y);
    ctx.lineTo(w-12,y);
    ctx.stroke();
  }

  // line
  const grad = ctx.createLinearGradient(44,0,w-12,0);
  grad.addColorStop(0, getCss('--blue'));
  grad.addColorStop(0.5, getCss('--purple'));
  grad.addColorStop(1, getCss('--neon'));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3;
  ctx.beginPath();

  values.forEach((v,i)=>{
    const x = 44 + (plotW/(Math.max(1,values.length-1)))*i;
    const y = 14 + plotH - ((v-min)/(max-min))*plotH;
    if(i===0) ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
  });
  ctx.stroke();

  // dots
  ctx.fillStyle = getCss('--neon');
  values.forEach((v,i)=>{
    const x = 44 + (plotW/(Math.max(1,values.length-1)))*i;
    const y = 14 + plotH - ((v-min)/(max-min))*plotH;
    ctx.beginPath();
    ctx.arc(x,y,4,0,Math.PI*2);
    ctx.fill();
  });

  // labels
  ctx.fillStyle = getCss('--muted');
  ctx.font = '12px '+getCssFont();
  labels.forEach((lab,i)=>{
    const x = 44 + (plotW/(Math.max(1,labels.length-1)))*i;
    ctx.save();
    ctx.translate(x, h-10);
    ctx.rotate(-0.3);
    ctx.fillText(String(lab), -14, 0);
    ctx.restore();
  });
}

function chartBars(canvas, labels, values){
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  chartClear(ctx,w,h);
  chartAxes(ctx,w,h);

  const max = Math.max(1, ...values);
  const plotW = w-60;
  const plotH = h-48;

  const barW = plotW / Math.max(1, values.length);
  values.forEach((v,i)=>{
    const x = 44 + barW*i + 10;
    const height = (v/max)*plotH;
    const y = 14 + plotH - height;

    const grad = ctx.createLinearGradient(0,y,0,y+height);
    grad.addColorStop(0, getCss('--blue'));
    grad.addColorStop(1, 'rgba(61,255,181,.45)');

    ctx.fillStyle = grad;
    roundRect(ctx, x, y, Math.max(8,barW-18), height, 10);
    ctx.fill();

    ctx.fillStyle = getCss('--muted');
    ctx.font = '11px '+getCssFont();
    const label = String(labels[i] ?? '').slice(0,12);
    ctx.save();
    ctx.translate(x+4, h-10);
    ctx.rotate(-0.35);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });
}

function roundRect(ctx, x, y, w, h, r){
  const rr = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+rr,y);
  ctx.arcTo(x+w,y,x+w,y+h,rr);
  ctx.arcTo(x+w,y+h,x,y+h,rr);
  ctx.arcTo(x,y+h,x,y,rr);
  ctx.arcTo(x,y,x+w,y,rr);
  ctx.closePath();
}

function getCss(varName){
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function getCssFont(){
  return getComputedStyle(document.documentElement).getPropertyValue('--font')?.trim() || 'system-ui';
}
