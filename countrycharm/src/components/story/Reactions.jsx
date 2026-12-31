import React, { useState } from 'react';
import { HandThumbsDown, HandThumbsDownFill, HandThumbsUp, HandThumbsUpFill } from 'react-bootstrap-icons';
import { useAuth } from '../AuthContext';
import LoginLink from '../LoginLink';
import { react } from '../../data/story';

const OPTIONS = [
  { value: 'like', count: 'likes', label: 'Accurate', Icon: HandThumbsUp, ActiveIcon: HandThumbsUpFill },
  { value: 'dislike', count: 'dislikes', label: 'Not accurate', Icon: HandThumbsDown, ActiveIcon: HandThumbsDownFill },
];

function Reactions({ postId, reactions, isOwnPost, onChange }) {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const total = reactions.likes + reactions.dislikes;

  const handleClick = async (value) => {
    if (isSaving) return;
    setIsSaving(true);
    setError('');
    try {
      // Choosing the same answer again removes it
      onChange(await react(postId, reactions.mine === value ? null : value));
    } catch (err) {
      setError(err.message);
    }
    setIsSaving(false);
  };

  return (
    <section className="reactions" aria-labelledby="reactions-title">
      <div>
        <h2 id="reactions-title">Was this review accurate?</h2>
        <p className="mb-0" aria-live="polite">
          {total
            ? `${Math.round((reactions.likes / total) * 100)}% of ${total} ${total === 1 ? 'reader' : 'readers'} say yes`
            : 'Been there? Be the first to say.'}
        </p>
      </div>
      <div className="d-flex flex-wrap gap-2">
        {OPTIONS.map(({ value, count, label, Icon, ActiveIcon }) => {
          const isActive = reactions.mine === value;
          const ShownIcon = isActive ? ActiveIcon : Icon;
          return (
            <button
              key={value}
              type="button"
              className={`btn ${isActive ? 'btn-primary' : 'btn-quiet'} d-flex align-items-center gap-2`}
              aria-pressed={isActive}
              disabled={!user || isOwnPost}
              onClick={() => handleClick(value)}
            >
              <ShownIcon size={18} aria-hidden="true" />
              {label} <span className="reaction-count">{reactions[count]}</span>
            </button>
          );
        })}
      </div>
      {isOwnPost && <p className="mb-0 w-100">Only other readers can rate your story.</p>}
      {!user && <p className="mb-0 w-100"><LoginLink>Log in to have your say</LoginLink></p>}
      {error && <p className="text-danger mb-0 w-100" role="alert">{error}</p>}
    </section>
  );
}

export default Reactions;
