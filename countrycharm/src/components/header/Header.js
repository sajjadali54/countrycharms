import React from 'react';
import { Link } from 'react-router-dom';
import { PlusLg } from 'react-bootstrap-icons';
import ShareButton from '../ShareButton';
import './Header.css';

function Header({ onSharePost }) {
  return (
    <header className="site-header">
      <div className="container d-flex justify-content-between align-items-center">
        <Link to="/" className="brand" onClick={() => window.scrollTo(0, 0)}>
          <img src={`${process.env.PUBLIC_URL}/logo.svg`} alt="" width="40" height="40" />
          <span className="brand-text">Country Charm</span>
        </Link>
        <ShareButton onClick={onSharePost} className="d-flex align-items-center gap-2">
          <PlusLg size={16} aria-hidden="true" />
          Share a post
        </ShareButton>
      </div>
    </header>
  );
}

export default Header;
