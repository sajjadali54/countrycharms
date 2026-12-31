import React from "react";
import PropTypes from "prop-types";

// First page, last page, and the pages around the current one.
const getVisiblePages = (currentPage, pagesCount) => {
  const pages = [];
  for (let page = 1; page <= pagesCount; page++) {
    if (page === 1 || page === pagesCount || Math.abs(page - currentPage) <= 1) pages.push(page);
  }
  return pages;
};

const Pagination = ({ itemsCount, pageSize, currentPage, onPageChange }) => {
  const pagesCount = Math.ceil(itemsCount / pageSize);
  if (pagesCount <= 1) return null;

  const pages = getVisiblePages(currentPage, pagesCount);
  return (
    <nav aria-label="Pages">
      <ul className="pagination justify-content-center">
        <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
          <button type="button" className="page-link" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>
            Previous
          </button>
        </li>
        {pages.map((page, index) => (
          <React.Fragment key={page}>
            {index > 0 && page - pages[index - 1] > 1 && (
              <li className="page-item disabled" aria-hidden="true">
                <span className="page-link">…</span>
              </li>
            )}
            <li className={page === currentPage ? "page-item active" : "page-item"}>
              <button
                type="button"
                onClick={() => onPageChange(page)}
                className="page-link"
                aria-label={`Page ${page}`}
                aria-current={page === currentPage ? "page" : undefined}
              >
                {page}
              </button>
            </li>
          </React.Fragment>
        ))}
        <li className={`page-item ${currentPage === pagesCount ? "disabled" : ""}`}>
          <button type="button" className="page-link" disabled={currentPage === pagesCount} onClick={() => onPageChange(currentPage + 1)}>
            Next
          </button>
        </li>
      </ul>
    </nav>
  );
};

Pagination.propTypes = {
  itemsCount: PropTypes.number.isRequired,
  pageSize: PropTypes.number.isRequired,
  currentPage: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
};
export default Pagination;
