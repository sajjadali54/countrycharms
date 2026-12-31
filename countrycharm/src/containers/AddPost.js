import React, { Component } from 'react';

import { Button, Form, Row, Col, Alert } from 'react-bootstrap';

import { CloudUpload, GeoAlt, Globe, Map as MapIcon, Person, Send, TextLeft, Upload } from 'react-bootstrap-icons';

import CategoryIcon from '../components/CategoryIcon';
import LoginLink from '../components/LoginLink';
import { getImageUrl } from '../data/api';
import { countries, placeData } from '../data/Countries';
import { getMapUrl } from '../data/utils';

import './addpost.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// The form that shares a new post, or edits an existing one when it gets a "post" prop
class AddPost extends Component {
  constructor(props) {
    super(props);
    
    this.imageInput = React.createRef();

    // Start from the empty state, then add the post being edited or any saved draft
    const { post } = props;
    const saved = post
      ? { category: post.category, country: post.country, city: post.city, address: post.address || '', title: post.title, name: post.name, desc: post.body }
      : JSON.parse(sessionStorage.getItem('addPostDraft'));
    this.state = {
      category: 'Place',
      country: 'Pakistan',
      city: '',
      address: '',
      title: '',
      name: '',
      desc: '',
      ...saved,
      image: null,
      previewUrl: post?.image ? getImageUrl(post.image) : null,
      errors: {},
      isSubmitting: false
    };
  }

  componentWillUnmount() {
    if (this.state.previewUrl) URL.revokeObjectURL(this.state.previewUrl);
  }

  handleInputChange = (e) => {
    const { name, value } = e.target;
    
    let newState = {
      ...this.state,
      [name]: value,
      errors: { ...this.state.errors, [name]: null }
    };

    // The old city and address are in the previous country
    if (name === 'country') {
      newState.city = '';
      newState.address = '';
    }

    this.setState(newState, () => {
      if (this.props.post) return; // Edits are not drafts
      // Save to sessionStorage
      const { errors, isSubmitting, image, previewUrl, ...draft } = this.state;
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
    const { title, desc, category } = this.state;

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

    if (!category) {
      errors.category = 'Please select a category';
    }

    return errors;
  };

  // The page is long, so take people to the field that needs attention
  focusFirstError = () => document.querySelector('#addPostForm .is-invalid')?.focus();

  handleSubmit = async (e) => {
    e.preventDefault();
    
    const errors = this.validateForm();
    if (Object.keys(errors).length > 0) {
      this.setState({ errors }, this.focusFirstError);
      return;
    }

    this.setState({ isSubmitting: true });

    const postData = new FormData();
    postData.append('category', this.state.category);
    postData.append('country', this.state.country);
    postData.append('city', this.state.city);
    postData.append('address', this.state.address);
    postData.append('title', this.state.title);
    postData.append('name', this.state.name); // The API fills in an alias when this is empty
    postData.append('body', this.state.desc);
    if (this.state.image instanceof File) {
      postData.append('image', this.state.image);
    } else if (this.props.post?.image && !this.state.previewUrl) {
      postData.append('removeImage', 'true');
    }

    try {
      await this.props.onSave(postData);
      if (!this.props.post) sessionStorage.removeItem('addPostDraft');
    } catch (error) {
      const { body, ...fields } = error.fields || {};
      this.setState({
        errors: {
          ...fields,
          desc: body,
          submit: error.message || 'Failed to submit post. Please try again.'
        },
        isSubmitting: false
      }, this.focusFirstError);
    }
  };

  clearForm = () => {
    if (this.state.previewUrl) URL.revokeObjectURL(this.state.previewUrl);
    if (this.imageInput.current) this.imageInput.current.value = '';
    const emptyState = {
      category: 'Place',
      country: 'Pakistan',
      city: '',
      address: '',
      title: '',
      name: '',
      desc: '',
      image: null,
      previewUrl: null,
      errors: {},
      isSubmitting: false
    };
    
    this.setState(emptyState);
    sessionStorage.removeItem('addPostDraft');
  };

  render() {
    const { post, user, isGuest, onCancel } = this.props;
    const { category, country, city, address, title, name, desc, errors, isSubmitting, previewUrl } = this.state;

    return (
      <div className="panel">
        {isGuest && (
          <Alert variant="warning" className="mb-4">
            You are posting as a guest. Nobody can edit or delete a guest post later, not even you.{' '}
            <LoginLink>Log in first</LoginLink> to stay in control. Your text will be saved.
          </Alert>
        )}

        <Form onSubmit={this.handleSubmit} id="addPostForm">
          {/* Category Selection */}
          <div className="form-section">
            <h2 className="form-section-title">What are you sharing?</h2>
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
            <h2 className="form-section-title">Location Details</h2>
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
                    {countries.map((countryName) => <option key={countryName}>{countryName}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="postCity">
                  <Form.Label className="d-flex align-items-center gap-2">
                    <GeoAlt size={16} />
                    City (Optional)
                  </Form.Label>
                  <Form.Control
                    name="city"
                    value={city}
                    onChange={this.handleInputChange}
                    placeholder="Type any city or town"
                    list="citySuggestions"
                    autoComplete="off"
                    maxLength={80}
                    isInvalid={!!errors.city}
                  />
                  <datalist id="citySuggestions">
                    {(placeData[country] || []).map((cityName) => <option key={cityName} value={cityName} />)}
                  </datalist>
                  {errors.city && (
                    <Form.Control.Feedback type="invalid">
                      {errors.city}
                    </Form.Control.Feedback>
                  )}
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group controlId="postAddress">
                  <Form.Label className="d-flex align-items-center gap-2">
                    <MapIcon size={16} />
                    Address or Place Name (Optional)
                  </Form.Label>
                  <Form.Control
                    name="address"
                    value={address}
                    onChange={this.handleInputChange}
                    placeholder="A street, landmark, hotel or restaurant"
                    maxLength={160}
                    isInvalid={!!errors.address}
                  />
                  <Form.Control.Feedback type="invalid">{errors.address}</Form.Control.Feedback>
                  <Form.Text>
                    Readers get a map link.{' '}
                    {address.trim() && (
                      <a href={getMapUrl({ address: address.trim(), city, country })} target="_blank" rel="noopener noreferrer">
                        Check it on the map
                      </a>
                    )}
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>
          </div>

          {/* Post Details */}
          <div className="form-section">
            <h2 className="form-section-title">Post Details</h2>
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
            <h2 className="form-section-title">About You (Optional)</h2>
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
            </Row>
          </div>
        </Form>

        {errors.submit && <Alert variant="danger">{errors.submit}</Alert>}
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
              onClick={onCancel}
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
                  Saving...
                </>
              ) : (
                <>
                  <Send size={16} className="me-2" aria-hidden="true" />
                  {post ? 'Save Changes' : 'Publish'}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default AddPost;