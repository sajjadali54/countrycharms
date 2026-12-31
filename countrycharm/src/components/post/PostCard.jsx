import React from 'react';
import { Link } from 'react-router-dom';
import { Chat, GeoAlt } from 'react-bootstrap-icons';
import CategoryIcon from '../CategoryIcon';
import PostImage from './PostImage';
import { Stars } from '../Stars';
import TimeAgo from '../TimeAgo';
import { formatLocation, getTextAfterTitle } from '../../data/utils';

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
          <GeoAlt size={14} aria-hidden="true" />
          <span className="me-auto">{formatLocation(post)}</span>
          <Stars rating={post.rating} />
        </p>
        {/* The link covers the whole card, so a click anywhere opens the story */}
        <h3 className="post-card-title">
          <Link to={`/posts/${post.id}`} state={{ fromList }} className="stretched-link">
            {post.title}
          </Link>
        </h3>
        <p className="post-card-text">{getTextAfterTitle(post)}</p>
        <p className="post-card-meta">
          <span className="text-truncate">{post.name}</span>
          {post.commentCount > 0 && (
            <span className="post-card-comments">
              <Chat size={14} aria-hidden="true" /> {post.commentCount}
              <span className="visually-hidden"> {post.commentCount === 1 ? 'comment' : 'comments'}</span>
            </span>
          )}
          <TimeAgo date={post.createdAt} />
        </p>
      </div>
    </article>
  );
}

export default PostCard;
