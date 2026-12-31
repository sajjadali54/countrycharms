import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Button, Card, Form, Nav, Spinner } from 'react-bootstrap';

import CommentQueue from './CommentQueue';
import Pagination from '../components/pagination';
import { getImageUrl } from '../data/api';
import {
  fetchQueue,
  getCurrentUser,
  login,
  logout,
  MODERATION_PAGE_SIZE,
  reviewPost,
} from '../data/moderation';
import { formatLocation } from '../data/utils';
import '../components/header/Header.css';
import './moderation.css';

const STATUS_LABELS = {
  pending: 'Pending',
  approved: 'Approved',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
};

function LoginForm({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      onLogin(await login(email, password));
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="moderation-card moderation-login">
      <Card.Body className="p-4">
        <h1 className="h4 mb-3">Moderator login</h1>
        {error && <Alert variant="danger">{error}</Alert>}
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3" controlId="loginEmail">
            <Form.Label>Email</Form.Label>
            <Form.Control
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Form.Group>
          <Form.Group className="mb-4" controlId="loginPassword">
            <Form.Label>Password</Form.Label>
            <Form.Control
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={isSubmitting}>
            {isSubmitting ? 'Logging in...' : 'Log in'}
          </Button>
        </Form>
      </Card.Body>
    </Card>
  );
}

