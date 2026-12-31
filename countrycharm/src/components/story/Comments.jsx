import React, { useEffect, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { useAuth } from '../AuthContext';
import LoginLink from '../LoginLink';
import { addComment, deleteComment, fetchComments, updateComment } from '../../data/story';
import { formatDate } from '../../data/utils';

const MAX_LENGTH = 1000;

function CommentForm({ id, label, placeholder, submitLabel, initialBody = '', onSubmit, onCancel }) {
  const [body, setBody] = useState(initialBody);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (body.trim().length < 2) {
      setError('Please write a comment');
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      await onSubmit(body);
      setBody('');
    } catch (err) {
      setError(err.message);
    }
    setIsSaving(false);
  };

  return (
    <Form onSubmit={handleSubmit}>
      <Form.Group controlId={id} className="mb-2">
        <Form.Label>{label}</Form.Label>
        <Form.Control
          as="textarea"
          rows={onCancel ? 2 : 3}
          maxLength={MAX_LENGTH}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          autoFocus={Boolean(onCancel)}
        />
      </Form.Group>
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      <div className="d-flex align-items-center gap-2">
        <Button type="submit" size={onCancel ? 'sm' : undefined} disabled={isSaving}>
          {isSaving ? 'Posting...' : submitLabel}
        </Button>
        {onCancel && <Button variant="quiet" size="sm" onClick={onCancel}>Cancel</Button>}
        <Form.Text className="ms-auto mt-0">{body.length}/{MAX_LENGTH}</Form.Text>
      </div>
    </Form>
  );
}

function Comment({ comment, onReply, onSave, onDelete, children }) {
  const { user } = useAuth();
  // Which question or form is open: '', 'edit' or 'delete'
  const [mode, setMode] = useState('');
  const [error, setError] = useState('');

  const handleDelete = async () => {
    try {
      await onDelete(comment);
      setMode('');
    } catch (err) {
      setError(err.message);
    }
  };

  if (comment.isDeleted) {
    return (
      <li className="comment">
        <span className="comment-avatar" aria-hidden="true">–</span>
        <div className="comment-content">
          <p className="text-muted fst-italic">This comment was deleted by its writer.</p>
          {children}
        </div>
      </li>
    );
  }

  return (
    <li className="comment">
      <span className="comment-avatar" aria-hidden="true">{comment.name.charAt(0).toUpperCase()}</span>
      <div className="comment-content">
        <p className="comment-meta">
          <strong>{comment.name}</strong>
          {comment.isAuthor && <span className="author-badge">Author</span>}
          <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
          {comment.isEdited && <span className="text-muted small"> · edited</span>}
        </p>
        {mode === 'edit' ? (
          <CommentForm
            id={`edit-${comment.id}`}
            label="Edit your comment"
            submitLabel="Save"
            initialBody={comment.body}
            onSubmit={async (body) => {
              await onSave(comment, body);
              setMode('');
            }}
            onCancel={() => setMode('')}
          />
        ) : (
          <p className="comment-body">{comment.body}</p>
        )}
        {user && !mode && (
          <div className="comment-actions">
            {onReply && (
              <button type="button" onClick={onReply} aria-label={`Reply to ${comment.name}`}>Reply</button>
            )}
            {comment.isMine && (
              <>
                <button type="button" onClick={() => setMode('edit')} aria-label="Edit your comment">Edit</button>
                <button type="button" onClick={() => setMode('delete')} aria-label="Delete your comment">Delete</button>
              </>
            )}
          </div>
        )}
        {mode === 'delete' && (
          <div className="d-flex flex-wrap align-items-center gap-2" role="group" aria-label="Confirm deleting">
            <span>Delete this comment for good?</span>
            <Button variant="danger" size="sm" onClick={handleDelete}>Yes, delete</Button>
            <Button variant="quiet" size="sm" onClick={() => setMode('')}>Keep it</Button>
          </div>
        )}
        {error && <p className="text-danger small mb-0" role="alert">{error}</p>}
        {children}
      </div>
    </li>
  );
}

