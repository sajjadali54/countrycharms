import React from 'react';
import { Building, CupHot, GeoAlt, Globe2 } from 'react-bootstrap-icons';
import { FOOD, HOTEL, PLACE } from '../data/utils';

const icons = { [PLACE]: GeoAlt, [HOTEL]: Building, [FOOD]: CupHot };

function CategoryIcon({ category, size = 18 }) {
  const Icon = icons[category] || Globe2;
  return <Icon size={size} aria-hidden="true" />;
}

export default CategoryIcon;
