import React, { useState } from 'react';
import { Bookmark, BookmarkFill } from 'react-bootstrap-icons';
import { useAuth } from '../AuthContext';
import LoginLink from '../LoginLink';
import { setSaved } from '../../data/story';

function SaveButton({ postId, initiallySaved }) {
  const { user } = useAuth();
  const [isSaved, setIsSaved] = useState(Boolean(initiallySaved));
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return <LoginLink className="btn btn-quiet w-100 mb-2"><Bookmark size={16} aria-hidden="true" /> Log in to save</LoginLink>;
  }

  const handleClick = async () => {
    setIsBusy(true);
    setError('');
    try {
      setIsSaved((await setSaved(postId, !isSaved)).isSaved);
    } catch (err) {
      setError(err.message);
    }
    setIsBusy(false);
  };

  const Icon = isSaved ? BookmarkFill : Bookmark;
  return (
    <>
      <button type="button" className="btn btn-quiet w-100 mb-2" aria-pressed={isSaved} disabled={isBusy} onClick={handleClick}>
        <Icon size={16} aria-hidden="true" /> {isSaved ? 'Saved' : 'Save for later'}
      </button>
      {error && <p className="text-danger small" role="alert">{error}</p>}
    </>
  );
}

export default SaveButton;
