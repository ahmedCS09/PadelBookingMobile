import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI, getApiErrorMessage, USER_KEY } from '../services/api';

const getUserFromResponse = response => {
  const data = response?.data || {};
  return (
    data.user ||
    data.currentUser ||
    data.data?.user ||
    data.data ||
    (data.id || data._id || data.userId ? data : null)
  );
};

const persistUser = async user => {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
};

export const restoreSession = createAsyncThunk(
  'auth/restoreSession',
  async (_, { rejectWithValue }) => {
    try {
      const userJson = await AsyncStorage.getItem(USER_KEY);
      if (!userJson) {
        return { user: null };
      }
      const profile = await authAPI.getProfile();
      const user = getUserFromResponse(profile);
      if (!user) {
        throw new Error('The server did not return the signed-in user.');
      }
      return { user: await persistUser(user) };
    } catch (error) {
      await AsyncStorage.removeItem(USER_KEY);
      return rejectWithValue(error.message || 'Failed to restore session');
    }
  },
);

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      await authAPI.login(credentials);
      const profile = await authAPI.getProfile();
      const user = getUserFromResponse(profile);
      if (!user) {
        throw new Error('The server did not return the signed-in user.');
      }
      return { user: await persistUser(user) };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Login failed. Please check your credentials.';
      return rejectWithValue(message);
    }
  },
);

export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async (payload, { rejectWithValue }) => {
    try {
      await authAPI.register(payload);
      await authAPI.login({
        email: payload.email,
        password: payload.password,
      });
      const profile = await authAPI.getProfile();
      const user = getUserFromResponse(profile);
      if (!user) {
        throw new Error('The server did not return the signed-in user.');
      }
      return { user: await persistUser(user) };
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        'Registration failed. Please try again.';
      return rejectWithValue(message);
    }
  },
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (payload, { rejectWithValue }) => {
    try {
      const user = getUserFromResponse(await authAPI.updateProfile(payload));
      return { user: await persistUser(user) };
    } catch (error) {
      return rejectWithValue(
        getApiErrorMessage(error, 'Failed to update profile.'),
      );
    }
  },
);

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  try {
    await authAPI.logout();
  } catch {
    // Always clear local state, even if the server session has expired.
  }
  await AsyncStorage.removeItem(USER_KEY);
});

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    isAuthenticated: false,
    isRestoring: true,
    loading: false,
    error: null,
  },
  reducers: {
    clearAuthError: state => {
      state.error = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(restoreSession.pending, state => {
        state.isRestoring = true;
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.isRestoring = false;
        state.user = action.payload.user;
        state.isAuthenticated = Boolean(action.payload.user);
      })
      .addCase(restoreSession.rejected, state => {
        state.isRestoring = false;
        state.user = null;
        state.isAuthenticated = false;
      })
      .addCase(loginUser.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.isAuthenticated = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload.user;
      })
      .addCase(logoutUser.fulfilled, state => {
        state.user = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const { clearAuthError } = authSlice.actions;
export default authSlice.reducer;
