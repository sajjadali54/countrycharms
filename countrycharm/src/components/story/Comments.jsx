import React, { useEffect, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { addComment, fetchComments, reportComment } from '../../data/story';
import { formatDate } from '../../data/utils';

const MAX_LENGTH = 1000;

function CommentForm({ postId, onAdded }) {
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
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
      onAdded(await addComment(postId, { name, body }));
      setBody('');
    } catch (err) {
      setError(err.message);
    }
    setIsSaving(false);
  };

  return (
    <Form onSubmit={handleSubmit} className="comment-form">
      <Form.Group controlId="commentBody" className="mb-3">
        <Form.Label>Add a comment</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          maxLength={MAX_LENGTH}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Have you been? Add a tip, an update or a different view."
        />
        <Form.Text>{body.length}/{MAX_LENGTH}</Form.Text>
      </Form.Group>
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      <div className="d-flex flex-wrap align-items-end gap-3">
        <Form.Group controlId="commentName" className="flex-grow-1">
          <Form.Label>Name (optional)</Form.Label>
          <Form.Control
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Anonymous"
          />
        </Form.Group>
        <Button type="submit" disabled={isSaving}>{isSaving ? 'Posting...' : 'Post comment'}</Button>
      </div>
    </Form>
  );
}

function Comment({ comment }) {
  const [message, setMessage] = useState('');

  const handleReport = async () => {
    try {
      await reportComment(comment.id);
      setMessage('Reported. Thank you.');
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <li className="comment">
      <span className="comment-avatar" aria-hidden="true">{comment.name.charAt(0).toUpperCase()}</span>
      <div className="comment-content">
        <p className="comment-meta">
          <strong>{comment.name}</strong> <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
        </p>
        <p className="comment-body">{comment.body}</p>
        <span role="status" className="small text-muted">{message}</span>
        {!message && (
          <button type="button" className="comment-report" onClick={handleReport} aria-label={`Report comment by ${comment.name}`}>
            Report
          </button>
        )}
      </div>
    </li>
  );
}

function Comments({ postId }) {
  const [comments, setComments] = useState([]);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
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

  return (
    <section className="comments" aria-labelledby="comments-title">
      <h2 id="comments-title">Comments{count > 0 && ` (${count})`}</h2>
      <CommentForm
        postId={postId}
        onAdded={(comment) => {
          setComments((shown) => [comment, ...shown]);
          setCount((total) => total + 1);
        }}
      />
      <ul className="comment-list">
        {comments.map((comment) => <Comment key={comment.id} comment={comment} />)}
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
