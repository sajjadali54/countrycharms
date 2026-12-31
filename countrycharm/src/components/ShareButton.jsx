import React from 'react';
import { Link } from 'react-router-dom';

// Opens the share form directly on the home page, or goes there first from any other page
function ShareButton({ onClick, className = '', children }) {
  const classes = `btn btn-accent ${className}`;
  if (onClick) return <button type="button" className={classes} onClick={onClick}>{children}</button>;
  return <Link to="/" state={{ share: true }} className={classes}>{children}</Link>;
}

export default ShareButton;
