import axios from 'axios';
import { API_BASE_URL } from './config';

// Dedicated axios instance for all API calls
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// In-memory token store — access token never written to disk
let _accessToken = null;
let _refreshToken = null;
let _onLogout = null;

export const setAccessToken = (token) => { _accessToken = token; };
export const setRefreshToken = (token) => { _refreshToken = token; };
export const setLogoutCallback = (fn) => { _onLogout = fn; };

// Attach JWT to every outgoing request
api.interceptors.request.use((config) => {
  if (_accessToken) {
    config.headers.Authorization = `Bearer ${_accessToken}`;
  }
  return config;
});

// On 401: try to refresh the access token, then retry the original request.
// If refresh also fails, trigger logout.
let _isRefreshing = false;
let _failedQueue = [];

const processQueue = (error, token = null) => {
  _failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  _failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (_isRefreshing) {
        return new Promise((resolve, reject) => {
          _failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }
      originalRequest._retry = true;
      _isRefreshing = true;
      try {
        const response = await axios.post(`${API_BASE_URL}/refresh`, {}, {
          headers: { Authorization: `Bearer ${_refreshToken}` },
          timeout: 10000,
        });
        const newToken = response.data.access_token;
        setAccessToken(newToken);
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (_onLogout) _onLogout();
        return Promise.reject(refreshError);
      } finally {
        _isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export async function login(username, password) {
  const response = await api.post('/login', { username, password });
  return response.data;
}

export async function signup(username, email, password) {
  const response = await api.post('/signup', { username, email, password });
  return response.data;
}

// Tour guides — user identity comes from JWT, no user_id param needed
export const getTourGuides = async () => {
  const response = await api.get('/tour_guides');
  return response.data;
};

export const addTourGuide = async (name, email, contact, busy_dates) => {
  const response = await api.post('/tour_guide', { name, email, contact, busy_dates });
  return response.data;
};

export const updateTourGuide = async (id, name, email, contact, busy_dates, category, languages) => {
  const body = { name, email, contact, busy_dates };
  if (category !== undefined) body.category = category;
  if (languages !== undefined) body.languages = languages;
  const response = await api.put(`/tour_guide/${id}`, body);
  return response.data;
};

export const deleteTourGuide = async (id) => {
  const response = await api.delete(`/tour_guide/${id}`);
  return response.data;
};

export const uploadProfilePicture = async (guideId, imageUri) => {
  const formData = new FormData();
  const filename = imageUri.split('/').pop();
  formData.append('file', { uri: imageUri, name: filename, type: 'image/jpeg' });
  const response = await api.post(`/upload_profile_picture/${guideId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};
