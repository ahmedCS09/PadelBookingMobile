const DEFAULT_CENTER = { latitude: 24.8607, longitude: 67.0011 }; // Karachi
const DEFAULT_ZOOM = 11;
const PIN_ZOOM = 15;

const toCoordinate = (value, limit) => {
  // Number(null) and Number('') are 0, which would be a real place.
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const number = Number(value);
  return Math.abs(number) <= limit ? number : null;
};

/** Reads a valid pin from a tournament or map message, or null. */
export const getPin = source => {
  const latitude = toCoordinate(source?.latitude, 90);
  const longitude = toCoordinate(source?.longitude, 180);
  return latitude === null || longitude === null
    ? null
    : { latitude, longitude };
};

export const getDirectionsUrl = ({ latitude, longitude }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

/** Builds the Leaflet page shown by LocationMap. */
export const buildMapHtml = ({ pin, label, canPick }) => {
  const config = JSON.stringify({
    center: pin || DEFAULT_CENTER,
    zoom: pin ? PIN_ZOOM : DEFAULT_ZOOM,
    pin,
    label: label || '',
    canPick,
  }).replace(/</g, '\\u003c'); // Keeps text from closing the script tag.

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<script>
  function post(message) {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  function fail() { post({ type: 'error' }); }
</script>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin onerror="fail()">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin onerror="fail()"></script>
<style>html, body, #map { height: 100%; margin: 0; }</style>
</head>
<body>
<div id="map"></div>
<script>
  if (window.L) {
    var config = ${config};
    // Zooming by double tap would also move the pin.
    var map = L.map('map', { doubleClickZoom: !config.canPick }).setView([config.center.latitude, config.center.longitude], config.zoom);
    var hasTile = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    })
      .on('tileload', function () { hasTile = true; })
      .on('load', function () { if (!hasTile) { fail(); } })
      .addTo(map);

    var marker = null;
    var placeMarker = function (point) {
      if (marker) {
        marker.setLatLng(point);
        return;
      }
      marker = L.marker(point, { draggable: config.canPick }).addTo(map);
      marker.on('dragend', function () { pick(marker.getLatLng()); });
    };
    var pick = function (point) {
      // Panning past the date line gives longitudes beyond 180.
      var wrapped = point.wrap();
      placeMarker(point);
      post({
        type: 'pick',
        latitude: Number(wrapped.lat.toFixed(6)),
        longitude: Number(wrapped.lng.toFixed(6))
      });
    };
    window.clearPin = function () {
      if (marker) {
        marker.remove();
        marker = null;
      }
    };

    if (config.pin) {
      placeMarker([config.pin.latitude, config.pin.longitude]);
      if (config.label) {
        var text = document.createElement('span');
        text.textContent = config.label;
        marker.bindPopup(text).openPopup();
      }
    }
    if (config.canPick) {
      map.on('click', function (event) { pick(event.latlng); });
    }
  }
</script>
</body>
</html>`;
};
