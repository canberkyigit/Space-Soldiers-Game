const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

let W, H;
function resizeCanvas() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  initStars();
}
window.addEventListener('resize', resizeCanvas);

// ── AUDIO ENGINE ──
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let audioUnlocked = false;

function unlockAudio() {
  if (audioUnlocked) return;
  audioCtx.resume();
  audioUnlocked = true;
}
document.addEventListener('click', unlockAudio);
document.addEventListener('keydown', unlockAudio);

function playTone(freq, duration, type='square', vol=0.12, slide=0) {
  if (!audioUnlocked) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, audioCtx.currentTime + duration);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playNoise(duration, vol=0.08) {
  if (!audioUnlocked) return;
  const bufSize = audioCtx.sampleRate * duration;
  const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  src.buffer = buf;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  src.connect(gain);
  gain.connect(audioCtx.destination);
  src.start();
}

const SFX = {
  shoot()      { playTone(800, 0.06, 'square', 0.06, 200); },
  hit()        { playTone(300, 0.08, 'sawtooth', 0.08, -100); },
  explode()    { playNoise(0.15, 0.12); playTone(120, 0.2, 'sawtooth', 0.08, -80); },
  playerHit()  { playNoise(0.12, 0.15); playTone(200, 0.15, 'square', 0.1, -150); },
  pickup()     { playTone(600, 0.08, 'sine', 0.1); setTimeout(()=>playTone(900, 0.1, 'sine', 0.1), 80); },
  levelUp()    { playTone(500, 0.1, 'sine', 0.1); setTimeout(()=>playTone(700, 0.1, 'sine', 0.1), 100); setTimeout(()=>playTone(1000, 0.15, 'sine', 0.1), 200); },
  bossWarn()   { playTone(150, 0.3, 'sawtooth', 0.12); setTimeout(()=>playTone(150, 0.3, 'sawtooth', 0.12), 400); },
  death()      { playNoise(0.5, 0.2); playTone(300, 0.5, 'sawtooth', 0.15, -250); },
  tierUp()     { playTone(400, 0.1, 'sine', 0.12); setTimeout(()=>playTone(600, 0.1, 'sine', 0.12), 100); setTimeout(()=>playTone(800, 0.1, 'sine', 0.12), 200); setTimeout(()=>playTone(1200, 0.2, 'sine', 0.12), 300); },
  bossShoot()  { playTone(180, 0.1, 'sawtooth', 0.05, -60); },
  escaped()    { playTone(250, 0.12, 'square', 0.08, -200); },
};

// ── THEMES ──
const THEMES = [
  { name:'Deep Space',    bg:'#06081a', nebula:'#1e3a8a', star:'#93c5fd', accent:'#3b82f6' },
  { name:'Red Nebula',    bg:'#1a0808', nebula:'#7f1d1d', star:'#fca5a5', accent:'#ef4444' },
  { name:'Green Aurora',  bg:'#061a0e', nebula:'#14532d', star:'#86efac', accent:'#22c55e' },
  { name:'Purple Galaxy', bg:'#120a1e', nebula:'#581c87', star:'#d8b4fe', accent:'#a855f7' },
  { name:'Golden Nebula', bg:'#1a1408', nebula:'#713f12', star:'#fde68a', accent:'#f59e0b' },
  { name:'Frozen Space',  bg:'#081318', nebula:'#164e63', star:'#a5f3fc', accent:'#06b6d4' },
  { name:'Pink Cosmos',   bg:'#1a0814', nebula:'#831843', star:'#f9a8d4', accent:'#ec4899' },
  { name:'Orange Giant',  bg:'#1a0f06', nebula:'#7c2d12', star:'#fed7aa', accent:'#f97316' },
];
let theme = THEMES[0];
let nebulaClouds = [];

function randomTheme() {
  theme = THEMES[Math.floor(Math.random()*THEMES.length)];
  nebulaClouds = [];
  for (let i=0; i<8; i++)
    nebulaClouds.push({ x:Math.random()*W, y:Math.random()*H, r:80+Math.random()*140,
      alpha:0.03+Math.random()*0.04, drift:(Math.random()-0.5)*0.15 });
}

// ── SHIP TIER DATA ──
const TIER_DATA = [
  { name:'Rookie',     stars:'★',       color:'#64748b', glow:null },
  { name:'Hunter',     stars:'★★',      color:'#3b82f6', glow:'#3b82f6' },
  { name:'Warrior',    stars:'★★★',     color:'#8b5cf6', glow:'#8b5cf6' },
  { name:'Commander',  stars:'★★★★',    color:'#f59e0b', glow:'#f59e0b' },
  { name:'Elite',      stars:'★★★★★',   color:'#ef4444', glow:'#ef4444' },
  { name:'Legendary',  stars:'★★★★★★',  color:'#fbbf24', glow:'#fbbf24' },
];
const TIER_THRESHOLDS = [0, 20, 55, 110, 190, 300];

// ── WEAPONS ──
const WEAPONS = {
  default: { name:'Single Shot',   color:'#00ffcc', baseRate:190 },
  double:  { name:'Double Shot',   color:'#3b82f6', baseRate:180 },
  triple:  { name:'Triple Spread', color:'#f59e0b', baseRate:210 },
  rapid:   { name:'Rapid Fire',    color:'#ef4444', baseRate:90  },
  spread:  { name:'Fan Shot',      color:'#a855f7', baseRate:240 },
  plasma:  { name:'Plasma',        color:'#22d3ee', baseRate:380 },
  missile: { name:'Missile',       color:'#f97316', baseRate:420 },
};
const POWERUP_TYPES = ['double','triple','rapid','spread','plasma','missile'];

// ── ENEMY TYPES ──
// 0=standard, 1=hexagon, 2=bossBullet, 3=zigzag(wave5+), 4=tank(wave10+), 5=shooter(wave15+)
const ENEMY_COLORS = {
  0: '#a855f7', 1: '#f43f5e', 3: '#22c55e', 4: '#94a3b8', 5: '#06b6d4'
};

// ── STATE ──
let running=false, score=0, hp=100, maxHp=100, wave=1, gameOver=false;
let keys={}, bullets=[], enemies=[], particles=[], stars=[], powerups=[];
let lastShot=0, shakeAmount=0, killCount=0, totalKills=0;
let levelUpAlpha=0, levelUpText='', levelUpSub='';
let currentWeapon='default', weaponLvl=1, weaponTimer=0, weaponDuration=0;
let shipTier=0;
let pickupTextAlpha=0, pickupTextValue='', pickupTextColor='#fff';
let frameTime=0, tick=0;
let boss=null, bossWarningAlpha=0;
let dying=false, deathTimer=0;
let dmgFlashAlpha=0;
let invincible=0;

const player = { x:0, y:0, w:44, h:44, speed:5.5 };

