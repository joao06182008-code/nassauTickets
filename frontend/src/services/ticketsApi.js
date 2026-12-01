import * as mockApi from './mockTicketsApi.js';
import * as httpApi from './httpTicketsApi.js';

// Ponto único de acesso à API. O resto do app só importa daqui.
// Enquanto o backend não existe, o mock fica ligado por padrão.
// Quando ele estiver pronto, crie o arquivo .env com VITE_USE_MOCK=false.
const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const emitTicket = api.emitTicket;
export const getServiceStatus = api.getServiceStatus;
