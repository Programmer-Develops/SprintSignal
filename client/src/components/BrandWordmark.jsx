/**
 * SprintSignal Brand Wordmark & Geometric Emblem
 *
 * Constructed from two 45-degree precision velocity rails in primary ink
 * paired with a Signal Red leading pulse block — no boxed app-icon wrapper.
 */
export default function BrandWordmark({ size = 'md', showMark = true }) {
  const fontSize = size === 'lg' ? 19.5 : size === 'sm' ? 15.5 : 17
  const markSize = size === 'lg' ? 24 : size === 'sm' ? 19 : 21

  return (
    <span
      className="ss-wordmark"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 9,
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
          {/* Upper sprint velocity rail */}
          <path d="M9.8 5H21.2L16.4 10.2H5L9.8 5Z" fill="var(--text-primary)" />
          {/* Lower sprint velocity rail */}
          <path d="M7.6 13.8H14.2L9.4 19H2.8L7.6 13.8Z" fill="var(--text-primary)" />
          {/* Signal Red leading pulse vertex */}
          <path d="M16.4 13.8H21.2L16.4 19H11.6L16.4 13.8Z" fill="var(--signal)" />
        </svg>
      )}
      <span>
        <span style={{ color: 'var(--text-primary)' }}>Sprint</span>
        <span style={{ color: 'var(--signal)' }}>Signal</span>
      </span>
    </span>
  )
}
