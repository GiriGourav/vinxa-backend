import { Link, useLocation } from 'react-router-dom';
import './Navigation.css';

export const Navigation = () => {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          🎙️ Vinxa
        </Link>

        <div className="navbar-links">
          <Link to="/" className={`nav-link ${isActive('/') ? 'active' : ''}`}>
            Meetings
          </Link>
          <Link to="/settings/security" className={`nav-link ${isActive('/settings/security') ? 'active' : ''}`}>
            Settings
          </Link>
          <Link to="/login" className="nav-link btn-secondary btn-sm">
            Login
          </Link>
        </div>
      </div>
    </nav>
  );
};
