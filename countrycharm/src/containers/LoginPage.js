import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Alert, Button, Form, Nav } from 'react-bootstrap';
import { useAuth } from '../components/AuthContext';
import Header from '../components/header/Header';
import { login, register } from '../data/account';
import './App.css';
import './account.css';

function LoginPage() {
  const { user, setUser } = useAuth();
  const returnTo = useLocation().state?.from || '/';
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isNew = mode === 'register';

  if (user) return <Navigate to={returnTo} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      setUser(await (isNew ? register : login)(email, password));
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1">
        <div className="panel login-panel">
          <h1 className="h2">{isNew ? 'Join Country Charm' : 'Welcome back'}</h1>
          <p className="text-muted">
            {isNew
              ? 'React, comment and manage your posts. Others only see a nickname, never your email.'
              : 'Log in to react, comment and manage your posts.'}
          </p>
          <Nav variant="underline" activeKey={mode} onSelect={(key) => { setMode(key); setError(''); }} className="mb-4">
            <Nav.Link as="button" type="button" eventKey="login">Log in</Nav.Link>
            <Nav.Link as="button" type="button" eventKey="register">Create account</Nav.Link>
          </Nav>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="loginEmail">
              <Form.Label>Email</Form.Label>
              <Form.Control
                type="email"
                autoComplete="username"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-4" controlId="loginPassword">
              <Form.Label>Password</Form.Label>
              <Form.Control
                type="password"
                autoComplete={isNew ? 'new-password' : 'current-password'}
                minLength={isNew ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {isNew && <Form.Text>At least 8 characters</Form.Text>}
            </Form.Group>
            <Button type="submit" className="w-100" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait...' : isNew ? 'Join now' : 'Continue'}
            </Button>
          </Form>
        </div>
      </main>
    </div>
  );
}

export default LoginPage;
