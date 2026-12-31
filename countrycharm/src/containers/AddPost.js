import React, { Component } from 'react';

import { Button, Form, Row, Col, Alert } from 'react-bootstrap';

import { PlusLg, XLg } from 'react-bootstrap-icons';

import CategoryIcon from '../components/CategoryIcon';
import LoginLink from '../components/LoginLink';
import { StarInput } from '../components/Stars';
import AddressField from '../components/map/AddressField';
import { getImageUrl } from '../data/api';
import { countries, placeData } from '../data/Countries';
import { getImages, hasAutoTitle } from '../data/utils';

import './addpost.css';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 5;

const MIN_REVIEW = 20;

const EMPTY_FORM = {
  category: 'Place',
  hasChosenCategory: false, // Until then, the place on the map may suggest one
  country: '',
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
          hasChosenCategory: true,
          country: post.country,
          city: post.city,
          address: post.address || '',
          location: post.location || null,
          rating: post.rating || null,
          wouldReturn: post.wouldReturn ?? null,
          title: hasAutoTitle(post) ? '' : post.title, // So it follows changes to the review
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
      isDraftSaved: Boolean(!post && saved),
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
    // The old city and pin are in the previous country
    if (name === 'country' && this.state.country) Object.assign(changes, { city: '', location: null });
    // A pin for the old address would mislead people
    if (name === 'address') changes.location = null;
    this.change(changes);
  };

  // A place from the map suggestions, or the person's own location
  handlePick = ({ address, city, country, category, location }) => {
    const newCountry = countries.includes(country) ? country : this.state.country;
    // Without a city in the result, keep the typed one unless it is in another country
    const newCity = city || (newCountry === this.state.country ? this.state.city : '');
    this.change({
      address: address.slice(0, 160),
      location,
      country: newCountry,
      city: newCity.slice(0, 80),
      ...(category && !this.state.hasChosenCategory ? { category } : {})
    });
  };

  change = (changes) => {
    const fixed = Object.fromEntries(Object.keys(changes).map((name) => [name, null]));
    const isDraft = !this.props.post; // Edits are not drafts
    this.setState(({ errors }) => ({ ...changes, isDraftSaved: isDraft, errors: { ...errors, ...fixed } }), () => {
      if (!isDraft) return;
      const { errors, isSubmitting, isDraftSaved, photos, ...draft } = this.state;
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
    const { title, desc, country, rating } = this.state;

    if (!country) {
      errors.country = 'Please choose a country';
    }

    if (title.trim() && title.trim().length < 5) {
      errors.title = 'Use at least 5 characters, or leave it empty';
    }

    if (desc.trim().length < MIN_REVIEW) {
      errors.desc = `Please write at least ${MIN_REVIEW} characters`;
    }

    if (!rating) {
      errors.rating = 'Please choose 1 to 5 stars';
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
    if (this.props.isGuest) postData.append('name', this.state.name); // Members post under their alias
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
    this.setState({ ...EMPTY_FORM, photos: [], errors: {}, isDraftSaved: false, isSubmitting: false });
    sessionStorage.removeItem('addPostDraft');
  };

  render() {
    const { post, isGuest, onCancel } = this.props;
    const { category, country, city, address, location, rating, wouldReturn, title, name, desc, photos, errors, isDraftSaved, isSubmitting } = this.state;

    return (
      <div className="panel share-form">
        {isGuest && (
          <Alert variant="warning" className="py-2 px-3 small">
            You are posting as a guest. Nobody can edit or delete a guest post later, not even you.{' '}
            <LoginLink>Log in first</LoginLink> to stay in control. Your text will be saved.
          </Alert>
        )}

        <Form onSubmit={this.handleSubmit} id="addPostForm">
          {/* Location */}
          <Row className="g-3 mb-3">
            <Col xs={12}>
              <AddressField
                address={address}
                location={location}
                error={errors.address}
                onChange={this.handleInputChange}
                onPick={this.handlePick}
                onMove={(moved) => this.change({ location: moved })}
                onRemovePin={() => this.change({ location: null })}
              />
            </Col>
            <Col xs={6}>
              <Form.Group controlId="postCountry">
                <Form.Label>Country</Form.Label>
                <Form.Select name="country" value={country} onChange={this.handleInputChange} isInvalid={!!errors.country}>
                  <option value="" disabled>Choose a country</option>
                  {countries.map((countryName) => <option key={countryName}>{countryName}</option>)}
                </Form.Select>
                <Form.Control.Feedback type="invalid">{errors.country}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col xs={6}>
              <Form.Group controlId="postCity">
                <Form.Label>City (Optional)</Form.Label>
                <Form.Control
                  name="city"
                  value={city}
                  onChange={this.handleInputChange}
                  placeholder="Any city or town"
                  list="citySuggestions"
                  autoComplete="off"
                  maxLength={80}
                  isInvalid={!!errors.city}
                />
                <datalist id="citySuggestions">
                  {(placeData[country] || []).map((cityName) => <option key={cityName} value={cityName} />)}
                </datalist>
                <Form.Control.Feedback type="invalid">{errors.city}</Form.Control.Feedback>
              </Form.Group>
            </Col>
          </Row>

          {/* Quick choices */}
          <div className="share-choices">
            <fieldset>
              <legend>Type</legend>
              <div className="choice-pills">
                {['Place', 'Hotel', 'Food'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={category === cat}
                    onClick={() => this.change({ category: cat, hasChosenCategory: true })}
                  >
                    <CategoryIcon category={cat} size={15} />
                    {cat}
                  </button>
                ))}
              </div>
            </fieldset>

            <StarInput value={rating} onChange={(stars) => this.change({ rating: stars })} error={errors.rating} />

            <fieldset>
              <legend>Go again? (Optional)</legend>
              <div className="choice-pills">
                {[[true, 'Yes'], [false, 'No']].map(([answer, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={wouldReturn === answer}
                    onClick={() => this.change({ wouldReturn: wouldReturn === answer ? null : answer })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Review */}
          <Form.Group className="mb-3" controlId="postDescription">
            <Form.Label>Your review</Form.Label>
            <Form.Control
              as="textarea"
              name="desc"
              value={desc}
              onChange={this.handleInputChange}
              placeholder="What was it like? Any tips for others?"
              rows={4}
              maxLength={5000}
              isInvalid={!!errors.desc}
              aria-describedby="descHelp"
            />
            <Form.Text id="descHelp" className={errors.desc ? 'text-danger' : 'text-muted'}>
              {errors.desc || `${desc.length}/5000 characters (at least ${MIN_REVIEW})`}
            </Form.Text>
          </Form.Group>

          {/* Photos */}
          <Form.Group className="mb-3" controlId="postImage">
            <Form.Label>Photos (Optional)</Form.Label>
            <ul className="photo-list">
              {photos.map((photo, index) => (
                <li key={photo.url}>
                  <img src={photo.url} alt={`Chosen upload ${index + 1}`} />
                  {index === 0 && <span>Cover</span>}
                  <button type="button" onClick={() => this.removePhoto(photo)} aria-label={`Remove photo ${index + 1}`}>
                    <XLg size={11} aria-hidden="true" />
                  </button>
                </li>
              ))}
              {photos.length < MAX_IMAGES && (
                <li className="photo-add">
                  <PlusLg size={18} aria-hidden="true" />
                  <small>Add</small>
                  {/* Invisible but covers the whole box, so clicking and dropping both work */}
                  <input
                    id="postImage"
                    type="file"
                    multiple
                    ref={this.imageInput}
                    onChange={this.handleImageChange}
                    accept={IMAGE_TYPES.join(',')}
                    aria-describedby="photoHelp"
                  />
                </li>
              )}
            </ul>
            <Form.Text id="photoHelp" className={errors.images ? 'text-danger' : 'text-muted'}>
              {errors.images || `Up to ${MAX_IMAGES}, 5MB each. The first one is the cover.`}
            </Form.Text>
          </Form.Group>

          {/* Title */}
          <Form.Group className="mb-3" controlId="postTitle">
            <Form.Label>Title (Optional)</Form.Label>
            <Form.Control
              name="title"
              value={title}
              onChange={this.handleInputChange}
              placeholder="Empty? We use the first sentence of your review"
              maxLength={120}
              isInvalid={!!errors.title}
            />
            <Form.Control.Feedback type="invalid">{errors.title}</Form.Control.Feedback>
          </Form.Group>

          {errors.submit && <Alert variant="danger" className="py-2 px-3">{errors.submit}</Alert>}

          <div className="share-footer">
            <div>
              {isGuest && (
                <Form.Group controlId="postName">
                  <Form.Label>Your Name (Optional)</Form.Label>
                  <Form.Control
                    name="name"
                    value={name}
                    onChange={this.handleInputChange}
                    placeholder="Anonymous"
                    maxLength={80}
                    isInvalid={!!errors.name}
                  />
                  <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                </Form.Group>
              )}
              <small className="text-muted" role="status">
                {isDraftSaved && `Draft saved in this tab${photos.length ? ', without photos' : ''}`}
              </small>
            </div>
            <div className="d-flex gap-2">
              {!post && (
                <Button variant="link" className="px-2" onClick={this.clearForm} disabled={isSubmitting}>Clear</Button>
              )}
              <Button variant="quiet" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : post ? 'Save Changes' : 'Publish'}
              </Button>
            </div>
          </div>
        </Form>
      </div>
    );
  }
}

export default AddPost;
