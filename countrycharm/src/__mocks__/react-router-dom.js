// Jest 27 cannot load React Router 7, so tests use this small stand-in.
import React, { useState } from 'react';

export const Link = ({ to, state, children, ...props }) => <a href={to} {...props}>{children}</a>;
export const useLocation = () => ({ state: null });
export const useNavigate = () => () => {};
export const useNavigationType = () => 'PUSH';
export const useParams = () => ({ id: '1' });
export const useSearchParams = () => useState(() => new URLSearchParams());
