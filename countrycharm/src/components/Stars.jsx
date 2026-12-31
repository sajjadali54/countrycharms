import React from 'react';
import { StarFill } from 'react-bootstrap-icons';
import './stars.css';

const VALUES = [1, 2, 3, 4, 5];

// Posts from before ratings existed have none, so this shows nothing for them
export function Stars({ rating, size = 14 }) {
  if (!rating) return null;
  return (
    <span className="stars" role="img" aria-label={`Rated ${rating} out of 5`}>
      {VALUES.map((value) => <StarFill key={value} size={size} className={value <= rating ? 'filled' : ''} />)}
    </span>
  );
}

// Real radio buttons under the stars, so the arrow keys and screen readers work
export function StarInput({ value, onChange, error }) {
  return (
    <fieldset className="mb-3">
      <legend className="form-label fs-6">Your Rating</legend>
      <div className="stars star-input">
        {VALUES.map((stars) => (
          <label key={stars}>
            <input
              type="radio"
              name="rating"
              value={stars}
              checked={value === stars}
              onChange={() => onChange(stars)}
              className={`visually-hidden ${error ? 'is-invalid' : ''}`}
            />
            <StarFill size={30} className={stars <= value ? 'filled' : ''} aria-hidden="true" />
            <span className="visually-hidden">{stars} {stars === 1 ? 'star' : 'stars'}</span>
          </label>
        ))}
      </div>
      {error && <div className="text-danger small mt-1">{error}</div>}
    </fieldset>
  );
}
