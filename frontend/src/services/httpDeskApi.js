import { requestJson } from './httpClient.js';

export async function getDeskState() {
  return requestJson('/desk/state', { auth: true });
}

export async function callNextTicket(deskId) {
  return requestJson('/desk/call-next', {
    method: 'POST',
    auth: true,
    body: { deskId },
  });
}

export async function recallTicket(ticketId) {
  return requestJson(`/desk/tickets/${ticketId}/recall`, { method: 'POST', auth: true });
}

export async function startService(ticketId) {
  return requestJson(`/desk/tickets/${ticketId}/start`, { method: 'POST', auth: true });
}

export async function finishService(ticketId) {
  return requestJson(`/desk/tickets/${ticketId}/finish`, { method: 'POST', auth: true });
}

export async function markNoShow(ticketId) {
  return requestJson(`/desk/tickets/${ticketId}/no-show`, { method: 'POST', auth: true });
}
