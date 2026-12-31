import { request } from "./api";

export const getCurrentUser = () => request("/auth/me").then((data) => data.user);

export const login = (email, password) =>
  request("/auth/login", { method: "POST", body: { email, password } }).then((data) => data.user);

export const register = (email, password) =>
  request("/auth/register", { method: "POST", body: { email, password } }).then((data) => data.user);

export const logout = () => request("/auth/logout", { method: "POST" });

export const fetchMyPosts = (signal) => request("/account/posts", { signal }).then((data) => data.posts);

export const fetchSavedPosts = (signal) => request("/account/saved", { signal }).then((data) => data.posts);

export const updatePost = (id, post) => request(`/account/posts/${id}`, { method: "PUT", body: post });

export const deletePost = (id) => request(`/account/posts/${id}`, { method: "DELETE" });
