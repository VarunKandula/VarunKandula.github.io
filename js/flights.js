(() => {
  const section = document.querySelector("[data-flight-map]");
  if (!section) return;

  const frame = section.querySelector(".flight-map-frame");
  const map = section.querySelector(".flight-map");
  const controls = section.querySelector("[data-flight-city-controls]");
  const markers = [...controls.querySelectorAll("[data-city]")];
  const geometry = [...map.querySelectorAll("[data-cities]")].map((element) => [
    element,
    element.dataset.cities.split(" "),
  ]);
  const note = section.querySelector("#flight-city-note");
  const name = note.querySelector("[data-flight-city-name]");
  const detail = note.querySelector("[data-flight-city-note]");
  let active = null;
  let pinned = null;

  function showCity(marker) {
    if (active === marker) return;

    active?.setAttribute("aria-expanded", "false");
    active = marker;
    const city = marker?.dataset.city;
    for (const [element, cities] of geometry) {
      element.classList.toggle("is-city-highlighted", cities.includes(city));
    }
    map.classList.toggle("flight-map-has-city", Boolean(marker));

    if (marker) {
      name.textContent = marker.dataset.name;
      detail.textContent = marker.dataset.note;
      marker.setAttribute("aria-expanded", "true");
    }
    note.hidden = !marker;
  }

  function dismiss() {
    pinned = null;
    showCity(null);
  }

  for (const marker of markers) {
    marker.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") showCity(marker);
    });
    marker.addEventListener("focus", () => showCity(marker));
    marker.addEventListener("click", () => {
      if (pinned === marker && active === marker) {
        dismiss();
        return;
      }
      pinned = marker;
      showCity(marker);
    });
  }

  // Keep the note open while the pointer moves from the map to its caption.
  section.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    const focused = controls.querySelector(":focus-visible");
    showCity(pinned || focused);
  });
  controls.addEventListener("focusout", (event) => {
    if (!controls.contains(event.relatedTarget) && !pinned) showCity(null);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!section.contains(event.target)) dismiss();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dismiss();
  });

  frame.classList.add("flight-map-enabled");
  controls.hidden = false;
})();
