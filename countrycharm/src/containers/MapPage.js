import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, CloseButton } from 'react-bootstrap';
import { ListUl } from 'react-bootstrap-icons';
import CategoryTabs from '../components/CategoryTabs';
import Footer from '../components/Footer';
import { Stars } from '../components/Stars';
import Header from '../components/header/Header';
import PostImage from '../components/post/PostImage';
import { fetchMapPosts, NO_FILTERS, readParams, writeParams } from '../data/posts';
import { formatLocation } from '../data/utils';
import './App.css';
import './map-page.css';

const LocationMap = lazy(() => import('../components/map/LocationMap'));

// Stories about the same spot (within about 10 metres) share a pin, so none is hidden under another
export const groupBySpot = (posts) => {
  const spots = new Map();
  posts.forEach((post) => {
    const { lat, lng } = post.location;
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (!spots.has(key)) spots.set(key, { key, lat, lng, posts: [] });
    spots.get(key).posts.push(post);
  });
  return [...spots.values()].map((spot) => ({
    ...spot,
    title: spot.posts.length === 1 ? spot.posts[0].title : `${spot.posts.length} stories in ${formatLocation(spot.posts[0])}`,
  }));
};

function SpotCard({ spot, onClose }) {
  return (
    <div className="spot-card">
      <CloseButton onClick={onClose} aria-label="Close" />
      <ul>
        {spot.posts.map((post) => (
          <li key={post.id}>
            <PostImage post={post} className="spot-card-image" />
            <div>
              <Link to={`/posts/${post.id}`} state={{ fromList: true }} className="stretched-link">{post.title}</Link>
              <small>{post.address || formatLocation(post)}</small>
              <Stars rating={post.rating} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MapPage() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { filters } = useMemo(() => readParams(new URLSearchParams(query)), [query]);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    document.title = 'Map · Country Charm';
    window.scrollTo({ top: 0, behavior: 'instant' });
    return () => {
      document.title = 'Country Charm';
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setSelected(null);
    setError('');
    fetchMapPosts(filters, controller.signal)
      .then((data) => setPosts(data.posts))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, [filters]);

  const spots = useMemo(() => groupBySpot(posts || []), [posts]);
  const spot = spots.find(({ key }) => key === selected);
  // The home page has these filters too, and passes them on
  const extraFilters = [filters.search, filters.city, filters.country].filter(Boolean);

  return (
    <div className="app-container">
      <Header />
      <main className="container flex-grow-1 map-page">
        <h1 className="h2">Stories on the map</h1>
        <div className="results-toolbar mb-3">
          <CategoryTabs
            active={filters.category}
            onSelect={(category) => setParams(writeParams({ ...filters, category }, 1), { replace: true })}
          />
          <Link to={`/?${writeParams(filters, 1)}`} className="btn btn-quiet d-flex align-items-center gap-2">
            <ListUl size={16} aria-hidden="true" /> List
          </Link>
        </div>

        {error && <Alert variant="danger">{error}</Alert>}
        <p className="text-muted mb-2" aria-live="polite">
          {!posts && !error && 'Loading...'}
          {posts && (posts.length ? `${posts.length} ${posts.length === 1 ? 'story' : 'stories'}. Choose a pin to see more.` : 'No stories with a pin here yet.')}
          {extraFilters.length > 0 && (
            <>
              {' '}Filtered by {extraFilters.join(', ')}.{' '}
              <button
                type="button"
                className="btn btn-link p-0 align-baseline"
                onClick={() => setParams(writeParams({ ...NO_FILTERS, category: filters.category }, 1), { replace: true })}
              >
                Show all
              </button>
            </>
          )}
        </p>

        <div className="map-frame">
          <Suspense fallback={<div className="location-map" />}>
            <LocationMap
              pins={spots.map(({ lat, lng, title }) => ({ lat, lng, title }))}
              selectedIndex={spots.indexOf(spot)}
              onSelect={(index) => setSelected(spots[index].key)}
              zoomOnScroll
              label="Map of stories"
            />
          </Suspense>
          <div aria-live="polite">{spot && <SpotCard spot={spot} onClose={() => setSelected(null)} />}</div>
        </div>
        <p className="small text-muted mt-2">Only stories whose writer picked a place on the map appear here.</p>
      </main>
      <Footer />
    </div>
  );
}

export default MapPage;
