(() => {
  "use strict";
  const grid = document.getElementById("grid");
  const instances = [];
  let size = 90;
  let speed = 1;
  let timer = 0;

  function card(meta) {
    const el = document.createElement("section");
    el.className = "card";
    el.innerHTML = `<h2>${meta.label}</h2><p class="blurb">${meta.blurb}</p><div class="mount tk-card-stage" data-type="${meta.id}"></div>`;
    grid.appendChild(el);
    const mount = el.querySelector(".mount");
    const inst = Trackers.create(mount, {
      type: meta.id,
      theme: "auto",
      size: size,
      expectedUnits: 240,
      picker: false
    });
    instances.push({ meta, inst, mount });
  }
  Trackers.types.forEach(card);

  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }

  function startAll() {
    stopTimer();
    instances.forEach(({ inst }) => inst.start({ expectedUnits: 240 }));
    let units = 0;
    const sample = "A quiet courtyard fills with rain as a lantern swings over wet stone and the camera drifts closer. ";
    let buf = "";
    // brief loading, then thinking, then writing
    setTimeout(() => instances.forEach(({ inst }) => inst.phase("thinking")), 400 / speed);
    setTimeout(() => {
      instances.forEach(({ inst }) => inst.phase("writing"));
      timer = setInterval(() => {
        const chunk = sample.split(" ").slice(0, Math.max(1, Math.round(3 * speed))).join(" ") + " ";
        buf += chunk;
        units = (buf.trim().match(/\S+/g) || []).length;
        const tokens = Math.max(units, Math.round(buf.length / 4));
        instances.forEach(({ inst }) => inst.update({ units, tokens, text: buf }));
        if (units >= 240) { stopTimer(); instances.forEach(({ inst }) => inst.done()); }
      }, Math.max(40, 90 / speed));
    }, 900 / speed);
  }

  document.getElementById("btnStart").onclick = startAll;
  document.getElementById("btnStop").onclick = () => { stopTimer(); instances.forEach(({ inst }) => inst.stop()); };
  document.getElementById("btnError").onclick = () => { stopTimer(); instances.forEach(({ inst }) => inst.error()); };
  document.getElementById("btnDone").onclick = () => { stopTimer(); instances.forEach(({ inst }) => inst.done()); };
  document.getElementById("selSpeed").onchange = (e) => { speed = Number(e.target.value) || 1; };
  document.getElementById("selTheme").onchange = (e) => {
    document.documentElement.setAttribute("data-theme", e.target.value);
    instances.forEach(({ inst }) => inst.setTheme("auto"));
  };
  function applySize(n, fromSlider) {
    n = Number(n);
    if (!isFinite(n) || n <= 0) n = 90;
    if (n < 16) n = 16;
    if (n > 2048) n = 2048;
    size = Math.round(n);
    document.documentElement.style.setProperty("--demo-size", size + "px");
    const rng = document.getElementById("rngSize");
    const num = document.getElementById("numSize");
    if (num) num.value = String(size);
    if (rng) {
      const clamped = Math.max(40, Math.min(600, size));
      if (fromSlider || Number(rng.value) !== clamped) rng.value = String(clamped);
    }
    instances.forEach(({ inst }) => inst.setSize(size));
  }
  document.documentElement.style.setProperty("--demo-size", size + "px");
  document.getElementById("rngSize").oninput = (e) => applySize(e.target.value, true);
  document.getElementById("numSize").onchange = (e) => applySize(e.target.value, false);
  document.getElementById("numSize").onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); applySize(e.target.value, false); }
  };

  function seek(units) {
    stopTimer();
    units = Math.max(1, Number(units) || 144);
    const text = Array(units + 1).join("word ");
    instances.forEach(({ inst }) => {
      inst.start({ expectedUnits: 240 });
      inst.phase("writing");
      inst.update({ units, tokens: Math.round(units * 1.5), text, rate: 50 });
    });
  }
  window.__tinker = { instances, startAll, seek, setSize: applySize, getSize: () => size };
})();
