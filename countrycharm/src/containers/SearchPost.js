import React, { useState, useEffect } from 'react';

import { Modal, Button, Form, Row, Col } from 'react-bootstrap';

import { Search, X, Filter, Globe, Building, GeoAlt } from 'react-bootstrap-icons';

import { countries, placeData } from '../data/Countries';
import { NO_FILTERS } from '../data/posts';

import './searchpost.css';

function SearchPost({ trigger, filters, onSearchClick, onClose }) {
  const [formData, setFormData] = useState(NO_FILTERS);
  const [cities, setCities] = useState([]);

  // Initialize cities when country changes
  useEffect(() => {
    if (formData.country && placeData[formData.country]) {
      setCities(placeData[formData.country]);
    } else {
      // Combine all cities when no country selected or "All Countries"
      const allCities = Object.values(placeData).flat();
      setCities([...new Set(allCities)]); // Remove duplicates
    }
  }, [formData.country]);

  // Start from the filters already in use when the modal opens
  useEffect(() => {
    if (trigger) {
      setFormData(filters);
    }
  }, [trigger, filters]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
      // A city from the previous country would never match
      ...(name === 'country' ? { city: '' } : {})
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearchClick(formData);
  };

  const handleReset = () => {
    setFormData(NO_FILTERS);
  };

  const getCategoryIcon = (category) => {
    switch(category) {
      case 'Place': return <GeoAlt className="me-1" />;
      case 'Hotel': return <Building className="me-1" />;
      case 'Food': return <span className="me-1">🍽️</span>;
      default: return <Globe className="me-1" />;
    }
  };

  return (
    <Modal
      show={trigger}
      onHide={onClose}
      centered
      backdrop="static"
      className="search-modal"
      size="lg"
    >
      <Modal.Header className="modal-header-custom">
        <div className="d-flex justify-content-between align-items-center w-100">
          <div className="d-flex align-items-center gap-2">
            <Search size={24} />
            <div>
              <Modal.Title className="modal-title-custom mb-0">
                Search Posts
              </Modal.Title>
              <small className="text-white-50">Find specific posts by category, location, or keywords</small>
            </div>
          </div>
          <Button
            variant="link"
            onClick={onClose}
            aria-label="Close"
            className="close-btn-custom p-0"
          >
            <X size={24} color="white" />
          </Button>
        </div>
      </Modal.Header>

      <Modal.Body className="modal-body-custom p-4">
        <Form onSubmit={handleSubmit} id="searchForm">
          <Form.Group className="mb-4" controlId="searchKeyword">
            <Form.Label className="fw-medium">Keyword</Form.Label>
            <Form.Control
              type="search"
              name="search"
              value={formData.search}
              onChange={handleInputChange}
              placeholder="Search titles, descriptions and tags"
              maxLength={100}
              autoFocus
              className="form-control-custom"
            />
          </Form.Group>

          {/* Quick Filters */}
          <div className="quick-filters mb-4">
            <h6 className="mb-3 text-muted">Quick Categories</h6>
            <div className="d-flex flex-wrap gap-2">
              {['All', 'Place', 'Hotel', 'Food'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`quick-filter-btn ${
                    formData.category === cat ? 'active' : ''
                  }`}
                  onClick={() => setFormData(prev => ({ ...prev, category: cat }))}
                >
                  {getCategoryIcon(cat)}
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Main Search Form */}
          <Row className="g-3">
            {/* Category Selection */}
            <Col md={6}>
              <Form.Group controlId="searchCategory">
                <Form.Label className="fw-medium d-flex align-items-center gap-2">
                  <Filter size={16} />
                  Category
                </Form.Label>
                <div className="category-select">
                  <Form.Select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="form-select-custom"
                  >
                    <option value="All">All Categories</option>
                    <option value="Place">Places</option>
                    <option value="Hotel">Hotels</option>
                    <option value="Food">Food & Restaurants</option>
                  </Form.Select>
                  <div className="select-icon">
                    {getCategoryIcon(formData.category)}
                  </div>
                </div>
              </Form.Group>
            </Col>

            {/* Country Selection */}
            <Col md={6}>
              <Form.Group controlId="searchCountry">
                <Form.Label className="fw-medium d-flex align-items-center gap-2">
                  <Globe size={16} />
                  Country
                </Form.Label>
                <Form.Select
                  name="country"
                  value={formData.country}
                  onChange={handleInputChange}
                  className="form-select-custom"
                >
                  <option value="">All Countries</option>
                  {countries.map((country, index) => (
                    <option key={index} value={country}>
                      {country}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            {/* City Selection */}
            <Col md={12}>
              <Form.Group controlId="searchCity">
                <Form.Label className="fw-medium d-flex align-items-center gap-2">
                  <GeoAlt size={16} />
                  City
                </Form.Label>
                <Form.Select
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  className="form-select-custom"
                  disabled={!formData.country && cities.length === 0}
                >
                  <option value="">All Cities</option>
                  {cities.map((city, index) => (
                    <option key={index} value={city}>
                      {city}
                    </option>
                  ))}
                </Form.Select>
                {!formData.country && (
                  <Form.Text className="text-muted">
                    Select a country to see specific cities
                  </Form.Text>
                )}
              </Form.Group>
            </Col>
          </Row>
        </Form>
      </Modal.Body>

      <Modal.Footer className="modal-footer-custom border-top-0">
        <div className="d-flex justify-content-between w-100">
          <Button
            variant="outline-secondary"
            onClick={handleReset}
            className="px-4"
          >
            Reset Filters
          </Button>
          <div className="d-flex gap-3">
            <Button
              variant="outline-primary"
              onClick={onClose}
              className="px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="searchForm"
              variant="primary"
              className="px-4 search-submit-btn"
            >
              <Search size={18} className="me-2" />
              Search Posts
            </Button>
          </div>
        </div>
      </Modal.Footer>
    </Modal>
  );
}

export default SearchPost;