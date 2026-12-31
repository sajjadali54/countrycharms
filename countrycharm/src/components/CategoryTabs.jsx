import React from 'react';
import CategoryIcon from './CategoryIcon';
import { ALL, FOOD, HOTEL, PLACE } from '../data/utils';

const TABS = [
  { category: ALL, label: 'All' },
  { category: PLACE, label: 'Places' },
  { category: HOTEL, label: 'Hotels' },
  { category: FOOD, label: 'Food' },
];

function CategoryTabs({ active, onSelect }) {
  return (
    <div className="category-tabs" role="group" aria-label="Category">
      {TABS.map(({ category, label }) => (
        <button
          key={category}
          type="button"
          aria-pressed={active === category}
          className={active === category ? 'active' : ''}
          onClick={() => onSelect(category)}
        >
          <CategoryIcon category={category} size={17} />
          {label}
        </button>
      ))}
    </div>
  );
}

export default CategoryTabs;
