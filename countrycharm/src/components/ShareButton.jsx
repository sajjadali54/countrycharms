import React from 'react';
import { Link } from 'react-router-dom';

function ShareButton({ className = '', children }) {
  return <Link to="/share" className={`btn btn-accent ${className}`}>{children}</Link>;
}

export default ShareButton;
