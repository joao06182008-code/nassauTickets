import * as mockApi from './mockAuthApi.js';
import * as httpApi from './httpAuthApi.js';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const isMockAuth = useMock;
export const login = api.login;
export const getSession = api.getSession;
export const logout = api.logout;
