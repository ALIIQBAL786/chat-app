import { createContext, useContext, useReducer, useEffect } from 'react';
import * as authApi from '../api/auth';

const AuthContext = createContext(null);

const initialState = { user: null, loading: true };

function reducer(state, action) {
  switch (action.type) {
    case 'SET_USER': return { ...state, user: action.payload, loading: false };
    case 'CLEAR':    return { ...state, user: null, loading: false };
    default: return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) { dispatch({ type: 'CLEAR' }); return; }
    authApi.me()
      .then(({ data }) => dispatch({ type: 'SET_USER', payload: data.user }))
      .catch(() => { localStorage.removeItem('accessToken'); dispatch({ type: 'CLEAR' }); });
  }, []);

  const login = async (creds) => {
    const { data } = await authApi.login(creds);
    localStorage.setItem('accessToken', data.accessToken);
    dispatch({ type: 'SET_USER', payload: data.user });
  };

  const register = async (creds) => {
    const { data } = await authApi.register(creds);
    localStorage.setItem('accessToken', data.accessToken);
    dispatch({ type: 'SET_USER', payload: data.user });
  };

  const logout = async () => {
    await authApi.logout().catch(() => {});
    localStorage.removeItem('accessToken');
    dispatch({ type: 'CLEAR' });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
