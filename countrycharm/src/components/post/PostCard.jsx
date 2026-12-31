import React from 'react';
import { Link } from 'react-router-dom';
import { GeoAlt } from 'react-bootstrap-icons';
import CategoryIcon from '../CategoryIcon';
import PostImage from './PostImage';
import { formatDate, formatLocation } from '../../data/utils';

function PostCard({ post, fromList = false }) {
  return (
    <article className="post-card">
      <div className="post-card-media">
        <PostImage post={post} className="post-card-image" />
        <span className="category-badge">
          <CategoryIcon category={post.category} size={14} />
          {post.category}
        </span>
        {post.disputed && <span className="disputed-badge">Disputed by readers</span>}
      </div>
      <div className="post-card-body">
        <p className="post-card-location">
          <GeoAlt size={14} aria-hidden="true" /> {formatLocation(post)}
        </p>
        {/* The link covers the whole card, so a click anywhere opens the story */}
        <h3 className="post-card-title">
          <Link to={`/posts/${post.id}`} state={{ fromList }} className="stretched-link">
            {post.title}
          </Link>
        </h3>
        <p className="post-card-text">{post.body}</p>
        <p className="post-card-meta">
          <span className="text-truncate">{post.name}</span>
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
        </p>
      </div>
    </article>
  );
}

export default PostCard;