function initStars() {
  stars=[];
  const count = Math.floor((W*H)/8000);
  for(let i=0;i<count;i++)
    stars.push({ x:Math.random()*W, y:Math.random()*H,
      size:Math.random()*2+0.5, speed:Math.random()*1+0.3, alpha:Math.random()*0.5+0.3 });
}

resizeCanvas();

document.addEventListener('keydown', e => { keys[e.key]=true; e.preventDefault(); });
document.addEventListener('keyup', e => { keys[e.key]=false; });

function getKillsRequired() {
  return Math.min(3 + Math.floor(wave * 1.4), 30);
}

function getDmg(base) {
  const tierBonus = 1 + shipTier * 0.25;
  const lvlBonus = 1 + (weaponLvl-1) * 0.3;
  return Math.ceil(base * tierBonus * lvlBonus);
}

function getFireRate() {
  const w = WEAPONS[currentWeapon];
  const tierMul = 1 - shipTier * 0.06;
  const lvlMul = 1 - (weaponLvl-1) * 0.1;
  return Math.max(40, Math.floor(w.baseRate * tierMul * lvlMul));
}

// ── ENEMY SCALING ──
function getEnemyCount() {
  if(wave<=2) return 3;
  if(wave<=5) return 4;
  if(wave<=10) return 4+Math.floor((wave-5)/2);
  return Math.min(6+Math.floor((wave-10)/4), 10);
}

function getEnemySpeed(type) {
  const base = 0.7 + Math.min(wave*0.1, 2.2) + Math.random()*0.4;
  if (type === 3) return base * 1.4;
  if (type === 4) return base * 0.5;
  if (type === 5) return base * 0.7;
  return base;
}

function getEnemyHP(type) {
  let base;
  if(wave<=2) base = 1;
  else if(wave<=5) base = Math.random()>0.6?2:1;
  else if(wave<=10) base = Math.random()>0.4?2:1;
  else if(wave<=15) base = Math.random()>0.5?3:2;
  else base = Math.random()>0.4?3:2;

  if (type === 4) return base * 3;
  if (type === 5) return base * 2;
  return base;
}

function pickEnemyType() {
  const roll = Math.random();
  if (wave >= 15 && roll < 0.12) return 5;
  if (wave >= 10 && roll < 0.18) return 4;
  if (wave >= 5 && roll < 0.30) return 3;
  return Math.random() > 0.75 ? 1 : 0;
}

// ── TIER CHECK ──
function checkTierUp() {
  const prev = shipTier;
  for (let i = TIER_THRESHOLDS.length - 1; i >= 0; i--) {
    if (totalKills >= TIER_THRESHOLDS[i]) { shipTier = Math.min(i, 5); break; }
  }
  if (shipTier > prev) {
    pickupTextAlpha = 1;
    pickupTextValue = TIER_DATA[shipTier].name + ' ' + TIER_DATA[shipTier].stars;
    pickupTextColor = TIER_DATA[shipTier].color;
    shakeAmount = 8;
    SFX.tierUp();
  }
}

function takeDamage(amount) {
  if (invincible > 0) return;
  hp -= amount;
  dmgFlashAlpha = 0.6;
  shakeAmount = Math.max(shakeAmount, amount);
  invincible = 30;
  SFX.playerHit();
  updateHUD();
  if (hp <= 0) { hp = 0; startDeathSequence(); }
}

function startDeathSequence() {
  dying = true;
  deathTimer = 120;
  SFX.death();
  for (let r = 0; r < 4; r++) {
    setTimeout(() => {
      if (!dying) return;
      const ox = (Math.random()-0.5)*30, oy = (Math.random()-0.5)*30;
      spawnParticles(player.x+ox, player.y+oy, '#ff4444', 12);
      spawnParticles(player.x+ox, player.y+oy, '#fbbf24', 8);
      spawnParticles(player.x+ox, player.y+oy, '#fff', 4);
      shakeAmount = 15 + r*5;
    }, r * 250);
  }
}

// ── GAME START ──
function startGame() {
  document.getElementById('ui').style.display='none';
  document.getElementById('hud').style.display='flex';
  running=true; score=0; hp=100; maxHp=100; wave=1;
  killCount=0; totalKills=0; levelUpAlpha=0;
  currentWeapon='default'; weaponLvl=1; weaponTimer=0; weaponDuration=0;
  shipTier=0; pickupTextAlpha=0; gameOver=false; tick=0;
  dying=false; deathTimer=0; dmgFlashAlpha=0; invincible=0;
  bullets=[]; enemies=[]; particles=[]; powerups=[];
  boss=null; bossWarningAlpha=0;
  player.x=W/2; player.y=H-80;
  randomTheme(); updateHUD(); spawnWave();
  frameTime=performance.now();
  requestAnimationFrame(loop);
}

function updateHUD() {
  document.getElementById('score').textContent=score;
  const hpEl = document.getElementById('hp-val');
  hpEl.textContent = hp;
  hpEl.style.color = hp > 60 ? '#22c55e' : hp > 30 ? '#f59e0b' : '#ef4444';
  document.getElementById('wave').textContent=wave;
  const req = getKillsRequired();
  document.getElementById('kills').textContent=boss?'BOSS':killCount+'/'+req;
  const td=TIER_DATA[shipTier];
  document.getElementById('shiptier').textContent=td.stars;
  document.getElementById('shiptier').style.color=td.color;
  const w=WEAPONS[currentWeapon];
  const lvlStr = currentWeapon==='default' ? '' : ' Lv'+weaponLvl;
  document.getElementById('weapon').textContent=w.name+lvlStr;
  document.getElementById('weapon').style.color=w.color;
}

// ── SPAWN ──
function spawnWave() {
  if(wave%10===0&&!boss){ spawnBoss(); return; }
  const count=getEnemyCount();
  for(let i=0;i<count;i++){
    const type = pickEnemyType();
    const ehp = getEnemyHP(type);
    const size = type === 4 ? 46 : 36;
    enemies.push({
      x: 40 + Math.random()*(W-80),
      y: -40 - i*70 - Math.random()*60,
      w: size, h: size,
      speed: getEnemySpeed(type),
      hp: ehp, maxHp: ehp,
      type: type,
      wobble: Math.random()*Math.PI*2,
      wobbleSpeed: type === 3 ? 0.04+Math.random()*0.02 : 0.015+Math.random()*0.015,
      wobbleAmp: type === 3 ? 3.5 : 1.2,
      isBoss: false,
      shootTimer: type === 5 ? Math.floor(Math.random()*120) : 0
    });
  }
}

