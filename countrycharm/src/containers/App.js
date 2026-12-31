import { Component, createRef } from "react";
import { Link, useNavigationType, useSearchParams } from "react-router-dom";
import { Map as MapIcon, Sliders } from "react-bootstrap-icons";

import ErrorBoundry from "../components/ErrorBoundry";
import Pagination from "../components/pagination";
import { fetchPosts, NO_FILTERS, PAGE_SIZE, SORTS, readParams, writeParams } from "./../data/posts";
import { ALL, FOOD, HOTEL, PLACE } from "../data/utils";
import Footer from "../components/Footer";
import Header from "../components/header/Header";
import Hero from "../components/hero/Hero";
import CategoryTabs from "../components/CategoryTabs";
import PostArt from "../components/post/PostArt";
import PostsList from "../components/post/PostsList";
import PostsSkeleton from "../components/post/PostsSkeleton";

import "./App.css";
import SearchPost from "./SearchPost";

const HEADINGS = {
  [ALL]: "Latest stories",
  [PLACE]: "Places to explore",
  [HOTEL]: "Places to stay",
  [FOOD]: "Food worth travelling for",
};

// Where the visitor was in the list when they opened a story
let savedScroll = null;

class App extends Component {
  results = createRef();
  // Only the browser's Back or Forward should return there, not a fresh visit
  scrollToRestore =
    this.props.isBack && savedScroll?.query === this.props.params.toString() ? savedScroll.y : null;

  state = {
    posts: [],
    count: 0,
    filters: NO_FILTERS,
    currentPage: 1,
    showSearch: false,
    loading: true,
    error: null,
  };

