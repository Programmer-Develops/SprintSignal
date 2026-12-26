export const ROLE_META = {
  owner: {
    label: 'Owner',
    shortDesc: 'Full board, list, WIP, and access control',
    badgeTone: 'owner',
  },
  member: {
    label: 'Member',
    shortDesc: 'Create, edit, move, and comment on cards',
    badgeTone: 'member',
  },
  viewer: {
    label: 'Viewer',
    shortDesc: 'Read-only access + AI Board Pulse stand-up view',
    badgeTone: 'viewer',
  },
}

export const PERMISSION_MATRIX_ROWS = [
  { capability: 'View boards, cards & risk signals', owner: true, member: true, viewer: true },
  { capability: 'Run & copy AI Board Pulse stand-up', owner: true, member: true, viewer: true },
  { capability: 'Create, edit, comment & move cards', owner: true, member: true, viewer: false },
  { capability: 'Flag blockers & update checklists', owner: true, member: true, viewer: false },
  { capability: 'Add, edit, or delete lists & WIP limits', owner: true, member: false, viewer: false },
  { capability: 'Manage team members & assign roles', owner: true, member: false, viewer: false },
  { capability: 'Update board settings or delete board', owner: true, member: false, viewer: false },
]

export function canEditCards(role) {
  return role === 'owner' || role === 'member'
}

export function canManageLists(role) {
  return role === 'owner'
}

export function canManageMembers(role) {
  return role === 'owner'
}

export function canManageBoard(role) {
  return role === 'owner'
}

export function canRunPulse(role) {
  return role === 'owner' || role === 'member' || role === 'viewer'
}
