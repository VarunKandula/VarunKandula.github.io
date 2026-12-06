(() => {
  'use strict';

  const demo = document.querySelector('[data-detection-demo]');
  if (!demo) return;

  // A hand-authored explanatory sequence, not recorded poses or model output.
  const duration = 18000;
  const phases = [
    { name: 'capture', start: 0, preview: 0, label: 'Monitoring', detail: 'Posture is tracked across local frames.' },
    { name: 'detect', start: 3000, preview: 4200, label: 'Candidate fall', detail: 'A rapid change in posture starts a confirmation window.' },
    { name: 'confirm', start: 5000, preview: 10000, label: 'Confirming', detail: '' },
    { name: 'alert', start: 15000, preview: 16000, label: 'Caregiver alert', detail: 'The illustrated event is confirmed; a notification follows.' }
  ];
  const poses = [
    {
      head: [300, 123], neck: [300, 143], leftShoulder: [286, 148], rightShoulder: [314, 148],
      leftElbow: [279, 171], rightElbow: [321, 171], leftWrist: [275, 194], rightWrist: [325, 194],
      hip: [300, 197], leftKnee: [290, 230], rightKnee: [312, 230], leftAnkle: [285, 264], rightAnkle: [318, 264]
    },
    {
      head: [343, 177], neck: [332, 193], leftShoulder: [323, 192], rightShoulder: [342, 203],
      leftElbow: [331, 216], rightElbow: [363, 217], leftWrist: [350, 234], rightWrist: [384, 229],
      hip: [309, 228], leftKnee: [289, 246], rightKnee: [335, 249], leftAnkle: [279, 266], rightAnkle: [355, 267]
    },
    {
      head: [344, 250], neck: [363, 252], leftShoulder: [365, 245], rightShoulder: [365, 259],
      leftElbow: [383, 244], rightElbow: [385, 264], leftWrist: [401, 247], rightWrist: [405, 265],
      hip: [408, 253], leftKnee: [437, 250], rightKnee: [439, 263], leftAnkle: [469, 255], rightAnkle: [474, 267]
    }
  ];

  const controls = demo.querySelector('[data-demo-controls]');
  const playButton = demo.querySelector('[data-demo-play]');
  const playLabel = demo.querySelector('[data-play-label]');
  const playIcon = demo.querySelector('[data-play-icon]');
  const timeline = demo.querySelector('[data-demo-timeline]');
  const timeLabel = demo.querySelector('[data-demo-time]');
  const stateLabel = demo.querySelector('[data-demo-state]');
  const detailLabel = demo.querySelector('[data-demo-detail]');
  const bounds = demo.querySelector('[data-track-box]');
  const joints = Array.from(demo.querySelectorAll('[data-joint]'));
  const bones = Array.from(demo.querySelectorAll('[data-bone]'));
  const stageButtons = Array.from(demo.querySelectorAll('[data-stage]'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let elapsed = 0;
  let lastFrame = null;
  let frame = 0;
  let playRequested = false;
  let hasStarted = false;
  let visible = false;
  let printing = false;

  const formatTime = (milliseconds) => `0:${String(Math.floor(milliseconds / 1000)).padStart(2, '0')}`;
  const currentPhase = () => phases.reduce((index, phase, i) => elapsed >= phase.start ? i : index, 0);
  const canPlay = () => playRequested && visible && !document.hidden && !printing && !reducedMotion.matches;
  const smooth = (value) => value * value * (3 - 2 * value);

  function poseAt(time) {
    const progress = Math.max(0, Math.min(2, (time - 3000) / 1000));
    const index = Math.min(1, Math.floor(progress));
    const amount = smooth(progress - index);
    return Object.fromEntries(Object.keys(poses[0]).map((joint) => [joint,
      poses[index][joint].map((value, axis) => value + (poses[index + 1][joint][axis] - value) * amount)
    ]));
  }

  function drawPose() {
    // Reduced motion uses discrete poses, including while scrubbing the timeline.
    const pose = reducedMotion.matches
      ? poses[currentPhase() === 0 ? 0 : currentPhase() === 1 ? 1 : 2]
      : poseAt(elapsed);
    joints.forEach((joint) => {
      const [x, y] = pose[joint.dataset.joint];
      joint.setAttribute('cx', x.toFixed(2));
      joint.setAttribute('cy', y.toFixed(2));
    });
    bones.forEach((bone) => {
      bone.setAttribute('d', bone.dataset.bone.split(':').map((joint, index) =>
        `${index ? 'L' : 'M'}${pose[joint].map((value) => value.toFixed(2)).join(' ')}`
      ).join(' '));
    });
    const points = Object.values(pose);
    const left = Math.min(...points.map(([x]) => x)) - 13;
    const right = Math.max(...points.map(([x]) => x)) + 12;
    const top = Math.min(...points.map(([, y]) => y)) - 18;
    const bottom = Math.min(278, Math.max(...points.map(([, y]) => y)) + 9);
    bounds.setAttribute('d', `M${left} ${top + 12}V${top}H${left + 12} M${right - 12} ${top}H${right}V${top + 12} M${right} ${bottom - 12}V${bottom}H${right - 12} M${left + 12} ${bottom}H${left}V${bottom - 12}`);
  }

  function render() {
    const phaseIndex = currentPhase();
    const phase = phases[phaseIndex];
    demo.dataset.phase = phase.name;
    demo.dataset.playing = String(canPlay());
    stateLabel.textContent = phase.label;
    detailLabel.textContent = phaseIndex === 2
      ? `Still on the floor · ${Math.floor((elapsed - 5000) / 1000)} / 10 s confirmation`
      : phase.detail;
    const label = reducedMotion.matches ? 'Next stage' : canPlay() ? 'Pause' : elapsed >= duration ? 'Replay' : 'Play';
    playLabel.textContent = label;
    playButton.setAttribute('aria-label', reducedMotion.matches
      ? 'Show the next stage of the illustrative detection sequence'
      : `${label} the illustrative detection sequence`);
    playIcon.setAttribute('d', canPlay() ? 'M5 3v10M11 3v10' : 'm5 3 7 5-7 5Z');
    timeline.value = String(Math.round(elapsed));
    timeline.setAttribute('aria-valuetext', `${formatTime(elapsed)} of 0:18, ${phase.label}`);
    timeLabel.textContent = `${formatTime(elapsed)} / 0:18`;
    stageButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === phaseIndex)));
    drawPose();
  }

  function tick(now) {
    frame = 0;
    if (!canPlay()) { lastFrame = null; return; }
    if (lastFrame !== null) elapsed = Math.min(duration, elapsed + now - lastFrame);
    lastFrame = now;
    if (elapsed >= duration) playRequested = false;
    render();
    if (canPlay()) frame = requestAnimationFrame(tick);
    else lastFrame = null;
  }

  function syncPlayback() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = null;
    render();
    if (canPlay()) frame = requestAnimationFrame(tick);
  }

  function seek(time) {
    hasStarted = true;
    playRequested = false;
    elapsed = Math.max(0, Math.min(duration, time));
    syncPlayback();
  }

  playButton.addEventListener('click', () => {
    hasStarted = true;
    if (reducedMotion.matches) {
      seek(phases[(currentPhase() + 1) % phases.length].preview);
      return;
    }
    if (elapsed >= duration) elapsed = 0;
    playRequested = !playRequested;
    syncPlayback();
  });
  timeline.addEventListener('input', () => seek(Number(timeline.value)));
  stageButtons.forEach((button, index) => button.addEventListener('click', () => seek(phases[index].preview)));
  document.addEventListener('visibilitychange', syncPlayback);
  reducedMotion.addEventListener('change', () => { playRequested = false; syncPlayback(); });
  window.addEventListener('beforeprint', () => { printing = true; syncPlayback(); });
  window.addEventListener('afterprint', () => { printing = false; syncPlayback(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      if (visible && !hasStarted && !reducedMotion.matches) {
        hasStarted = true;
        playRequested = true;
      }
      syncPlayback();
    }, { threshold: [0, 0.25] }).observe(demo);
  } else {
    // Keep explicit playback available when viewport observation is unavailable.
    visible = true;
  }

  controls.hidden = false;
  render();
})();
