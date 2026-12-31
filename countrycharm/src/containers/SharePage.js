import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';

import { useAuth } from '../components/AuthContext';
import Footer from '../components/Footer';
import RequireLogin from '../components/RequireLogin';
import Header from '../components/header/Header';
import { updatePost } from '../data/account';
import { addPost } from '../data/posts';
import { fetchStory } from '../data/story';
import AddPost from './AddPost';
import './App.css';
import './account.css';

function NewPost() {
  const { user, isChecking } = useAuth();
  const navigate = useNavigate();

  // Errors go back to the form, which shows them next to the fields.
  // "replace" stops the Back button from returning to the finished form.
  const handleSave = async (formData) => {
    const { id } = await addPost(formData);
    toast.success(user
      ? 'Your experience is live! Change it any time under "My posts".'
      : 'Your experience is live! Thank you for sharing.');
    navigate(`/posts/${id}`, { replace: true });
  };

  return (
    <>
      <h1 className="h3 mb-1">Share your experience</h1>
      <p className="text-muted mb-3">Tell others about somewhere worth the trip, or somewhere to avoid.</p>
      <AddPost user={user} isGuest={!user && !isChecking} onSave={handleSave} onCancel={() => navigate('/')} />
    </>
  );
}

function EditPost() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchStory(id, controller.signal)
      .then((story) => (story.post.isMine ? setPost(story.post) : setError('Only the person who wrote this can edit it.')))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, [id]);

  const handleSave = async (formData) => {
    await updatePost(id, formData);
    toast.success('Your changes are live.');
    navigate(`/posts/${id}`, { replace: true });
  };

  return (
    <>
      <h1 className="h3 mb-1">Edit your experience</h1>
      <p className="text-muted mb-3">Readers will see that it was edited.</p>
      {error && <Alert variant="danger">{error}</Alert>}
      {!post && !error && <div className="text-center py-5"><Spinner role="status" aria-label="Loading post" /></div>}
      {post && <AddPost post={post} user={user} onSave={handleSave} onCancel={() => navigate(-1)} />}
    </>
  );
}

function SharePage({ isEdit = false }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = `${isEdit ? 'Edit' : 'Share'} your experience · Country Charm`;
    return () => {
      document.title = 'Country Charm';
    };
  }, [isEdit]);

  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1 account-page share-page">
        {isEdit ? <RequireLogin><EditPost /></RequireLogin> : <NewPost />}
      </main>
      <Footer />
    </div>
  );
}

export default SharePage;
