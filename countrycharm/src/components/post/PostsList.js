import React from 'react';
import PostCard from './PostCard';
import './post.css';

function PostsList({ posts, fromList }) {
  return (
    <ul className="post-grid">
      {posts.map((post) => (
        <li key={post.id}>
          <PostCard post={post} fromList={fromList} />
        </li>
      ))}
    </ul>
  );
}

export default PostsList;
