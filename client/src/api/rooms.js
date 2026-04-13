import api from './axios';

export const getRooms = () => api.get('/rooms');
export const getDirect = (userId) => api.post('/rooms/direct', { userId });
export const createGroup = (data) => api.post('/rooms/group', data);
export const getRoom = (id) => api.get(`/rooms/${id}`);
export const getMessages = (id, before) =>
  api.get(`/rooms/${id}/messages`, { params: before ? { before } : {} });
export const searchUsers = (q) => api.get('/users/search', { params: { q } });
