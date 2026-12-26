export default function BoardHeader({ title, cardCount, onAddCard }) {
  return (
    <header className="board-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true"><span></span><span></span></div>
        <span>SprintSignal</span>
      </div>
      <div className="board-heading">
        <div>
          <p className="eyebrow">Product workspace</p>
          <h1>{title}</h1>
        </div>
        <div className="board-actions">
          <span className="card-count">{cardCount} cards</span>
          <button className="secondary-button" type="button">Filter</button>
          <button className="primary-button" type="button" onClick={onAddCard}>+ Add card</button>
          <div className="avatars" aria-label="Board members">
            <span>AM</span><span>SK</span><span>+3</span>
          </div>
        </div>
      </div>
    </header>
  )
}