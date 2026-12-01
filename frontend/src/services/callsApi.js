import * as mockApi from './mockCallsApi.js';
import * as httpApi from './httpCallsApi.js';

// Ponto único de acesso à API. O resto do app só importa daqui.
// Enquanto o backend não tem as rotas do painel, o mock fica ligado por padrão.
// Quando ele estiver pronto, crie o arquivo .env com VITE_USE_MOCK=false.
const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const getCalls = api.getCalls;
export const getServiceStatus = api.getServiceStatus;
