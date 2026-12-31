import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from 'react-bootstrap';
import { useAuth } from './AuthContext';

// Sends guests to the login page, then back here.
// This is only for convenience: the API does the real access checks.
function RequireLogin({ children }) {
  const { user, isChecking } = useAuth();
  const { pathname } = useLocation();
  if (isChecking) return <div className="text-center py-5"><Spinner role="status" aria-label="Loading" /></div>;
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />;
  return children;
}

export default RequireLogin;
