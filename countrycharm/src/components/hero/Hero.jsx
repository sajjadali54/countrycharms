import React, { useEffect, useState } from 'react';
import { Search } from 'react-bootstrap-icons';
import './Hero.css';

function Hero({ search, onSearch }) {
  const [keyword, setKeyword] = useState(search);

  // Stay in step when the keyword is changed or cleared elsewhere on the page
  useEffect(() => setKeyword(search), [search]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch(keyword);
  };

  return (
    <section className="hero">
      <svg className="hero-scene" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <circle cx="1130" cy="120" r="62" fill="#f2b35d" />
        <path d="M0 230 190 120l130 80 170-120 210 150 150-80 190 110 160-90 240 120v100H0z" fill="#2f6a4f" />
        <path d="M0 262c190-70 380-60 590-16s420 40 850-36v110H0z" fill="#4c8463" />
        <path d="M0 300c260-50 520-34 760-10s460 14 680-20v50H0z" fill="#faf7f0" />
      </svg>
      <div className="container hero-content">
        <h1>Find the places locals love</h1>
        <p>Honest stories about places, stays and food, shared by travellers like you.</p>
        <form className="hero-search" role="search" onSubmit={handleSubmit}>
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Try “lake” or “street food”"
            aria-label="Search posts"
            maxLength={100}
          />
          <button type="submit" className="btn btn-primary">Search</button>
        </form>
      </div>
    </section>
  );
}

export default Hero;
