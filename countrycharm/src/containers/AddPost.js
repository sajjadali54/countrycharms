import React, { Component } from 'react';

import { Modal, Button, Form, Row, Col, Alert } from 'react-bootstrap';

import { CloudUpload, Envelope, GeoAlt, Globe, Person, Send, TextLeft, Upload } from 'react-bootstrap-icons';

import CategoryIcon from '../components/CategoryIcon';
import { getImageUrl } from '../data/api';
import { countries, placeData } from '../data/Countries';

import './addpost.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// Shares a new post, or edits an existing one when it gets a "post" prop
class AddPost extends Component {
  constructor(props) {
    super(props);
    
    this.imageInput = React.createRef();

    // Start from the empty state, then add the post being edited or any saved draft
    const { post } = props;
    const saved = post
      ? { category: post.category, country: post.country, city: post.city, title: post.title, name: post.name, desc: post.body }
      : JSON.parse(sessionStorage.getItem('addPostDraft'));
    this.state = {
      category: 'Place',
      country: 'Pakistan',
      city: '',
      title: '',
      name: '',
      email: '',
      desc: '',
      ...saved,
      image: null,
      previewUrl: post?.image ? getImageUrl(post.image) : null,
      errors: {},
      isSubmitting: false
    };

    // Initialize cities based on country
    this.state.cities = this.getCities(this.state.country);
  }

  componentWillUnmount() {
    if (this.state.previewUrl) URL.revokeObjectURL(this.state.previewUrl);
  }

  getCities = (country) => {
    if (country && placeData[country]) {
      return placeData[country];
    }
    return [];
  };

  handleInputChange = (e) => {
    const { name, value } = e.target;
    
    let newState = {
      ...this.state,
      [name]: value,
      errors: { ...this.state.errors, [name]: null }
    };

    // If country changes, update cities
    if (name === 'country') {
      newState.cities = this.getCities(value);
      newState.city = ''; // Reset city when country changes
    }

    this.setState(newState, () => {
      if (this.props.post) return; // Edits are not drafts
      // Save to sessionStorage
      const { errors, cities, isSubmitting, image, previewUrl, ...draft } = this.state;
      sessionStorage.setItem('addPostDraft', JSON.stringify(draft));
    });
  };

  handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      this.setImage(null, 'Please choose a JPG, PNG, GIF or WebP image');
    } else if (file.size > MAX_IMAGE_SIZE) {
      this.setImage(null, 'Image must be 5MB or smaller');
    } else {
      this.setImage(file);
    }
  };

  setImage = (image, error = null) => {
    if (this.state.previewUrl) URL.revokeObjectURL(this.state.previewUrl);
    if (!image && this.imageInput.current) this.imageInput.current.value = '';
    this.setState(({ errors }) => ({
      image,
      previewUrl: image ? URL.createObjectURL(image) : null,
      errors: { ...errors, image: error }
    }));
  };

  validateForm = () => {
    const errors = {};
    const { title, desc, email, category } = this.state;

    if (!title.trim()) {
      errors.title = 'Title is required';
    } else if (title.trim().length < 5) {
      errors.title = 'Title must be at least 5 characters';
    }

    if (!desc.trim()) {
      errors.desc = 'Description is required';
    } else if (desc.trim().length < 50) {
      errors.desc = 'Description must be at least 50 characters';
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!category) {
      errors.category = 'Please select a category';
    }

    return errors;
  };

  handleSubmit = async (e) => {
    e.preventDefault();
    
    const errors = this.validateForm();
    if (Object.keys(errors).length > 0) {
      this.setState({ errors });
      return;
    }

    this.setState({ isSubmitting: true });

    const postData = new FormData();
    postData.append('category', this.state.category);
    postData.append('country', this.state.country);
    postData.append('city', this.state.city);
    postData.append('title', this.state.title);
    postData.append('name', this.state.name); // The API fills in an alias when this is empty
    if (!this.props.user) postData.append('email', this.state.email);
    postData.append('body', this.state.desc);
    if (this.state.image instanceof File) {
      postData.append('image', this.state.image);
    } else if (this.props.post?.image && !this.state.previewUrl) {
      postData.append('removeImage', 'true');
    }

    try {
      // Call the parent's add function
      await this.props.addButtonClick(postData);
      
      // Clear form and sessionStorage on success
      if (!this.props.post) this.clearForm();
      
    } catch (error) {
      const { body, ...fields } = error.fields || {};
      this.setState({
        errors: {
          ...fields,
          desc: body,
          submit: error.message || 'Failed to submit post. Please try again.'
        },
        isSubmitting: false
      });
    }
  };

  clearForm = () => {
    if (this.state.previewUrl) URL.revokeObjectURL(this.state.previewUrl);
    if (this.imageInput.current) this.imageInput.current.value = '';
    const emptyState = {
      category: 'Place',
      country: 'Pakistan',
      city: '',
      title: '',
      name: '',
      email: '',
      desc: '',
      image: null,
      previewUrl: null,
      errors: {},
      isSubmitting: false,
      cities: this.getCities('Pakistan')
    };
    
    this.setState(emptyState);
    sessionStorage.removeItem('addPostDraft');
  };

  // Closing keeps the draft; only "Clear Form" or a successful submit removes it
  handleClose = () => {
    this.props.onClose();
  };

  render() {
    const { trigger, post, user } = this.props;
    const { category, country, city, title, name, email, desc, errors, isSubmitting, cities, previewUrl } = this.state;

    return (
      <Modal
        show={trigger}
        onHide={this.handleClose}
        centered
        scrollable
        backdrop="static"
        size="lg"
        fullscreen="sm-down"
        aria-labelledby="share-title"
      >
        <Modal.Header closeButton>
          <div>
            <Modal.Title id="share-title">{post ? 'Edit your post' : 'Share a post'}</Modal.Title>
            <p className="text-muted mb-0">
              {post ? 'A moderator reviews every change before it is public.' : 'Tell others about somewhere worth the trip.'}
            </p>
          </div>
        </Modal.Header>

        <Modal.Body>
          {errors.submit && (
            <Alert variant="danger" className="mb-4">
              {errors.submit}
            </Alert>
          )}

          <Form onSubmit={this.handleSubmit} id="addPostForm">
            {/* Category Selection */}
            <div className="form-section">
              <h3 className="form-section-title">What are you sharing?</h3>
              <div className="category-options">
                {['Place', 'Hotel', 'Food'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={category === cat}
                    className={`category-select-btn ${
                      category === cat ? 'active' : ''
                    }`}
                    onClick={() => this.handleInputChange({
                      target: { name: 'category', value: cat }
                    })}
                  >
                    <CategoryIcon category={cat} size={22} />
                    {cat}
                  </button>
                ))}
              </div>
              {errors.category && (
                <div className="text-danger small mt-1">{errors.category}</div>
              )}
            </div>

            {/* Location Details */}
            <div className="form-section">
              <h3 className="form-section-title">Location Details</h3>
              <Row className="g-3">
                <Col md={6}>
                  <Form.Group controlId="postCountry">
                    <Form.Label className="d-flex align-items-center gap-2">
                      <Globe size={16} />
                      Country
                    </Form.Label>
                    <Form.Select
                      name="country"
                      value={country}
                      onChange={this.handleInputChange}
                    >
                      {countries.map((countryName, index) => (
                        <option key={index} value={countryName}>
                          {countryName}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="postCity">
                    <Form.Label className="d-flex align-items-center gap-2">
                      <GeoAlt size={16} />
                      City (Optional)
                    </Form.Label>
                    <Form.Select
                      name="city"
                      value={city}
                      onChange={this.handleInputChange}
                      isInvalid={!!errors.city}
                    >
                      <option value="">Select a city</option>
                      {cities.map((cityName, index) => (
                        <option key={index} value={cityName}>
                          {cityName}
                        </option>
                      ))}
                    </Form.Select>
                    {errors.city && (
                      <Form.Control.Feedback type="invalid">
                        {errors.city}
                      </Form.Control.Feedback>
                    )}
                  </Form.Group>
                </Col>
              </Row>
            </div>

            {/* Post Details */}
            <div className="form-section">
              <h3 className="form-section-title">Post Details</h3>
              <Form.Group className="mb-3" controlId="postTitle">
                <Form.Label>Post Title</Form.Label>
                <Form.Control
                  type="text"
                  name="title"
                  value={title}
                  onChange={this.handleInputChange}
                  placeholder="Give your post a descriptive title"
                  maxLength={120}
                  isInvalid={!!errors.title}
                />
                {errors.title && (
                  <Form.Control.Feedback type="invalid">
                    {errors.title}
                  </Form.Control.Feedback>
                )}
              </Form.Group>

              <Form.Group className="mb-3" controlId="postDescription">
                <Form.Label className="d-flex align-items-center gap-2">
                  <TextLeft size={16} />
                  Description
                </Form.Label>
                <Form.Control
                  as="textarea"
                  name="desc"
                  value={desc}
                  onChange={this.handleInputChange}
                  placeholder="Share your experience in detail..."
                  rows={5}
                  maxLength={5000}
                  isInvalid={!!errors.desc}
                />
                <div className="d-flex justify-content-between mt-1">
                  <Form.Text className={errors.desc ? 'text-danger' : 'text-muted'}>
                    {errors.desc || `${desc.length}/5000 characters (min 50)`}
                  </Form.Text>
                </div>
              </Form.Group>

              <Form.Group className="mb-3" controlId="postImage">
                <Form.Label className="d-flex align-items-center gap-2">
                  <Upload size={16} />
                  Add a Photo (Optional)
                </Form.Label>
                <div className={`image-upload ${previewUrl ? 'has-image' : ''}`}>
                  {previewUrl ? (
                    <img src={previewUrl} alt="Your selected upload" className="image-preview" />
                  ) : (
                    <>
                      <CloudUpload size={32} aria-hidden="true" />
                      <strong>Drop a photo here, or click to choose</strong>
                    </>
                  )}
                  <small>{previewUrl ? 'Click or drop another photo to replace it' : 'JPG, PNG, GIF or WebP, up to 5MB'}</small>
                  {/* Invisible but covers the whole box, so clicking and dropping both work */}
                  <input
                    id="postImage"
                    type="file"
                    name="image"
                    ref={this.imageInput}
                    onChange={this.handleImageChange}
                    accept={IMAGE_TYPES.join(',')}
                  />
                </div>
                {previewUrl && (
                  <Button variant="link" size="sm" className="px-0" onClick={() => this.setImage(null)}>
                    Remove photo
                  </Button>
                )}
                {errors.image && <div className="text-danger small mt-1">{errors.image}</div>}
              </Form.Group>
            </div>

            {/* Author Information */}
            <div className="form-section">
              <h3 className="form-section-title">About You (Optional)</h3>
              <Row className="g-3">
                <Col md={6}>
                  <Form.Group controlId="postName">
                    <Form.Label className="d-flex align-items-center gap-2">
                      <Person size={16} />
                      Your Name
                    </Form.Label>
                    <Form.Control
                      type="text"
                      name="name"
                      value={name}
                      onChange={this.handleInputChange}
                      placeholder={user?.alias || 'Anonymous'}
                      maxLength={80}
                    />
                  </Form.Group>
                </Col>
                {!user && (
                <Col md={6}>
                  <Form.Group controlId="postEmail">
                    <Form.Label className="d-flex align-items-center gap-2">
                      <Envelope size={16} />
                      Email Address
                    </Form.Label>
                    <Form.Control
                      type="email"
                      name="email"
                      value={email}
                      onChange={this.handleInputChange}
                      placeholder="your.email@example.com"
                      maxLength={120}
                      isInvalid={!!errors.email}
                    />
                    {errors.email && (
                      <Form.Control.Feedback type="invalid">
                        {errors.email}
                      </Form.Control.Feedback>
                    )}
                    <Form.Text className="text-muted">
                      Only our moderators can see your email
                    </Form.Text>
                  </Form.Group>
                </Col>
                )}
              </Row>
            </div>
          </Form>
        </Modal.Body>

        <Modal.Footer>
          <div className="d-flex flex-wrap justify-content-between gap-2 w-100">
            {post ? <span /> : (
            <Button
              variant="quiet"
              onClick={this.clearForm}
              disabled={isSubmitting}
            >
              Clear Form
            </Button>
            )}
            <div className="d-flex gap-2">
              <Button
                variant="quiet"
                onClick={this.handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="addPostForm"
                variant="primary"
                className="d-flex align-items-center"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send size={16} className="me-2" aria-hidden="true" />
                    {post ? 'Save Changes' : 'Submit for Review'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </Modal.Footer>
      </Modal>
    );
  }
}

export default AddPost;