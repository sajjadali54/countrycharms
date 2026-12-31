import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Button, Modal, Spinner } from 'react-bootstrap';
import { useAuth } from '../components/AuthContext';
import Footer from '../components/Footer';
import RequireLogin from '../components/RequireLogin';
import Header from '../components/header/Header';
import PostImage from '../components/post/PostImage';
import { deletePost, fetchMyPosts, updatePost } from '../data/account';
import { formatDate, formatLocation, STATUS_LABELS } from '../data/utils';
import AddPost from './AddPost';
import './App.css';
import './account.css';

const STATUS_COLORS = { pending: 'warning', approved: 'success', changes_requested: 'info', rejected: 'danger' };

function MyPost({ post, onEdit, onDelete }) {
  return (
    <li className="panel my-post">
      <PostImage post={post} className="my-post-image" />
      <div className="my-post-content">
        <Badge bg={STATUS_COLORS[post.status]} text={['pending', 'changes_requested'].includes(post.status) ? 'dark' : undefined}>
          {STATUS_LABELS[post.status]}
        </Badge>
        <h2 className="h5 mt-2 mb-1">
          {post.status === 'approved' ? <Link to={`/posts/${post.id}`}>{post.title}</Link> : post.title}
        </h2>
        <p className="text-muted small mb-2">{formatLocation(post)} · {formatDate(post.createdAt)}</p>
        {post.note && ['rejected', 'changes_requested'].includes(post.status) && (
          <p className="moderator-note"><strong>Moderator's note:</strong> {post.note}</p>
        )}
        <div className="d-flex gap-2">
          <Button variant="quiet" size="sm" onClick={() => onEdit(post)} aria-label={`Edit ${post.title}`}>Edit</Button>
          <Button variant="outline-danger" size="sm" onClick={() => onDelete(post)} aria-label={`Delete ${post.title}`}>Delete</Button>
        </div>
      </div>
    </li>
  );
}

function DeleteDialog({ post, onClose, onDeleted }) {
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deletePost(post.id);
      onDeleted();
    } catch (err) {
      setError(err.message);
      setIsDeleting(false);
    }
  };

  return (
    <Modal show centered onHide={onClose} aria-labelledby="delete-title">
      <Modal.Header closeButton>
        <Modal.Title id="delete-title">Delete this post?</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        “{post.title}” will be deleted for good, along with its comments and reactions.
      </Modal.Body>
      <Modal.Footer>
        <Button variant="quiet" onClick={onClose}>Keep it</Button>
        <Button variant="danger" disabled={isDeleting} onClick={handleDelete}>Delete post</Button>
      </Modal.Footer>
    </Modal>
  );
}

function MyPosts() {
  const { user } = useAuth();
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async (signal) => {
    setError('');
    try {
      setPosts(await fetchMyPosts(signal));
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const handleSave = async (formData) => {
    await updatePost(editing.id, formData);
    setEditing(null);
    setMessage('Saved. Your post is hidden until a moderator approves the changes.');
    await load();
  };

  const handleDeleted = async () => {
    setDeleting(null);
    setMessage('Your post was deleted.');
    await load();
  };

  return (
    <>
      <h1 className="h2">My posts</h1>
      <p className="text-muted mb-4">Others see you as {user.alias}. Only you and the moderators can see this page's details.</p>
      <div aria-live="polite">{message && <Alert variant="success">{message}</Alert>}</div>
      {error && (
        <Alert variant="danger">
          {error} <Button variant="link" className="p-0 align-baseline" onClick={() => load()}>Try again</Button>
        </Alert>
      )}
      {!posts && !error && <div className="text-center py-5"><Spinner role="status" aria-label="Loading posts" /></div>}
      {posts?.length === 0 && (
        <p className="text-muted py-4">You haven't shared anything yet. Posts you write while logged in appear here.</p>
      )}
      <ul className="list-unstyled">
        {posts?.map((post) => <MyPost key={post.id} post={post} onEdit={setEditing} onDelete={setDeleting} />)}
      </ul>
      {editing && (
        <AddPost trigger post={editing} user={user} addButtonClick={handleSave} onClose={() => setEditing(null)} />
      )}
      {deleting && <DeleteDialog post={deleting} onClose={() => setDeleting(null)} onDeleted={handleDeleted} />}
    </>
  );
}

function AccountPage() {
  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1 account-page">
        <RequireLogin><MyPosts /></RequireLogin>
      </main>
      <Footer />
    </div>
  );
}

export default AccountPage;
