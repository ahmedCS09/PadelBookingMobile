import React from 'react';
import { Alert, Image, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { launchImageLibrary } from 'react-native-image-picker';
import { WebView } from 'react-native-webview';
import AdminCreate from '../src/components/AdminCreate';
import Header from '../src/components/Header';
import ShopScreen from '../src/screens/ShopScreen';
import authReducer from '../src/store/authSlice';
import {
  authAPI,
  courtsAPI,
  ordersAPI,
  shopAPI,
  tournamentsAPI,
  uploadAPI,
} from '../src/services/api';
import {
  courtForm,
  formatDateInput,
  getFormErrors,
  productForm,
  tournamentForm,
} from '../src/utils/adminForms';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: effect => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));

const admin = {
  id: 1,
  name: 'sara khan',
  email: 'sara@example.com',
  role: 'admin',
};
const player = { ...admin, id: 2, role: 'user' };

const textOf = node =>
  typeof node === 'string' ? node : (node.children || []).map(textOf).join('');
const findButton = (root, label) =>
  root
    .findAllByType(TouchableOpacity)
    .find(node => textOf(node).includes(label));
const press = async (root, label) => {
  const button = findButton(root, label);
  if (!button || button.props.disabled) {
    throw new Error(`No enabled button: ${label}`);
  }
  await act(async () => button.props.onPress());
};
const type = async (root, match, value) => {
  const input = root
    .findAllByType(TextInput)
    .find(({ props }) =>
      [props.accessibilityLabel, props.placeholder].includes(match),
    );
  await act(async () => input.props.onChangeText(value));
};

let renderer;
const render = async (element, user) => {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { user, isAuthenticated: true } },
  });
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <Provider store={store}>{element}</Provider>,
    );
  });
  return renderer.root;
};

jest.setTimeout(30000);

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockReset();
  launchImageLibrary.mockReset().mockResolvedValue({
    assets: [{ uri: 'file://a.png', type: 'image/png', fileName: 'a.png' }],
  });
  jest.spyOn(uploadAPI, 'uploadImage').mockResolvedValue({
    data: { imageUrl: 'https://img/a.png', publicId: 'pid' },
  });
  jest.spyOn(courtsAPI, 'create').mockReset().mockResolvedValue({ data: {} });
  jest
    .spyOn(shopAPI, 'createProduct')
    .mockReset()
    .mockResolvedValue({ data: {} });
  jest
    .spyOn(tournamentsAPI, 'create')
    .mockReset()
    .mockResolvedValue({ data: {} });
  jest
    .spyOn(shopAPI, 'getProducts')
    .mockReset()
    .mockResolvedValue({ data: [] });
  jest.spyOn(shopAPI, 'getCart').mockResolvedValue({ data: [] });
  jest.spyOn(ordersAPI, 'getAll').mockResolvedValue({
    data: [
      { id: 11, status: 'pending', total_amount: '500.00', name: 'Ali' },
      { id: 12, status: 'shipped', total_amount: '900.00', name: 'Omar' },
      { id: 13, status: 'cancelled', total_amount: '100.00', name: 'Zed' },
    ],
  });
  jest
    .spyOn(ordersAPI, 'updateStatus')
    .mockReset()
    .mockResolvedValue({ data: {} });
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

test('creates a court with the web defaults', async () => {
  const onCreated = jest.fn();
  const root = await render(
    <AdminCreate form={courtForm} onCreated={onCreated} />,
    admin,
  );
  await press(root, 'Create court');
  await type(root, 'Court name', ' Court 5 ');
  await press(root, 'Outdoor');
  await press(root, 'Publish court');
  expect(courtsAPI.create).toHaveBeenCalledWith({
    name: 'Court 5',
    venue: 'Downtown Sports Hub',
    environment: 'outdoor',
    surface: 'WPT Panoramic Blue Turf',
    status: 'Available Now',
    imageUrl: null,
    imagePublicId: null,
  });
  expect(onCreated).toHaveBeenCalledTimes(1);
  expect(findButton(root, 'Publish court')).toBeUndefined();
});

test('requires a photo before creating a product', async () => {
  const root = await render(
    <AdminCreate form={productForm} onCreated={jest.fn()} />,
    admin,
  );
  await press(root, 'Create product');
  await type(root, 'Product name', 'Vertex');
  await press(root, 'Rackets');
  await type(root, 'Price (PKR)', '99.5');
  await type(root, 'Quantity', '10');
  await press(root, 'Add product');
  expect(shopAPI.createProduct).not.toHaveBeenCalled();
  await press(root, 'Choose photo');
  await press(root, 'Add product');
  expect(shopAPI.createProduct).toHaveBeenCalledWith({
    name: 'Vertex',
    category: 'Rackets',
    price: 99.5,
    quantity: 10,
    description: '',
    imageUrl: 'https://img/a.png',
    imagePublicId: 'pid',
  });
});

