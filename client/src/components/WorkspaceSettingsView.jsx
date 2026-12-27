import { useState } from 'react'
import { Check, Minus, Shield, Trash2, UserPlus } from 'lucide-react'
import { canManageBoard, canManageMembers, PERMISSION_MATRIX_ROWS } from '../utils/permissions'

export default function WorkspaceSettingsView({
  board,
  boardsCount,
  currentUser,
  currentRole,
  onSaveBoard,
  onDeleteBoard,
  onInvite,
  onChangeRole,
  onRemoveMember,
}) {
  const [title, setTitle] = useState(board.title || '')
  const [sprintGoal, setSprintGoal] = useState(board.sprintGoal || '')
  const [description, setDescription] = useState(board.description || '')
  const [savingMeta, setSavingMeta] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('member')
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState('')

  const isOwner = canManageBoard(currentRole) && canManageMembers(currentRole)
  const ownerCount = (board.members || []).filter((m) => m.role === 'owner').length

  async function handleSaveMeta(e) {
    e.preventDefault()
    if (!isOwner || !title.trim()) return
    setSavingMeta(true)
    await onSaveBoard({
      title: title.trim(),
      sprintGoal: sprintGoal.trim(),
      description: description.trim(),
    })
    setSavingMeta(false)
  }

  async function handleInviteSubmit(e) {
    e.preventDefault()
    if (!isOwner) return
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      setInviteError('Enter a valid email address.')
      return
    }
    setInviteError('')
    setInviting(true)
    const ok = await onInvite({
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      role: inviteRole,
    })
    setInviting(false)
    if (ok) {
      setInviteName('')
      setInviteEmail('')
      setInviteRole('member')
    }
  }

  return (
    <div className="subview-scroll">
      <div className="subview-container settings-stack">
        {/* Project Details */}
        <section className="settings-panel">
          <div className="settings-panel-head">
            <div>
              <h3>Project settings</h3>
              <p>Sprint goal and metadata are shared with AI Board Pulse for grounded analysis.</p>
            </div>
            <span className={`role-badge ${currentRole}`}>{currentRole}</span>
          </div>

          <form onSubmit={handleSaveMeta} className="settings-panel-body">
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="ws-set-title">Project Name</label>
                <input
                  id="ws-set-title"
                  disabled={!isOwner}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                />
              </div>
              <div className="form-field">
                <label htmlFor="ws-set-goal">Active Sprint Goal</label>
                <input
                  id="ws-set-goal"
                  disabled={!isOwner}
                  value={sprintGoal}
                  onChange={(e) => setSprintGoal(e.target.value)}
                  maxLength={240}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="ws-set-desc">Description</label>
              <textarea
                id="ws-set-desc"
                rows={2}
                disabled={!isOwner}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
              />
            </div>

            {isOwner ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  {boardsCount > 1 && (
                    !confirmDelete ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Trash2 size={13} />
                        Delete project
                      </button>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 650, color: 'var(--danger-text)' }}>
                          Delete permanently?
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setConfirmDelete(false)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => onDeleteBoard(board.id)}
                        >
                          Confirm delete
                        </button>
                      </div>
                    )
                  )}
                </div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingMeta || !title.trim()}
                >
                  {savingMeta ? 'Saving...' : 'Save project settings'}
                </button>
              </div>
            ) : (
              <div className="info-callout">
                Only project <strong>Owners</strong> can modify project settings or delete boards
                (enforced via Express RBAC middleware).
              </div>
            )}
          </form>
        </section>

        {/* Team Members & Access Control */}
        <section className="settings-panel">
          <div className="settings-panel-head">
            <div>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Shield size={15} color="var(--signal)" />
                Members &amp; Role-Based Access ({board.members.length})
              </h3>
              <p>Server-enforced Owner, Member, and Viewer permissions on {board.title}.</p>
            </div>
          </div>

          <div className="settings-panel-body">
            {isOwner && (
              <form onSubmit={handleInviteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="field-label">Invite member</span>
                <div className="invite-form-grid">
                  <input
                    className="invite-input"
                    placeholder="Full name"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                  />
                  <input
                    className="invite-input"
                    type="email"
                    placeholder="name@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                  <select
                    className="invite-input"
                    style={{ fontWeight: 650, padding: '0 8px' }}
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    aria-label="Invited member role"
                  >
                    <option value="member">Member</option>
                    <option value="viewer">Viewer</option>
                    <option value="owner">Owner</option>
                  </select>
                  <button type="submit" className="btn btn-primary" style={{ height: 36 }} disabled={inviting}>
                    <UserPlus size={14} />
                    Add
                  </button>
                </div>
                {inviteError && <div className="form-error-banner">{inviteError}</div>}
              </form>
            )}

            <div className="member-list">
              {board.members.map((member) => {
                const isSelf =
                  member.email.toLowerCase() === (currentUser?.email || '').toLowerCase()
                const isLastOwner = member.role === 'owner' && ownerCount <= 1

                return (
                  <div key={member.email} className="member-row">
                    <div className="member-identity">
                      <span
                        className="avatar-circle"
                        style={{ background: member.avatarColor || '#404040' }}
                      >
                        {member.initials}
                      </span>
                      <div>
                        <strong>
                          <span>{member.name}</span>
                          {isSelf && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 650,
                                color: 'var(--text-muted)',
                                display: 'inline',
                              }}
                            >
                              (You)
                            </span>
                          )}
                        </strong>
                        <span>{member.email}</span>
                      </div>
                    </div>

                    <div className="member-controls">
                      {isOwner ? (
                        <>
                          <select
                            className="role-select"
                            value={member.role}
                            disabled={isLastOwner}
                            onChange={(e) => onChangeRole(member.email, e.target.value)}
                            aria-label={`Role for ${member.name}`}
                          >
                            <option value="owner">Owner</option>
                            <option value="member">Member</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            className="icon-btn sm"
                            disabled={isLastOwner || isSelf}
                            onClick={() => onRemoveMember(member.email)}
                            aria-label={`Remove ${member.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : (
                        <span className={`role-badge ${member.role}`}>{member.role}</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              <span className="field-label">RBAC Permission Matrix (API + UI Enforced)</span>
              <table className="permission-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Owner</th>
                    <th>Member</th>
                    <th>Viewer</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_MATRIX_ROWS.map((row) => (
                    <tr key={row.capability}>
                      <td>{row.capability}</td>
                      <td>
                        {row.owner ? (
                          <Check size={14} className="perm-yes" />
                        ) : (
                          <Minus size={14} className="perm-no" />
                        )}
                      </td>
                      <td>
                        {row.member ? (
                          <Check size={14} className="perm-yes" />
                        ) : (
                          <Minus size={14} className="perm-no" />
                        )}
                      </td>
                      <td>
                        {row.viewer ? (
                          <Check size={14} className="perm-yes" />
                        ) : (
                          <Minus size={14} className="perm-no" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
