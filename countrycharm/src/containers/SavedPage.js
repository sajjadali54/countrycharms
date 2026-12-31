import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from 'react-bootstrap';
import Footer from '../components/Footer';
import RequireLogin from '../components/RequireLogin';
import Header from '../components/header/Header';
import PostsList from '../components/post/PostsList';
import PostsSkeleton from '../components/post/PostsSkeleton';
import { fetchSavedPosts } from '../data/account';
import './App.css';

function SavedStories() {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchSavedPosts(controller.signal)
      .then(setPosts)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, []);

  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!posts) return <PostsSkeleton count={3} />;
  if (posts.length === 0) {
    return (
      <p className="text-muted py-4">
        Nothing saved yet. Open a story and choose “Save for later”. <Link to="/">Browse stories</Link>
      </p>
    );
  }
  return <PostsList posts={posts} />;
}

function SavedPage() {
  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1 py-5">
        <h1 className="h2">Saved stories</h1>
        <p className="text-muted mb-4">Ideas for your next trip. Only you can see this list.</p>
        <RequireLogin><SavedStories /></RequireLogin>
      </main>
      <Footer />
    </div>
  );
}

export default SavedPage;
