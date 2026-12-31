import React, { useState } from 'react';
import PostArt from './PostArt';
import { getImageUrl } from '../../data/api';

// Shows the uploaded photo, or a drawn scene if there is none or it fails to load
function PostImage({ post, className }) {
  const [failed, setFailed] = useState(false);

  if (!post.image || failed) {
    return <PostArt id={post.id} category={post.category} className={className} />;
  }
  return (
    <img
      src={getImageUrl(post.image)}
      alt=""
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

export default PostImage;
