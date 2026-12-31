import { ALL } from "./utils.js";

let arr = []
const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

export const populate = async () => {
  const response = await fetch(`${API_URL}/posts?limit=1000`);
  if (!response.ok) throw new Error(`API returned ${response.status}`);
  const data = await response.json();
  arr = data.posts;

  return {
    allPosts: arr,
    count: data.count,
  };
};

export const getFiltered = (category) => {
  if (category === ALL) return arr;
  
  return arr.filter((element) => element.category === category);
};

export const getDeepFiltered = (obj) => {
  if (obj.category === ALL) {
    return arr.filter((x) => x.country === obj.country && x.city === obj.city);
  } else {
    return arr.filter(
      (x) =>
        x.category === obj.category &&
        x.country === obj.country &&
        x.city === obj.city
    );
  }
};

export const addPost = async (post) => {
  const isFormData = post instanceof FormData;
  const options = {
    method: "POST",
    body: isFormData ? post : JSON.stringify(post),
  };
  if (!isFormData) options.headers = { "Content-Type": "application/json" };
  const response = await fetch(`${API_URL}/posts`, options);
  const data = await response.json();
  if (!response.ok) {
    const validationDetails = data.errors
      ? Object.values(data.errors).join(", ")
      : "";
    throw new Error(
      validationDetails
        ? `${data.error || "Request failed"}: ${validationDetails}`
        : data.error || `API returned ${response.status}`
    );
  }
  arr = [data, ...arr];
  return arr;
};

export const searchPosts = async (search) => {
  const params = new URLSearchParams();
  if (search.category && search.category !== ALL) params.set("category", search.category);
  if (search.country) params.set("country", search.country);
  if (search.city) params.set("city", search.city);
  const response = await fetch(`${API_URL}/posts?${params.toString()}&limit=1000`);
  if (!response.ok) throw new Error(`API returned ${response.status}`);
  const data = await response.json();
  return data.posts;
};
