console.log("RUTAS iniciado");

const lang = "es";

const map = L.map("map", {
  zoomControl: false
}).setView([28.3, -16.6], 4);

L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}", {
  attribution: "Esri"
}).addTo(map);

let currentRoute = null;
let currentMarker = null;
let currentAnimation = null;
let milestoneMarkers = [];

const milestoneIcon = (km, label) => L.divIcon({
  className: "milestone-label",
  iconSize: [150, 62],
  iconAnchor: [75, 62],
  html: `
    <div>
      <strong>${km.toLocaleString("es-ES")} km</strong>
      <span>${label}</span>
    </div>
  `
});

fetch("data.json")
  .then(response => response.json())
  .then(data => {
    const activeSpecies = data.species
      .filter(item => item.status === "active")
      .sort((a, b) => a.sort - b.sort);

    renderSpeciesList(activeSpecies);
  });

function renderSpeciesList(speciesList) {
  const list = document.getElementById("species-list");
  list.innerHTML = "";

  speciesList.forEach(species => {
    const button = document.createElement("button");
    button.className = "species-button";
    button.textContent = species.name[lang];

    button.addEventListener("click", () => {
      document
        .querySelectorAll(".species-button")
        .forEach(btn => btn.classList.remove("active"));

      button.classList.add("active");
      selectSpecies(species);
    });

    list.appendChild(button);
  });
}

function selectSpecies(species) {
  document.getElementById("intro").classList.add("hidden");

  if (currentAnimation) clearInterval(currentAnimation);
  if (currentRoute) map.removeLayer(currentRoute);
  if (currentMarker) map.removeLayer(currentMarker);

  milestoneMarkers.forEach(marker => map.removeLayer(marker));
  milestoneMarkers = [];

  const route = species.route_points.map(point => [
    point[1],
    point[0]
  ]);

  map.fitBounds(route, {
    paddingTopLeft: [320, 120],
    paddingBottomRight: [120, 340],
    maxZoom: 4
  });

  currentRoute = L.polyline([], {
    color: species.color,
    weight: 4,
    opacity: 0.95,
    dashArray: "12 10"
  }).addTo(map);

  const turtleIcon = L.divIcon({
    className: "moving-animal",
    html: species.emoji,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });

  currentMarker = L.marker(route[0], { icon: turtleIcon }).addTo(map);

  let step = 0;
  let segment = 0;
  const stepsPerSegment = 80;
  const animatedPoints = [route[0]];
  const reachedMilestones = new Set();

  currentAnimation = setInterval(() => {
    const start = route[segment];
    const end = route[segment + 1];

    const lat = start[0] + (end[0] - start[0]) * (step / stepsPerSegment);
    const lon = start[1] + (end[1] - start[1]) * (step / stepsPerSegment);

    const currentPoint = [lat, lon];

    animatedPoints.push(currentPoint);
    currentRoute.setLatLngs(animatedPoints);
    currentMarker.setLatLng(currentPoint);

    const totalSegments = route.length - 1;
    const progress = (segment + step / stepsPerSegment) / totalSegments;
    const currentKm = Math.round(species.distance * progress);

    currentMarker.bindTooltip(`${currentKm.toLocaleString("es-ES")} km`, {
      permanent: true,
      direction: "top",
      offset: [0, -18],
      className: "km-tooltip"
    }).openTooltip();

    if (species.milestones) {
      species.milestones.forEach(milestone => {
        if (segment >= milestone.point && !reachedMilestones.has(milestone.point)) {
          reachedMilestones.add(milestone.point);

          const basePoint = route[milestone.point];

          const marker = L.marker(
            [
              basePoint[0] + 1.4,
              basePoint[1]
            ],
            {
              icon: milestoneIcon(milestone.km, milestone.label),
              zIndexOffset: 1000
            }
          ).addTo(map);

          milestoneMarkers.push(marker);
        }
      });
    }

    step++;

    if (step > stepsPerSegment) {
      step = 0;
      segment++;

      if (segment >= route.length - 1) {
        clearInterval(currentAnimation);
        currentAnimation = null;

        if (species.milestones) {
          const finalMilestone = species.milestones[species.milestones.length - 1];
          const finalPoint = route[route.length - 1];

          const finalMarker = L.marker(
            [
              finalPoint[0] + 1.4,
              finalPoint[1]
            ],
            {
              icon: milestoneIcon(finalMilestone.km, finalMilestone.label),
              zIndexOffset: 1000
            }
          ).addTo(map);

          milestoneMarkers.push(finalMarker);
        }

        map.removeLayer(currentMarker);
        currentMarker = null;
      }
    }
  }, 25);

  renderSpeciesCard(species, lang);
  document.getElementById("species-card").classList.add("visible");
}

function renderSpeciesCard(species, lang) {
  document.getElementById("species-image").src = `assets/${species.id}.jpg`;
  document.getElementById("species-image").alt = species.name[lang];

  document.getElementById("species-type").textContent = species.type === "sea" ? "🌊 Mar" : "🐦 Aire";
  document.getElementById("species-name").textContent = species.name[lang];
  document.getElementById("species-scientific").textContent = species.scientific;
  document.getElementById("species-description").textContent = species.description[lang];

  document.getElementById("species-route").textContent = species.route[lang];
  document.getElementById("species-season").textContent = species.season[lang];
  document.getElementById("species-food").textContent = species.food[lang];
  document.getElementById("species-curiosity").textContent = species.curiosity[lang];

  if (document.getElementById("species-distance")) {
    document.getElementById("species-distance").textContent =
      `${species.distance.toLocaleString("es-ES")} km`;
  }

  document.getElementById("species-link").href = `https://es.wikipedia.org/wiki/${species.link}`;
}