'use strict';

const NEW_YEAR = Date.parse("2027-01-01T00:00:00+03:00");
const root = document.documentElement;
const movement = matchMedia("(prefers-reduced-motion: reduce)");
const moscowHour = new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Moscow",hour:"numeric",hourCycle:"h23"});
const plurals = new Intl.PluralRules("ru");
const clockUnits = [
  {one:"день",few:"дня",many:"дней"},
  {one:"час",few:"часа",many:"часов"},
  {one:"минута",few:"минуты",many:"минут"},
  {one:"секунда",few:"секунды",many:"секунд"},
];
let music=null, musicOn=false;
let quiet=false;
try { quiet = localStorage.getItem("frost-effects") === "off"; } catch {}

function preference() {
  root.dataset.motion = quiet || movement.matches ? "off" : "on";
  for (const control of document.querySelectorAll("[data-effects]")) {
    control.textContent = quiet ? "Включить эффекты" : "Выключить эффекты";
    control.setAttribute("aria-pressed",String(quiet));
  }
}

function updateResidence() {
  if (document.hidden) return;
  const now = new Date();
  const hour = Number(moscowHour.format(now));
  root.dataset.daypart = hour < 6 || hour >= 18 ? "evening" : hour < 11 ? "morning" : "day";
  for (const clock of document.querySelectorAll("[data-clock]")) {
    const target = clock.dataset.clock === "new-year" ? NEW_YEAR : Date.parse(clock.dataset.clock);
    if (!Number.isFinite(target)) continue;
    const seconds = Math.ceil((target - now.getTime()) / 1000);
    if (seconds <= 0) {
      const message=clock.dataset.clock === "new-year" ? "С Новым 2027 годом!" : "Жеребьёвку скоро запустит организатор";
      if (clock.textContent!==message) clock.textContent=message;
      clock.toggleAttribute("data-elapsed",true);
      continue;
    }
    const chunks=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
    if (!clock.firstElementChild) {
      clock.textContent="";
      clock.removeAttribute("data-elapsed");
      for (let index=0;index<clockUnits.length;index++) {
        const part=document.createElement("span");
        const number=document.createElement("b");
        part.append(number,document.createTextNode(""));
        clock.append(part);
      }
    }
    Array.from(clock.children).forEach((part,index)=>{
      const value=String(chunks[index]).padStart(2,"0");
      if (part.firstElementChild.textContent!==value) {
        part.firstElementChild.textContent=value;
        part.lastChild.data=clockUnits[index][plurals.select(chunks[index])]??clockUnits[index].many;
      }
    });
  }
}

function updateMusicControls() {
  const active=musicOn || (music && !music.paused);
  for (const control of document.querySelectorAll("[data-music]")) {
    control.textContent=active?"Выключить музыку":"Включить музыку";
    control.setAttribute("aria-pressed",String(!!active));
    control.toggleAttribute("data-music-prompt",musicEnabled&&musicNeedsGesture&&!active);
  }
}

let musicEnabled=true;
let musicNeedsGesture=false;
let playAttempt=0;
try { musicEnabled=localStorage.getItem("frost-music")!=="off"; } catch {}

async function playMusic() {
  if (!musicEnabled || document.hidden || (music && !music.paused)) return;
  if (!music) {
    music=new Audio("./assets/first-snow.mp3");
    music.loop=true;
    music.volume=.5;
    music.addEventListener("loadedmetadata",()=>{
      try {
        const position=Number(sessionStorage.getItem("frost-position"));
        if (position>0 && position<music.duration) music.currentTime=position;
      } catch {}
    },{once:true});
  }
  const attempt=++playAttempt;
  try {
    const playback=music.play();
    updateMusicControls();
    await playback;
    if (attempt===playAttempt) musicNeedsGesture=false;
  } catch (error) {
    if (attempt===playAttempt) musicNeedsGesture=error?.name==="NotAllowedError";
  }
  if (attempt===playAttempt) {
    musicOn=!music.paused;
    updateMusicControls();
  }
}

function pauseMusic() {
  ++playAttempt;
  music?.pause();
  musicOn=false;
  updateMusicControls();
}

function toggleMusic() {
  musicEnabled=!music || music.paused;
  try { localStorage.setItem("frost-music",musicEnabled?"on":"off"); } catch {}
  if (musicEnabled) void playMusic();
  else {
    musicNeedsGesture=false;
    pauseMusic();
  }
}

function setVisibility() {
  root.toggleAttribute("data-inactive",document.hidden);
  if (document.hidden) pauseMusic();
  else void playMusic();
  updateResidence();
}

window.addEventListener("pagehide",()=>{
  if (music) {
    try { sessionStorage.setItem("frost-position",String(music.currentTime)); } catch {}
    pauseMusic();
  }
});
window.addEventListener("pageshow",()=>{ if (music?.paused) void playMusic(); });
function resumeMusicOnInteraction(event) {
  if (event.isTrusted && !event.repeat && !event.target.closest?.("[data-music]")) void playMusic();
}
document.addEventListener("click",resumeMusicOnInteraction,true);
document.addEventListener("keydown",resumeMusicOnInteraction,true);

function tapSanta(control) {
  if (root.dataset.motion==="off") return;
  control.classList.remove("santa-tap");
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if (control.isConnected) control.classList.add("santa-tap");
  }));
  navigator.vibrate?.(18);
}

document.addEventListener("click",event=>{
  const control=event.target.closest("[data-effects], [data-music], [data-santa]");
  if (!control) return;
  if (control.hasAttribute("data-effects")) {
    quiet=!quiet;
    try { localStorage.setItem("frost-effects",quiet?"off":"on"); } catch {}
    preference();
  } else if (control.hasAttribute("data-music")) toggleMusic();
  else tapSanta(control);
});
document.addEventListener("visibilitychange",setVisibility);
movement.addEventListener?.("change",preference);
preference();
setVisibility();
setInterval(updateResidence,1000);

const vpnDialog = document.querySelector("#vpn-registration");
if (vpnDialog) {
  let registrationUrl;
  for (const link of document.querySelectorAll("[data-vpn-registration]")) {
    link.addEventListener("click",event=>{
      event.preventDefault();
      registrationUrl=link.href;
      vpnDialog.returnValue="";
      vpnDialog.showModal();
    });
  }
  vpnDialog.addEventListener("close",()=>{
    if (vpnDialog.returnValue==="yes") window.location.assign(registrationUrl);
  });
}
