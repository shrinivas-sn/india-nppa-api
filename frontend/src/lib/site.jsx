import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_SITE_URL } from '../content/site.js';

const OriginContext = createContext(DEFAULT_SITE_URL);

export function OriginProvider({ value, children }) {
  return React.createElement(OriginContext.Provider, { value }, children);
}

export function useOrigin() {
  const ctx = useContext(OriginContext);
  const [origin, setOrigin] = useState(ctx || DEFAULT_SITE_URL);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  return origin;
}
