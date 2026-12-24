import React from 'react';
import {
  Alert,
  Dimensions,
  Linking,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { WebView } from 'react-native-webview';
import LocationMap from '../src/components/LocationMap';
import TournamentsScreen from '../src/screens/TournamentsScreen';
import authReducer from '../src/store/authSlice';
import { tournamentsAPI } from '../src/services/api';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: effect => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));

const textOf = node =>
  typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
const findButtons = (root, label) =>
  root.findAllByType(TouchableOpacity).filter(node => textOf(node) === label);
const press = (root, label) =>
  act(async () => findButtons(root, label)[0].props.onPress());

jest.setTimeout(30000);

let renderer;
beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockReset();
  jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(true);
  jest.spyOn(tournamentsAPI, 'getTeamApprovalStatus').mockResolvedValue({
    data: {},
  });
  jest.spyOn(tournamentsAPI, 'getAll').mockResolvedValue({
    data: [
      {
        id: 1,
        title: 'Pinned',
        venue: 'DHA Phase 6',
        latitude: '24.80',
        longitude: '67.03',
      },
      { id: 2, title: 'Old', venue: 'DHA', latitude: null, longitude: null },
    ],
  });
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: { user: { id: 2, role: 'user' }, isAuthenticated: true },
    },
  });
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <Provider store={store}>
        <TournamentsScreen />
      </Provider>,
    );
  });
});

afterEach(() => act(async () => renderer.unmount()));

test('opens and closes the map for a tournament with a pin', async () => {
  const { root } = renderer;
  expect(findButtons(root, 'View location')).toHaveLength(1);
  expect(root.findAllByType(WebView)).toHaveLength(0);

  await press(root, 'View location');
  expect(root.findByType(WebView).props.source.html).toContain('DHA Phase 6');
  await press(root, 'Get directions');
  expect(Linking.openURL).toHaveBeenCalledWith(
    'https://www.google.com/maps/dir/?api=1&destination=24.8,67.03',
  );

  await press(root, 'Close');
  expect(root.findAllByType(WebView)).toHaveLength(0);
});

test('shrinks the map to fit a short screen', async () => {
  const original = Dimensions.get('window');
  await act(async () =>
    Dimensions.set({ window: { ...original, width: 740, height: 360 } }),
  );
  await press(renderer.root, 'View location');
  const { style } = renderer.root.findByType(LocationMap).props;
  expect(StyleSheet.flatten(style).height).toBeLessThanOrEqual(162);
  await act(async () => Dimensions.set({ window: original }));
});

test('says so when directions cannot be opened', async () => {
  Linking.openURL.mockRejectedValue(new Error('No app'));
  await press(renderer.root, 'View location');
  await press(renderer.root, 'Get directions');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Could not open directions',
    expect.any(String),
  );
});
