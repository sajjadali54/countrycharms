import { ALL } from "./utils.js";
import { request } from "./api";

export const PAGE_SIZE = 9;

// The sort order travels with the filters, but is not one: it never hides a post
export const NO_FILTERS = { category: ALL, country: "", city: "", search: "", sort: "newest" };

export const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "trusted", label: "Most trusted" },
  { value: "discussed", label: "Most discussed" },
];

const addFilters = (params, filters) => {
  Object.entries(filters).forEach(([name, value]) => {
    if (value && value !== ALL) params.set(name, value);
  });
  return params;
};

export const fetchPosts = (filters, page, signal) =>
  request(`/posts?${addFilters(new URLSearchParams({ page, limit: PAGE_SIZE }), filters)}`, { signal });

export const fetchMapPosts = ({ sort, ...filters }, signal) =>
  request(`/posts/map?${addFilters(new URLSearchParams(), filters)}`, { signal });

export const addPost = (post) => request("/posts", { method: "POST", body: post });

// The address bar holds the filters and page, so results can be shared and Back works
export const readParams = (params) => ({
  filters: Object.fromEntries(
    Object.entries(NO_FILTERS).map(([name, fallback]) => [name, params.get(name) || fallback])
  ),
  page: Math.max(1, Number.parseInt(params.get("page"), 10) || 1),
});

export const writeParams = (filters, page) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([name, value]) => {
    if (value && value !== NO_FILTERS[name]) params.set(name, value);
  });
  if (page > 1) params.set("page", page);
  return params;
};
