import { request } from "./api";

export const fetchStory = (id, signal) => request(`/posts/${id}`, { signal });

export const react = (id, value) => request(`/posts/${id}/reaction`, { method: "PUT", body: { value } });

export const setSaved = (id, isSaved) => request(`/posts/${id}/saved`, { method: isSaved ? "PUT" : "DELETE" });

export const fetchComments = (id, { before, signal } = {}) =>
  request(`/posts/${id}/comments${before ? `?before=${before}` : ""}`, { signal });

export const addComment = (id, comment) =>
  request(`/posts/${id}/comments`, { method: "POST", body: comment });

export const updateComment = (commentId, body) =>
  request(`/comments/${commentId}`, { method: "PUT", body: { body } });

export const deleteComment = (commentId) => request(`/comments/${commentId}`, { method: "DELETE" });
