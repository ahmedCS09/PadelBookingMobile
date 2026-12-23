import axios from 'axios';
import { API_URL } from '../utils/Constants';

export const getApiErrorMessage = (error, fallback) => {
  const data = error?.response?.data;
  const detail =
    data?.message ||
    data?.error?.message ||
    data?.error ||
    (Array.isArray(data?.errors) ? data.errors.join(', ') : data?.errors);
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (detail && typeof detail === 'object') {
    return JSON.stringify(detail);
  }
  if (!error?.response && error?.config?.url) {
    const endpoint = `${error.config.baseURL || ''}${error.config.url}`;
    if (error.code === 'ECONNABORTED') {
      return `Request to ${endpoint} timed out. Check the connection and retry.`;
    }
    return `Could not connect to ${endpoint}. Check the API/network connection and retry.`;
  }
  if (error?.response?.status) {
    return `Request failed (${error.response.status}). ${fallback}`;
  }
  return error?.message || fallback;
};

export const getApiList = (response, key, resourceName) => {
  const data = response?.data;
  const keys = Array.isArray(key) ? key : [key];
  const list =
    keys.map(name => data?.[name] ?? data?.data?.[name]).find(Array.isArray) ??
    data?.data ??
    data;
  if (!Array.isArray(list)) {
    throw new Error(`The server returned an invalid ${resourceName} list.`);
  }
  return list;
};

export const USER_KEY = '@padel_auth_user';

const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const cookieAuthConfig = { withCredentials: true };

// Saves are looked up afterwards if the server stays silent (saveAndVerify),
// so there is no need to wait the full default timeout.
const saveConfig = { timeout: 20000 };

export const authAPI = {
  login: credentials =>
    api.post('/api/users/auth/login', credentials, cookieAuthConfig),
  register: payload => api.post('/api/users/auth/register', payload),
  logout: () => api.post('/api/users/auth/logout', undefined, cookieAuthConfig),
  getProfile: () => api.get('/api/users/auth/getCurrentUser', cookieAuthConfig),
  updateProfile: payload =>
    api.put('/api/users/auth/updateProfile', payload, cookieAuthConfig),
  getAllUsers: () => api.get('/api/users/auth/getAllUsers'),
};

export const healthAPI = {
  check: () => api.get('/'),
};

export const uploadAPI = {
  uploadImage: image => {
    const formData = new FormData();
    formData.append('image', image);
    return api.post('/api/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const courtsAPI = {
  getAll: () => api.get('/api/courts/getAllCourts'),
  getById: id => api.get(`/api/courts/getCourtById/${id}`),
  create: payload => api.post('/api/courts/createCourt', payload),
  update: (id, payload) => api.put(`/api/courts/updateCourt/${id}`, payload),
  remove: id => api.delete(`/api/courts/deleteCourt/${id}`),
  getBookings: () => api.get('/api/courts/getAllBookings'),
  getBookingsByCourtId: id => api.get(`/api/courts/getBookingsByCourtId/${id}`),
};

export const bookingsAPI = {
  create: (userId, courtId, payload) =>
    api.post(`/api/courts/${userId}/${courtId}/bookings`, payload, saveConfig),
  getMyBookings: userId => api.get(`/api/courts/getMyBookings/${userId}`),
  cancel: (id, cancelReason) =>
    api.put(`/api/courts/cancelBooking/${id}`, { cancelReason }),
  addCancelReason: (id, cancelReason) =>
    api.post(`/api/courts/addCancelReason/${id}`, { cancelReason }),
};

export const tournamentsAPI = {
  getAll: () => api.get('/api/tournament/getAllTournaments'),
  create: payload => api.post('/api/tournament/createTournament', payload),
  update: (id, payload) =>
    api.put(
      `/api/tournament/updateTournament/${id}`,
      payload,
      cookieAuthConfig,
    ),
  remove: id =>
    api.delete(`/api/tournament/deleteTournament/${id}`, cookieAuthConfig),
  sendInvites: payload =>
    api.post('/api/tournament/sendTournamentInvites', payload, saveConfig),
  confirmInvite: payload => api.post('/api/tournament/confirmInvite', payload),
  getTeamApprovalStatus: params =>
    api.get('/api/tournament/teamApprovalStatus', { params }),
};

export const shopAPI = {
  getProducts: () => api.get('/api/shop/getAllProducts'),
  getProductById: id => api.get(`/api/shop/getProductById/${id}`),
  createProduct: payload => api.post('/api/shop/createProduct', payload),
  getCart: userId => api.get(`/api/shop/getCartItems/${userId}`),
  addToCart: payload => api.post('/api/shop/addToCart', payload),
  updateCartItem: (id, quantity) =>
    api.put(`/api/shop/cart/${id}`, { quantity }),
  removeCartItem: id => api.delete(`/api/shop/cart/${id}`),
};

export const paymentsAPI = {
  createShopPaymentIntent: payload =>
    api.post('/api/payment/createPaymentIntent', payload),
  confirmShopOrder: payload =>
    api.post('/api/payment/confirmStripeOrder', payload, saveConfig),
  createCODOrder: payload =>
    api.post('/api/payment/createOrderCOD', payload, saveConfig),
  createCourtPaymentIntent: payload =>
    api.post('/api/payment/createCourtPaymentIntent', payload),
  confirmCourtBooking: payload =>
    api.post('/api/payment/confirmStripeCourtBooking', payload, saveConfig),
  createTournamentPaymentIntent: payload =>
    api.post('/api/payment/createTournamentPaymentIntent', payload),
  confirmTournamentPayment: payload =>
    api.post(
      '/api/payment/confirmStripeTournamentPayment',
      payload,
      saveConfig,
    ),
};

export const ordersAPI = {
  getAll: () => api.get('/api/payment/getAllOrders'),
  getMine: userId => api.get(`/api/payment/getMyOrders/${userId}`),
  getById: orderId => api.get(`/api/payment/getOrderById/${orderId}`),
  updateStatus: (orderId, status) =>
    api.put(
      `/api/payment/updateStatus/${orderId}`,
      { status },
      cookieAuthConfig,
    ),
};

export default api;