// ── BOSS ──
function spawnBoss() {
  const tier = Math.floor(wave/10);
  const bossHp = 80 + tier*50 + Math.floor(tier*tier*10);
  boss = {
    x:W/2, y:-80, w:80+tier*8, h:60+tier*6,
    speed: 0.8 + tier*0.15, hp: bossHp, maxHp: bossHp, dir: 1,
    shootTimer: 0, shootInterval: 90 - Math.min(tier*8, 40),
    phase: 0, entering: true, type: tier%3, isBoss: true,
    pattern: 0, patternTimer: 0, patternDuration: 180+Math.random()*60,
    rage: false, spiralAngle: 0, burstCount: 0
  };
  bossWarningAlpha = 1;
  SFX.bossWarn();
  enemies = [];
  updateHUD();
}

function updateBoss() {
  if (!boss) return;
  if (boss.entering) {
    boss.y += 1.2;
    if (boss.y >= 80) { boss.entering = false; boss.y = 80; }
    return;
  }
  const tier = Math.floor(wave/10);
  if (!boss.rage && boss.hp/boss.maxHp < 0.3) {
    boss.rage = true;
    boss.speed *= 1.6;
    boss.shootInterval = Math.max(30, Math.floor(boss.shootInterval * 0.5));
    shakeAmount = 12;
  }
  boss.x += boss.speed * boss.dir * 1.5;
  if (boss.x > W - 60) boss.dir = -1;
  if (boss.x < 60) boss.dir = 1;
  boss.y = 80 + Math.sin(boss.phase) * 25;
  boss.phase += boss.rage ? 0.035 : 0.02;

  boss.patternTimer++;
  if (boss.patternTimer >= boss.patternDuration) {
    boss.patternTimer = 0;
    boss.patternDuration = 150 + Math.random()*80;
    const maxP = tier >= 3 ? 5 : tier >= 2 ? 4 : 3;
    boss.pattern = Math.floor(Math.random() * maxP);
    boss.spiralAngle = 0;
  }
  boss.shootTimer++;
  if (boss.shootTimer >= boss.shootInterval) {
    boss.shootTimer = 0;
    bossShoot(tier);
    SFX.bossShoot();
  }
}

function bossShoot(tier) {
  const bx = boss.x, by = boss.y + boss.h/2;
  const spd = 2.5 + tier*0.3;
  const mkBullet = (x,y,vx,vy,sz=8) => ({x,y,w:sz,h:sz,speed:0,hp:1,maxHp:1,
    type:2,wobble:0,wobbleSpeed:0,wobbleAmp:0,isBoss:false,isBullet:true,vx,vy,shootTimer:0});

  switch (boss.pattern) {
    case 0: {
      const dx=player.x-bx, dy=player.y-by, d=Math.sqrt(dx*dx+dy*dy)||1;
      const cnt = boss.rage?3:1;
      for(let i=0;i<cnt;i++){
        const s=(i-(cnt-1)/2)*0.15;
        enemies.push(mkBullet(bx,by,(dx/d)*spd+Math.sin(s)*spd*0.5,(dy/d)*spd+Math.cos(s)*spd*0.5));
      }
    } break;
    case 1: {
      const rays=5+tier+(boss.rage?2:0), half=(rays-1)/2;
      for(let i=0;i<rays;i++){
        const a=((i-half)*15)*Math.PI/180;
        enemies.push(mkBullet(bx,by,Math.sin(a)*spd,Math.cos(a)*spd));
      }
    } break;
    case 2: {
      const arms=boss.rage?4:2;
      for(let a=0;a<arms;a++){
        const angle=boss.spiralAngle+(a*Math.PI*2/arms);
        enemies.push(mkBullet(bx,by,Math.sin(angle)*spd,Math.cos(angle)*spd));
      }
      boss.spiralAngle+=0.3;
    } break;
    case 3: {
      const cnt=3+tier;
      for(let i=0;i<cnt;i++){
        const ox=(Math.random()-0.5)*boss.w;
        enemies.push(mkBullet(bx+ox,by,(Math.random()-0.5)*1.5,spd+Math.random()*1.5,6));
      }
    } break;
    case 4: {
      [[0,1],[0,-1],[1,0],[-1,0],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]].forEach(([dx,dy])=>{
        enemies.push(mkBullet(bx,by,dx*spd,dy*spd));
      });
    } break;
  }
}

