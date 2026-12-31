import { request } from "./api";

export const fetchStory = (id, signal) => request(`/posts/${id}`, { signal });

export const react = (id, value) => request(`/posts/${id}/reaction`, { method: "PUT", body: { value } });

export const fetchComments = (id, { before, signal } = {}) =>
  request(`/posts/${id}/comments${before ? `?before=${before}` : ""}`, { signal });

export const addComment = (id, comment) =>
  request(`/posts/${id}/comments`, { method: "POST", body: comment });

export const reportComment = (commentId) => request(`/comments/${commentId}/report`, { method: "POST" });
