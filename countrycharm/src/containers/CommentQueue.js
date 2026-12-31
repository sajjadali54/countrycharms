import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Nav, Spinner } from 'react-bootstrap';
import Pagination from '../components/pagination';
import { fetchCommentQueue, MODERATION_PAGE_SIZE, reviewComment } from '../data/moderation';

const FILTER_LABELS = { reported: 'Reported', hidden: 'Hidden', visible: 'All visible' };

function CommentQueue({ onSessionEnd }) {
  const [filter, setFilter] = useState('reported');
  const [page, setPage] = useState(1);
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);

  const handleError = useCallback((err) => {
    if (err.name === 'AbortError') return;
    if (err.status === 401) onSessionEnd();
    else setError(err.message);
  }, [onSessionEnd]);

  const load = useCallback(async (signal) => {
    setError('');
    try {
      const data = await fetchCommentQueue(filter, page, signal);
      if (data.comments.length === 0 && page > 1) setPage(page - 1);
      else setQueue(data);
    } catch (err) {
      handleError(err);
    }
  }, [filter, page, handleError]);

  useEffect(() => {
    const controller = new AbortController();
    setQueue(null);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const decide = async (id, status) => {
    setSavingId(id);
    try {
      await reviewComment(id, status);
      await load();
    } catch (err) {
      handleError(err);
    }
    setSavingId(null);
  };

  return (
    <>
      <h1 className="h3 mb-3">Review comments</h1>
      <Nav variant="pills" activeKey={filter} onSelect={(key) => { setFilter(key); setPage(1); }} className="mb-4">
        {Object.entries(FILTER_LABELS).map(([key, label]) => (
          <Nav.Item key={key}>
            <Nav.Link as="button" type="button" eventKey={key}>
              {label}{queue && ` (${queue.counts[key]})`}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {error && (
        <Alert variant="danger">
          {error} <Button variant="link" className="p-0 align-baseline" onClick={() => load()}>Try again</Button>
        </Alert>
      )}
      {!queue && !error && <div className="text-center py-5"><Spinner role="status" aria-label="Loading comments" /></div>}
      {queue?.comments.length === 0 && (
        <p className="text-muted text-center py-5">
          {filter === 'reported' ? 'No reported comments.' : 'No comments here.'}
        </p>
      )}
      {queue?.comments.map((comment) => (
        <Card as="article" key={comment.id} className="moderation-card mb-3">
          <Card.Body className="p-4">
            <p className="text-muted small mb-2">
              <strong>{comment.name}</strong> · {new Date(comment.createdAt).toLocaleString()}
              {comment.post && <> · on <Link to={`/posts/${comment.post.id}`}>{comment.post.title}</Link></>}
              {comment.reports > 0 && <> · Reports: {comment.reports}</>}
            </p>
            <p className="moderation-body">{comment.body}</p>
            <div className="d-flex gap-2">
              {comment.status === 'visible' && (
                <Button variant="outline-danger" size="sm" disabled={savingId === comment.id} onClick={() => decide(comment.id, 'hidden')}>
                  Hide
                </Button>
              )}
              {(comment.status === 'hidden' || comment.reports > 0) && (
                <Button variant="quiet" size="sm" disabled={savingId === comment.id} onClick={() => decide(comment.id, 'visible')}>
                  {comment.status === 'hidden' ? 'Show again' : 'Keep'}
                </Button>
              )}
            </div>
          </Card.Body>
        </Card>
      ))}
      {queue && (
        <Pagination itemsCount={queue.count} pageSize={MODERATION_PAGE_SIZE} currentPage={page} onPageChange={setPage} />
      )}
    </>
  );
}

export default CommentQueue;
