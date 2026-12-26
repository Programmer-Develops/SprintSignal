import { apiRequest } from './client'

export function fetchBoards(token) {
  return apiRequest('/api/boards', { token })
}

export function createBoardApi(token, payload) {
  return apiRequest('/api/boards', { method: 'POST', token, body: payload })
}

export function updateBoardApi(token, boardId, payload) {
  return apiRequest(`/api/boards/${boardId}`, { method: 'PATCH', token, body: payload })
}

export function deleteBoardApi(token, boardId) {
  return apiRequest(`/api/boards/${boardId}`, { method: 'DELETE', token })
}

export function createListApi(token, boardId, payload) {
  return apiRequest(`/api/boards/${boardId}/lists`, { method: 'POST', token, body: payload })
}

export function updateListApi(token, boardId, listId, payload) {
  return apiRequest(`/api/boards/${boardId}/lists/${listId}`, { method: 'PATCH', token, body: payload })
}

export function deleteListApi(token, boardId, listId) {
  return apiRequest(`/api/boards/${boardId}/lists/${listId}`, { method: 'DELETE', token })
}

export function createCardApi(token, boardId, listId, payload) {
  return apiRequest(`/api/boards/${boardId}/lists/${listId}/cards`, { method: 'POST', token, body: payload })
}

export function updateCardApi(token, boardId, cardId, payload) {
  return apiRequest(`/api/boards/${boardId}/cards/${cardId}`, { method: 'PATCH', token, body: payload })
}

export function addCardCommentApi(token, boardId, cardId, text) {
  return apiRequest(`/api/boards/${boardId}/cards/${cardId}/comments`, {
    method: 'POST',
    token,
    body: { text },
  })
}

export function deleteCardApi(token, boardId, cardId) {
  return apiRequest(`/api/boards/${boardId}/cards/${cardId}`, { method: 'DELETE', token })
}

export function reorderCardsApi(token, boardId, payload) {
  return apiRequest(`/api/boards/${boardId}/reorder`, { method: 'POST', token, body: payload })
}

export function inviteMemberApi(token, boardId, payload) {
  return apiRequest(`/api/boards/${boardId}/members`, { method: 'POST', token, body: payload })
}

export function updateMemberRoleApi(token, boardId, email, role) {
  return apiRequest(`/api/boards/${boardId}/members/${encodeURIComponent(email)}`, {
    method: 'PATCH',
    token,
    body: { role },
  })
}

export function removeMemberApi(token, boardId, email) {
  return apiRequest(`/api/boards/${boardId}/members/${encodeURIComponent(email)}`, {
    method: 'DELETE',
    token,
  })
}

export function generateBoardPulseApi(token, boardId) {
  return apiRequest(`/api/boards/${boardId}/pulse`, {
    method: 'POST',
    token,
    timeoutMs: 14000,
  })
}
