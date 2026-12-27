export default function BrandWordmark({ size = 'md', showMark = true }) {
  const fontSize = size === 'lg' ? 19 : size === 'sm' ? 15 : 16.5
  const markSize = size === 'lg' ? 24 : size === 'sm' ? 20 : 22

  return (
    <span
      className="ss-wordmark"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize,
        letterSpacing: '-0.03em',
        lineHeight: 1,
        userSelect: 'none',
      }}
    >
      {showMark && (
        <svg
          width={markSize}
          height={markSize}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ flexShrink: 0 }}
        >
          <rect width="24" height="24" rx="5.5" fill="var(--text-primary)" />
          <rect x="5" y="10" width="3" height="8" rx="1" fill="var(--bg-surface)" opacity="0.5" />
          <rect x="10.5" y="7.5" width="3" height="10.5" rx="1" fill="var(--bg-surface)" />
          <rect x="16" y="5" width="3" height="13" rx="1" fill="var(--signal)" />
        </svg>
      )}
      <span>
        <span style={{ color: 'var(--text-primary)' }}>Sprint</span>
        <span style={{ color: 'var(--signal)' }}>Signal</span>
      </span>
    </span>
  )
}