function Comments({ postId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Without "before" this loads the newest comments; with it, the next older ones
  const load = async ({ before, signal } = {}) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchComments(postId, { before, signal });
      setComments((shown) => (before ? [...shown, ...data.comments] : data.comments));
      setCount(data.count);
      setHasMore(data.hasMore);
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    const controller = new AbortController();
    load({ signal: controller.signal });
    return () => controller.abort();
    // The story page gives this component a new key for every post
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadNext = () => load({ before: comments[comments.length - 1]?.id });

  const handleComment = async (body) => {
    const comment = await addComment(postId, { body });
    setComments((shown) => [comment, ...shown]);
    setCount((total) => total + 1);
  };

  const handleReply = async (parentId, body) => {
    const reply = await addComment(postId, { body, parentId });
    setComments((shown) =>
      shown.map((comment) =>
        comment.id === parentId ? { ...comment, replies: [...comment.replies, reply] } : comment
      )
    );
    setCount((total) => total + 1);
    setReplyingTo(null);
  };

  const handleSave = async (target, body) => {
    const changes = await updateComment(target.id, body);
    const update = (comment) => (comment.id === target.id ? { ...comment, ...changes } : comment);
    setComments((shown) => shown.map((comment) => ({ ...update(comment), replies: comment.replies.map(update) })));
  };

  // Follows the server: a comment with replies becomes an empty placeholder until its last reply is gone
  const handleDelete = async (target) => {
    await deleteComment(target.id);
    setComments((shown) =>
      shown
        .map((comment) => ({
          ...comment,
          isDeleted: comment.isDeleted || comment.id === target.id,
          replies: comment.replies.filter((reply) => reply.id !== target.id),
        }))
        .filter((comment) => !comment.isDeleted || comment.replies.length > 0)
    );
    setCount((total) => total - 1);
  };

  return (
    <section className="comments" aria-labelledby="comments-title">
      <h2 id="comments-title">Comments{count > 0 && ` (${count})`}</h2>
      <div className="comment-form">
        {user ? (
          <CommentForm
            id="commentBody"
            label="Add a comment"
            placeholder="Have you been? Add a tip, an update or a different view."
            submitLabel="Post comment"
            onSubmit={handleComment}
          />
        ) : (
          <p className="mb-0"><LoginLink>Log in or create an account</LoginLink> to join the conversation.</p>
        )}
      </div>
      <ul className="comment-list">
        {comments.map((comment) => (
          <Comment
            key={comment.id}
            comment={comment}
            onReply={() => setReplyingTo(comment.id)}
            onSave={handleSave}
            onDelete={handleDelete}
          >
            {comment.replies.length > 0 && (
              <ul className="comment-replies">
                {comment.replies.map((reply) => (
                  <Comment key={reply.id} comment={reply} onSave={handleSave} onDelete={handleDelete} />
                ))}
              </ul>
            )}
            {user && replyingTo === comment.id && (
              <div className="mt-3">
                <CommentForm
                  id={`reply-${comment.id}`}
                  label={`Reply to ${comment.name}`}
                  submitLabel="Post reply"
                  onSubmit={(body) => handleReply(comment.id, body)}
                  onCancel={() => setReplyingTo(null)}
                />
              </div>
            )}
          </Comment>
        ))}
      </ul>
      {!isLoading && !error && comments.length === 0 && (
        <p className="text-muted">No comments yet. Start the conversation.</p>
      )}
      {isLoading && <p className="text-muted" role="status">Loading comments...</p>}
      {error && (
        <Alert variant="danger">
          {error} <Button variant="link" className="p-0 align-baseline" onClick={loadNext}>Try again</Button>
        </Alert>
      )}
      {hasMore && !isLoading && !error && (
        <Button variant="quiet" onClick={loadNext}>Show older comments</Button>
      )}
    </section>
  );
}

export default Comments;
