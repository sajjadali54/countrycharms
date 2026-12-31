import { ALL } from "./utils.js";
import { request } from "./api";

export const PAGE_SIZE = 9;

export const NO_FILTERS = { category: ALL, country: "", city: "", search: "" };

export const fetchPosts = (filters, page, signal) => {
  const params = new URLSearchParams({ page, limit: PAGE_SIZE });
  Object.entries(filters).forEach(([name, value]) => {
    if (value && value !== ALL) params.set(name, value);
  });
  return request(`/posts?${params}`, { signal });
};

export const addPost = (post) => request("/posts", { method: "POST", body: post });
