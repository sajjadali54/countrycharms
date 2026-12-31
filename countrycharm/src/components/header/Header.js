import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import { PersonCircle, PlusLg } from 'react-bootstrap-icons';
import { isModerator, useAuth } from '../AuthContext';
import LoginLink from '../LoginLink';
import ShareButton from '../ShareButton';
import './Header.css';

function UserMenu({ user, logOut }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    logOut().then(() => navigate('/'), () => window.alert('Could not log out. Please try again.'));
  };

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="quiet" className="d-flex align-items-center gap-2" aria-label="Your account">
        <PersonCircle size={18} aria-hidden="true" />
        <span className="d-none d-md-inline">{user.alias}</span>
      </Dropdown.Toggle>
      <Dropdown.Menu>
        <Dropdown.Header>
          Others see you as <strong>{user.alias}</strong>
        </Dropdown.Header>
        <Dropdown.Item as={Link} to="/account">My posts</Dropdown.Item>
        {isModerator(user) && <Dropdown.Item as={Link} to="/moderation">Moderation</Dropdown.Item>}
        <Dropdown.Divider />
        <Dropdown.Item as="button" type="button" onClick={handleLogout}>Log out</Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  );
}

function Header({ onSharePost }) {
  const { user, isChecking, logOut } = useAuth();

  return (
    <header className="site-header">
      <div className="container d-flex justify-content-between align-items-center gap-2">
        <Link to="/" className="brand" aria-label="Country Charm home" onClick={() => window.scrollTo(0, 0)}>
          <img src={`${process.env.PUBLIC_URL}/logo.svg`} alt="" width="40" height="40" />
          <span className="brand-text">Country Charm</span>
        </Link>
        <div className="d-flex align-items-center gap-2">
          {user && <UserMenu user={user} logOut={logOut} />}
          {!user && !isChecking && <LoginLink className="btn btn-quiet">Log in</LoginLink>}
          <ShareButton onClick={onSharePost} className="d-flex align-items-center gap-2">
            <PlusLg size={16} aria-hidden="true" />
            <span>Share<span className="d-none d-sm-inline"> a post</span></span>
          </ShareButton>
        </div>
      </div>
    </header>
  );
}

export default Header;