  componentDidMount() {
    this.loadFromAddress();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.params.toString() !== this.props.params.toString()) this.loadFromAddress();
  }

  componentWillUnmount() {
    this.controller?.abort();
    savedScroll = { query: this.props.params.toString(), y: window.scrollY };
  }

  loadFromAddress = () => {
    const { filters, page } = readParams(this.props.params);
    this.loadPosts(filters, page);
  };

  // Changes the address; componentDidUpdate then loads the matching posts
  showPosts = (filters, page) => this.props.setParams(writeParams(filters, page));

  // The server filters and paginates, so we only download the posts on screen
  loadPosts = async (filters, page) => {
    // Cancel the previous request so a slow, older answer cannot replace a newer one
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.setState({ filters, currentPage: page, loading: true, error: null });

    try {
      const { posts, count } = await fetchPosts(filters, page, controller.signal);
      if (controller.signal.aborted) return;
      this.setState({ posts, count, loading: false }, () => {
        if (this.scrollToRestore === null) return;
        window.scrollTo({ top: this.scrollToRestore, behavior: "instant" });
        this.scrollToRestore = null;
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      this.setState({ loading: false, error: error.message });
    }
  };

  handleShowSearch = () => {
    this.setState(({ showSearch }) => ({ showSearch: !showSearch }));
  };

  // Changing category keeps the keyword and location
  handleOnItemSelect = (category) => {
    this.showPosts({ ...this.state.filters, category }, 1);
  };

  handleSearch = (filters) => {
    this.setState({ showSearch: false });
    this.showPosts({ ...filters, search: filters.search.trim() }, 1);
    this.scrollToResults();
  };

  handleRemoveFilter = (name) => {
    const filters = { ...this.state.filters, [name]: NO_FILTERS[name] };
    if (name === 'country') filters.city = '';
    this.showPosts(filters, 1);
  };

  handlePageChange = (page) => {
    this.showPosts(this.state.filters, page);
    this.scrollToResults();
  };

  scrollToResults = () => this.results.current?.scrollIntoView?.();

  renderSummary() {
    const { filters, count, currentPage, loading, error } = this.state;
    const active = Object.entries(filters).filter(
      ([name, value]) => !['category', 'sort'].includes(name) && value !== NO_FILTERS[name]
    );
    const first = (currentPage - 1) * PAGE_SIZE + 1;
    const last = Math.min(currentPage * PAGE_SIZE, count);

    return (
      <>
        <div className="results-toolbar">
          <CategoryTabs active={filters.category} onSelect={this.handleOnItemSelect} />
          <div className="d-flex flex-shrink-0 gap-2">
            <Link to={`/map?${writeParams(filters, 1)}`} className="btn btn-quiet d-flex align-items-center gap-2">
              <MapIcon size={16} aria-hidden="true" /> Map
            </Link>
            <button
              type="button"
              className="btn btn-quiet d-flex align-items-center gap-2"
              onClick={this.handleShowSearch}
              aria-label="Filters"
            >
              <Sliders size={16} aria-hidden="true" /> <span className="d-none d-sm-inline">Filters</span>
            </button>
          </div>
        </div>
        <div className="results-summary">
          <h2>
            {filters.category === ALL && filters.sort !== NO_FILTERS.sort
              ? `${SORTS.find(({ value }) => value === filters.sort)?.label || "All"} stories`
              : HEADINGS[filters.category]}
          </h2>
          <label className="results-sort">
            Sort by
            <select
              className="form-select form-select-sm"
              value={filters.sort}
              onChange={(e) => this.showPosts({ ...filters, sort: e.target.value }, 1)}
            >
              {SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <span className="results-count text-muted" aria-live="polite">
            {loading && 'Loading...'}
            {!loading && !error && (count ? `Showing ${first}–${last} of ${count} posts` : 'No posts found')}
          </span>
        </div>
        {active.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
            {active.map(([name, value]) => (
              <button
                key={name}
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => this.handleRemoveFilter(name)}
                aria-label={`Remove filter: ${value}`}
              >
                {value} <span aria-hidden="true">×</span>
              </button>
            ))}
            <button type="button" className="btn btn-link btn-sm" onClick={() => this.showPosts({ ...NO_FILTERS, sort: filters.sort }, 1)}>
              Clear all
            </button>
          </div>
        )}
      </>
    );
  }
  renderContent() {
    const { posts, count, filters, currentPage, loading, error } = this.state;

    if (loading) return <PostsSkeleton count={PAGE_SIZE} />;

    if (error) {
      return (
        <div className="no-posts-container">
          <div className="empty-state" role="alert">
            <PostArt id={0} category={PLACE} className="empty-state-art" />
            <h2 className="h3">We couldn't load the posts</h2>
            <p>{error}</p>
            <button
              className="btn btn-primary mt-3"
              onClick={() => this.loadPosts(filters, currentPage)}
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    if (posts.length === 0) {
      return (
        <div className="no-posts-container">
          <div className="empty-state">
            <PostArt id={0} category={PLACE} className="empty-state-art" />
            <h2 className="h3">No posts found</h2>
            <p>Try changing your search criteria or add a new post!</p>
            <button
              className="btn btn-primary mt-3"
              onClick={() => this.showPosts(NO_FILTERS, 1)}
            >
              Show All Posts
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <PostsList posts={posts} fromList />
        <div className="mt-5">
          <Pagination
            itemsCount={count}
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            onPageChange={this.handlePageChange}
          />
        </div>
      </>
    );
  }

  render() {
    const { showSearch, filters } = this.state;

    return (
      <div className="app-container">
        <a href="#results" className="skip-link">Skip to posts</a>

        <Header />

        <main className="flex-grow-1">
          <Hero
            search={filters.search}
            onSearch={(search) => this.handleSearch({ ...filters, search })}
          />
          <section id="results" ref={this.results} className="container results" aria-label="Posts">
            <ErrorBoundry>
              {this.renderSummary()}
              {this.renderContent()}
            </ErrorBoundry>
          </section>

          <SearchPost
            trigger={showSearch}
            filters={filters}
            onSearchClick={this.handleSearch}
            onClose={this.handleShowSearch}
          />
        </main>

        <Footer />
      </div>
    );
  }
}

// Hooks only work in function components, so this passes the router's values to the class above
function AppPage() {
  const [params, setParams] = useSearchParams();
  const isBack = useNavigationType() === "POP";
  return <App params={params} setParams={setParams} isBack={isBack} />;
}

export default AppPage;
