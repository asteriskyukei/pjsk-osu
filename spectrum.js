"use strict";
const spectrum = (() => {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden","true");
  canvas.className = "spectrum";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const devices = navigator.mediaDevices;
  const handle = crypto.randomUUID?.();
  const canShare = handle && devices?.setCaptureHandleConfig && devices.getDisplayMedia;
  if (canShare) devices.setCaptureHandleConfig({handle,permittedOrigins:[location.origin]});
  let context, source, analyser, frame, stream, control, current;
  function disconnect() {
    cancelAnimationFrame(frame);
    canvas.classList.remove("active");
    source?.disconnect();
    analyser?.disconnect();
    source = analyser = null;
  }
  function release() {
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
  }
  function stop(switching = false) {
    current = null;
    disconnect();
    control?.remove();
    if (!switching) release();
  }
  function visualize(node,direct) {
    disconnect();
    source = node;
    if (direct) source.connect(context.destination);
    analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = .78;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -16;
    source.connect(analyser);
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const colors = getComputedStyle(document.documentElement);
    const gradient = ctx.createLinearGradient(0,0,0,160);
    gradient.addColorStop(0,colors.getPropertyValue("--accent"));
    gradient.addColorStop(1,colors.getPropertyValue("--brand"));
    let last = 0;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now-last < 32) return;
      last = now;
      canvas.classList.toggle("active",!motion.matches);
      if (motion.matches) return;
      const width = canvas.clientWidth;
      if (canvas.width !== width) canvas.width = width;
      ctx.clearRect(0,0,width,160);
      ctx.fillStyle = gradient;
      analyser.getByteFrequencyData(bins);
      const count = Math.min(100,Math.floor(width/7));
      const step = width/count;
      let start = 2;
      for (let i=0;i<count;i++) {
        const end = Math.max(start+1,Math.round(15000*analyser.fftSize/context.sampleRate*((i+1)/count)**2));
        let peak = 0;
        for (let j=start;j<Math.min(end,bins.length);j++) peak = Math.max(peak,bins[j]);
        start = end;
        const height = 152*(peak/255)**2;
        if (height > 1) {
          ctx.beginPath();
          ctx.roundRect(i*step+step*.18,160-height,step*.64,height,4);
          ctx.fill();
        }
      }
    }
    frame = requestAnimationFrame(draw);
  }
  canvas.height = 160;
  function offer(audio,parent) {
    if (!canShare || motion.matches || !context) return;
    const button = document.createElement("button");
    control = button;
    button.type = "button";
    button.textContent = t("spectrum");
    button.title = t("shareHint");
    parent.after(button);
    button.onclick = async () => {
      if (stream) {
        disconnect();
        release();
        button.textContent = t("spectrum");
        return;
      }
      button.disabled = true;
      let capture;
      try {
        context.resume().catch(()=>{});
        capture = await devices.getDisplayMedia({preferCurrentTab:true,video:true,audio:{suppressLocalAudioPlayback:false}});
        const video = capture.getVideoTracks()[0];
        video.enabled = false;
        if (current !== audio || video.getCaptureHandle?.()?.handle !== handle || !capture.getAudioTracks().length) throw Error();
        stream = capture;
        visualize(context.createMediaStreamSource(stream),false);
        button.textContent = t("endShare");
        for (const track of stream.getTracks()) track.onended = () => {
          if (stream !== capture) return;
          disconnect();
          release();
          control.textContent = t("spectrum");
        };
      } catch {
        capture?.getTracks().forEach(track=>track.stop());
        if (stream === capture) stream = null;
        button.textContent = t("shareHint");
      } finally { button.disabled = false; }
    };
    if (stream) {
      button.textContent = t("endShare");
      visualize(context.createMediaStreamSource(stream),false);
    }
  }
  function prepare(audio,parent) {
    current = audio;
    if (!ctx || motion.matches || !window.AudioContext) { release(); return; }
    try {
      context ||= new AudioContext();
      context.resume().catch(()=>{});
      if (stream) { offer(audio,parent); return; }
      audio.crossOrigin = "anonymous";
      audio.addEventListener("playing",() => {
        if (current !== audio || !audio.crossOrigin || context.state !== "running") return;
        visualize(context.createMediaElementSource(audio),true);
      },{once:true});
    } catch { release(); }
  }
  return {prepare,stop,offer};
})();
