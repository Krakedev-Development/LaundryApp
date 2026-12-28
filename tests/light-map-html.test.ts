import assert from "node:assert/strict";
import { test } from "node:test";
import { Script } from "node:vm";
import { buildPinPickerLeafletHtml, buildRouteRadarLeafletHtml } from "../src/components/leafletHtml";
import { buildRouteMapboxHtml } from "../src/components/mapboxRouteHtml";

const route = {
  origin: { latitude: -2.18, longitude: -79.88 },
  destination: { latitude: -2.15, longitude: -79.86, addressFull: "Dirección del pedido" },
  isSearching: false, driverLabel: "Chofer", routeCoordinates: [{ latitude: -2.18, longitude: -79.88 }, { latitude: -2.15, longitude: -79.86 }],
};
for (const [name, render] of [
  ["selector de ubicación", () => buildPinPickerLeafletHtml(-2.18, -79.88)],
  ["ruta Leaflet", () => buildRouteRadarLeafletHtml(route)],
  ["ruta Mapbox", () => buildRouteMapboxHtml({ ...route, accessToken: "public-test-token" })],
] as const) test(`${name}: HTML claro y scripts de interacción válidos`, () => {
  const html = render();
  assert.match(html, /color-scheme.*light/);
  assert.doesNotMatch(html, /tactical|night|setTileMode|invert\(/i);
  for (const [, js] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new Script(js);
  if (name !== "selector de ubicación") {
    assert.match(html, /updateDriverPosition/);
    assert.match(html, /updateRoutePolyline/);
  } else assert.match(html, /MOVE_END/);
});
