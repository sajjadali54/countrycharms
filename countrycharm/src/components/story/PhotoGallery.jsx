import React, { useState } from 'react';
import { Carousel, Modal } from 'react-bootstrap';
import { getImageUrl } from '../../data/api';

function PhotoGallery({ images, title }) {
  const [open, setOpen] = useState(null); // The number of the enlarged photo
  const describe = (index) => `Photo ${index + 1} of ${images.length}`;

  return (
    <section className="photo-gallery" aria-label="Photos">
      <ul>
        {images.map((image, index) => (
          <li key={image}>
            <button type="button" onClick={() => setOpen(index)} aria-label={`Enlarge ${describe(index).toLowerCase()}`}>
              <img src={getImageUrl(image)} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <Modal show={open !== null} onHide={() => setOpen(null)} centered size="xl" aria-labelledby="gallery-title">
        <Modal.Header closeButton>
          <Modal.Title id="gallery-title" className="fs-5">{title}</Modal.Title>
        </Modal.Header>
        <Carousel activeIndex={open ?? 0} onSelect={setOpen} interval={null} className="photo-viewer">
          {images.map((image, index) => (
            <Carousel.Item key={image}>
              <img src={getImageUrl(image)} alt={describe(index)} />
            </Carousel.Item>
          ))}
        </Carousel>
      </Modal>
    </section>
  );
}

export default PhotoGallery;
