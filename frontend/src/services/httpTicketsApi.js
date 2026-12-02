import { requestJson } from './httpClient.js';

const CLIENT_ID_KEY = 'nassautickets:totem-client-id';

function getTotemClientId() {
  try {
    let id = sessionStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return 'totem-browser';
  }
}

export async function emitTicket(type) {
  return requestJson('/tickets', {
    method: 'POST',
    headers: { 'X-Totem-Client': getTotemClientId() },
    body: { type },
  });
}

export async function getServiceStatus() {
  const { open } = await requestJson('/status');
  return open ? 'open' : 'closed';
}
