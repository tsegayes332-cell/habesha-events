import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '';

// Calls an admin endpoint with the saved login token.
export const adminRequest = async (method, path, data) => {
  const response = await axios({
    method,
    url: `${API_URL}${path}`,
    data,
    headers: { Authorization: `Bearer ${localStorage.getItem('adminToken')}` },
  });
  return response.data;
};

export const isAuthError = (err) => err.response?.status === 401 || err.response?.status === 403;

export const errorText = (err, fallback) => err.response?.data?.error || fallback;
