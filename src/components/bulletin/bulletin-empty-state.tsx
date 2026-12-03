export function BulletinEmptyState() {
  return (
    <div className="bulletin-empty-state">
      <span aria-hidden="true" className="bulletin-empty-state__mark">MLN</span>
      <div>
        <p className="content-label">Company updates</p>
        <h2>No public updates yet</h2>
        <p>
          Approved company announcements and updates will appear here when they are
          available.
        </p>
      </div>
    </div>
  );
}
