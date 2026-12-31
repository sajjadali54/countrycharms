import React from 'react';
import './post.css';

// Empty cards in the shape of the real ones, so the page does not jump when posts arrive
function PostsSkeleton({ count }) {
  return (
    <div role="status">
      <span className="visually-hidden">Loading posts...</span>
      <div className="post-grid" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="post-card post-skeleton">
            <div className="post-card-media" />
            <div className="post-card-body">
              <span style={{ width: '35%' }} />
              <span style={{ width: '85%', height: '1.4rem' }} />
              <span />
              <span style={{ width: '70%' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PostsSkeleton;
