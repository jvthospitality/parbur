(() => {
  'use strict';

  const hero = document.querySelector('.teaser');
  const shot = document.querySelector('.shot');
  const photo = shot.querySelector('img');
  const video = shot.querySelector('video');
  const canvas = shot.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const sound = document.querySelector('.sound');
  const sizzle = document.querySelector('.sizzle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-aspect-ratio: 1/1)');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const random = Math.random;
  const tau = 2 * Math.PI;

  // Positions are fractions of each original photograph. The canvas and photo
  // share the same resize, crop and push-in, including during orientation changes.
  const landscape = {
    width: 1586, height: 992, left: .22, top: .18, base: .925,
    crust: [[.22,.62],[.26,.44],[.36,.32],[.53,.23],[.72,.18],[1,.24]],
    oil: [[.26,.86],[.33,.884],[.47,.905],[.61,.92],[.74,.927],[.89,.921],[1,.893]],
    steam: [[.33,.34],[.49,.25],[.69,.2],[.86,.22],[.26,.63]]
  };
  const portrait = {
    width: 941, height: 1672, left: .11, top: .555, base: .88,
    crust: [[.11,.74],[.17,.655],[.30,.60],[.47,.57],[.76,.555],[1,.58]],
    oil: [[.16,.847],[.26,.859],[.43,.87],[.63,.875],[.82,.877],[1,.869]],
    steam: [[.24,.63],[.38,.59],[.61,.565],[.85,.575],[.14,.755]]
  };

  let frame, W, H, raf, last = 0, clock = 0, playing = false;
  let pointer, burst, audio, soundOn = false;
  const bubbles = [], drops = [];
  const motionAllowed = () => !document.hidden && !reduced.matches;

  function edge(points, x) {
    for (let i = 1; i < points.length; i++) {
      const [a,b] = points[i-1], [c,d] = points[i];
      if (x <= c) return b + (d-b) * (x-a) / (c-a);
    }
    return points[points.length - 1][1];
  }

  function resize() {
    frame = wide.matches ? landscape : portrait;
    const scale = Math.min(1, shot.clientWidth * Math.min(devicePixelRatio, 1.6) / frame.width);
    W = canvas.width = Math.round(frame.width * scale);
    H = canvas.height = Math.round(frame.height * scale);
    pointer = burst = null;
    bubbles.length = drops.length = 0;
    if (photo.currentSrc) video.poster = photo.currentSrc;
  }

  // A soft, irregular opacity field is made once. Overlapping wisps use
  // different slices of it and rise in thin bands that bend around the pointer.
  function makeVapor() {
    const cloud = document.createElement('canvas');
    cloud.width = 96;
    cloud.height = 192;
    const c = cloud.getContext('2d');
    const pixels = c.createImageData(96,192);
    const grid = Float32Array.from({ length: 64 * 64 }, random);
    const mix = (a,b,t) => a + (b-a)*t;
    function noise(x,y) {
      const i = Math.floor(x), j = Math.floor(y);
      const at = (u,v) => grid[(u & 63) + 64*(v & 63)];
      const a = x-i, b = y-j;
      return mix(mix(at(i,j),at(i+1,j),a), mix(at(i,j+1),at(i+1,j+1),a),b);
    }
    for (let y=0; y<192; y++) {
      for (let x=0; x<96; x++) {
        const u = x/96, v = y/192;
        const drift = noise(u*3,v*6) - .5;
        const n = noise(u*9+drift*6,v*5) * .7 + noise(u*23+drift*10,v*12)*.3;
        const fade = Math.sin(u*Math.PI)**2 * Math.sin(v*Math.PI);
        const offset = (y*96+x)*4;
        pixels.data.set([255,218,170,Math.max(0,n-.31)*365*fade],offset);
      }
    }
    c.putImageData(pixels,0,0);
    return cloud;
  }
  let vapor;

  function wisp(x, y, phase, seed, intensity) {
    const size = Math.min(W,H);
    const height = size * (.22 + .14*phase);
    const width = size * (.13 + .17*phase);
    const bottom = y*H - phase*size*.23;
    const fade = Math.sin(phase * Math.PI) * intensity;
    if (bottom <= 0) return;
    const rows = 32;
    for (let row=0; row<rows; row++) {
      const lift = 1 - row/rows;
      const py = bottom - lift*height;
      if (py < -height/rows) continue;
      let px = x*W + size*(phase+lift)*.037*Math.sin(seed + lift*5 + clock*1.25);
      let opacity = fade;
      if (pointer) {
        const dx = px - pointer.x, dy = py - pointer.y;
        const influence = Math.max(0,1 - Math.hypot(dx,dy)/(size*.24)) * pointer.force;
        px += (dx < 0 ? -1 : 1) * influence * size*.15;
        opacity *= 1 - influence;
      }
      ctx.globalAlpha = Math.max(0,opacity);
      ctx.drawImage(vapor,0,row*6,96,6,px-width/2,Math.round(py),width,
        Math.round(py+height/rows)-Math.round(py));
    }
    ctx.globalAlpha = 1;
  }

  // Refract only a few pixels of hot air just above the bun. No displacement
  // crosses into the bread, even at the closest point of the push-in.
  function heat() {
    if (!photo.complete || photo.naturalWidth !== frame.width) return;
    const height = Math.floor(H*.066);
    ctx.globalAlpha = .38;
    for (let x = .32; x < .98; x += .012) {
      const y = edge(frame.crust,x) - .05;
      const offset = Math.sin(x*62 + clock*3.4)*1.4;
      ctx.drawImage(photo,x*frame.width,(y-height/H)*frame.height,.012*frame.width,
        height/H*frame.height,x*W,y*H-height+offset,.012*W,height);
    }
    ctx.globalAlpha = 1;
  }

  function oil(dt, hot) {
    const size = Math.min(W,H);
    const limit = playing ? 6 : 28;
    while (bubbles.length < limit) {
      const x = frame.oil[0][0] + random() * (1-frame.oil[0][0]);
      bubbles.push({x:x*W, y:edge(frame.oil,x)*H, age:random()*.5, speed:1.4+random()*3,
        radius:size*(.0014+random()*.004)});
    }
    for (let i=bubbles.length-1; i>=0; i--) {
      const b = bubbles[i];
      b.age += dt*b.speed*(hot ? 2 : 1);
      if (b.age >= 1) {
        bubbles.splice(i,1);
        if (drops.length<9 && random() < (hot ? .09 : .009)) {
          drops.push({x:b.x, y:b.y, vx:(random()-.5)*.17, vy:-.12-random()*.22, age:0});
        }
        continue;
      }
      const r = b.radius*Math.sin(b.age*Math.PI*.84);
      ctx.beginPath();
      ctx.arc(b.x,b.y-r*.45,r,0,tau);
      ctx.fillStyle = '#69310b7a';
      ctx.fill();
      ctx.strokeStyle = '#ffa82d9c';
      ctx.lineWidth = .65;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x,b.y-r*.45,r*.8,3.5,5.15);
      ctx.lineWidth = Math.max(.8,r*.36);
      ctx.strokeStyle = '#fff4ceea';
      ctx.stroke();
    }
    for (let i=drops.length-1; i>=0; i--) {
      const d = drops[i];
      d.age += dt;
      d.x += d.vx*dt*size;
      d.y += d.vy*dt*size;
      d.vy += dt*1.25;
      ctx.beginPath();
      ctx.arc(d.x,d.y,size*.0016,0,tau);
      ctx.fillStyle = '#ffe0a2c9';
      ctx.fill();
      if (d.age>.36 || d.y>edge(frame.oil,d.x/W)*H) drops.splice(i,1);
    }
  }

  function render(now) {
    raf = requestAnimationFrame(render);
    if (now-last < 32) return;
    const dt = Math.min((now-last)/1000,.06);
    clock += dt;
    last = now;
    ctx.clearRect(0,0,W,H);
    if (!playing) {
      heat();
      const glow = ctx.createRadialGradient(frame.left*W,H*frame.top,0,frame.left*W,H*frame.top,W*.47);
      const strength = .066 + .017*Math.sin(4.3*clock) + .012*Math.sin(7.7*clock);
      glow.addColorStop(0,'rgba(255,161,58,'+strength+')');
      glow.addColorStop(1,'rgba(255,141,30,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,W,H);
    }
    if (pointer) {
      pointer.force *= Math.exp(-dt*3);
      if (pointer.force < .01) pointer = null;
    }
    const count = playing ? 3 : (wide.matches ? 13 : 9);
    for (let i=0; i<count; i++) {
      const [x,y] = frame.steam[i%frame.steam.length];
      wisp(x,y,(clock/(3+i%4*.56)+i*.384)%1,i*13.7,playing ? .085 : .24);
    }
    if (burst) {
      const t = (clock-burst.time)/1.6;
      if (t>=1) burst=null;
      else for (let i=0; i<5; i++) wisp(burst.x+.048*(i-2),burst.y,t,i*3,.48);
    }
    oil(dt,burst && clock-burst.time<.48);
  }

  // Filtered broadband hiss with short, randomly spaced crackles. All audio
  // nodes are created on the first sound-button gesture, never on page load.
  function createGriddle() {
    const context = new AudioEngine();
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1,rate*7,rate);
    const data = buffer.getChannelData(0);
    for (let i=0; i<data.length; i++) {
      data[i] = (random()-.5)*(.18 + .035*Math.sin(i*tau*2/7/rate));
    }
    for (let i=0; i<1650; i++) {
      const start = Math.floor(random()*data.length);
      const amplitude = .05 + .73*random()**5;
      const duration = Math.floor((.005+random()*.038)*rate);
      const tone = 900+random()*4100;
      for (let j=0; j<duration; j++) {
        const decay = (1-j/duration)**4;
        const pop = Math.sin(tau*tone*j/rate) * .35 + random()-.5;
        data[(start+j)%data.length] += amplitude * pop * decay;
      }
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 3400;
    band.Q.value = .58;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(band).connect(gain).connect(context.destination);
    source.start();
    return {context, gain:gain.gain};
  }

  async function syncSound() {
    if (!audio) return;
    const {context,gain} = audio;
    if (document.hidden || !soundOn) {
      gain.cancelScheduledValues(context.currentTime);
      gain.value = 0;
      await context.suspend();
    } else {
      await context.resume();
      gain.setTargetAtTime(.45,context.currentTime,.09);
    }
  }

  sound.addEventListener('click', async () => {
    try {
      audio ??= createGriddle();
      soundOn = !soundOn;
      await syncSound();
      sound.setAttribute('aria-pressed',String(soundOn));
      sound.querySelector('span span').textContent = soundOn ? ' on' : ' off';
      sizzle.hidden = reduced.matches && !soundOn;
    } catch {
      soundOn = false;
      sound.setAttribute('aria-pressed','false');
      sound.disabled = true;
      sound.querySelector('span').textContent = 'Audio unavailable';
    }
  });

  function sear(x,y) {
    if (motionAllowed()) burst = {x,y,time:clock};
    if (soundOn && audio) {
      const {context,gain} = audio;
      const now = context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(1.55,now,.018);
      gain.setTargetAtTime(.45,now+.09,.24);
    }
  }

  function position(event) {
    const rect = shot.getBoundingClientRect();
    return [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height];
  }

  function onFood(x,y) {
    return x >= frame.left && x<=1 && y >= edge(frame.crust,x) && y <= edge(frame.oil,x);
  }

  hero.addEventListener('pointermove', event => {
    if (event.target.closest('button')) return;
    const [x,y] = position(event);
    if (motionAllowed()) pointer = {x:x*W, y:y*H, force:1};
    shot.style.cursor = onFood(x,y) && !sizzle.hidden ? 'pointer' : '';
  }, {passive:true});

  hero.addEventListener('click', event => {
    if (event.target.closest('button')) return;
    const [x,y] = position(event);
    if (onFood(x,y)) sear(x,y);
  });
  sizzle.addEventListener('click', () => sear(.57,frame.top+.14));

  // The checked-in 2px movie is a single-frame placeholder. Inspect only
  // metadata and never show it. Replacing the file requires no code change.
  function startMovie() {
    if (!video.hasAttribute('src')) {
      if (!video.canPlayType('video/mp4')) return;
      video.muted = true;
      video.preload = 'metadata';
      video.src = './assets/hero.mp4';
    } else if (video.videoWidth > 2 && motionAllowed()) {
      video.play().catch(stopMovie);
    }
  }
  function stopMovie() {
    playing = false;
    shot.classList.remove('playing');
  }
  video.addEventListener('loadedmetadata',startMovie);
  video.addEventListener('playing',() => {
    if (!motionAllowed()) return video.pause();
    playing = true;
    bubbles.length = 0;
    shot.classList.add('playing');
  });
  video.addEventListener('error',stopMovie);

  function updateMotion() {
    cancelAnimationFrame(raf);
    const run = motionAllowed();
    hero.classList.toggle('moving',run);
    sizzle.hidden = reduced.matches && !soundOn;
    if (run) {
      vapor ??= makeVapor();
      last = performance.now();
      raf = requestAnimationFrame(render);
      startMovie();
    } else {
      video.pause();
      stopMovie();
      ctx.clearRect(0,0,W,H);
      burst = pointer = null;
    }
  }

  sound.hidden = !AudioEngine;
  resize();
  photo.addEventListener('load',resize);
  window.addEventListener('resize',resize);
  wide.addEventListener('change',resize);
  reduced.addEventListener('change',updateMotion);
  document.addEventListener('visibilitychange',() => {
    updateMotion();
    syncSound().catch(() => {});
  });
  updateMotion();
})();
