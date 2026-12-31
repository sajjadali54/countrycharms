const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

export async function request(path, { method = "GET", body, signal } = {}) {
  const isFormData = body instanceof FormData;
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      credentials: "include", // Sends the moderator's login cookie
      headers: body && !isFormData ? { "Content-Type": "application/json" } : undefined,
      body: isFormData || !body ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Could not reach the server. Please check your connection.");
  }

  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `API returned ${response.status}`);
    error.status = response.status;
    error.fields = data.errors || {};
    throw error;
  }
  return data;
}

// New uploads are stored as "/uploads/..."; older posts hold a full URL.
export function getImageUrl(image) {
  if (!image.startsWith("/")) return image;
  // API_URL can be a full address, or just "/api" when both run on the same site (Docker)
  return new URL(API_URL, window.location.href).origin + image;
}
