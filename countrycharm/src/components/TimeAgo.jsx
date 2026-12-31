import React from 'react';
import { formatAge, formatDateTime } from '../data/utils';

// "Yesterday at 3:45 PM". Pointing at it shows the exact date and time.
function TimeAgo({ date }) {
  return <time dateTime={date} title={formatDateTime(date)}>{formatAge(date)}</time>;
}

export default TimeAgo;
