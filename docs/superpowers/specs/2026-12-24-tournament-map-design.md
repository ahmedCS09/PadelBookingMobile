# Tournament location map

**Why:** a typed venue such as "DHA" does not tell players where to go.
Admins mark the exact spot; players open it from the tournament card.

## Behaviour

- **Create Tournament modal:** a Leaflet map under Venue, starting on Karachi.
  Tap drops a pin; tapping elsewhere or dragging moves it; "Clear pin" removes
  it. The pin is optional, the typed venue stays required.
- **Tournament card:** "View location" shows only when the tournament has a
  pin. It opens a map with the pin and venue name, plus "Get directions",
  which opens the phone's maps app.
- **Older tournaments:** unchanged, venue text only.
- **Offline:** a message with a retry button, not a blank map. Creating a
  tournament without a pin still works.

## Not included

Address search, "use my current location", editing existing tournaments, maps
on courts.

## Constraints

- Leaflet needs a WebView: adds `react-native-webview` and one native rebuild.
- OpenStreetMap tiles: free, no key, attribution must stay visible. The public
  server suits light use only.
- The server returns `latitude` and `longitude` on tournaments. Whether
  `createTournament` saves them under those names is unconfirmed; check it.

## Approaches

1. **"View location" button opening a map (chosen by the user):** the list
   stays fast and compact.
2. **Map always visible on each card:** one WebView per card; slow long lists
   and taller cards.
3. **Native map:** no WebView, but not Leaflet, and Google Maps on Android
   needs an API key.

## Left to the builder

Component structure, styling within the existing theme, how Leaflet is loaded.
