import * as mockApi from './mockAdminApi.js';
import * as httpApi from './httpAdminApi.js';

const useMock = import.meta.env.VITE_USE_MOCK !== 'false';
const api = useMock ? mockApi : httpApi;

export const listUsers = api.listUsers;
export const createUser = api.createUser;
export const updateUser = api.updateUser;
export const setUserStatus = api.setUserStatus;
export const listDesks = api.listDesks;
export const createDesk = api.createDesk;
export const updateDesk = api.updateDesk;
export const setDeskStatus = api.setDeskStatus;
export const listTicketTypes = api.listTicketTypes;
export const updateTicketType = api.updateTicketType;
export const discardPendingTickets = api.discardPendingTickets;
