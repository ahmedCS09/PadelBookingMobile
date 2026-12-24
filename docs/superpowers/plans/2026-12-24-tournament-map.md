# Tournament Location Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins pin a tournament's location on a Leaflet map when creating it; players open that map from the tournament card.

**Architecture:** One `LocationMap` component wraps a WebView running a small Leaflet page, in pick mode (with `onPick`) or view mode. `src/utils/location.js` holds the pure coordinate and HTML helpers. The create form gains an `isMap` field type; the card opens a `LocationModal`.

**Tech Stack:** React Native 0.89.1, `react-native-webview` ^17.2.0, Leaflet 1.9.4 from unpkg, OpenStreetMap tiles, Jest.

**Spec:** `docs/superpowers/specs/2026-12-24-tournament-map-design.md`

## Global Constraints

- Map starts on Karachi: `{ latitude: 24.8607, longitude: 67.0011 }`, zoom 11; zoom 15 when there is a pin.
- The pin is optional; the typed venue stays required.
- OpenStreetMap attribution stays visible: `© OpenStreetMap contributors`.
- Tiles: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, max zoom 19. The WebView's `baseUrl` is `API_URL`, so requests carry a Referer.
- Colours come from `COLORS`. Tests go in `__tests__/*.test.js`.
- Leave the existing `android/build.gradle` change alone. Commit only if the user has asked for commits.

## Review Focus

1. Coordinates arriving as strings or null: strings work; null or empty means no pin, never 0,0 (Task 1).
2. Map panned past the date line: the saved longitude stays within -180..180 (Task 1).
3. Venue text containing `</script>` or quotes: shown as text, never run (Task 1).
4. Saving fails after a pin is dropped: the pin survives for the retry (Task 2).
5. No app can open directions: an alert, not a crash (Task 3).

---

### Task 1: Coordinates and the map component

**Files:**
- Modify: `package.json`, `package-lock.json` (`npm install react-native-webview@^17.2.0`)
- Modify: `jest.setup.js` (mock `WebView` as a host component whose ref exposes `injectJavaScript: jest.fn()`)
- Create: `src/utils/location.js`, `src/components/LocationMap.jsx`
- Test: `__tests__/location.test.js`

**Interfaces (produces):**
- `getPin(source) -> { latitude: number, longitude: number } | null`: accepts numbers or numeric strings; null for missing, empty, non-numeric or out-of-range values.
- `getDirectionsUrl(pin) -> string`
- `buildMapHtml({ pin, label, canPick }) -> string`
- `<LocationMap pin label onPick style />`: pick mode when `onPick` is given. `onPick(pin | null)`.

- [ ] **Step 1: Write failing tests**

```js
expect(getPin({ latitude: '24.86', longitude: '67.00' })).toEqual({ latitude: 24.86, longitude: 67 });
expect(getPin({ latitude: null, longitude: null })).toBeNull();
expect(getPin({ latitude: '', longitude: '' })).toBeNull();
expect(getPin({ latitude: 91, longitude: 0 })).toBeNull();
expect(getPin(null)).toBeNull();
expect(getDirectionsUrl({ latitude: 24.86, longitude: 67 })).toBe(
  'https://www.google.com/maps/dir/?api=1&destination=24.86,67',
);
const html = buildMapHtml({ pin, label: '</script><b>x', canPick: false });
expect(html).not.toContain('</script><b>');
expect(html).toContain('OpenStreetMap');
expect(buildMapHtml({ pin: null, label: '', canPick: true })).toContain('.wrap()');
```

Component tests: a `pick` message calls `onPick` with the pin; malformed messages are ignored; "Clear pin" appears only with a pin in pick mode, calls `onPick(null)` and injects `clearPin()`; an `error` message or `onError` shows "Could not load the map. Check your connection." and "Try again", which mounts a fresh WebView; the HTML does not change when `pin` changes after a pick.

- [ ] **Step 2: Run** `npx jest __tests__/location.test.js`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement.**
  - Page to app messages: `{ type: 'pick', latitude, longitude }` and `{ type: 'error' }`. Run each pick through `getPin`.
  - The page handles map `click` and marker `dragend`, calls `.wrap()` on the point, and rounds to 6 decimals. It defines `window.clearPin`.
  - It posts `error` if Leaflet fails to load, or on a `tileerror` before any tile has loaded.
  - Embed values with `JSON.stringify(...).replace(/</g, '\\u003c')`. Set the popup label through `textContent`.
  - Load Leaflet with `crossorigin` and SRI: CSS `sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=`, JS `sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=`.
  - Build the HTML once per mount or retry, from the current pin, so a pick does not reload the map. Set `nestedScrollEnabled`, so panning works inside the form's ScrollView.
  - Links tapped in the page, such as the attribution, open through `Linking`, not inside the map.
- [ ] **Step 4: Run** the same command. Expected: PASS.

### Task 2: Pin in the Create Tournament modal

**Files:**
- Modify: `src/utils/adminForms.js`, `src/components/AdminCreate.jsx`
- Test: `__tests__/admin.test.js`

**Interfaces:**
- Consumes: `LocationMap`, `getPin`.
- Produces: form field `{ name: 'pin', label: 'Map location (optional)', isMap: true, initial: null }`, directly after `venue`.

- [ ] **Step 1: Write failing tests.** Extend the existing tournament test: send a `pick` message before the first, failing submit. Both `create` calls contain `latitude: 24.8, longitude: 67.03` and have no `pin` key. Add a test that creating without a pin sends neither `latitude` nor `longitude`.
- [ ] **Step 2: Run** `npx jest __tests__/admin.test.js`. Expected: the new assertions FAIL.
- [ ] **Step 3: Implement.** `renderField` renders `LocationMap` (height 220) with the hint "Tap the map to drop a pin. Drag it to adjust." for `isMap` fields. `handleSubmit` trims strings only. `tournamentForm.create` takes `pin` out and sends `latitude` and `longitude`, or neither without a pin.
- [ ] **Step 4: Run** the same command. Expected: PASS, with the court and product tests unchanged.

### Task 3: "View location" on the card

**Files:**
- Create: `src/components/LocationModal.jsx`
- Modify: `src/screens/TournamentsScreen.jsx`
- Test: `__tests__/tournamentLocation.test.js`

**Interfaces:**
- Consumes: `LocationMap`, `getPin`, `getDirectionsUrl`.
- Produces: `<LocationModal pin venue onClose />`

- [ ] **Step 1: Write failing tests.** With one pinned and one unpinned tournament there is exactly one "View location" button and no WebView. Pressing it shows a WebView, the venue and "Get directions". "Get directions" calls `Linking.openURL` with `getDirectionsUrl(pin)`; if that rejects, it alerts "Could not open directions". "Close" removes the WebView.
- [ ] **Step 2: Run** `npx jest __tests__/tournamentLocation.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** The button is outlined and sits between the venue line and the register button. The modal follows the invite modal's style, with a 360-high map.
- [ ] **Step 4: Run** the same command. Expected: PASS.

### Task 4: Verify for real

- [ ] **Step 1:** In one call, run in parallel: `npx jest`, `npx eslint .`, and the Android debug build (`gradlew assembleDebug` in `android/`). Expected: all pass, with no new lint errors.
- [ ] **Step 2:** Open the generated HTML in a browser. Check that tiles load, and that tap, drag and clear work.
- [ ] **Step 3:** On a device or emulator, check panning inside the form, and the card's map.
- [ ] **Step 4:** Confirm the server saves the pin. This creates a real tournament on the live server, so ask the user first, or have them create one and check that "View location" appears.
