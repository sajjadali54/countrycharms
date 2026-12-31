import React from 'react';
import { Link } from 'react-router-dom';
import ShareButton from './ShareButton';

function Footer({ onSharePost }) {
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
        <Link to="/moderation">Moderator login</Link>
      </div>
    </footer>
  );
}

export default Footer;
