import { HiOutlineClock } from 'react-icons/hi';

export default function PlaceholderPage({ title, description }) {
  return (
    <div className="animate-slide-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-description">{description}</p>
        </div>
      </div>
      <div className="card">
        <div className="card-body">
          <div className="empty-state">
            <div className="empty-state-icon"><HiOutlineClock /></div>
            <h3>Coming Soon</h3>
            <p>This module is being built as part of the system. Check back soon!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
