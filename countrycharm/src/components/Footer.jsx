import React from 'react';
import { Link } from 'react-router-dom';
import { isModerator, useAuth } from './AuthContext';
import ShareButton from './ShareButton';

function Footer({ onSharePost }) {
  const { user } = useAuth();

  return (
    <footer className="app-footer">
      <div className="container">
        <div>
          <p className="footer-title">Know somewhere special?</p>
          <p className="mb-0">Share it, and help someone plan a better trip.</p>
        </div>
        <ShareButton onClick={onSharePost}>Write your story</ShareButton>
      </div>
      <div className="container footer-legal">
        <span>© {new Date().getFullYear()} Country Charm</span>
        {isModerator(user) && <Link to="/moderation">Moderation</Link>}
      </div>
    </footer>
  );
}

export default Footer;
