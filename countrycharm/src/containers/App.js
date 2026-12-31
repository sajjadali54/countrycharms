import { Component, createRef } from "react";
import { useLocation, useNavigationType, useSearchParams } from "react-router-dom";
import { Sliders } from "react-bootstrap-icons";

import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import ErrorBoundry from "../components/ErrorBoundry";
import Pagination from "../components/pagination";
import { addPost, fetchPosts, NO_FILTERS, PAGE_SIZE, readParams, writeParams } from "./../data/posts";
import { ALL, FOOD, HOTEL, PLACE } from "../data/utils";
import { useAuth } from "../components/AuthContext";
import Footer from "../components/Footer";
import Header from "../components/header/Header";
import Hero from "../components/hero/Hero";
import CategoryTabs from "../components/CategoryTabs";
import PostArt from "../components/post/PostArt";
import PostsList from "../components/post/PostsList";
import PostsSkeleton from "../components/post/PostsSkeleton";

import AddPost from "./AddPost";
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
    showAddPost: this.props.openShareForm,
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
    this.setState(prevState => ({
      showSearch: !prevState.showSearch,
      showAddPost: false,
    }));
  };

  handleAddPost = () => {
    this.setState(prevState => ({
      showSearch: false,
      showAddPost: !prevState.showAddPost,
    }));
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

  // Errors go back to the Add Post form, which shows them next to the fields
  handleAdd = async (postData) => {
    await addPost(postData);
    this.setState({ showAddPost: false });
    // Show the newest posts first, where the new one now is
    if (this.props.params.toString()) this.showPosts(NO_FILTERS, 1);
    else this.loadPosts(NO_FILTERS, 1);
    toast.success(this.props.user
      ? 'Your story is live! Change it any time under "My posts".'
      : 'Your story is live! Thank you for sharing.');
  };

  handlePageChange = (page) => {
    this.showPosts(this.state.filters, page);
    this.scrollToResults();
  };

  scrollToResults = () => this.results.current?.scrollIntoView?.();

  renderSummary() {
    const { filters, count, currentPage, loading, error } = this.state;
    const active = Object.entries(filters).filter(
      ([name, value]) => name !== 'category' && value !== NO_FILTERS[name]
    );
    const first = (currentPage - 1) * PAGE_SIZE + 1;
    const last = Math.min(currentPage * PAGE_SIZE, count);

    return (
      <>
        <div className="results-toolbar">
          <CategoryTabs active={filters.category} onSelect={this.handleOnItemSelect} />
          <button
            type="button"
            className="btn btn-quiet d-flex align-items-center gap-2"
            onClick={this.handleShowSearch}
          >
            <Sliders size={16} aria-hidden="true" /> Filters
          </button>
        </div>
        <div className="results-summary">
          <h2>{HEADINGS[filters.category]}</h2>
          <span className="text-muted" aria-live="polite">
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
            <button type="button" className="btn btn-link btn-sm" onClick={() => this.showPosts(NO_FILTERS, 1)}>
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
    const { showSearch, showAddPost, filters } = this.state;

    return (
      <div className="app-container">
        <a href="#results" className="skip-link">Skip to posts</a>
        <ToastContainer position="top-right" autoClose={3000} newestOnTop theme="light" />

        <Header onSharePost={this.handleAddPost} />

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

          <AddPost
            trigger={showAddPost}
            user={this.props.user}
            addButtonClick={this.handleAdd}
            onClose={this.handleAddPost}
          />
          <SearchPost
            trigger={showSearch}
            filters={filters}
            onSearchClick={this.handleSearch}
            onClose={this.handleShowSearch}
          />
        </main>

        <Footer onSharePost={this.handleAddPost} />
      </div>
    );
  }
}

// Hooks only work in function components, so this passes the router's values to the class above
function AppPage() {
  const [params, setParams] = useSearchParams();
  const isBack = useNavigationType() === "POP";
  const openShareForm = Boolean(useLocation().state?.share);
  const { user } = useAuth();
  return <App user={user} params={params} setParams={setParams} isBack={isBack} openShareForm={openShareForm} />;
}

export default AppPage;
