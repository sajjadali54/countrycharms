import React, { useState } from 'react';
import { GeoAlt } from 'react-bootstrap-icons';
import CategoryIcon from '../CategoryIcon';
import CompletePost from './CompletePost';
import PostImage from './PostImage';
import { formatDate, formatLocation } from '../../data/utils';

function PostCard({ post }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <article className="post-card">
        <div className="post-card-media">
          <PostImage post={post} className="post-card-image" />
          <span className="category-badge">
            <CategoryIcon category={post.category} size={14} />
            {post.category}
          </span>
        </div>
        <div className="post-card-body">
          <p className="post-card-location">
            <GeoAlt size={14} aria-hidden="true" /> {formatLocation(post)}
          </p>
          {/* The button covers the whole card, so a click anywhere opens the post */}
          <h3 className="post-card-title">
            <button type="button" className="stretched-link" onClick={() => setIsOpen(true)}>
              {post.title}
            </button>
          </h3>
          <p className="post-card-text">{post.body}</p>
          <p className="post-card-meta">
            <span className="text-truncate">{post.name}</span>
            <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
          </p>
        </div>
      </article>
      {isOpen && <CompletePost post={post} onClose={() => setIsOpen(false)} />}
    </>
  );
}

export default PostCard;
