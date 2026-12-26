"use strict";
const spectrum = (() => {
  const wallpaper = document.querySelector(".wallpaper");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const bands = [[45,220],[220,2200],[2200,12500]];
  let context, source, frame, layer;
  function stop() {
    cancelAnimationFrame(frame);
    source?.disconnect();
    source = null;
    if (layer) {
      const old = layer;
      old.classList.remove("active");
      setTimeout(() => old.remove(),700);
      layer = null;
    }
  }
  function prepare(audio) {
    if (motion.matches || !window.AudioContext) return;
    try {
      context ||= new AudioContext();
      context.resume().catch(()=>{});
      audio.crossOrigin = "anonymous";
    } catch { /* Keep normal playback available. */ }
  }
  function start(audio,image) {
    if (motion.matches) return;
    layer = document.createElement("div");
    layer.className = "spectrum";
    // Blurring the actual artwork preserves its palette even across origins.
    const lights = bands.map(() => {
      const light = document.createElement("div");
      light.append(image.cloneNode(false));
      layer.append(light);
      return light;
    });
    wallpaper.append(layer);
    let analyser, bins;
    if (audio.crossOrigin && context?.state === "running") {
      try {
        const node = context.createAnalyser();
        node.fftSize = 2048;
        node.smoothingTimeConstant = .65;
        node.minDecibels = -85;
        node.maxDecibels = -22;
        source = context.createMediaElementSource(audio);
        source.connect(context.destination);
        source.connect(node);
        analyser = node;
        bins = new Uint8Array(node.frequencyBinCount);
      } catch { /* Use playback time when analysis is unavailable. */ }
    }
    const levels = [0,0,0];
    let last = -Infinity;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now-last < 33 || motion.matches) return;
      last = now;
      layer.classList.add("active");
      analyser?.getByteFrequencyData(bins);
      const time = audio.currentTime;
      bands.forEach(([low,high],i) => {
        let energy = 0;
        if (analyser) {
          const scale = analyser.fftSize / context.sampleRate;
          const start = Math.ceil(low*scale);
          const end = Math.min(bins.length,Math.ceil(high*scale));
          for (let j=start;j<end;j++) energy += (bins[j]/255)**2;
          energy = Math.min(1,Math.sqrt(energy/(end-start))*1.45);
        } else {
          energy = .45 + .22*Math.sin(time*(1.3+i*.2)+i*2) + .12*Math.sin(time*3+i);
        }
        levels[i] += (energy-levels[i])*(energy>levels[i] ? .56 : .16);
        lights[i].style.opacity = .18 + .82*levels[i];
        lights[i].style.transform = 'scale(' + (.78 + levels[i]*.48) + ')';
      });
    }
    layer.getBoundingClientRect();
    draw(performance.now());
  }
  return {prepare,start,stop};
})();
