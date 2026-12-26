import { useEffect, useState } from 'react'
import { Check, Minus, Shield, Trash2, UserPlus, X } from 'lucide-react'
import { canManageMembers, PERMISSION_MATRIX_ROWS } from '../utils/permissions'
import { formatRelativeTime } from '../utils/riskEngine'

export default function TeamAccessModal({
  board,
  currentUser,
  currentRole,
  onClose,
  onInvite,
  onChangeRole,
  onRemoveMember,
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const isOwner = canManageMembers(currentRole)
  const ownerCount = (board.members || []).filter((m) => m.role === 'owner').length

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleInvite(e) {
    e.preventDefault()
    if (!isOwner) return
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    setError('')
    setSubmitting(true)
    const ok = await onInvite({ name: name.trim(), email: email.trim(), role })
    setSubmitting(false)
    if (ok) {
      setName('')
      setEmail('')
      setRole('member')
    }
  }

  return (
    <div
      className="overlay-backdrop centered"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section className="dialog-modal" role="dialog" aria-modal="true" aria-labelledby="team-modal-title">
        <header className="dialog-header">
          <div>
            <h2 id="team-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={18} color="var(--accent)" />
              Team & Role-Based Access
            </h2>
            <p>
              {board.title} · You are signed in as{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{currentRole}</strong>
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="dialog-body">
          {isOwner ? (
            <form onSubmit={handleInvite} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="field-label">Invite teammate to board</span>
              <div className="invite-form-grid">
                <input
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-input)',
                    fontSize: 12.5,
                  }}
                />
                <input
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-input)',
                    fontSize: 12.5,
                  }}
                />
                <select
                  className="role-select"
                  style={{ height: 34 }}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  aria-label="Invited member role"
                >
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                  <option value="owner">Owner</option>
                </select>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <UserPlus size={14} />
                  Add
                </button>
              </div>
              {error && <div className="form-error-banner">{error}</div>}
            </form>
          ) : (
            <div className="info-callout">
              Only board <strong>Owners</strong> can invite teammates or change roles. Server RBAC middleware rejects unauthorized role edits with HTTP 403.
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="field-label">Board Members ({board.members.length})</span>
            <div className="member-list">
              {board.members.map((member) => {
                const isSelf = member.email.toLowerCase() === (currentUser?.email || '').toLowerCase()
                const isLastOwner = member.role === 'owner' && ownerCount <= 1

                return (
                  <div key={member.email} className="member-row">
                    <div className="member-identity">
                      <span
                        className="avatar-circle"
                        style={{ background: member.avatarColor || '#475569' }}
                      >
                        {member.initials}
                      </span>
                      <div>
                        <strong>
                          {member.name}{' '}
                          {isSelf && (
                            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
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
                            title={isLastOwner ? 'Board must retain at least one Owner' : 'Change role'}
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
                            title={
                              isLastOwner
                                ? 'Cannot remove the last Owner'
                                : isSelf
                                  ? 'Cannot remove yourself'
                                  : `Remove ${member.name}`
                            }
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
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                      {row.owner ? <Check size={14} className="perm-yes" /> : <Minus size={14} className="perm-no" />}
                    </td>
                    <td>
                      {row.member ? <Check size={14} className="perm-yes" /> : <Minus size={14} className="perm-no" />}
                    </td>
                    <td>
                      {row.viewer ? <Check size={14} className="perm-yes" /> : <Minus size={14} className="perm-no" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {board.activity?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="field-label">Recent Audit Trail</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {board.activity.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 12,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <span>
                      <strong>{item.actorName}</strong>{' '}
                      <span className={`role-badge ${item.actorRole}`} style={{ marginRight: 5 }}>
                        {item.actorRole}
                      </span>
                      {item.action} <strong>{item.target}</strong>
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="dialog-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  )
}
