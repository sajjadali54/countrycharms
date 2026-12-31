import React, { Component } from 'react';

import { Button, Form, Row, Col, Alert } from 'react-bootstrap';

import { CloudUpload, GeoAlt, Globe, Person, Send, TextLeft, Upload, XLg } from 'react-bootstrap-icons';

import CategoryIcon from '../components/CategoryIcon';
import LoginLink from '../components/LoginLink';
import { StarInput } from '../components/Stars';
import AddressField from '../components/map/AddressField';
import { getImageUrl } from '../data/api';
import { countries, placeData } from '../data/Countries';
import { getImages } from '../data/utils';

import './addpost.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 5;

const EMPTY_FORM = {
  category: 'Place',
  country: 'Pakistan',
  city: '',
  address: '',
  location: null, // { lat, lng } when a spot on the map was picked
  rating: null,
  wouldReturn: null, // true, false, or null for no answer
  title: '',
  name: '',
  desc: ''
};

// The form that shares a new post, or edits an existing one when it gets a "post" prop
class AddPost extends Component {
  constructor(props) {
    super(props);
    
    this.imageInput = React.createRef();

    // Start from the empty state, then add the post being edited or any saved draft
    const { post } = props;
    const saved = post
      ? {
          category: post.category,
          country: post.country,
          city: post.city,
          address: post.address || '',
          location: post.location || null,
          rating: post.rating || null,
          wouldReturn: post.wouldReturn ?? null,
          title: post.title,
          name: post.name,
          desc: post.body
        }
      : JSON.parse(sessionStorage.getItem('addPostDraft'));
    this.state = {
      ...EMPTY_FORM,
      ...saved,
      // Photos already on the server have a "path"; newly chosen ones have a "file"
      photos: post ? getImages(post).map((path) => ({ path, url: getImageUrl(path) })) : [],
      errors: {},
      isSubmitting: false
    };
  }

  componentWillUnmount() {
    this.state.photos.forEach(this.releasePreview);
  }

  // Previews of new photos use memory until they are released
  releasePreview = ({ file, url }) => {
    if (file) URL.revokeObjectURL(url);
  };

  handleInputChange = (e) => {
    const { name, value } = e.target;
    const changes = { [name]: value };
    // The old city and address are in the previous country
    if (name === 'country') Object.assign(changes, { city: '', address: '', location: null });
    // A pin for the old address would mislead people
    if (name === 'address') changes.location = null;
    this.change(changes);
  };

  // A place from the map suggestions
  handlePick = ({ address, city, country, location }) => this.change({
    address: address.slice(0, 160),
    location,
    ...(city ? { city: city.slice(0, 80) } : {}),
    ...(countries.includes(country) ? { country } : {})
  });

  change = (changes) => {
    const fixed = Object.fromEntries(Object.keys(changes).map((name) => [name, null]));
    this.setState(({ errors }) => ({ ...changes, errors: { ...errors, ...fixed } }), () => {
      if (this.props.post) return; // Edits are not drafts
      const { errors, isSubmitting, photos, ...draft } = this.state;
      sessionStorage.setItem('addPostDraft', JSON.stringify(draft));
    });
  };

  // Keeps the photos that are fine and explains what is wrong with the others
  handleImageChange = (e) => {
    let error = null;
    const added = [];
    for (const file of e.target.files) {
      if (!IMAGE_TYPES.includes(file.type)) error = 'Please choose a JPG, PNG, GIF or WebP image';
      else if (file.size > MAX_IMAGE_SIZE) error = 'Each image must be 5MB or smaller';
      else if (this.state.photos.length + added.length >= MAX_IMAGES) error = `You can add up to ${MAX_IMAGES} photos`;
      else added.push({ file, url: URL.createObjectURL(file) });
    }
    if (this.imageInput.current) this.imageInput.current.value = ''; // So the same file can be chosen again
    this.setState(({ photos, errors }) => ({ photos: [...photos, ...added], errors: { ...errors, images: error } }));
  };

  removePhoto = (photo) => {
    this.releasePreview(photo);
    this.setState(({ photos, errors }) => ({
      photos: photos.filter((other) => other !== photo),
      errors: { ...errors, images: null }
    }));
  };

  validateForm = () => {
    const errors = {};
    const { title, desc, category, rating } = this.state;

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

    if (!rating) {
      errors.rating = 'Please choose 1 to 5 stars';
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
    if (this.state.location) {
      postData.append('lat', this.state.location.lat);
      postData.append('lng', this.state.location.lng);
    }
    postData.append('rating', this.state.rating);
    if (this.state.wouldReturn !== null) postData.append('wouldReturn', this.state.wouldReturn);
    postData.append('title', this.state.title);
    postData.append('name', this.state.name); // The API fills in an alias when this is empty
    postData.append('body', this.state.desc);
    const { photos } = this.state;
    photos.filter(({ file }) => file).forEach(({ file }) => postData.append('images', file));
    if (this.props.post) {
      postData.append('keepImages', JSON.stringify(photos.filter(({ path }) => path).map(({ path }) => path)));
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
    this.state.photos.forEach(this.releasePreview);
    this.setState({ ...EMPTY_FORM, photos: [], errors: {}, isSubmitting: false });
    sessionStorage.removeItem('addPostDraft');
  };

  render() {
    const { post, user, isGuest, onCancel } = this.props;
    const { category, country, city, address, location, rating, wouldReturn, title, name, desc, photos, errors, isSubmitting } = this.state;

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
                <AddressField
                  address={address}
                  city={city}
                  country={country}
                  location={location}
                  error={errors.address}
                  onChange={this.handleInputChange}
                  onPick={this.handlePick}
                  onMove={(moved) => this.change({ location: moved })}
                  onRemovePin={() => this.change({ location: null })}
                />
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
                Add Photos (Optional)
              </Form.Label>
              {photos.length > 0 && (
                <ul className="photo-list">
                  {photos.map((photo, index) => (
                    <li key={photo.url}>
                      <img src={photo.url} alt={`Chosen upload ${index + 1}`} />
                      {index === 0 && <span>Cover</span>}
                      <button type="button" onClick={() => this.removePhoto(photo)} aria-label={`Remove photo ${index + 1}`}>
                        <XLg size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {photos.length < MAX_IMAGES && (
                <div className="image-upload">
                  <CloudUpload size={32} aria-hidden="true" />
                  <strong>Drop photos here, or click to choose</strong>
                  <small>Up to {MAX_IMAGES} photos. JPG, PNG, GIF or WebP, 5MB each</small>
                  {/* Invisible but covers the whole box, so clicking and dropping both work */}
                  <input
                    id="postImage"
                    type="file"
                    multiple
                    ref={this.imageInput}
                    onChange={this.handleImageChange}
                    accept={IMAGE_TYPES.join(',')}
                  />
                </div>
              )}
              {errors.images && <div className="text-danger small mt-1">{errors.images}</div>}
            </Form.Group>
          </div>

          {/* Rating */}
          <div className="form-section">
            <h2 className="form-section-title">Your Verdict</h2>
            <StarInput value={rating} onChange={(stars) => this.change({ rating: stars })} error={errors.rating} />

            <fieldset className="mb-3">
              <legend className="form-label fs-6">Would You Go Again? (Optional)</legend>
              <div className="d-flex gap-2">
                {[[true, 'Yes'], [false, 'No']].map(([answer, label]) => (
                  <Button
                    key={label}
                    variant={wouldReturn === answer ? 'primary' : 'quiet'}
                    aria-pressed={wouldReturn === answer}
                    onClick={() => this.change({ wouldReturn: wouldReturn === answer ? null : answer })}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </fieldset>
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