function ReviewCard({ post, onReview }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  // Posts from before moderation existed have no status and count as approved
  const status = post.status || 'approved';

  const decide = async (decision) => {
    if (decision !== 'approved' && !note.trim()) {
      setError('Please add a note explaining this decision.');
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      await onReview(post, decision, note);
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  };

  return (
    <Card as="article" className="moderation-card mb-4">
      <Card.Body className="p-4">
        <div className="d-flex flex-wrap gap-2 mb-2">
          <Badge bg="success">{post.category}</Badge>
          <Badge bg="secondary">{formatLocation(post)}</Badge>
        </div>
        <h2 className="h5">{post.title}</h2>
        <p className="text-muted small">
          {post.name}{post.email && ` (${post.email})`} · {new Date(post.createdAt).toLocaleString()}
        </p>
        {post.image && (
          <img src={getImageUrl(post.image)} alt="Submitted with this post" loading="lazy" className="moderation-image" />
        )}
        <p className="moderation-body">{post.body}</p>

        {post.moderationHistory?.length > 0 && (
          <details className="mb-3">
            <summary>History ({post.moderationHistory.length})</summary>
            <ul className="small mt-2 mb-0">
              {post.moderationHistory.map((entry, index) => (
                <li key={index}>
                  <strong>{STATUS_LABELS[entry.status]}</strong> by {entry.reviewedBy?.email || 'a former moderator'},{' '}
                  {new Date(entry.reviewedAt).toLocaleString()}
                  {entry.note && <>: {entry.note}</>}
                </li>
              ))}
            </ul>
          </details>
        )}

        <Form.Group className="mb-3" controlId={`note-${post.id}`}>
          <Form.Label className="small">Note (required unless you approve)</Form.Label>
          <Form.Control
            as="textarea"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Form.Group>
        {error && <Alert variant="danger" className="py-2">{error}</Alert>}
        <div className="d-flex flex-wrap gap-2">
          {status !== 'approved' && (
            <Button variant="success" disabled={isSaving} onClick={() => decide('approved')}>Approve</Button>
          )}
          {status !== 'changes_requested' && (
            <Button variant="quiet" disabled={isSaving} onClick={() => decide('changes_requested')}>
              Request changes
            </Button>
          )}
          {status !== 'rejected' && (
            <Button variant="outline-danger" disabled={isSaving} onClick={() => decide('rejected')}>Reject</Button>
          )}
        </div>
      </Card.Body>
    </Card>
  );
}

function ReviewQueue({ onSessionEnd }) {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async (signal) => {
    setError('');
    try {
      const data = await fetchQueue(status, page, signal);
      // Reviewing the last post on a page leaves it empty, so step back one
      if (data.posts.length === 0 && page > 1) setPage(page - 1);
      else setQueue(data);
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.status === 401) onSessionEnd();
      else setError(err.message);
    }
  }, [status, page, onSessionEnd]);

  useEffect(() => {
    const controller = new AbortController();
    setQueue(null);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const handleReview = async (post, decision, note) => {
    try {
      await reviewPost(post.id, decision, note);
    } catch (err) {
      if (err.status === 401) onSessionEnd();
      throw err;
    }
    setMessage(`"${post.title}" is now: ${STATUS_LABELS[decision].toLowerCase()}.`);
    await load();
  };

  return (
    <>
      <h1 className="h3 mb-3">Review posts</h1>
      <Nav
        variant="pills"
        activeKey={status}
        onSelect={(key) => { setStatus(key); setPage(1); setMessage(''); }}
        className="mb-4"
      >
        {Object.entries(STATUS_LABELS).map(([key, label]) => (
          <Nav.Item key={key}>
            <Nav.Link as="button" type="button" eventKey={key}>
              {label}{queue && ` (${queue.counts[key]})`}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      <div aria-live="polite">{message && <Alert variant="success">{message}</Alert>}</div>
      {error && (
        <Alert variant="danger">
          {error} <Button variant="link" className="p-0 align-baseline" onClick={() => load()}>Try again</Button>
        </Alert>
      )}
      {!queue && !error && <div className="text-center py-5"><Spinner role="status" aria-label="Loading posts" /></div>}
      {queue && queue.posts.length === 0 && (
        <p className="text-muted text-center py-5">
          {status === 'pending' ? 'All caught up. Nothing is waiting for review.' : 'No posts here.'}
        </p>
      )}
      {queue && queue.posts.map((post) => (
        <ReviewCard key={post.id} post={post} onReview={handleReview} />
      ))}
      {queue && (
        <Pagination
          itemsCount={queue.count}
          pageSize={MODERATION_PAGE_SIZE}
          currentPage={page}
          onPageChange={(next) => { setPage(next); window.scrollTo(0, 0); }}
        />
      )}
    </>
  );
}

function Moderation() {
  const [section, setSection] = useState('posts');
  const [user, setUser] = useState(null);
  const [isChecking, setIsChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch((err) => setError(err.message))
      .finally(() => setIsChecking(false));
  }, []);

  const handleSessionEnd = useCallback(() => setUser(null), []);

  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="moderation-page">
      <header className="site-header">
        <div className="container d-flex justify-content-between align-items-center">
          <Link to="/" className="brand">
            <img src={`${process.env.PUBLIC_URL}/logo.svg`} alt="" width="40" height="40" />
            <span className="brand-text">Country Charm</span>
          </Link>
          {user && (
            <div className="d-flex align-items-center gap-3">
              <span className="d-none d-sm-inline small">{user.email}</span>
              <Button variant="quiet" size="sm" onClick={handleLogout}>Log out</Button>
            </div>
          )}
        </div>
      </header>
      <main className="container py-4">
        {error && <Alert variant="danger">{error}</Alert>}
        {isChecking && <div className="text-center py-5"><Spinner role="status" aria-label="Loading" /></div>}
        {!isChecking && !user && <LoginForm onLogin={(loggedIn) => { setError(''); setUser(loggedIn); }} />}
        {user && (
          <>
            <Nav variant="underline" activeKey={section} onSelect={setSection} className="mb-4">
              <Nav.Link as="button" type="button" eventKey="posts">Posts</Nav.Link>
              <Nav.Link as="button" type="button" eventKey="comments">Comments</Nav.Link>
            </Nav>
            {section === 'posts'
              ? <ReviewQueue onSessionEnd={handleSessionEnd} />
              : <CommentQueue onSessionEnd={handleSessionEnd} />}
          </>
        )}
      </main>
    </div>
  );
}

export default Moderation;
