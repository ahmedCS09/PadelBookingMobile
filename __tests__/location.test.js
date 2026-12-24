import React from 'react';
import { Linking, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { WebView, injectJavaScript } from 'react-native-webview';
import LocationMap from '../src/components/LocationMap';
import { buildMapHtml, getDirectionsUrl, getPin } from '../src/utils/location';

const pin = { latitude: 24.86, longitude: 67 };

const textOf = node =>
  typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
const findButton = (root, label) =>
  root.findAllByType(TouchableOpacity).find(node => textOf(node) === label);
const send = (root, data) =>
  act(async () =>
    root.findByType(WebView).props.onMessage({
      nativeEvent: {
        data: typeof data === 'string' ? data : JSON.stringify(data),
      },
    }),
  );

jest.setTimeout(30000);

let renderer;
const render = async element => {
  await act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer.root;
};

beforeEach(() => injectJavaScript.mockClear());

afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

test('reads coordinates and treats missing or invalid ones as no pin', () => {
  expect(getPin({ latitude: '24.86', longitude: '67.00' })).toEqual(pin);
  expect(getPin({ latitude: 0, longitude: 0 })).toEqual({
    latitude: 0,
    longitude: 0,
  });
  [
    null,
    undefined,
    {},
    { latitude: null, longitude: null },
    { latitude: '', longitude: ' ' },
    { latitude: 'abc', longitude: '67' },
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: 181 },
  ].forEach(source => expect(getPin(source)).toBeNull());
});

test('builds a directions link', () => {
  expect(getDirectionsUrl(pin)).toBe(
    'https://www.google.com/maps/dir/?api=1&destination=24.86,67',
  );
});

test('builds a map page that cannot be broken by the venue text', () => {
  const html = buildMapHtml({
    pin,
    label: '</script><b>x',
    canPick: false,
  });
  expect(html).not.toContain('</script><b>');
  expect(html).toContain('OpenStreetMap');
  expect(buildMapHtml({ pin: null, label: '', canPick: true })).toContain(
    '.wrap()',
  );
});

test('reports picked points and ignores malformed messages', async () => {
  const onPick = jest.fn();
  const root = await render(<LocationMap pin={null} onPick={onPick} />);
  await send(root, 'not json');
  await send(root, 'null');
  await send(root, { type: 'pick', latitude: 'abc', longitude: 1 });
  expect(onPick).not.toHaveBeenCalled();
  await send(root, { type: 'pick', ...pin });
  expect(onPick).toHaveBeenCalledWith(pin);
});

test('keeps the map loaded after a pick and can clear the pin', async () => {
  const onPick = jest.fn();
  const root = await render(<LocationMap pin={null} onPick={onPick} />);
  expect(findButton(root, 'Clear pin')).toBeUndefined();
  const { html } = root.findByType(WebView).props.source;
  await act(async () =>
    renderer.update(<LocationMap pin={pin} onPick={onPick} />),
  );
  expect(root.findByType(WebView).props.source.html).toBe(html);
  await act(async () => findButton(root, 'Clear pin').props.onPress());
  expect(onPick).toHaveBeenCalledWith(null);
  expect(injectJavaScript).toHaveBeenCalledWith(
    expect.stringContaining('clearPin()'),
  );
});

test('offers no pin controls when only viewing', async () => {
  const root = await render(<LocationMap pin={pin} label="DHA" />);
  expect(findButton(root, 'Clear pin')).toBeUndefined();
});

test.each([
  'message',
  'onError',
  'onRenderProcessGone',
  'onContentProcessDidTerminate',
])(
  'shows a retry after a load failure (%s) and keeps the pin',
  async source => {
    const root = await render(<LocationMap pin={pin} onPick={jest.fn()} />);
    if (source === 'message') {
      await send(root, { type: 'error' });
    } else {
      await act(async () => root.findByType(WebView).props[source]());
    }
    expect(root.findAllByType(WebView)).toHaveLength(0);
    expect(textOf(root)).toContain(
      'Could not load the map. Check your connection.',
    );
    await act(async () => findButton(root, 'Try again').props.onPress());
    expect(root.findByType(WebView).props.source.html).toContain('24.86');
  },
);

test('opens tapped links outside the map', async () => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const root = await render(<LocationMap pin={pin} />);
  const { onShouldStartLoadWithRequest: allow, source } =
    root.findByType(WebView).props;
  expect(allow({ url: 'about:blank' })).toBe(true);
  expect(allow({ url: `${source.baseUrl}/` })).toBe(true);
  const link = 'https://www.openstreetmap.org/copyright';
  expect(allow({ url: link })).toBe(false);
  expect(Linking.openURL).toHaveBeenCalledWith(link);
});
