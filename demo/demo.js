(() => {
  "use strict";
  const grid = document.getElementById("grid");
  const instances = [];
  let size = 180;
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
  document.getElementById("selSize").onchange = (e) => {
    size = Number(e.target.value) || 180;
    instances.forEach(({ inst }) => inst.setSize(size));
  };

  window.__tinker = { instances, startAll };
})();
