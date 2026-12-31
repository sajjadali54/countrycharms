import React from 'react';
import PostCard from './PostCard';
import './post.css';

function PostsList({ posts }) {
  return (
    <ul className="post-grid">
      {posts.map((post) => (
        <li key={post.id}>
          <PostCard post={post} />
        </li>
      ))}
    </ul>
  );
}

export default PostsList;
