import { request } from "./api";

export const MODERATION_PAGE_SIZE = 10;

export const getCurrentUser = () => request("/auth/me").then((data) => data.user);

export const login = (email, password) =>
  request("/auth/login", { method: "POST", body: { email, password } }).then((data) => data.user);

export const logout = () => request("/auth/logout", { method: "POST" });

export const fetchQueue = (status, page, signal) =>
  request(`/moderation/posts?status=${status}&page=${page}&limit=${MODERATION_PAGE_SIZE}`, { signal });

export const reviewPost = (id, status, note) =>
  request(`/moderation/posts/${id}/status`, { method: "PATCH", body: { status, note } });

export const fetchCommentQueue = (filter, page, signal) =>
  request(`/moderation/comments?filter=${filter}&page=${page}&limit=${MODERATION_PAGE_SIZE}`, { signal });

export const reviewComment = (id, status) =>
  request(`/moderation/comments/${id}/status`, { method: "PATCH", body: { status } });
