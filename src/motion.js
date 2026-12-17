import { setupPaint, footage } from "./paint.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
const $ = (s) => document.querySelector(s);
const asset = "/parkpilot/static/app/";
export const cinema = `<div class="cinema">
 ${footage()}
 <div class="fade"></div><div class="shade"></div>
 <div class="ignition" aria-hidden="true"><img alt="" src="${asset}p.svg">ParkPilot</div>
 </div>
 <button class="transport" type="button"><span>Replay intro</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><path fill="currentColor" d="m10 8 6 4-6 4z"/></svg></button>`;
export const route = `<div class="route-art" aria-hidden="true">
<svg viewBox="0 0 1140 172" fill="none">
<defs><pattern id="bays" width="50" height="65" patternUnits="userSpaceOnUse"><path d="M1 0V61H49V0" stroke="#c9d1e9" stroke-opacity=".25" stroke-width="2"/></pattern></defs>
<path fill="url(#bays)" d="M0 0H700V62H0zM850 0H1140V62H850z"/>
<path d="M0 122H1140" stroke="#fff" stroke-opacity=".18" stroke-width="2" stroke-dasharray="18 14"/>
<path class="destination" stroke="#ffda20" stroke-width="3" d="M751 77V6H819V77"/>
<text x="866" y="102" fill="#fff" font-size="19" font-family="Space">B07</text>
<path id="drive-path" d="M36 122H704Q785 122 785 42" stroke="#ffda20" stroke-width="3"/>
<g class="mini-car"><rect x="-36" y="-18" width="72" height="36" rx="10" fill="#ffda20" stroke="#131416" stroke-width="3"/><path d="M-23 -12L-15 -9H7L16 -13V13L7 9H-15L-23 12Z" fill="#17191f"/><rect x="-13" y="-10" width="18" height="20" rx="4" fill="#ffda20"/><path d="M30 -11V-5M30 5V11" stroke="white" stroke-width="4"/></g>
</svg></div>`;
function arrival(reduced) {
  const video = $(".cinema video"),
    btn = $(".transport"),
    title = btn.querySelector("span");
  const phone = matchMedia("(max-width:680px)");
  video.muted = true;
  const matchMovie = setupPaint($(".showroom"), reduced);
  const intro = gsap
    .timeline({ paused: true })
    .fromTo(
      ".ignition",
      { autoAlpha: 1 },
      { autoAlpha: 0, duration: 0.78, ease: "power2.inOut" },
      0.14,
    )
    .fromTo(
      ".ignition img",
      { x: -34, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.42 },
      0,
    )
    .fromTo(
      ".street-grid",
      { autoAlpha: 0 },
      { autoAlpha: 0.82, duration: 1.1 },
      phone.matches ? 0.35 : 1.82,
    )
    .fromTo(".fade", { opacity: 0 }, { opacity: 1, duration: 1.35 }, 1.58)
    .fromTo(
      ".copy .eyebrow",
      { opacity: 0, x: -18 },
      { opacity: 1, x: 0, duration: 0.5 },
      phone.matches ? 0.47 : 1.92,
    )
    .fromTo(
      ".line b",
      { yPercent: 110 },
      { yPercent: 0, stagger: 0.14, duration: 0.91, ease: "power4.out" },
      phone.matches ? 0.66 : 2.12,
    )
    .fromTo(
      ".copy p",
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.65 },
      phone.matches ? 1.1 : 2.69,
    )
    .to({}, { duration: 0.7 }, 3.34);
  let playing = false,
    raf = 0,
    timeout;
  function sync() {
    const t = video.currentTime / (video.duration || 4.02),
      u = Math.max(0, Math.min(1, (t - 0.34) / 0.66));
    video.style.setProperty("--pan", -17 - 17.2 * u * u * (3 - 2 * u) + "%");
    intro.time(video.currentTime);
    btn.style.setProperty("--progress", t * 100 + "%");
    if (playing) raf = requestAnimationFrame(sync);
  }
  function stop() {
    playing = false;
    clearTimeout(timeout);
    cancelAnimationFrame(raf);
    video.pause();
    video.style.setProperty("--pan", "-34.2%");
    video.style.opacity = 0;
    $(".cinema").classList.add("parked");
    intro.progress(1);
    btn.classList.remove("playing");
    title.textContent = "Replay intro";
  }
  async function play() {
    matchMovie();
    playing = true;
    video.currentTime = 0;
    video.style.opacity = 1;
    $(".cinema").classList.remove("parked");
    title.textContent = "Skip intro";
    btn.classList.add("playing");
    intro.time(0);
    sync();
    timeout = setTimeout(stop, 7000);
    try {
      await video.play();
    } catch {
      stop();
    }
  }
  video.onended = stop;
  video.onerror = stop;
  video.querySelector("source:last-child").onerror = stop;
  btn.onclick = () => (playing ? stop() : play());
  if (
    reduced ||
    navigator.connection?.saveData ||
    location.hash ||
    scrollY > 0 ||
    performance.getEntriesByType("navigation")[0]?.type === "back_forward"
  )
    stop();
  else play();
  const leave = () => {
    if (playing && scrollY > innerHeight * 0.35) stop();
  };
  window.addEventListener("scroll", leave, { passive: true });
  window.addEventListener(
    "pagehide",
    () => {
      stop();
      window.removeEventListener("scroll", leave);
    },
    { once: true },
  );
}
// Only track a pointer while it is above a card. CSS rotate is independent
// of the section's GSAP entrance transform.
function depth(main) {
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  if (!fine.matches || navigator.hardwareConcurrency <= 2) return;
  const controller = new AbortController();
  let frame, active;
  function reset() {
    cancelAnimationFrame(frame);
    if (!active) return;
    for (const key of [
      "--depth",
      "--photo-x",
      "--photo-y",
      "--spot-x",
      "--spot-y",
    ])
      active.style.removeProperty(key);
    active = null;
  }
  function move(e) {
    const card = e.target.closest(
      ".sections article,.access-photo,.work .grid article,.work .columns>div:first-child article",
    );
    if (active !== card) reset();
    if (!card) return;
    active = card;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const box = card.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5,
        y = (e.clientY - box.top) / box.height - 0.5;
      card.style.setProperty(
        "--depth",
        [-y, x, 0, Math.hypot(x, y) * 7 + "deg"].join(" "),
      );
      card.style.setProperty("--spot-x", (x + 0.5) * 100 + "%");
      card.style.setProperty("--spot-y", (y + 0.5) * 100 + "%");
      card.style.setProperty("--photo-x", x * 16 + "px");
      card.style.setProperty("--photo-y", y * 16 + "px");
    });
  }
  const options = { signal: controller.signal, passive: true };
  main.addEventListener("pointermove", move, options);
  main.addEventListener("pointerleave", reset, options);
  window.addEventListener("scroll", reset, options);
  return () => {
    reset();
    controller.abort();
  };
}

