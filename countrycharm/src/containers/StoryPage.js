import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar3, Clock, GeoAlt, Link45deg, Map as MapIcon, Pencil, Person, Star } from 'react-bootstrap-icons';

import CategoryIcon from '../components/CategoryIcon';
import Footer from '../components/Footer';
import { Stars } from '../components/Stars';
import TimeAgo from '../components/TimeAgo';
import Header from '../components/header/Header';
import PostArt from '../components/post/PostArt';
import PostImage from '../components/post/PostImage';
import PostsList from '../components/post/PostsList';
import Comments from '../components/story/Comments';
import PhotoGallery from '../components/story/PhotoGallery';
import Reactions from '../components/story/Reactions';
import SaveButton from '../components/story/SaveButton';
import { fetchStory } from '../data/story';
import { formatDateTime, formatLocation, getImages, getMapUrl, getTextAfterTitle, PLACE } from '../data/utils';
import './App.css';
import './story.css';

// The map library is downloaded only for stories that have a pin
const LocationMap = lazy(() => import('../components/map/LocationMap'));

const readingMinutes = (text) => Math.max(1, Math.round(text.trim().split(/\s+/).length / 200));

function BackLink() {
  const navigate = useNavigate();
  const fromList = useLocation().state?.fromList;

  // Going back (instead of to a fresh home page) keeps the visitor's filters and page
  const handleClick = (e) => {
    if (!fromList) return;
    e.preventDefault();
    navigate(-1);
  };

  return (
    <Link to="/" className="back-link" onClick={handleClick}>
      <ArrowLeft size={18} aria-hidden="true" /> Back to stories
    </Link>
  );
}

function CopyLinkButton() {
  const [label, setLabel] = useState('Copy link');

  const handleClick = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLabel('Link copied');
    } catch {
      setLabel('Copy it from the address bar');
    }
  };

  return (
    <button type="button" className="btn btn-quiet w-100" onClick={handleClick}>
      <Link45deg size={20} aria-hidden="true" /> <span aria-live="polite">{label}</span>
    </button>
  );
}

function Story({ post, reactions: initialReactions, related }) {
  const [reactions, setReactions] = useState(initialReactions);
  const [disputed, setDisputed] = useState(post.disputed);
  const images = getImages(post);
  const paragraphs = getTextAfterTitle(post).split('\n').filter((paragraph) => paragraph.trim());

  return (
    <>
      <article>
        <header className="story-hero">
          <PostImage post={post} className="story-hero-image" />
          <div className="story-hero-text">
            <span className="category-badge category-badge-inline">
              <CategoryIcon category={post.category} size={14} />
              {post.category}
            </span>
            <h1>{post.title}</h1>
          </div>
        </header>

        <div className="story-layout">
          <aside className="story-facts" aria-label="At a glance">
            <ul>
              {post.rating && (
                <li>
                  <Star aria-hidden="true" />
                  <span>
                    <Stars rating={post.rating} size={18} />
                    {typeof post.wouldReturn === 'boolean' && (
                      <small className="d-block text-muted">{post.wouldReturn ? 'Would go again' : 'Would not go again'}</small>
                    )}
                  </span>
                </li>
              )}
              <li>
                <GeoAlt aria-hidden="true" />
                <span>
                  {post.address && <strong className="d-block">{post.address}</strong>}
                  {formatLocation(post)}
                </span>
              </li>
              <li><Person aria-hidden="true" /> Shared by {post.name}</li>
              <li>
                <Calendar3 aria-hidden="true" />
                <span>
                  <TimeAgo date={post.createdAt} />
                  <small className="d-block text-muted">{formatDateTime(post.createdAt)}</small>
                </span>
              </li>
              {post.editedAt && <li><Pencil aria-hidden="true" /> <span>Edited <TimeAgo date={post.editedAt} /></span></li>}
              <li><Clock aria-hidden="true" /> {readingMinutes(post.body)} min read</li>
            </ul>
            <SaveButton postId={post.id} initiallySaved={post.isSaved} />
            <a href={getMapUrl(post)} target="_blank" rel="noopener noreferrer" className="btn btn-quiet w-100 mb-2">
              <MapIcon size={18} aria-hidden="true" /> View on map<span className="visually-hidden"> (opens a new tab)</span>
            </a>
            <CopyLinkButton />
            {post.isMine && (
              <div className="d-flex gap-2 mt-2">
                <Link to={`/posts/${post.id}/edit`} className="btn btn-quiet flex-fill">Edit</Link>
                <Link to="/account" className="btn btn-quiet flex-fill">My posts</Link>
              </div>
            )}
          </aside>

          <div className="story-main">
            {disputed && (
              <p className="disputed-notice">
                <strong>Disputed by readers.</strong> Most people who voted say this review does not match their
                experience. Check the comments before you decide.
              </p>
            )}
            <div className="story-text">
              {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
            {images.length > 1 && <PhotoGallery images={images} title={post.title} />}
            {post.location && (
              <div className="story-map">
                <Suspense fallback={null}>
                  <LocationMap
                    pins={[{ ...post.location, title: post.address || post.title }]}
                    label={`Map of ${post.address || formatLocation(post)}`}
                  />
                </Suspense>
              </div>
            )}
            <Reactions
              postId={post.id}
              reactions={reactions}
              isOwnPost={post.isMine}
              onChange={({ disputed: isNowDisputed, ...latest }) => {
                setReactions(latest);
                setDisputed(isNowDisputed);
              }}
            />
            <Comments postId={post.id} />
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="story-related" aria-labelledby="related-title">
          <h2 id="related-title">More from {post.country}</h2>
          <PostsList posts={related} />
        </section>
      )}
    </>
  );
}

function StoryPage() {
  const { id } = useParams();
  const [story, setStory] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStory(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
    fetchStory(id, controller.signal)
      .then((data) => {
        setStory(data);
        document.title = `${data.post.title} · Country Charm`;
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      });
    return () => {
      controller.abort();
      document.title = 'Country Charm';
    };
  }, [id, attempt]);

  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1 story-page">
        <BackLink />
        {!story && !error && (
          <div role="status">
            <span className="visually-hidden">Loading story...</span>
            <div className="story-hero story-hero-loading" />
          </div>
        )}
        {error && (
          <div className="no-posts-container">
            <div className="empty-state" role="alert">
              <PostArt id={0} category={PLACE} className="empty-state-art" />
              <h1 className="h3">{error.status === 404 ? 'Story not found' : "We couldn't load this story"}</h1>
              <p>{error.status === 404 ? 'It may have been removed, or the link may be wrong.' : error.message}</p>
              {error.status !== 404 && (
                <button type="button" className="btn btn-primary" onClick={() => setAttempt(attempt + 1)}>
                  Try Again
                </button>
              )}
            </div>
          </div>
        )}
        {story && <Story key={story.post.id} {...story} />}
      </main>
      <Footer />
    </div>
  );
}

export default StoryPage;