function drawBoss() {
  if (!boss) return;
  ctx.save(); ctx.translate(boss.x, boss.y);
  const cols=['#dc2626','#7c3aed','#059669'], gls=['#ff4444','#a78bfa','#34d399'];
  const c=cols[boss.type]||cols[0], g=gls[boss.type]||gls[0];
  const sc=boss.w/80; ctx.scale(sc,sc);
  if (boss.rage) {
    ctx.globalAlpha=0.15+Math.sin(tick*0.15)*0.1;
    ctx.fillStyle='#ff0000';
    ctx.beginPath();ctx.arc(0,0,55,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  }
  ctx.fillStyle=c;
  ctx.beginPath();ctx.moveTo(0,-35);ctx.lineTo(-40,-10);ctx.lineTo(-35,20);
  ctx.lineTo(-15,30);ctx.lineTo(15,30);ctx.lineTo(35,20);ctx.lineTo(40,-10);
  ctx.closePath();ctx.fill();
  ctx.fillStyle=g;ctx.globalAlpha=0.5;
  ctx.beginPath();ctx.moveTo(0,-25);ctx.lineTo(-25,0);ctx.lineTo(0,20);ctx.lineTo(25,0);
  ctx.closePath();ctx.fill();ctx.globalAlpha=1;
  ctx.fillStyle=boss.rage?'#ff0000':'#fff';
  ctx.beginPath();ctx.arc(-15,-5,5,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(15,-5,5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#000';
  ctx.beginPath();ctx.arc(-15,-5,2.5,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(15,-5,2.5,0,Math.PI*2);ctx.fill();
  ctx.restore();
  const barW=250,barH=10,bx2=W/2-barW/2,by2=50;
  const ratio=boss.hp/boss.maxHp;
  ctx.fillStyle='rgba(0,0,0,0.5)';ctx.fillRect(bx2-2,by2-2,barW+4,barH+4);
  ctx.fillStyle='#222';ctx.fillRect(bx2,by2,barW,barH);
  ctx.fillStyle=ratio>0.5?c:ratio>0.25?'#f59e0b':'#ef4444';
  ctx.fillRect(bx2,by2,barW*ratio,barH);
  ctx.fillStyle='#fff';ctx.font='bold 12px "Segoe UI"';ctx.textAlign='center';
  ctx.fillText('BOSS'+(boss.rage?' - ENRAGED!':''),W/2,by2-8);
  ctx.font='10px "Segoe UI"';ctx.fillStyle='#aaa';
  ctx.fillText(Math.ceil(boss.hp)+' / '+boss.maxHp,W/2,by2+barH+14);
}

function spawnPowerup(x,y) {
  powerups.push({ x,y,w:28,h:28,
    type:POWERUP_TYPES[Math.floor(Math.random()*POWERUP_TYPES.length)],
    speed:1.2, angle:0, pulse:0 });
}

// ── SHOOT ──
function shoot() {
  const px=player.x, py=player.y-22, d=getDmg(1);
  const extra=shipTier>=3, rear=shipTier>=5;
  SFX.shoot();

  switch(currentWeapon) {
    case 'default':
      if(shipTier===0) bullets.push({x:px,y:py,vx:0,vy:-10,w:4,h:16,type:'default',dmg:d});
      else if(shipTier<=2){
        bullets.push({x:px-5,y:py,vx:0,vy:-10,w:4,h:16,type:'default',dmg:d});
        bullets.push({x:px+5,y:py,vx:0,vy:-10,w:4,h:16,type:'default',dmg:d});
      } else {
        bullets.push({x:px-8,y:py,vx:-0.3,vy:-10,w:4,h:16,type:'default',dmg:d});
        bullets.push({x:px,y:py-4,vx:0,vy:-11,w:4,h:16,type:'default',dmg:d});
        bullets.push({x:px+8,y:py,vx:0.3,vy:-10,w:4,h:16,type:'default',dmg:d});
      } break;
    case 'double': {
      const gap=8+weaponLvl*2;
      bullets.push({x:px-gap,y:py,vx:0,vy:-10-weaponLvl,w:4,h:16,type:'double',dmg:d});
      bullets.push({x:px+gap,y:py,vx:0,vy:-10-weaponLvl,w:4,h:16,type:'double',dmg:d});
      if(weaponLvl>=3)bullets.push({x:px,y:py+4,vx:0,vy:-12,w:4,h:16,type:'double',dmg:d});
      if(extra){
        bullets.push({x:px-gap-6,y:py+8,vx:-1,vy:-9,w:3,h:12,type:'double',dmg:Math.ceil(d*0.5)});
        bullets.push({x:px+gap+6,y:py+8,vx:1,vy:-9,w:3,h:12,type:'double',dmg:Math.ceil(d*0.5)});
      }
    } break;
    case 'triple': {
      const sp=2+weaponLvl*0.8;
      bullets.push({x:px,y:py,vx:0,vy:-10-weaponLvl,w:4,h:16,type:'triple',dmg:d});
      bullets.push({x:px,y:py,vx:-sp,vy:-9.5,w:4,h:16,type:'triple',dmg:d});
      bullets.push({x:px,y:py,vx:sp,vy:-9.5,w:4,h:16,type:'triple',dmg:d});
      if(weaponLvl>=2){
        bullets.push({x:px,y:py,vx:-sp*1.8,vy:-8,w:3,h:12,type:'triple',dmg:Math.ceil(d*0.7)});
        bullets.push({x:px,y:py,vx:sp*1.8,vy:-8,w:3,h:12,type:'triple',dmg:Math.ceil(d*0.7)});
      }
    } break;
    case 'rapid': {
      const cnt=Math.min(1+Math.floor(weaponLvl/2),2);
      for(let i=0;i<cnt;i++) bullets.push({x:px+(Math.random()-0.5)*(4+weaponLvl*2),y:py-i*6,
        vx:(Math.random()-0.5)*0.8,vy:-13-weaponLvl*1.5,w:3,h:12,type:'rapid',dmg:d});
    } break;
    case 'spread': {
      const rays=3+weaponLvl,half=(rays-1)/2;
      for(let i=0;i<rays;i++){const a=((i-half)*10)*Math.PI/180;
        bullets.push({x:px,y:py,vx:Math.sin(a)*10,vy:-Math.cos(a)*10,w:3,h:14,type:'spread',dmg:d});}
    } break;
    case 'plasma': {
      const sz=12+weaponLvl*3;
      bullets.push({x:px,y:py,vx:0,vy:-5-weaponLvl*0.5,w:sz,h:sz,type:'plasma',dmg:d*2+weaponLvl,pierce:true});
    } break;
    case 'missile': {
      const mc=Math.min(2+weaponLvl,4);
      for(let i=0;i<mc;i++){const ox=(i-mc/2+0.5)*14;
        bullets.push({x:px+ox,y:py+5,vx:(Math.random()-0.5)*3,vy:-7-weaponLvl,w:6,h:14,type:'missile',dmg:d+weaponLvl,homing:true});}
    } break;
  }
  if(rear&&currentWeapon!=='default') bullets.push({x:px,y:player.y+15,vx:0,vy:8,w:3,h:10,type:currentWeapon,dmg:Math.ceil(d*0.4)});
}

function spawnParticles(x,y,color,count) {
  const c=Math.min(count,15);
  for(let i=0;i<c;i++){
    const a=Math.random()*Math.PI*2,s=Math.random()*3.5+1;
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,decay:0.02+Math.random()*0.025,size:Math.random()*3+1.5,color});
  }
}

function drawBackground() {
  ctx.fillStyle=theme.bg;ctx.fillRect(0,0,W,H);
  nebulaClouds.forEach(c=>{
    c.x+=c.drift;c.y+=0.1;
    if(c.y-c.r>H){c.y=-c.r;c.x=Math.random()*W;}
    if(c.x<-c.r)c.x=W+c.r;if(c.x>W+c.r)c.x=-c.r;
    const g=ctx.createRadialGradient(c.x,c.y,0,c.x,c.y,c.r);
    g.addColorStop(0,theme.nebula+'18');g.addColorStop(0.5,theme.nebula+'08');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(c.x-c.r,c.y-c.r,c.r*2,c.r*2);
  });
  stars.forEach(s=>{
    s.y+=s.speed;if(s.y>H){s.y=0;s.x=Math.random()*W;}
    ctx.fillStyle=theme.star;ctx.globalAlpha=s.alpha;ctx.fillRect(s.x,s.y,s.size,s.size);
  });
  ctx.globalAlpha=1;
}

// ── DRAW PLAYER ──
function drawPlayer() {
  if(dying&&tick%4<2) return;
  if(invincible>0&&tick%6<3) return;
  ctx.save();ctx.translate(player.x,player.y);
  const td=TIER_DATA[shipTier],wc=currentWeapon!=='default'?WEAPONS[currentWeapon].color:td.color,t=shipTier;
  if(t>=4){ctx.globalAlpha=0.08+Math.sin(tick*0.05)*0.04;ctx.fillStyle=td.glow;ctx.beginPath();ctx.arc(0,0,32+t*3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
  if(t>=3){ctx.globalAlpha=0.25+Math.sin(tick*0.08)*0.1;ctx.fillStyle=wc;ctx.beginPath();ctx.moveTo(-18,6);ctx.lineTo(-30-t*3,14);ctx.lineTo(-26-t*2,2);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(18,6);ctx.lineTo(30+t*3,14);ctx.lineTo(26+t*2,2);ctx.closePath();ctx.fill();ctx.globalAlpha=1;}
  if(t===0){ctx.fillStyle='#5a7fa0';ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(-14,16);ctx.lineTo(14,16);ctx.closePath();ctx.fill();ctx.fillStyle='#7ab8e0';ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(-10,14);ctx.lineTo(10,14);ctx.closePath();ctx.fill();}
  if(t===1){ctx.fillStyle='#2563eb';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(-16,16);ctx.lineTo(-8,10);ctx.lineTo(0,14);ctx.lineTo(8,10);ctx.lineTo(16,16);ctx.closePath();ctx.fill();ctx.fillStyle='#60a5fa';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(-12,14);ctx.lineTo(12,14);ctx.closePath();ctx.fill();ctx.fillStyle='#1d4ed8';ctx.fillRect(-20,4,6,10);ctx.fillRect(14,4,6,10);}
  if(t===2){ctx.fillStyle='#7c3aed';ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(-22,14);ctx.lineTo(-14,8);ctx.lineTo(0,12);ctx.lineTo(14,8);ctx.lineTo(22,14);ctx.closePath();ctx.fill();ctx.fillStyle='#a78bfa';ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(-16,12);ctx.lineTo(16,12);ctx.closePath();ctx.fill();ctx.fillStyle='#6d28d9';ctx.beginPath();ctx.moveTo(-14,6);ctx.lineTo(-26,16);ctx.lineTo(-18,16);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(14,6);ctx.lineTo(26,16);ctx.lineTo(18,16);ctx.closePath();ctx.fill();const fl=Math.random()*4+6;ctx.fillStyle='#c084fc';ctx.fillRect(-12,14,4,fl);ctx.fillRect(8,14,4,fl);}
  if(t===3){const gc=ctx.createLinearGradient(0,-24,0,16);gc.addColorStop(0,'#f59e0b');gc.addColorStop(1,'#b45309');ctx.fillStyle=gc;ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(-10,-6);ctx.lineTo(-20,14);ctx.lineTo(-8,10);ctx.lineTo(0,14);ctx.lineTo(8,10);ctx.lineTo(20,14);ctx.lineTo(10,-6);ctx.closePath();ctx.fill();ctx.fillStyle='#fbbf24';ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(-8,10);ctx.lineTo(8,10);ctx.closePath();ctx.fill();ctx.fillStyle='#d97706';ctx.beginPath();ctx.moveTo(-10,-6);ctx.lineTo(-30,-2);ctx.lineTo(-24,8);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(10,-6);ctx.lineTo(30,-2);ctx.lineTo(24,8);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-14,8);ctx.lineTo(-28,18);ctx.lineTo(-20,14);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(14,8);ctx.lineTo(28,18);ctx.lineTo(20,14);ctx.closePath();ctx.fill();const fl=Math.random()*4+5;ctx.fillStyle='#fbbf24';[-18,-6,6,18].forEach(x=>ctx.fillRect(x-1.5,14,3,fl));}
  if(t===4){const gc=ctx.createLinearGradient(0,-26,0,18);gc.addColorStop(0,'#ef4444');gc.addColorStop(1,'#7f1d1d');ctx.fillStyle=gc;ctx.beginPath();ctx.moveTo(0,-26);ctx.lineTo(-6,-14);ctx.lineTo(-24,-2);ctx.lineTo(-20,14);ctx.lineTo(-8,8);ctx.lineTo(0,16);ctx.lineTo(8,8);ctx.lineTo(20,14);ctx.lineTo(24,-2);ctx.lineTo(6,-14);ctx.closePath();ctx.fill();ctx.fillStyle='#f87171';ctx.beginPath();ctx.moveTo(0,-26);ctx.lineTo(-10,8);ctx.lineTo(0,12);ctx.lineTo(10,8);ctx.closePath();ctx.fill();ctx.fillStyle='#b91c1c';ctx.beginPath();ctx.moveTo(-24,-2);ctx.lineTo(-36,6);ctx.lineTo(-28,14);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(24,-2);ctx.lineTo(36,6);ctx.lineTo(28,14);ctx.closePath();ctx.fill();ctx.strokeStyle='#ef4444';ctx.lineWidth=1;ctx.globalAlpha=0.3+Math.sin(tick*0.1)*0.2;ctx.beginPath();ctx.arc(0,-2,28,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;const fl=Math.random()*5+6;ctx.fillStyle='#f87171';[-14,-4,4,14].forEach(x=>ctx.fillRect(x-2,14,4,fl));}
  if(t===5){if(tick%3===0)particles.push({x:player.x+(Math.random()-0.5)*20,y:player.y+20,vx:(Math.random()-0.5)*0.5,vy:Math.random()*2+1,life:0.6,decay:0.03,size:Math.random()*2+1,color:'#fbbf24'});const gc=ctx.createLinearGradient(0,-28,0,18);gc.addColorStop(0,'#fbbf24');gc.addColorStop(0.5,'#f59e0b');gc.addColorStop(1,'#78350f');ctx.fillStyle=gc;ctx.beginPath();ctx.moveTo(0,-28);ctx.lineTo(-8,-16);ctx.lineTo(-28,-4);ctx.lineTo(-24,12);ctx.lineTo(-10,6);ctx.lineTo(0,18);ctx.lineTo(10,6);ctx.lineTo(24,12);ctx.lineTo(28,-4);ctx.lineTo(8,-16);ctx.closePath();ctx.fill();ctx.fillStyle='#fde68a';ctx.beginPath();ctx.moveTo(0,-28);ctx.lineTo(-12,6);ctx.lineTo(0,14);ctx.lineTo(12,6);ctx.closePath();ctx.fill();ctx.fillStyle='#b45309';ctx.beginPath();ctx.moveTo(-28,-4);ctx.lineTo(-42,4);ctx.lineTo(-34,16);ctx.lineTo(-24,12);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(28,-4);ctx.lineTo(42,4);ctx.lineTo(34,16);ctx.lineTo(24,12);ctx.closePath();ctx.fill();ctx.fillStyle='#d97706';ctx.beginPath();ctx.moveTo(-8,-16);ctx.lineTo(-20,-12);ctx.lineTo(-16,-4);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(8,-16);ctx.lineTo(20,-12);ctx.lineTo(16,-4);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.globalAlpha=0.6+Math.sin(tick*0.15)*0.3;ctx.beginPath();ctx.arc(0,-4,4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;const fl=Math.random()*5+7;const mg=ctx.createLinearGradient(0,16,0,16+fl);mg.addColorStop(0,'#fbbf24');mg.addColorStop(1,'transparent');ctx.fillStyle=mg;[-20,-10,-3,3,10,20].forEach(x=>{ctx.beginPath();ctx.moveTo(x-2,16);ctx.lineTo(x,16+fl);ctx.lineTo(x+2,16);ctx.closePath();ctx.fill();});}
  if(currentWeapon!=='default'){ctx.globalAlpha=0.12+Math.sin(tick*0.1)*0.06;ctx.fillStyle=WEAPONS[currentWeapon].color;ctx.beginPath();ctx.arc(0,-2,22+t*2,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
  if(t<=2){const fl=Math.random()*(4+t*2)+(6+t*2);const tg=ctx.createLinearGradient(0,16,0,16+fl);tg.addColorStop(0,t===0?'#ff6600':wc);tg.addColorStop(0.5,'#ff3300');tg.addColorStop(1,'transparent');ctx.fillStyle=tg;if(t===0){ctx.beginPath();ctx.moveTo(-4,14);ctx.lineTo(0,14+fl);ctx.lineTo(4,14);ctx.closePath();ctx.fill();}else{ctx.beginPath();ctx.moveTo(-8,14);ctx.lineTo(-5,14+fl);ctx.lineTo(-2,14);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(2,14);ctx.lineTo(5,14+fl);ctx.lineTo(8,14);ctx.closePath();ctx.fill();}}
  ctx.restore();
}

// ── HP BAR (top-left, fixed) ──
function drawHpBar() {
  const bx = 16, by = 46, barW = 160, barH = 10;
  const ratio = hp / maxHp;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(bx-2, by-2, barW+4, barH+4);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(bx, by, barW, barH);
  const col = ratio > 0.6 ? '#22c55e' : ratio > 0.3 ? '#f59e0b' : '#ef4444';
  ctx.fillStyle = col;
  ctx.fillRect(bx, by, barW * ratio, barH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px "Segoe UI"';
  ctx.textAlign = 'left';
  ctx.fillText('HP  ' + hp + ' / ' + maxHp, bx, by - 5);
}

// ── DRAW ENEMY ──
function drawEnemy(e) {
  if (e.isBullet) {
    ctx.fillStyle='#ff4444';ctx.beginPath();ctx.arc(e.x,e.y,4,0,Math.PI*2);ctx.fill();return;
  }
  ctx.save();ctx.translate(e.x,e.y);
  const color = ENEMY_COLORS[e.type] || '#a855f7';
  ctx.fillStyle = color;

  switch(e.type) {
    case 0:
      ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(18,8);ctx.lineTo(12,18);
      ctx.lineTo(-12,18);ctx.lineTo(-18,8);ctx.closePath();ctx.fill();
      break;
    case 1:
      ctx.beginPath();
      for(let i=0;i<6;i++){const a=(Math.PI/3)*i-Math.PI/2;ctx.lineTo(Math.cos(a)*18,Math.sin(a)*18);}
      ctx.closePath();ctx.fill();
      break;
    case 3:
      ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(16,0);ctx.lineTo(0,16);ctx.lineTo(-16,0);
      ctx.closePath();ctx.fill();
      ctx.fillStyle='#16a34a';ctx.globalAlpha=0.5;
      ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(10,0);ctx.lineTo(0,10);ctx.lineTo(-10,0);
      ctx.closePath();ctx.fill();ctx.globalAlpha=1;
      break;
    case 4: {
      const sz=20;
      ctx.fillRect(-sz,-sz,sz*2,sz*2);
      ctx.fillStyle='#64748b';ctx.fillRect(-sz+3,-sz+3,sz*2-6,sz*2-6);
      ctx.fillStyle='#cbd5e1';ctx.globalAlpha=0.4;
      ctx.fillRect(-sz,-sz-4,sz*2,4);
      ctx.fillRect(-sz,sz,sz*2,4);
      ctx.globalAlpha=1;
    } break;
    case 5:
      ctx.beginPath();ctx.moveTo(-14,-14);ctx.lineTo(14,-14);ctx.lineTo(0,18);
      ctx.closePath();ctx.fill();
      ctx.fillStyle='#0891b2';
      ctx.beginPath();ctx.moveTo(-8,-10);ctx.lineTo(8,-10);ctx.lineTo(0,12);
      ctx.closePath();ctx.fill();
      ctx.fillStyle='#22d3ee';ctx.globalAlpha=0.6+Math.sin(tick*0.1)*0.3;
      ctx.beginPath();ctx.arc(0,2,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
      break;
    default:
      ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(18,8);ctx.lineTo(12,18);
      ctx.lineTo(-12,18);ctx.lineTo(-18,8);ctx.closePath();ctx.fill();
  }

  if(e.hp>1&&e.maxHp>1){
    const r=e.hp/e.maxHp, bw=e.w*0.8;
    ctx.fillStyle='rgba(0,0,0,0.4)';ctx.fillRect(-bw/2,e.h/2+2,bw,3);
    ctx.fillStyle=r>0.5?'#22c55e':'#ef4444';ctx.fillRect(-bw/2,e.h/2+2,bw*r,3);
  }
  ctx.restore();
}

function drawBullet(b) {
  const col=WEAPONS[b.type]?.color||'#00ffcc';
  if(b.type==='plasma'){const r=b.w/2||8;ctx.fillStyle=col;ctx.globalAlpha=0.3;ctx.beginPath();ctx.arc(b.x,b.y,r+4,0,Math.PI*2);ctx.fill();ctx.globalAlpha=0.7;ctx.beginPath();ctx.arc(b.x,b.y,r-2,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(b.x,b.y,r/3,0,Math.PI*2);ctx.fill();}
  else if(b.type==='missile'){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx)+Math.PI/2);ctx.fillStyle='#f97316';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-3,5);ctx.lineTo(3,5);ctx.closePath();ctx.fill();ctx.fillStyle='#fbbf24';ctx.beginPath();ctx.moveTo(-2,5);ctx.lineTo(0,5+3+Math.random()*3);ctx.lineTo(2,5);ctx.closePath();ctx.fill();ctx.restore();}
  else if(b.type==='spread'){ctx.fillStyle=col;ctx.beginPath();ctx.arc(b.x,b.y,3,0,Math.PI*2);ctx.fill();}
  else{ctx.fillStyle=col;ctx.fillRect(b.x-2,b.y-7,4,14);}
}

function drawPowerup(p) {
  ctx.save();ctx.translate(p.x,p.y);p.angle+=0.03;p.pulse+=0.06;
  const w=WEAPONS[p.type],ps=1+Math.sin(p.pulse)*0.12;
  ctx.scale(ps,ps);ctx.rotate(p.angle);ctx.strokeStyle=w.color;ctx.lineWidth=2;
  ctx.beginPath();for(let i=0;i<8;i++){const a=(Math.PI/4)*i,r=i%2===0?15:9;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
  ctx.closePath();ctx.stroke();ctx.fillStyle=w.color+'22';ctx.fill();ctx.rotate(-p.angle);
  ctx.fillStyle='#fff';ctx.font='bold 12px "Segoe UI"';ctx.textAlign='center';ctx.textBaseline='middle';
  const sym={double:'II',triple:'III',rapid:'⚡',spread:'✦',plasma:'◉',missile:'▲'};
  ctx.fillText(sym[p.type]||'?',0,1);ctx.restore();
}

function drawWeaponBar() {
  if(currentWeapon==='default'||weaponDuration<=0)return;
  const w=WEAPONS[currentWeapon],ratio=weaponTimer/weaponDuration;
  const barW=150,barH=5,bx=W/2-barW/2,by=H-26;
  ctx.fillStyle='rgba(255,255,255,0.08)';ctx.fillRect(bx,by,barW,barH);
  ctx.fillStyle=w.color;ctx.fillRect(bx,by,barW*ratio,barH);
  ctx.fillStyle='#fff';ctx.font='11px "Segoe UI"';ctx.textAlign='center';
  ctx.fillText(w.name+' Lv'+weaponLvl,W/2,by-5);
}

function drawTierBar() {
  const bx=16,by=H-20,barW=100,barH=5;
  const td=TIER_DATA[shipTier];
  const next=shipTier<5?TIER_THRESHOLDS[shipTier+1]:TIER_THRESHOLDS[5];
  const prev=TIER_THRESHOLDS[shipTier];
  const prog=shipTier>=5?1:(totalKills-prev)/(next-prev);
  ctx.fillStyle='rgba(255,255,255,0.06)';ctx.fillRect(bx,by,barW,barH);
  ctx.fillStyle=td.color;ctx.fillRect(bx,by,barW*Math.min(prog,1),barH);
  ctx.fillStyle=td.color;ctx.font='10px "Segoe UI"';ctx.textAlign='left';
  ctx.fillText(td.name+' ('+totalKills+')',bx,by-4);
}

function collides(a,b){return Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;}
function findClosestEnemy(bx,by){let cl=null,md=Infinity;const targets=boss?[boss,...enemies]:enemies;for(const e of targets){if(e.isBullet)continue;const d=(e.x-bx)**2+(e.y-by)**2;if(d<md){md=d;cl=e;}}return cl;}

function showGameOver() {
  gameOver=true;running=false;
  const ui=document.getElementById('ui');ui.style.display='block';
  ui.querySelector('h1').textContent='Game Over!';
  ui.querySelector('p').innerHTML=`Score: ${score} &nbsp;|&nbsp; Level: ${wave} &nbsp;|&nbsp; Ship: ${TIER_DATA[shipTier].name}`;
  ui.querySelector('button').textContent='Play Again';
  document.getElementById('hud').style.display='none';
}

function drawDamageFlash() {
  if(dmgFlashAlpha>0){ctx.save();ctx.fillStyle='rgba(255,0,0,'+dmgFlashAlpha+')';ctx.fillRect(0,0,W,H);ctx.restore();dmgFlashAlpha-=0.03;if(dmgFlashAlpha<0)dmgFlashAlpha=0;}
}

// ── MAIN LOOP ──
function loop(ts) {
  if(!running) return;
  const dt=Math.min((ts-frameTime)/16.67,2.5);
  frameTime=ts;tick++;

  if(invincible>0) invincible--;
  if(dying){deathTimer--;if(deathTimer<=0){dying=false;showGameOver();return;}}

  ctx.save();
  if(shakeAmount>0){ctx.translate((Math.random()-0.5)*shakeAmount,(Math.random()-0.5)*shakeAmount);shakeAmount*=0.88;if(shakeAmount<0.4)shakeAmount=0;}

  drawBackground();

  if(!dying){
    if(keys['ArrowLeft']||keys['a'])player.x-=player.speed;
    if(keys['ArrowRight']||keys['d'])player.x+=player.speed;
    if(keys['ArrowUp']||keys['w'])player.y-=player.speed;
    if(keys['ArrowDown']||keys['s'])player.y+=player.speed;
    player.x=Math.max(20,Math.min(W-20,player.x));
    player.y=Math.max(60,Math.min(H-20,player.y));
    const now=Date.now();
    if(keys[' ']&&now-lastShot>getFireRate()){shoot();lastShot=now;}
  }

  if(currentWeapon!=='default'){weaponTimer-=dt*16.67;if(weaponTimer<=0){currentWeapon='default';weaponLvl=1;weaponTimer=0;weaponDuration=0;updateHUD();}}

  bullets.forEach(b=>{
    if(b.homing){const t=findClosestEnemy(b.x,b.y);if(t){const dx=t.x-b.x,dy=t.y-b.y,d=Math.sqrt(dx*dx+dy*dy);if(d>0){b.vx+=(dx/d)*0.45;b.vy+=(dy/d)*0.45;}const s=Math.sqrt(b.vx*b.vx+b.vy*b.vy);if(s>9){b.vx=(b.vx/s)*9;b.vy=(b.vy/s)*9;}}}
    b.x+=b.vx;b.y+=b.vy;
  });
  bullets=bullets.filter(b=>b.y>-20&&b.y<H+20&&b.x>-20&&b.x<W+20);

  enemies.forEach(e=>{
    if(e.isBullet){e.x+=e.vx;e.y+=e.vy;return;}
    e.wobble+=e.wobbleSpeed;
    e.y+=e.speed;
    e.x+=Math.sin(e.wobble)*(e.wobbleAmp||1.2);
    e.x=Math.max(e.w/2+5, Math.min(W-e.w/2-5, e.x));

    if(e.type===5){
      e.shootTimer++;
      if(e.shootTimer>=150){
        e.shootTimer=0;
        const dx=player.x-e.x,dy=player.y-e.y,d=Math.sqrt(dx*dx+dy*dy)||1;
        enemies.push({x:e.x,y:e.y+e.h/2,w:6,h:6,speed:0,hp:1,maxHp:1,
          type:2,wobble:0,wobbleSpeed:0,wobbleAmp:0,isBoss:false,isBullet:true,
          vx:(dx/d)*3,vy:(dy/d)*3,shootTimer:0});
      }
    }
  });

  updateBoss();

  if(boss&&!boss.entering){
    for(let i=bullets.length-1;i>=0;i--){
      const b=bullets[i];
      if(Math.abs(b.x-boss.x)<boss.w/2+8&&Math.abs(b.y-boss.y)<boss.h/2+8){
        boss.hp-=(b.dmg||1);spawnParticles(b.x,b.y,'#ff4444',4);SFX.hit();
        if(!b.pierce)bullets.splice(i,1);
        if(boss.hp<=0){
          for(let e=0;e<5;e++){const ox=(Math.random()-0.5)*60,oy=(Math.random()-0.5)*40;spawnParticles(boss.x+ox,boss.y+oy,'#fbbf24',12);spawnParticles(boss.x+ox,boss.y+oy,'#ef4444',8);}
          spawnParticles(boss.x,boss.y,'#fff',10);SFX.explode();
          score+=200+Math.floor(wave/10)*100;shakeAmount=25;totalKills+=5;checkTierUp();
          boss=null;wave++;killCount=0;
          levelUpAlpha=1;levelUpText='BOSS DEFEATED!';levelUpSub=theme.name;
          SFX.levelUp();randomTheme();updateHUD();
          setTimeout(()=>{if(running)spawnWave();},1500);break;
        }
      }
    }
  }

  for(let i=bullets.length-1;i>=0;i--){
    for(let j=enemies.length-1;j>=0;j--){
      if(!bullets[i])break;
      if(collides(bullets[i],enemies[j])){
        const b=bullets[i];enemies[j].hp-=(b.dmg||1);
        spawnParticles(b.x,b.y,WEAPONS[b.type]?.color||'#00ffcc',4);
        if(!b.pierce)bullets.splice(i,1);
        if(enemies[j].hp<=0){
          const e=enemies[j];
          if(!e.isBullet){
            spawnParticles(e.x,e.y,ENEMY_COLORS[e.type]||'#a855f7',8);SFX.explode();
            score+=e.type===4?30:e.type===5?25:e.type===1?20:10;shakeAmount=4;
            totalKills++;checkTierUp();
            if(Math.random()<0.05)spawnPowerup(e.x,e.y);
            if(!boss){
              killCount++;
              const req=getKillsRequired();
              if(killCount>=req){
                killCount=0;wave++;
                levelUpAlpha=1;levelUpText='LEVEL '+wave;levelUpSub='';
                shakeAmount=10;SFX.levelUp();
                if(wave%10===0){enemies=[];setTimeout(()=>{if(running)spawnWave();},1200);}
                else spawnWave();
              }
            }
          } else { SFX.hit(); }
          enemies.splice(j,1);updateHUD();
        }
        if(!b?.pierce)break;
      }
    }
  }

  for(let i=enemies.length-1;i>=0;i--){
    const e=enemies[i];
    if(e.isBullet&&(e.x<-30||e.x>W+30||e.y<-30||e.y>H+30)){enemies.splice(i,1);continue;}
    if(!e.isBullet&&e.y>H+40){
      takeDamage(8);SFX.escaped();
      spawnParticles(e.x,H,'#ff6644',5);
      enemies.splice(i,1);continue;
    }
    if(!dying&&collides(player,e)){
      spawnParticles(e.x,e.y,'#ff4444',10);spawnParticles(e.x,e.y,'#fbbf24',5);
      enemies.splice(i,1);takeDamage(e.isBullet?12:20);
    }
  }

  if(!dying&&boss&&!boss.entering){
    if(Math.abs(player.x-boss.x)<boss.w/2+15&&Math.abs(player.y-boss.y)<boss.h/2+15){takeDamage(30);player.y=H-80;}
  }

  for(let i=powerups.length-1;i>=0;i--){
    const p=powerups[i];p.y+=p.speed;
    if(p.y>H+30){powerups.splice(i,1);continue;}
    if(!dying&&collides(player,p)){
      if(p.type===currentWeapon){weaponLvl=Math.min(weaponLvl+1,3);weaponTimer=12000;weaponDuration=12000;pickupTextValue=WEAPONS[p.type].name+' Lv'+weaponLvl+'!';}
      else{const pl=weaponLvl;currentWeapon=p.type;weaponLvl=pl>=2?2:1;weaponDuration=10000;weaponTimer=weaponDuration;pickupTextValue=WEAPONS[p.type].name+' Lv'+weaponLvl+'!';}
      pickupTextAlpha=1;pickupTextColor=WEAPONS[p.type].color;
      spawnParticles(p.x,p.y,WEAPONS[p.type].color,8);shakeAmount=4;SFX.pickup();
      powerups.splice(i,1);updateHUD();
    }
  }

  if(!boss&&enemies.filter(e=>!e.isBullet).length===0&&wave%10!==0) spawnWave();

  particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.life-=p.decay;p.vx*=0.97;p.vy*=0.97;});
  particles=particles.filter(p=>p.life>0);
  if(particles.length>200)particles.splice(0,particles.length-200);
  particles.forEach(p=>{ctx.globalAlpha=p.life;ctx.fillStyle=p.color;ctx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);});
  ctx.globalAlpha=1;

  drawPlayer();
  drawHpBar();
  bullets.forEach(drawBullet);
  enemies.forEach(drawEnemy);
  drawBoss();
  powerups.forEach(drawPowerup);
  drawWeaponBar();
  drawTierBar();
  drawDamageFlash();

  if(bossWarningAlpha>0){ctx.save();ctx.globalAlpha=bossWarningAlpha*(0.5+Math.sin(bossWarningAlpha*20)*0.5);ctx.fillStyle='#ef4444';ctx.font='bold 42px "Segoe UI"';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('⚠ BOSS INCOMING! ⚠',W/2,H/2);ctx.restore();bossWarningAlpha-=0.008;if(bossWarningAlpha<0)bossWarningAlpha=0;}
  if(pickupTextAlpha>0){ctx.save();ctx.globalAlpha=pickupTextAlpha;ctx.fillStyle=pickupTextColor;ctx.font='bold 30px "Segoe UI"';ctx.textAlign='center';ctx.fillText(pickupTextValue,W/2,H/2+50);if(shipTier>0){ctx.font='16px "Segoe UI"';ctx.fillStyle=TIER_DATA[shipTier].color;ctx.fillText('Ship: '+TIER_DATA[shipTier].name+' '+TIER_DATA[shipTier].stars,W/2,H/2+76);}ctx.restore();pickupTextAlpha-=0.016;}
  if(levelUpAlpha>0){ctx.save();ctx.globalAlpha=levelUpAlpha;ctx.fillStyle=levelUpText.includes('BOSS')?'#fbbf24':'#fff';ctx.font=`bold ${levelUpText.includes('BOSS')?52:48}px "Segoe UI"`;ctx.textAlign='center';ctx.textBaseline='middle';const sc=1+(1-levelUpAlpha)*0.2;ctx.translate(W/2,H/2-50);ctx.scale(sc,sc);ctx.fillText(levelUpText,0,0);if(levelUpSub){ctx.font='18px "Segoe UI"';ctx.fillStyle=theme.accent;ctx.fillText(levelUpSub,0,36);}ctx.restore();levelUpAlpha-=0.014;if(levelUpAlpha<0)levelUpAlpha=0;}

  ctx.restore();
  requestAnimationFrame(loop);
}
