import React from 'react';
import { Link, useLocation } from 'react-router-dom';

// Remembers the current page, so the reader returns to it after logging in
function LoginLink({ className, children }) {
  const { pathname, search } = useLocation();
  return <Link to="/login" state={{ from: `${pathname}${search}` }} className={className}>{children}</Link>;
}

export default LoginLink;