test('creates a tournament and keeps the form open if saving fails', async () => {
  tournamentsAPI.create.mockRejectedValueOnce(new Error('Server down'));
  const root = await render(
    <AdminCreate form={tournamentForm} onCreated={jest.fn()} />,
    admin,
  );
  await press(root, 'Create tournament');
  await type(root, 'Tournament title', 'Winter Open');
  await type(root, 'Description', 'Rules');
  await type(root, 'Start date', '20270110');
  await type(root, 'End date', '20270112');
  await type(root, 'Venue', 'DHA');
  await act(async () =>
    root.findByType(WebView).props.onMessage({
      nativeEvent: {
        data: JSON.stringify({
          type: 'pick',
          latitude: 24.8,
          longitude: 67.03,
        }),
      },
    }),
  );
  const submit = () =>
    act(async () =>
      root
        .findAllByType(TouchableOpacity)
        .find(node => textOf(node) === 'Create tournament')
        .props.onPress(),
    );
  await submit();
  expect(Alert.alert).toHaveBeenLastCalledWith('Could not save', 'Server down');
  await submit();
  expect(tournamentsAPI.create).toHaveBeenLastCalledWith(
    expect.objectContaining({
      title: 'Winter Open',
      startDate: '2027-01-10T00:00:00.000Z',
      endDate: '2027-01-12T00:00:00.000Z',
      maxTeams: 16,
      category: 'knockout',
      level: 'open',
      latitude: 24.8,
      longitude: 67.03,
    }),
  );
  expect(tournamentsAPI.create).toHaveBeenCalledTimes(2);
  tournamentsAPI.create.mock.calls.forEach(([payload]) => {
    expect(payload).toMatchObject({ latitude: 24.8, longitude: 67.03 });
    expect(payload).not.toHaveProperty('pin');
  });
});

test('creates a tournament without a map pin', async () => {
  await tournamentForm.create({
    startDate: '2027-01-10',
    endDate: '2027-01-12',
    maxTeams: '16',
    pin: null,
  });
  // Exact match: a server may reject null coordinates, so none are sent.
  expect(tournamentsAPI.create).toHaveBeenCalledWith({
    startDate: '2027-01-10T00:00:00.000Z',
    endDate: '2027-01-12T00:00:00.000Z',
    maxTeams: 16,
  });
});

test('rejects impossible or reversed tournament dates', () => {
  expect(formatDateInput('20270110')).toBe('2027-01-10');
  expect(formatDateInput('2027-0')).toBe('2027-0');
  const errorsFor = (startDate, endDate) =>
    getFormErrors(tournamentForm, { startDate, endDate });
  expect(errorsFor('2027-02-31', '2027-03-01').startDate).toBeTruthy();
  expect(errorsFor('2027-02-10', '2027-02-09').endDate).toBeTruthy();
  expect(errorsFor('2027-02-10', '2027-02-10').endDate).toBeUndefined();
});

test('lets an admin ship and deliver any order', async () => {
  const root = await render(<ShopScreen />, admin);
  await press(root, 'All orders');
  const text = textOf(root);
  expect(text).toContain('Order #11');
  expect(text).toContain('Order #12');
  expect(text).not.toContain('Order #13');

  await press(root, 'Shipped');
  expect(ordersAPI.updateStatus).toHaveBeenLastCalledWith(11, 'shipped');

  await press(root, 'Delivered');
  expect(ordersAPI.updateStatus).toHaveBeenCalledTimes(1);
  const confirm = Alert.alert.mock.calls.at(-1)[2][1];
  const productLoads = shopAPI.getProducts.mock.calls.length;
  await act(async () => confirm.onPress());
  expect(ordersAPI.updateStatus).toHaveBeenLastCalledWith(11, 'delivered');
  expect(shopAPI.getProducts.mock.calls.length).toBe(productLoads + 1);
});

test('hides admin tools from players', async () => {
  const root = await render(<ShopScreen />, player);
  expect(findButton(root, 'All orders')).toBeUndefined();
  expect(findButton(root, 'Create product')).toBeUndefined();
});

test('shows the first letter, then the photo after a profile update', async () => {
  jest.spyOn(authAPI, 'updateProfile').mockResolvedValue({
    data: { user: { ...admin, name: 'Sara K', imageUrl: 'https://img/a.png' } },
  });
  const root = await render(<Header showLogo />, admin);
  const profileButton = () =>
    root.findByProps({ accessibilityLabel: 'Open profile' });
  expect(textOf(profileButton())).toBe('S');
  await act(async () => profileButton().props.onPress());
  await press(root, 'Update profile');
  await press(root, 'Upload photo');
  await type(root, 'Your full name', 'Sara K');
  await press(root, 'Save changes');
  expect(authAPI.updateProfile).toHaveBeenCalledWith({
    name: 'Sara K',
    email: 'sara@example.com',
    imageUrl: 'https://img/a.png',
    imagePublicId: 'pid',
  });
  expect(profileButton().findByType(Image).props.source.uri).toBe(
    'https://img/a.png',
  );
});
