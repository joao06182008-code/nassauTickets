import * as mockApi from './mockDeskApi.js';
import * as httpApi from './httpDeskApi.js';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const getDeskState = api.getDeskState;
export const callNextTicket = api.callNextTicket;
export const recallTicket = api.recallTicket;
export const startService = api.startService;
export const finishService = api.finishService;
export const markNoShow = api.markNoShow;
