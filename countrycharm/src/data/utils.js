export const PLACE = "Place";
export const FOOD = "Food";
export const HOTEL = "Hotel";
export const ALL = "All";

export const formatDate = (date) =>
  new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export const formatLocation = ({ city, country }) => [city, country].filter(Boolean).join(", ");

export const STATUS_LABELS = {
  pending: "Pending",
  approved: "Approved",
  changes_requested: "Changes requested",
  rejected: "Rejected",
};
