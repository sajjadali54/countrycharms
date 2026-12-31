import React, { useEffect, useState } from 'react';
import { Button, Col, Form, Modal, Row } from 'react-bootstrap';

import CategoryIcon from '../components/CategoryIcon';
import { countries, placeData } from '../data/Countries';
import { NO_FILTERS } from '../data/posts';
import { ALL, FOOD, HOTEL, PLACE } from '../data/utils';

const allCities = [...new Set(Object.values(placeData).flat())];

function SearchPost({ trigger, filters, onSearchClick, onClose }) {
  const [formData, setFormData] = useState(NO_FILTERS);
  const cities = formData.country ? placeData[formData.country] || [] : allCities;

  // Start from the filters already in use when the dialog opens
  useEffect(() => {
    if (trigger) setFormData(filters);
  }, [trigger, filters]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      // A city from the previous country would never match
      ...(name === 'country' ? { city: '' } : {}),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearchClick({ ...formData, city: formData.city.trim() });
  };

  return (
    <Modal show={trigger} onHide={onClose} centered scrollable fullscreen="sm-down" aria-labelledby="filters-title">
      <Modal.Header closeButton>
        <Modal.Title id="filters-title">Filter posts</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form onSubmit={handleSubmit} id="searchForm">
          <Form.Group className="mb-4" controlId="searchKeyword">
            <Form.Label>Keyword</Form.Label>
            <Form.Control
              type="search"
              name="search"
              value={formData.search}
              onChange={handleInputChange}
              placeholder="Titles, descriptions, addresses and tags"
              maxLength={100}
            />
          </Form.Group>

          <fieldset className="mb-4">
            <legend className="form-label fs-6">Category</legend>
            <div className="category-options">
              {[ALL, PLACE, HOTEL, FOOD].map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={formData.category === category}
                  className={`category-select-btn ${formData.category === category ? 'active' : ''}`}
                  onClick={() => setFormData((prev) => ({ ...prev, category }))}
                >
                  <CategoryIcon category={category} size={22} />
                  {category}
                </button>
              ))}
            </div>
          </fieldset>

          <Row className="g-3">
            <Col sm={6}>
              <Form.Group controlId="searchCountry">
                <Form.Label>Country</Form.Label>
                <Form.Select name="country" value={formData.country} onChange={handleInputChange}>
                  <option value="">All countries</option>
                  {countries.map((country) => <option key={country}>{country}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6}>
              <Form.Group controlId="searchCity">
                <Form.Label>City</Form.Label>
                <Form.Control
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  placeholder="All cities"
                  list="searchCities"
                  autoComplete="off"
                  maxLength={80}
                />
                <datalist id="searchCities">
                  {cities.map((city) => <option key={city} value={city} />)}
                </datalist>
              </Form.Group>
            </Col>
          </Row>
        </Form>
      </Modal.Body>

      <Modal.Footer className="justify-content-between">
        <Button variant="quiet" onClick={() => setFormData({ ...NO_FILTERS, sort: filters.sort })}>Reset</Button>
        <Button type="submit" form="searchForm">Show posts</Button>
      </Modal.Footer>
    </Modal>
  );
}

export default SearchPost;
