// Jest 27 cannot load React Router 7, so tests use this small stand-in.
import React, { forwardRef, useState } from 'react';

export const Link = forwardRef(({ to, state, children, ...props }, ref) => <a ref={ref} href={to} {...props}>{children}</a>);
export const Navigate = ({ to }) => <p>Redirected to {to}</p>;
export const useLocation = () => ({ pathname: '/', search: '', state: null });
export const mockNavigate = jest.fn();
export const useNavigate = () => mockNavigate;
export const useNavigationType = () => 'PUSH';
export const useParams = () => ({ id: '1' });
export const useSearchParams = () => useState(() => new URLSearchParams());
