import { requestJson } from './httpClient.js';

export async function listUsers() {
  const data = await requestJson('/admin/users', { auth: true });
  return data.users;
}

export async function createUser(payload) {
  const data = await requestJson('/admin/users', {
    method: 'POST',
    auth: true,
    body: payload,
  });
  return data.user;
}

export async function updateUser(userId, payload) {
  const data = await requestJson(`/admin/users/${userId}`, {
    method: 'PUT',
    auth: true,
    body: payload,
  });
  return data.user;
}

export async function setUserStatus(userId, active) {
  const data = await requestJson(`/admin/users/${userId}/status`, {
    method: 'PATCH',
    auth: true,
    body: { active },
  });
  return data.user;
}

export async function listDesks() {
  const data = await requestJson('/admin/desks', { auth: true });
  return data.desks;
}

export async function createDesk(payload) {
  const data = await requestJson('/admin/desks', {
    method: 'POST',
    auth: true,
    body: payload,
  });
  return data.desk;
}

export async function updateDesk(deskId, payload) {
  const data = await requestJson(`/admin/desks/${deskId}`, {
    method: 'PUT',
    auth: true,
    body: payload,
  });
  return data.desk;
}

export async function setDeskStatus(deskId, active) {
  const data = await requestJson(`/admin/desks/${deskId}/status`, {
    method: 'PATCH',
    auth: true,
    body: { active },
  });
  return data.desk;
}

export async function listTicketTypes() {
  const data = await requestJson('/admin/ticket-types', { auth: true });
  return data.ticketTypes;
}

export async function updateTicketType(code, payload) {
  const data = await requestJson(`/admin/ticket-types/${code}`, {
    method: 'PUT',
    auth: true,
    body: payload,
  });
  return data.ticketType;
}

export async function discardPendingTickets() {
  return requestJson('/admin/discard-pending', {
    method: 'POST',
    auth: true,
  });
}
