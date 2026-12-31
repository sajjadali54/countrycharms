import React from 'react';
import { PlusLg } from 'react-bootstrap-icons';
import './Header.css';

function Header({ onHomeClick, onSharePost }) {
  return (
    <header className="site-header">
      <div className="container d-flex justify-content-between align-items-center">
        <button type="button" className="brand" onClick={onHomeClick} aria-label="Country Charm, show all posts">
          <img src={`${process.env.PUBLIC_URL}/logo.svg`} alt="" width="40" height="40" />
          <span className="brand-text">Country Charm</span>
        </button>
        <button type="button" className="btn btn-accent d-flex align-items-center gap-2" onClick={onSharePost}>
          <PlusLg size={16} aria-hidden="true" />
          Share a post
        </button>
      </div>
    </header>
  );
}

export default Header;
