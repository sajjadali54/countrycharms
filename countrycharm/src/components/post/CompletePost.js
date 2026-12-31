import React from 'react';
import { CloseButton, Modal } from 'react-bootstrap';
import { Calendar3, GeoAlt, Person } from 'react-bootstrap-icons';
import CategoryIcon from '../CategoryIcon';
import PostImage from './PostImage';
import { formatDate, formatLocation } from '../../data/utils';

function CompletePost({ post, onClose }) {
  return (
    <Modal
      show
      onHide={onClose}
      centered
      scrollable
      size="lg"
      fullscreen="sm-down"
      aria-labelledby="complete-post-title"
    >
      <CloseButton className="post-close" onClick={onClose} />
      <Modal.Body className="p-0">
        <div className="post-hero">
          <PostImage post={post} className="post-hero-image" />
        </div>
        <article className="post-article">
          <span className="category-badge category-badge-inline">
            <CategoryIcon category={post.category} size={14} />
            {post.category}
          </span>
          <h2 id="complete-post-title">{post.title}</h2>
          <ul className="post-facts">
            <li><GeoAlt size={16} aria-hidden="true" /> {formatLocation(post)}</li>
            <li><Person size={16} aria-hidden="true" /> Shared by {post.name}</li>
            <li><Calendar3 size={15} aria-hidden="true" /> {formatDate(post.createdAt)}</li>
          </ul>
          {post.body.split('\n').map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </article>
      </Modal.Body>
    </Modal>
  );
}

export default CompletePost;