export function animate(home, reduced, main) {
  const ctx = gsap.context(() => {
    if (home) arrival(reduced);
    if (reduced) return;
    const cleanup = depth(main);
    if (!home) {
      if ($(".access")) {
        gsap.from(".access-photo", {
          rotationY: 7,
          transformOrigin: "left center",
          opacity: 0.4,
          duration: 0.82,
          ease: "power3.out",
        });
        gsap.from(".access-content > *", {
          opacity: 0.15,
          y: 20,
          stagger: 0.06,
          duration: 0.62,
          ease: "power3.out",
        });
      }
      return cleanup;
    }
    gsap.from("header .logo, header nav a,header .row .row", {
      opacity: 0,
      y: -12,
      duration: 0.65,
      stagger: 0.055,
      ease: "power3.out",
    });
    gsap.from("#find,.supply", {
      y: 22,
      opacity: 0.24,
      duration: 0.76,
      stagger: 0.12,
      ease: "power3.out",
    });
    const track = $("#drive-path"),
      length = track.getTotalLength();
    track.style.strokeDasharray = length;
    const drive = { progress: 0 };
    function update() {
      const d = drive.progress * length,
        p = track.getPointAtLength(d),
        next = track.getPointAtLength(Math.min(length, d + 1)),
        prev = track.getPointAtLength(Math.max(0, d - 1));
      $(".mini-car").setAttribute(
        "transform",
        `translate(${p.x} ${p.y}) rotate(${(Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI})`,
      );
      track.style.strokeDashoffset = length - d;
    }
    update();
    gsap.to(drive, {
      progress: 1,
      ease: "none",
      onUpdate: update,
      scrollTrigger: {
        trigger: ".route-art",
        start: "top 95%",
        end: "center 38%",
        scrub: 0.6,
      },
    });
    for (const section of document.querySelectorAll("section")) {
      gsap.from(section.querySelectorAll("h2,article,details,.prices"), {
        opacity: 0,
        y: 32,
        transformPerspective: 1050,
        rotationX: -7,
        transformOrigin: "center bottom",
        clearProps: "transform,opacity,transformOrigin",
        ease: "power3.out",
        stagger: 0.09,
        duration: 0.85,
        scrollTrigger: { trigger: section, start: "top 90%", once: true },
      });
    }
    gsap.from(".route-art", {
      rotationX: 28,
      transformPerspective: 1100,
      ease: "none",
      scrollTrigger: {
        trigger: ".route-art",
        start: "top bottom",
        end: "center center",
        scrub: 0.5,
      },
    });
    for (const card of document.querySelectorAll("#locations article")) {
      gsap.fromTo(
        card,
        { "--image-y": "-5%" },
        {
          "--image-y": "5%",
          ease: "none",
          scrollTrigger: {
            trigger: card,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        },
      );
    }
    gsap.to(".cinema", {
      yPercent: 10,
      ease: "none",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    return cleanup;
  }, main);
  window.addEventListener(
    "pagehide",
    (e) => {
      if (!e.persisted) ctx.revert();
    },
    { once: true },
  );
}
