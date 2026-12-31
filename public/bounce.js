const defaultSpeed = 2;
const params = new URLSearchParams(location.search);
const bg = params.get("bg")?.trim() || "black";
const background = /^(?:[\da-f]{3}|[\da-f]{6})$/i.test(bg) ? "#" + bg : bg;

function parseImages(params) {
  // Keep options before the first image for older single-image links.
  const groups = [{}];
  let current = groups[0];
  for (const [key, value] of params) {
    if (key === "image") {
      if (current.source !== undefined) {
        current = {};
        groups.push(current);
      }
      current.source = value.trim();
    } else if (key === "size" || key === "speed") {
      current[key] = Number(value);
    }
  }
  return groups.map(({ source = "", size, speed }) => ({
    source,
    size: Number.isSafeInteger(size) && size > 0 ? size : "",
    speed: Number.isFinite(speed) && speed >= 0.01 ? speed : defaultSpeed,
  }));
}

function showInfo(groups) {
  const fields = new Map();
  const list = document.querySelector("#images");
  const template = document.querySelector("template");

  function renumber() {
    Array.from(list.children).forEach((row, index) => {
      row.querySelector("legend").textContent = "Image " + (index + 1);
      row.querySelector("button").ariaLabel = "Remove image " + (index + 1);
    });
  }

  function addRow({ source = "", size = "", speed = defaultSpeed } = {}) {
    const row = template.content.firstElementChild.cloneNode(true);
    const field = row.elements.namedItem("image");
    field.value = source;
    row.elements.namedItem("size").value = size;
    row.elements.namedItem("speed").value = speed;
    row.querySelector("button").onclick = () => {
      const neighbor = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      renumber();
      neighbor.querySelector("input").focus();
    };
    list.append(row);
    return field;
  }

  groups.forEach(group => fields.set(group, addRow(group)));
  renumber();
  document.querySelector("#add").onclick = () => {
    const field = addRow();
    renumber();
    field.focus();
  };
  const picker = document.querySelector("#bg");
  const output = document.querySelector("output");
  if (CSS.supports("color", background)) {
    const context = document.createElement("canvas").getContext("2d");
    context.fillStyle = background;
    if (context.fillStyle.startsWith("#")) picker.value = context.fillStyle;
  }
  output.value = picker.value;
  picker.addEventListener("input", () => { output.value = picker.value; });
  document.querySelector("main").hidden = false;

  return function markFailed(group, timedOut) {
    const field = fields.get(group);
    // Other requests can finish after the user has edited or removed a row.
    if (!field.isConnected || field.value !== group.source) return;
    const error = field.closest("fieldset").querySelector(".error");
    error.id = "error-" + groups.indexOf(group);
    if (timedOut) error.textContent = "This image took too long to load. Try again or use another link.";
    error.hidden = false;
    field.setAttribute("aria-describedby", error.id);
    field.setAttribute("aria-invalid", "true");
    field.addEventListener("input", () => {
      error.hidden = true;
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }, { once: true });
  };
}

function createAxis(start, reversed) {
  // One round trip runs from 0 to 1 (outward) and 1 to 2 (return).
  let phase = reversed ? 2 - start : start;
  return function advance(distance, limit) {
    if (limit <= 0) return 0;
    const next = phase + distance / limit;
    const crossedEdge = Math.floor(next) !== Math.floor(phase);
    phase = next % 2;
    // Draw the last edge crossed, keeping the overshoot in the simulation.
    if (crossedEdge) return phase < 1 ? 0 : limit;
    return (phase < 1 ? phase : 2 - phase) * limit;
  };
}

function createBouncer({ image, size, speed }, index) {
  if (image.naturalHeight) {
    image.style.setProperty("--ratio", image.naturalWidth / image.naturalHeight);
  }
  if (size) {
    image.classList.add("sized");
    image.style.setProperty("--size", size + "px");
  }
  document.body.append(image);
  const horizontal = createAxis((0.35 + index * 0.618) % 1, index % 2 === 1);
  const vertical = createAxis((0.38 + index * 0.414) % 1, index % 4 === 1 || index % 4 === 2);
  let right, bottom;

  function move(seconds) {
    const x = horizontal(145 * seconds * speed, right);
    const y = vertical(109 * seconds * speed, bottom);
    image.style.transform = `translate(${x}px, ${y}px)`;
  }

  function resize() {
    const { width, height } = image.getBoundingClientRect();
    right = innerWidth - width;
    bottom = innerHeight - height;
    move(0);
  }

  resize();
  new ResizeObserver(resize).observe(image);
  return { resize, move };
}

const imageTimeoutMs = 15000;

async function loadImage(group, onFailure) {
  const url = URL.canParse(group.source) ? new URL(group.source) : null;
  if (url?.protocol !== "https:" && url?.protocol !== "http:") {
    return onFailure(group);
  }
  const image = new Image();
  image.className = "bouncer";
  image.alt = "Bouncing image";
  image.draggable = false;
  image.referrerPolicy = "no-referrer";
  image.src = url.href;
  let timer;
  const timeout = new Promise(resolve => {
    timer = setTimeout(() => resolve(false), imageTimeoutMs);
  });
  let loaded;
  try {
    loaded = await Promise.race([image.decode().then(() => true), timeout]);
  } catch {
    return onFailure(group);
  } finally {
    clearTimeout(timer);
  }
  if (!loaded) {
    image.removeAttribute("src");
    return onFailure(group, true);
  }
  return image;
}

async function start() {
  const groups = parseImages(params);
  if (!groups.some(group => group.source)) return showInfo(groups);
  let markFailed;
  function onFailure(group, timedOut = false) {
    markFailed ??= showInfo(groups);
    markFailed(group, timedOut);
  }
  const images = await Promise.all(groups.map(group => loadImage(group, onFailure)));
  if (markFailed) return;

  document.body.style.backgroundColor = background;
  document.body.style.overflow = "hidden";
  const bouncers = groups.map((group, i) => createBouncer({ ...group, image: images[i] }, i));
  window.addEventListener("resize", () => bouncers.forEach(item => item.resize()));
  let previous;
  function frame(now) {
    const seconds = Math.min((now - (previous ?? now)) / 1000, 0.05);
    previous = now;
    for (const item of bouncers) item.move(seconds);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start();
