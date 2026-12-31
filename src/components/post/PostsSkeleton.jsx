import React from 'react';
import { Card, Placeholder } from 'react-bootstrap';
import './post.css';

// Grey cards in the shape of the real ones, so the page does not jump when posts arrive.
function PostsSkeleton({ count }) {
  return (
    <div role="status">
      <span className="visually-hidden">Loading posts...</span>
      <div className="row_style" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <Card key={index} className="border-0 shadow-sm overflow-hidden" style={{ borderRadius: '16px' }}>
            <Placeholder animation="glow">
              <Placeholder xs={12} style={{ height: '220px' }} />
            </Placeholder>
            <Card.Body className="p-4">
              <Placeholder as={Card.Title} animation="glow"><Placeholder xs={8} /></Placeholder>
              <Placeholder as={Card.Text} animation="glow">
                <Placeholder xs={12} /> <Placeholder xs={10} /> <Placeholder xs={6} />
              </Placeholder>
            </Card.Body>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default PostsSkeleton;
